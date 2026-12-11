/**
 * Generation Contract Service
 * Deterministic enforcement for:
 * - Canonical requirement keys (REQ_<SUITE>_<NNN>)
 * - Provenance separation ('extracted' with source_quote vs 'inferred' opt-in vs 'manual')
 * - Acceptance criteria parsing & coverage guard
 * - Selected canonical test types enforcement
 * - Deterministic priority & severity derivation
 * - Placeholder-only step test data validation & sanitization
 * - Rationale enforcement (<= 300 chars)
 */

const { CANONICAL_TEST_TYPES, resolveDepthConfig } = require('../../config/depth');
const { normalizeCanonicalTestType, derivePriorityAndSeverity } = require('./riskScoring');

const CANONICAL_TYPE_DISPLAY = Object.freeze({
    functional: 'Functional',
    negative: 'Negative',
    edge: 'Edge Case',
    non_functional: 'Non-Functional',
    security: 'Security',
    api: 'API'
});

const CANONICAL_PREFIX_MAP = Object.freeze({
    functional: 'TC_FUNC',
    negative: 'TC_NEG',
    edge: 'TC_EDGE',
    non_functional: 'TC_NF',
    security: 'TC_SEC',
    api: 'TC_API'
});

const CATEGORY_TO_TYPE_MAP = Object.freeze({
    functional: 'functional',
    negative: 'negative',
    validation: 'negative', // Category mapped to canonical negative validation
    edge: 'edge',
    edge_case: 'edge',
    edgecase: 'edge',
    'edge case': 'edge',
    'edge cases': 'edge',
    security: 'security',
    'security vectors': 'security',
    security_vectors: 'security',
    non_functional: 'non_functional',
    'non-functional': 'non_functional',
    nonfunctional: 'non_functional',
    api: 'api',
    apichecklist: 'api',
    api_checklist: 'api',
    traceability: null // Cross-cutting attribute, not a test case type
});

/**
 * Derive a clean uppercase alphanumeric slug for REQ_<SUITE>_<NNN>
 */
function deriveSuiteSlug(title = '', fallbackId = '') {
    const raw = String(title || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
    if (raw.length >= 3) return raw;
    const fb = String(fallbackId || 'SUITE').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
    return fb || 'SUITE';
}

/**
 * Format canonical requirement key: REQ_<SUITE>_<NNN>
 */
function formatRequirementKey(suiteSlug, index) {
    const slug = deriveSuiteSlug(suiteSlug, 'SUITE');
    const num = String(Math.max(1, Number(index) || 1)).padStart(3, '0');
    return `REQ_${slug}_${num}`;
}

/**
 * Normalizes any legacy or raw requirement key into REQ_<SUITE>_<NNN>
 */
function normalizeRequirementKey(rawKey, suiteSlug = 'SUITE', fallbackIndex = 1) {
    const slug = deriveSuiteSlug(suiteSlug, 'SUITE');
    if (!rawKey || typeof rawKey !== 'string') {
        return formatRequirementKey(slug, fallbackIndex);
    }
    const clean = rawKey.trim().toUpperCase();
    if (!clean) return formatRequirementKey(slug, fallbackIndex);

    // Already REQ_<SUITE>_<NNN>
    const exactMatch = clean.match(/^REQ_([A-Z0-9]{2,10})_(\d{1,4})$/);
    if (exactMatch) {
        return `REQ_${exactMatch[1]}_${exactMatch[2].padStart(3, '0')}`;
    }

    // REQ-AUTH-002 or REQ_AUTH_002
    const hyphenSuiteMatch = clean.match(/^REQ[-_]([A-Z0-9]+)[-_](\d+)$/);
    if (hyphenSuiteMatch) {
        return `REQ_${hyphenSuiteMatch[1].slice(0, 8)}_${hyphenSuiteMatch[2].padStart(3, '0')}`;
    }

    // REQ-001 or REQ_001 or REQ001
    const simpleReqMatch = clean.match(/^REQ[-_]?(\d+)$/);
    if (simpleReqMatch) {
        return `REQ_${slug}_${simpleReqMatch[1].padStart(3, '0')}`;
    }

    // Fallback numeric suffix
    const numMatch = clean.match(/(\d+)$/);
    if (numMatch) {
        return `REQ_${slug}_${numMatch[1].padStart(3, '0')}`;
    }

    return formatRequirementKey(slug, fallbackIndex);
}

/**
 * Maps selectedCategories and testFocus into canonical selected types.
 * Rejects/removes non-type categories like 'traceability' and maps 'validation' -> 'negative'.
 */
function normalizeSelectedTypes(selectedCategories, testFocus = 'mixed') {
    if (Array.isArray(selectedCategories) && selectedCategories.length > 0) {
        const mapped = new Set();
        for (const item of selectedCategories) {
            const norm = String(item || '').toLowerCase().trim();
            if (Object.prototype.hasOwnProperty.call(CATEGORY_TO_TYPE_MAP, norm)) {
                const target = CATEGORY_TO_TYPE_MAP[norm];
                if (target) mapped.add(target);
            } else if (CANONICAL_TEST_TYPES.includes(norm)) {
                mapped.add(norm);
            }
        }
        if (mapped.size > 0) {
            return Array.from(mapped);
        }
    }

    const focus = String(testFocus || 'mixed').toLowerCase().trim();
    if (focus === 'functional') return ['functional', 'negative', 'edge'];
    if (focus === 'non_functional') return ['non_functional', 'security'];
    if (focus === 'api') return ['api'];
    return [...CANONICAL_TEST_TYPES];
}

/**
 * Filters generated cases strictly against the selected canonical types.
 * Returns { kept, droppedCount, droppedByType }.
 */
function filterCasesBySelectedTypes(cases = [], allowedTypes = CANONICAL_TEST_TYPES) {
    const allowedSet = new Set(allowedTypes);
    const kept = [];
    const droppedByType = {};
    let droppedCount = 0;

    for (const tc of cases) {
        if (!tc || typeof tc !== 'object') continue;
        const canonicalType = normalizeCanonicalTestType(tc);
        if (!allowedSet.has(canonicalType)) {
            droppedCount++;
            droppedByType[canonicalType] = (droppedByType[canonicalType] || 0) + 1;
            continue;
        }
        kept.push({ ...tc, canonicalType, type: CANONICAL_TYPE_DISPLAY[canonicalType] || tc.type });
    }

    return { kept, droppedCount, droppedByType };
}

/**
 * Parses user acceptance criteria string into individual criterion clauses.
 */
function parseAcceptanceCriteriaList(acceptanceCriteriaText = '') {
    if (!acceptanceCriteriaText || typeof acceptanceCriteriaText !== 'string') return [];
    const lines = acceptanceCriteriaText
        .split(/\r?\n|(?=\b\d+[.)]\s)/)
        .map(l => l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
        .filter(l => l.length >= 4);

    // Deduplicate preserving order
    const seen = new Set();
    return lines.filter(line => {
        const key = line.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

/**
 * Checks whether a quote is genuinely grounded in the user's input text.
 */
function verifySourceQuoteInInput(quote = '', userCombinedText = '') {
    const q = String(quote || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const src = String(userCombinedText || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q || !src || q.length < 6) return false;
    if (src.includes(q)) return true;

    // Token overlap fallback (>= 75% of significant words in quote appear in user text)
    const tokens = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
    if (tokens.length === 0) return false;
    const matched = tokens.filter(t => src.includes(t)).length;
    return (matched / tokens.length) >= 0.75;
}

/**
 * Splits compound requirement text into 3-8 atomic factual clauses when user wrote compound logic,
 * while preserving exact substrings for grounded source_quote attribution.
 */
function splitRequirementClauses(requirementText = '') {
    if (!requirementText || typeof requirementText !== 'string') return [];
    const normalized = requirementText.trim();
    if (!normalized) return [];

    // Primary split on newlines, sentences, semicolons
    let rawClauses = normalized
        .split(/(?:\r?\n)+|(?<=[.;])\s+/)
        .map(s => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
        .filter(s => s.length >= 10);

    // Further atomic split on compound coordinators when a single clause bundles multiple behaviors
    const expanded = [];
    for (const clause of rawClauses) {
        if (clause.length > 70 && /,\s+(?:and|while|ensuring|prevents?|validates?|sends?|redirects?|blocks?)\s+/i.test(clause)) {
            const subParts = clause
                .split(/,\s+(?:and\s+)?(?=(?:system|user|validates?|enforces?|sends?|prevents?|redirects?|blocks?|rejects?|checks?|updates?))/i)
                .map(p => p.replace(/^(?:and|while)\s+/i, '').trim())
                .filter(p => p.length >= 12);
            if (subParts.length >= 2) {
                expanded.push(...subParts);
                continue;
            }
        }
        expanded.push(clause);
    }

    const seen = new Set();
    return expanded.filter(c => {
        const k = c.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    }).slice(0, 8);
}

/**
 * Evaluates input specificity to gate generation on clarifying questions when input is too vague.
 * Rule documented in docs/GENERATION.md:
 * - Fewer than 2 testable statements OR specificity score < 0.45 triggers needsClarification: true with max 5 questions.
 */
function evaluateInputSpecificity(requirement = '', acceptanceCriteria = '', additionalContext = '', clarificationAnswers = {}) {
    const reqText = String(requirement || '').trim();
    const acList = parseAcceptanceCriteriaList(acceptanceCriteria);
    const extraText = String(additionalContext || '').trim();
    const answeredCount = clarificationAnswers && typeof clarificationAnswers === 'object'
        ? Object.values(clarificationAnswers).filter(v => String(v || '').trim().length >= 3).length
        : 0;

    const reqClauses = splitRequirementClauses(reqText);
    const testableStatementsCount = reqClauses.length + acList.length + answeredCount;

    const combined = [reqText, acceptanceCriteria, extraText].filter(Boolean).join(' ');
    const words = combined.split(/\s+/).filter(w => /[a-zA-Z]{2,}/.test(w));

    const hasExplicitOutcome = /\b(must|shall|should\s+(?:display|show|redirect|reject|prevent|block|return|save|add|update|validate|enforce)|displays?|returns?|rejects?|blocks?|redirects?|updates?|adds?|validates?|expires?)\b/i.test(combined);
    const hasConstraints = /\b(valid|invalid|error|empty|duplicate|required|option|disabled|enabled|status|http|min|max|\d+)\b/i.test(combined);
    const isOverlyVaguePhrase = /\b(should\s+work|works?\s+properly|work\s+when|as\s+expected|nice\s+ui|good\s+ux)\b/i.test(reqText) && words.length < 18 && acList.length === 0;

    let score = 0;
    if (words.length >= 12) score += 0.2;
    if (words.length >= 24) score += 0.15;
    if (reqClauses.length >= 2 || acList.length >= 1) score += 0.25;
    if (acList.length >= 2 || testableStatementsCount >= 3) score += 0.15;
    if (hasExplicitOutcome) score += 0.15;
    if (hasConstraints) score += 0.15;
    if (answeredCount >= 1) score += 0.25;
    if (isOverlyVaguePhrase) score = Math.max(0, score - 0.3);
    score = Number(Math.min(1, Math.max(0, score)).toFixed(2));

    const needsClarification = (testableStatementsCount < 2 || score < 0.45) && answeredCount === 0;
    const clarifyingQuestions = [];

    if (needsClarification || score < 0.75) {
        const lower = combined.toLowerCase();
        const subjectMatch = reqText.match(/\b(add\s+to\s+cart|cart|button|login|checkout|payment|form|search|filter|upload|register|profile)\b/i);
        const subject = subjectMatch ? subjectMatch[1] : 'this feature';

        if (!hasConstraints || !/\b(option|variant|size|color|required|field|precondition|signed\s*in|logged\s*in)\b/i.test(lower)) {
            clarifyingQuestions.push({
                id: 'CQ_001',
                question: `What preconditions or required inputs (e.g., product options, selected fields, user state) must be met before using ${subject}?`,
                fieldHint: 'Preconditions & required options'
            });
        }
        if (!/\b(out\s+of\s+stock|invalid|error|fail|reject|disabled|denied|exceed)\b/i.test(lower)) {
            clarifyingQuestions.push({
                id: 'CQ_002',
                question: `What exact error state or disabled behavior should occur when ${subject} cannot be completed?`,
                fieldHint: 'Negative & error handling'
            });
        }
        if (!/\b(count|badge|toast|redirect|drawer|modal|message|status|response)\b/i.test(lower)) {
            clarifyingQuestions.push({
                id: 'CQ_003',
                question: `What visible UI or API outcome confirms ${subject} succeeded?`,
                fieldHint: 'Observable success state'
            });
        }
        if (!/\b(limit|max|quantity|duplicate|concurrent|double|threshold)\b/i.test(lower)) {
            clarifyingQuestions.push({
                id: 'CQ_004',
                question: `Are there specific quantity limits, duplicate-click rules, or latency/viewport targets we should verify (or leave unspecified)?`,
                fieldHint: 'Limits & thresholds'
            });
        }
        if (clarifyingQuestions.length < 5 && acList.length === 0) {
            clarifyingQuestions.push({
                id: 'CQ_005',
                question: `List 2+ specific acceptance criteria so each scenario traces directly to confirmed rules.`,
                fieldHint: 'Acceptance criteria'
            });
        }
    }

    return {
        score,
        testableStatementsCount,
        needsClarification,
        clarifyingQuestions: clarifyingQuestions.slice(0, 5)
    };
}

/**
 * Compiles extracted requirements, acceptance criteria, and inferred proposals.
 * - Extracted requirements ALWAYS carry non-empty source_quote grounded in user text.
 * - Items not grounded in user text (e.g. GDPR consent when unmentioned) are flagged as 'inferred'.
 * - Inferred items are excluded from activeRequirements unless their ID is in acceptedInferredIds.
 */
function compileRequirementsAndCriteria({
    requirement = '',
    acceptanceCriteria = '',
    additionalContext = '',
    aiRequirements = [],
    suiteSlug = 'SUITE',
    acceptedInferredIds = []
}) {
    const slug = deriveSuiteSlug(suiteSlug, 'SUITE');
    const userText = [requirement, acceptanceCriteria, additionalContext].filter(Boolean).join('\n');
    const acceptedSet = new Set((Array.isArray(acceptedInferredIds) ? acceptedInferredIds : []).map(String));

    const criteriaClauses = parseAcceptanceCriteriaList(acceptanceCriteria);
    const extracted = [];
    const inferred = [];
    const legacyKeyMap = new Map();

    // 1. Process AI-provided requirements with strict source_quote verification
    if (Array.isArray(aiRequirements)) {
        for (const item of aiRequirements) {
            if (!item || typeof item !== 'object') continue;
            const rawTitle = String(item.title || item.description || item.text || '').trim();
            const rawDesc = String(item.description || item.title || '').trim();
            const rawQuote = String(item.source_quote || '').trim();
            const rawSource = String(item.source || '').toLowerCase().trim();
            const rawId = String(item.id || item.key || '').trim();

            if (!rawTitle && !rawDesc) continue;

            // Skip if it duplicates an acceptance criterion (criteria are added deterministically below)
            const dupCriterion = criteriaClauses.some(c =>
                c.toLowerCase() === rawQuote.toLowerCase() ||
                c.toLowerCase() === rawTitle.toLowerCase() ||
                (rawQuote && c.toLowerCase().includes(rawQuote.toLowerCase()))
            );
            if (dupCriterion) continue;

            const isGrounded = rawSource !== 'inferred' && verifySourceQuoteInInput(rawQuote || rawDesc, userText);
            if (isGrounded) {
                const quote = verifySourceQuoteInInput(rawQuote, userText) ? rawQuote : rawDesc.slice(0, 240);
                extracted.push({
                    legacyId: rawId,
                    title: rawTitle.slice(0, 140),
                    description: rawDesc,
                    source: 'extracted',
                    source_quote: quote,
                    priority: normalizePriorityLabel(item.priority || deriveRequirementPriority(rawDesc)),
                    category: item.category || 'Functional',
                    isAcceptanceCriterion: false
                });
            } else {
                const infId = rawId && /^INF_/i.test(rawId) ? rawId : `INF_${String(inferred.length + 1).padStart(3, '0')}`;
                inferred.push({
                    id: infId,
                    legacyId: rawId || infId,
                    title: rawTitle.slice(0, 140),
                    description: rawDesc,
                    source: 'inferred',
                    source_quote: '',
                    priority: normalizePriorityLabel(item.priority || 'Medium'),
                    category: item.category || 'Compliance',
                    accepted: acceptedSet.has(infId) || (rawId ? acceptedSet.has(rawId) : false)
                });
            }
        }
    }

    // 2. Ensure requirement text itself yields extracted requirements if AI returned too few
    if (extracted.length === 0 && requirement.trim()) {
        const clauses = splitRequirementClauses(requirement);
        const targetClauses = clauses.length > 0 ? clauses : [requirement.trim()];
        for (const clause of targetClauses) {
            extracted.push({
                legacyId: '',
                title: clause.length > 80 ? `${clause.slice(0, 77)}...` : clause,
                description: clause,
                source: 'extracted',
                source_quote: clause,
                priority: deriveRequirementPriority(clause),
                category: 'Functional',
                isAcceptanceCriterion: false
            });
        }
    }

    // 3. Parse every user acceptance criterion into an extracted requirement row (source_quote = criterion)
    for (const criterion of criteriaClauses) {
        extracted.push({
            legacyId: '',
            title: criterion.length > 80 ? `${criterion.slice(0, 77)}...` : criterion,
            description: criterion,
            source: 'extracted',
            source_quote: criterion,
            priority: deriveRequirementPriority(criterion, true),
            category: 'Acceptance Criterion',
            isAcceptanceCriterion: true
        });
    }

    // 4. Assign canonical REQ_<SUITE>_<NNN> keys to all active requirements
    let counter = 1;
    const activeRequirements = [];

    for (const req of extracted) {
        const key = formatRequirementKey(slug, counter++);
        if (req.legacyId) legacyKeyMap.set(req.legacyId, key);
        activeRequirements.push({
            id: key,
            key,
            title: req.title,
            description: req.description,
            source: 'extracted',
            source_quote: req.source_quote,
            priority: req.priority,
            category: req.category,
            isAcceptanceCriterion: Boolean(req.isAcceptanceCriterion)
        });
    }

    const acceptedInferred = [];
    for (const inf of inferred) {
        if (inf.accepted) {
            const key = formatRequirementKey(slug, counter++);
            legacyKeyMap.set(inf.id, key);
            if (inf.legacyId) legacyKeyMap.set(inf.legacyId, key);
            const rec = {
                id: key,
                key,
                title: inf.title,
                description: inf.description,
                source: 'inferred',
                source_quote: '',
                priority: inf.priority,
                category: inf.category,
                isAcceptanceCriterion: false,
                inferredId: inf.id
            };
            activeRequirements.push(rec);
            acceptedInferred.push(rec);
        }
    }

    return {
        suiteSlug: slug,
        activeRequirements,
        extractedRequirements: activeRequirements.filter(r => r.source === 'extracted'),
        inferredProposals: inferred,
        acceptedInferred,
        legacyKeyMap
    };
}

function normalizePriorityLabel(val) {
    const p = String(val || '').toLowerCase().trim();
    if (p === 'high' || p === 'critical' || p === 'p0') return 'High';
    if (p === 'low' || p === 'trivial' || p === 'p2') return 'Low';
    return 'Medium';
}

function deriveRequirementPriority(text = '', isCriterion = false) {
    const lower = String(text).toLowerCase();
    if (/auth|password|token|verif|unverified|block|duplicate|reject|security|encrypt|payment|data\s*loss|delete/.test(lower)) {
        return 'High';
    }
    if (isCriterion) return 'High';
    if (/cosmetic|tooltip|placeholder|color|font|spacing/.test(lower)) return 'Low';
    return 'Medium';
}

/**
 * Validates that a rationale (<= 300 chars) names both a requirement clause/condition
 * and a concrete failure mode caught, rejecting generic "Verifies REQ_... specification." boilerplate.
 */
function validateRationale(rationale = '', reqKeys = []) {
    const clean = String(rationale || '').trim();
    if (!clean) return { valid: false, reason: 'missing_rationale' };
    if (clean.length > 300) return { valid: false, reason: 'exceeds_300_chars' };

    // Reject exact boilerplate "Verifies REQ_... specification." or "Verifies requirement specification"
    if (/^\s*verifies\s+(?:REQ_[A-Z0-9_]+|req[_-]?[a-z0-9_]+|requirement)\s+specification\.?\s*$/i.test(clean)) {
        return { valid: false, reason: 'generic_boilerplate' };
    }

    // Reject if it consists only of the requirement key or generic words
    const strippedKeys = (Array.isArray(reqKeys) ? reqKeys : [reqKeys])
        .filter(Boolean)
        .reduce((acc, k) => acc.replace(new RegExp(String(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ''), clean)
        .replace(/[\s.,:;()]+/g, ' ')
        .trim();
    if (strippedKeys.length < 18) {
        return { valid: false, reason: 'repeats_key_only' };
    }

    return { valid: true, reason: null };
}

/**
 * Deterministic failure-focused rationale builder naming requirement clause and caught failure.
 */
function buildSpecificRationale(tc = {}, primaryReq = null) {
    const reqKey = primaryReq?.key || tc.requirementId || 'requirement';
    const rawClause = String(primaryReq?.source_quote || primaryReq?.description || primaryReq?.title || 'core requirement rule')
        .replace(/[.]+$/, '')
        .trim()
        .slice(0, 95);
    const titlePart = String(tc.title || tc.testScenario || 'target action')
        .replace(/^verify\s+/i, '')
        .trim()
        .slice(0, 90);
    const cType = normalizeCanonicalTestType(tc);

    let text;
    if (cType === 'negative') {
        text = `Catches ${titlePart.toLowerCase()} improperly succeeding instead of blocking invalid condition under ${reqKey} (${rawClause}).`;
    } else if (cType === 'edge') {
        text = `Catches boundary or race regression on ${titlePart.toLowerCase()} for ${reqKey} (${rawClause}).`;
    } else if (cType === 'security') {
        text = `Prevents security exposure or bypass during ${titlePart.toLowerCase()} violating ${reqKey} (${rawClause}).`;
    } else if (cType === 'api') {
        text = `Catches API contract or status-code mismatch in ${titlePart.toLowerCase()} required by ${reqKey} (${rawClause}).`;
    } else if (cType === 'non_functional') {
        text = `Catches layout breakage or degradation during ${titlePart.toLowerCase()} under ${reqKey} (${rawClause}).`;
    } else {
        text = `Catches primary workflow failure when ${titlePart.toLowerCase()} breaks ${reqKey} (${rawClause}).`;
    }
    return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}

/**
 * Validates that an expected result states ONE concrete, observable outcome without hedges/alternatives.
 */
const HEDGED_OUTCOME_PATTERNS = [
    { name: 'or_similar', regex: /\b(?:or\s+similar|or\s+equivalent)\b/i },
    { name: 'approximately', regex: /\b(?:approximately|approx\.?|roughly|around)\b/i },
    { name: 'etc', regex: /\b(?:etc\.?|and\s+so\s+on)\b/i },
    { name: 'if_enabled', regex: /\(\s*if\s+(?:enabled|available|applicable|present|supported|configured)\s*\)/i },
    { name: 'conditional_hedge', regex: /\b(?:if\s+applicable|if\s+enabled|as\s+needed|where\s+applicable|depending\s+on|and\/or)\b/i },
    {
        name: 'alternative_outcome',
        regex: /\b(?:enabled|disabled|shown|hidden|displayed|blocked|allowed|redirected|updated|succeeds?|fails?|accepted|rejected)\s+or\s+(?:not|disabled|enabled|hidden|shown|blocked|allowed|redirected|fails?|succeeds?|remains?|error|rejected)\b/i
    },
    {
        name: 'generic_disjunction',
        regex: /\b(?:[A-Za-z0-9_-]+\s+or\s+(?:displays?|shows?|redirects?|returns?|renders?|triggers?|shows?\s+an?\s+error))\b/i
    }
];

function validateExpectedOutcome(text = '') {
    const clean = String(text || '').trim();
    if (!clean) return { valid: false, issues: ['empty_expected'] };

    const issues = [];
    for (const rule of HEDGED_OUTCOME_PATTERNS) {
        if (rule.regex.test(clean)) {
            issues.push(rule.name);
        }
    }

    // Explicit binary "A or B" style short choices inside expected results
    if (issues.length === 0 && /\b(?:redirects?\s+to\s+\S+\s+or\s+|returns?\s+\d{3}\s+or\s+\d{3}|toast\s+or\s+banner)\b/i.test(clean)) {
        issues.push('binary_outcome_alternative');
    }

    return { valid: issues.length === 0, issues };
}

function repairHedgedOutcome(text = '') {
    let clean = String(text || '').trim();
    if (!clean) return 'System transitions to the expected verified state.';

    clean = clean
        .replace(/\(\s*if\s+(?:enabled|available|applicable|present|supported|configured)\s*\)/gi, '')
        .replace(/,?\s*\b(?:or\s+similar|or\s+equivalent|etc\.?|and\s+so\s+on|if\s+applicable|as\s+needed)\b/gi, '')
        .replace(/\b(?:approximately|approx\.?|roughly)\s+/gi, '')
        .replace(/\band\/or\b/gi, 'and')
        .replace(/\b(enabled|disabled|shown|hidden|displayed|blocked|allowed|redirected|updated|succeeds?|fails?|accepted|rejected)\s+or\s+(?:not|disabled|enabled|hidden|shown|blocked|allowed|redirected|fails?|succeeds?|remains?|error|rejected)\b/gi, '$1')
        .replace(/\s+or\s+(?:displays?|shows?|redirects?|returns?|renders?|triggers?)[^.;,]*/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([.,;])/g, '$1')
        .trim();

    return clean || 'System transitions to the expected verified state.';
}

/**
 * Extracts structured, explicit candidate assumptions { id, text, reason, affectsRequirements }
 * for user confirmation before generation.
 */
function extractStructuredAssumptions({
    requirement = '',
    acceptanceCriteria = '',
    additionalContext = '',
    aiAssumptions = [],
    activeRequirements = []
} = {}) {
    const combinedLower = [requirement, acceptanceCriteria, additionalContext].filter(Boolean).join('\n').toLowerCase();
    const defaultReqKeys = activeRequirements.map(r => r.key);
    const results = [];
    const seen = new Set();

    const addAssumption = (text, reason = '', affects = defaultReqKeys.slice(0, 2)) => {
        const cleanText = String(text || '').trim();
        if (!cleanText || cleanText.length < 8) return;
        const norm = cleanText.toLowerCase();
        if (seen.has(norm)) return;
        seen.add(norm);
        const id = `ASM_${String(results.length + 1).padStart(3, '0')}`;
        results.push({
            id,
            text: cleanText,
            reason: String(reason || 'Not specified in your requirement; confirm before using as a test rule.').trim(),
            affectsRequirements: Array.isArray(affects) && affects.length > 0 ? affects : defaultReqKeys.slice(0, 1)
        });
    };

    if (Array.isArray(aiAssumptions)) {
        for (const item of aiAssumptions) {
            if (typeof item === 'string') {
                addAssumption(item, 'Proposed by requirement analysis from domain signals.');
            } else if (item && typeof item === 'object') {
                addAssumption(
                    item.text || item.assumption || item.description,
                    item.reason || item.rationale || 'Proposed by requirement analysis.',
                    item.affectsRequirements || item.affects_requirements
                );
            }
        }
    }

    // Domain gap candidates only when missing from user's confirmed text
    if (/\b(product|cart|add\s*to|item|button)\b/i.test(combinedLower)) {
        if (!/\b(option|variant|size|color|mandatory|required\s+selection)\b/i.test(combinedLower)) {
            addAssumption(
                'Products with required variants/options block add-to-cart until a valid option is selected.',
                'Your requirement does not state whether products have mandatory options before adding.'
            );
        }
        if (!/\b(out\s*of\s*stock|inventory|stock|sold\s*out|unavailable)\b/i.test(combinedLower)) {
            addAssumption(
                'Out-of-stock products (<product_out_of_stock>) disable the action and reject cart additions.',
                'Stock / inventory limits were not mentioned in your requirement.'
            );
        }
        if (!/\b(count|badge|drawer|toast|message|quantity)\b/i.test(combinedLower)) {
            addAssumption(
                'Clicking Add updates the cart item badge/quantity and displays a confirmation state.',
                'Visual confirmation mechanism was not explicitly specified.'
            );
        }
    }

    if (/\b(login|register|auth|password|email)\b/i.test(combinedLower)) {
        if (!/\b(lockout|rate\s*limit|attempts|throttl)\b/i.test(combinedLower)) {
            addAssumption(
                'Repeated invalid authentication attempts apply rate limiting or temporary lockout.',
                'Brute-force protection limits were not specified in your requirement.'
            );
        }
    }

    return results.slice(0, 6);
}

/**
 * Strips invented numeric thresholds (ms, seconds, clicks, px, counts) unless present
 * in confirmed user text or accepted assumptions, annotating "threshold not specified".
 */
const NUMERIC_THRESHOLD_REGEX = /\b(\d+(?:\.\d+)?)\s*(ms|milliseconds?|secs?|seconds?|mins?|minutes?|px|pixels?|clicks?|taps?|items?|units?|%|kb|mb|gb)\b/gi;

function validateAndCleanThresholdsAndSpecifics(tc, confirmedText = '', acceptedAssumptions = []) {
    const confirmedNumbers = new Set();
    const fullConfirmed = [
        confirmedText,
        ...acceptedAssumptions.map(a => a.text || a.assumption || '')
    ].filter(Boolean).join('\n').toLowerCase();

    let match;
    const scanRe = new RegExp(NUMERIC_THRESHOLD_REGEX.source, 'gi');
    while ((match = scanRe.exec(fullConfirmed)) !== null) {
        confirmedNumbers.add(`${match[1]}:${match[2].replace(/s$/, '')}`);
    }

    let flaggedThresholdGap = false;
    const cleanField = (str) => {
        if (typeof str !== 'string' || !str) return str;
        let sanitized = sanitizePlaceholderString(str);
        sanitized = sanitized.replace(NUMERIC_THRESHOLD_REGEX, (full, num, unit) => {
            const normUnit = unit.toLowerCase().replace(/s$/, '');
            if (confirmedNumbers.has(`${num}:${normUnit}`) || fullConfirmed.includes(num)) {
                return full;
            }
            flaggedThresholdGap = true;
            return 'within threshold (threshold not specified)';
        });
        sanitized = sanitized.replace(/\bwithin\s+within threshold/gi, 'within threshold');
        return sanitized;
    };

    const nextSteps = Array.isArray(tc.steps)
        ? tc.steps.map(st => ({
            ...st,
            action: cleanField(st.action),
            expected: cleanField(st.expected),
            data: sanitizePlaceholderString(st.data || '')
        }))
        : [];

    const nextExpected = cleanField(tc.expectedResult || tc.expected || '');
    const nextTitle = cleanField(tc.title || '');
    const nextPre = Array.isArray(tc.preconditions)
        ? tc.preconditions.map(cleanField)
        : cleanField(tc.preconditions || '');

    // Keep only accepted assumptionIds
    const acceptedIdsSet = new Set(acceptedAssumptions.map(a => a.id));
    const explicitIds = Array.isArray(tc.assumptionIds)
        ? tc.assumptionIds.filter(id => acceptedIdsSet.has(id))
        : [];

    if (explicitIds.length === 0 && acceptedAssumptions.length > 0) {
        const tcBlob = `${nextTitle} ${nextExpected} ${nextSteps.map(s => `${s.action} ${s.expected}`).join(' ')}`.toLowerCase();
        for (const asm of acceptedAssumptions) {
            const kws = String(asm.text || '').toLowerCase().split(/\s+/).filter(w => w.length >= 5);
            if (kws.filter(kw => tcBlob.includes(kw)).length >= 2) {
                explicitIds.push(asm.id);
            }
        }
    }

    return {
        ...tc,
        title: nextTitle,
        preconditions: nextPre,
        steps: nextSteps,
        expectedResult: nextExpected,
        expected: nextExpected,
        thresholdNotSpecified: Boolean(tc.thresholdNotSpecified || flaggedThresholdGap),
        assumptionIds: [...new Set(explicitIds)]
    };
}

/**
 * Credential, invented SKU, & realistic-data validator.
 * Rejects realistic emails, passwords, JWTs, API keys, credit cards, and fake product SKUs (P014, SKU-123).
 */
const REALISTIC_CREDENTIAL_PATTERNS = [
    { name: 'realistic_email', regex: /\b[a-zA-Z0-9._%+-]+@(?:gmail|yahoo|outlook|hotmail|example|test|mail|corp|company)\.(?:com|org|net|io)\b/i },
    { name: 'realistic_password', regex: /\b(?:SecurePass123!?|ValidPass123!?|WrongPass999!?|InvalidPass123!?|Password123!?|Admin@123|P@ssw0rd|Pass1234?)\b/i },
    { name: 'hardcoded_password_literal', regex: /password\s*[:=]\s*['"](?!<[a-z0-9_]+>)[^'"]{4,}['"]/i },
    { name: 'jwt_token', regex: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/ },
    { name: 'credit_card_pan', regex: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/ },
    { name: 'api_key', regex: /\b(?:sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{25,})\b/ },
    { name: 'invented_sku', regex: /\b(?:P0\d{2,4}|SKU[-_]?\d+|PROD[-_]?\d+|ITEM[-_]?\d+)\b/i }
];

function hasRealisticCredentials(value) {
    const violations = [];
    const scan = (val, path = 'root') => {
        if (!val) return;
        if (typeof val === 'string') {
            for (const rule of REALISTIC_CREDENTIAL_PATTERNS) {
                if (rule.regex.test(val)) {
                    violations.push({ rule: rule.name, path });
                }
            }
        } else if (Array.isArray(val)) {
            val.forEach((item, idx) => scan(item, `${path}[${idx}]`));
        } else if (typeof val === 'object') {
            Object.entries(val).forEach(([k, v]) => scan(v, `${path}.${k}`));
        }
    };
    scan(value);
    return { valid: violations.length === 0, violations };
}

function sanitizePlaceholderString(value) {
    if (typeof value !== 'string') return value;
    let str = value;
    str = str.replace(/\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|(?:4[0-9]{3}|5[1-5][0-9]{2}|6011|7[0-9]{3})[- ]?[0-9]{4}[- ]?[0-9]{4}[- ]?[0-9]{4}|[0-9]{15,16})\b/g, '<mock_credit_card>');
    str = str.replace(/(password\s*(?:is|=|:)?\s*['"])(?!<[a-z0-9_]+>)([^'"]+)(['"])/gi, '$1<valid_password>$3');
    str = str.replace(/\b(?:SecurePass123!?|ValidPass123!?|Password123!?|Admin@123|P@ssw0rd|Pass1234?|Ab1@5678|Secret123!?|Password999!?)\b/gi, '<valid_password>');
    str = str.replace(/\b(?:WrongPass999!?|InvalidPass123!?)\b/gi, '<invalid_password>');
    str = str.replace(/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g, '<auth_token>');
    str = str.replace(/\b(?:sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{25,})\b/g, '<api_key>');
    str = str.replace(/\b(?:P0\d{2,4}|SKU[-_]?\d+|PROD[-_]?\d+|ITEM[-_]?\d+)\b/gi, '<product_with_options>');
    str = str.replace(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g, (match) => {
        const lower = match.toLowerCase();
        if (lower.includes('dup') || lower.includes('existing')) return '<existing_user_email>';
        if (lower.includes('new') || lower.includes('unique')) return '<unique_test_user_email>';
        if (lower.includes('invalid')) return '<invalid_email>';
        return '<valid_email>';
    });
    return str;
}

function inferStepDataPlaceholder(actionText = '', fallbackTestData = '') {
    const a = String(actionText).toLowerCase();
    if (/duplicate|already\s*registered|existing\s*email/.test(a)) return '<existing_user_email>';
    if (/invalid\s*email|malformed\s*email/.test(a)) return '<invalid_email>';
    if (/email/.test(a)) return /register|new|unique|sign\s*up/.test(a) ? '<unique_test_user_email>' : '<valid_email>';
    if (/wrong\s*password|invalid\s*password|weak\s*password/.test(a)) return '<invalid_password>';
    if (/password/.test(a)) return '<valid_password>';
    if (/expired.*(?:token|link)|24\s*h|24\s*hour/.test(a)) return '<expired_verification_token>';
    if (/token|verification\s*link|link/.test(a)) return '<verification_token>';
    if (/out\s*of\s*stock|sold\s*out|unavailable/.test(a)) return '<product_out_of_stock>';
    if (/option|variant|size|color|sku|product/.test(a)) return '<product_with_options>';
    if (/name|full\s*name/.test(a)) return '<valid_full_name>';
    if (/card|cvv|payment/.test(a)) return '<mock_credit_card>';
    if (/submit|click|navigate|open|redirect|verify/.test(a)) {
        const sanitizedFallback = sanitizePlaceholderString(String(fallbackTestData || '').trim());
        if (sanitizedFallback && /<[a-z0-9_]+>/i.test(sanitizedFallback)) {
            const match = sanitizedFallback.match(/<[a-z0-9_]+>/i);
            return match ? match[0] : '<session_context>';
        }
        return '<ui_action>';
    }
    return '<valid_input>';
}

/**
 * Ensures every step carries placeholder-only `data` and never realistic credentials.
 */
const VAGUE_PRECONDITION_REGEX = /^(?:application|app|system|site|website|software|platform|server)\s+(?:should\s+be|must\s+be|is)\s+(?:working|running|up|available|online|live|functional)\.?$|^(?:none|n\/?a|no\s+preconditions?)\.?$/i;

const VAGUE_EXPECTED_RESULT_REGEX = /^(?:it\s+should\s+work|the\s+system\s+responds?\s+correctly|system\s+works?\s+correctly|login\s+should\s+fail|should\s+(?:work|succeed|fail|pass)|no\s+error\s+should\s+occur|works?\s+as\s+expected|system\s+satisfies\s+the\s+requirement\s+outcome\.?)\.?$/i;

function normalizeTestingMethod(tc = {}, canonicalType = 'functional') {
    const raw = String(tc.testingMethod || tc.testing_method || tc.executionMethod || tc.executionType || '').trim().toLowerCase();
    if (['manual', 'automated', 'api'].includes(raw)) return raw;
    if (canonicalType === 'api') return 'api';
    if (tc.automationMapping && typeof tc.automationMapping === 'object') return 'automated';
    return 'manual';
}

function classifyTestDataValue(name = '', value = '') {
    const combined = `${name} ${value}`.toLowerCase();
    if (value === '' || value === '""' || value === null || /\b(empty|null|blank|missing|none)\b/.test(combined)) return 'empty';
    if (/\b(boundary|min|max|limit|char|length|255|256|overflow|zero|negative_num)\b/.test(combined)) return 'boundary';
    if (/\b(invalid|wrong|malformed|expired|bad|unauthorized|locked|out_of_stock|sql|xss|injection)\b/.test(combined)) return 'invalid';
    if (/\b(ref|token|env|secret|config|key|session)\b/.test(combined) || /^<[a-z0-9_]+>$/.test(String(value).trim())) return 'sample';
    return 'valid';
}

/**
 * Normalizes both array-based structured testData[] and string-based testData into
 * canonical { testDataStructured, testDataSummary }. Never fabricates values when absent.
 */
function normalizeStructuredTestData(rawTestData, steps = []) {
    const items = [];
    const seen = new Set();

    const pushItem = (entry) => {
        if (!entry || typeof entry !== 'object') return;
        const name = String(entry.name || entry.field || entry.key || '').trim();
        const rawVal = entry.value !== undefined && entry.value !== null ? String(entry.value) : '';
        const value = sanitizePlaceholderString(rawVal.trim());
        if (!name && !value) return;
        const normName = name || 'Input';
        const dedupeKey = `${normName.toLowerCase()}::${value.toLowerCase()}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        items.push({
            name: normName,
            value,
            dataType: String(entry.dataType || entry.type || 'string').trim().toLowerCase() || 'string',
            classification: ['valid', 'invalid', 'boundary', 'empty', 'reference', 'sample'].includes(String(entry.classification || '').toLowerCase())
                ? String(entry.classification).toLowerCase()
                : classifyTestDataValue(normName, value)
        });
    };

    if (Array.isArray(rawTestData)) {
        rawTestData.forEach(item => {
            if (typeof item === 'string') {
                const colonIdx = item.indexOf(':');
                if (colonIdx > 0) {
                    pushItem({ name: item.slice(0, colonIdx), value: item.slice(colonIdx + 1) });
                } else {
                    pushItem({ name: 'Input', value: item });
                }
            } else {
                pushItem(item);
            }
        });
    } else if (typeof rawTestData === 'string' && rawTestData.trim()) {
        const cleaned = sanitizePlaceholderString(rawTestData.trim());
        cleaned.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).forEach(part => {
            const colonIdx = part.indexOf(':');
            if (colonIdx > 0) {
                pushItem({ name: part.slice(0, colonIdx), value: part.slice(colonIdx + 1) });
            } else {
                pushItem({ name: part.replace(/[<>]/g, '').replace(/_/g, ' '), value: part });
            }
        });
    }

    // Incorporate explicit step-level data references when present
    if (Array.isArray(steps)) {
        for (const st of steps) {
            const ref = sanitizePlaceholderString(String(st?.testDataReference || st?.data || st?.testData || '').trim());
            if (ref && ref !== '<ui_action>') {
                pushItem({ name: ref.replace(/[<>]/g, '').replace(/_/g, ' ') || 'Step Input', value: ref });
            }
        }
    }

    const summary = items.length > 0
        ? items.map(it => (it.name && it.name.toLowerCase() !== it.value.replace(/[<>]/g, '').replace(/_/g, ' ').toLowerCase()
            ? `${it.name}: ${it.value}`
            : it.value)).join(', ')
        : (typeof rawTestData === 'string' ? sanitizePlaceholderString(rawTestData.trim()) : '');

    return { testDataStructured: items, testDataSummary: summary };
}

function normalizeRequirementReferences(resolvedReqIds = [], activeRequirements = [], tc = {}) {
    const reqByKey = new Map((activeRequirements || []).map(r => [r.key, r]));
    const explicitRefs = Array.isArray(tc.requirementReferences) ? tc.requirementReferences
        : (Array.isArray(tc.requirement_references) ? tc.requirement_references : []);
    const explicitById = new Map(explicitRefs.filter(r => r && r.requirementId).map(r => [String(r.requirementId), r]));

    if (!Array.isArray(resolvedReqIds) || resolvedReqIds.length === 0) {
        return [{
            requirementId: 'Unlinked',
            requirementTitle: 'Unlinked',
            acceptanceCriterionRef: tc.acceptanceCriterionRef || '',
            sourceDocumentId: tc.sourceDocumentId || null,
            sourceLocation: tc.sourceLocation || '',
            traceabilityStatus: 'Unlinked'
        }];
    }

    return resolvedReqIds.map(reqKey => {
        const reqObj = reqByKey.get(reqKey);
        const explicit = explicitById.get(reqKey);
        return {
            requirementId: reqKey,
            requirementTitle: reqObj?.title || explicit?.requirementTitle || reqKey,
            acceptanceCriterionRef: explicit?.acceptanceCriterionRef || (reqObj?.isAcceptanceCriterion ? reqKey : ''),
            sourceDocumentId: explicit?.sourceDocumentId || reqObj?.sourceDocumentId || null,
            sourceLocation: explicit?.sourceLocation || reqObj?.sourceLocation || reqObj?.source_quote || '',
            traceabilityStatus: 'Linked'
        };
    });
}

function requiresExplicitTestData(tc = {}) {
    const blob = `${tc.title || ''} ${tc.description || ''} ${(tc.steps || []).map(s => s.action || '').join(' ')}`.toLowerCase();
    return /\b(enter|type|input|email|password|username|form|payload|json|api|request|boundary|search|filter|quantity|price|card|token|parameter|submit|field)\b/.test(blob);
}

/**
 * Server-side completeness validator per QA standards.
 * Identifies missing mandatory fields without fabricating defaults.
 */
function validateGeneratedCaseCompleteness(tc = {}) {
    const missingFields = [];
    const indicators = [];

    const idVal = String(tc.id || tc.key || tc.testCaseId || '').trim();
    const titleVal = String(tc.title || '').trim();
    if (!idVal || !titleVal || titleVal.length < 5) {
        missingFields.push('missing_title_or_id');
    }

    const preList = Array.isArray(tc.preconditions)
        ? tc.preconditions.map(p => String(p || '').trim()).filter(p => p && !VAGUE_PRECONDITION_REGEX.test(p))
        : (typeof tc.preconditions === 'string' && tc.preconditions.trim() && !VAGUE_PRECONDITION_REGEX.test(tc.preconditions.trim())
            ? [tc.preconditions.trim()]
            : []);
    if (preList.length === 0) {
        missingFields.push('missing_preconditions');
        indicators.push('Missing Preconditions');
    }

    const stepsList = Array.isArray(tc.steps) ? tc.steps : [];
    const validActionSteps = stepsList.filter(s => s && String(s.action || '').trim().length > 0);
    if (validActionSteps.length === 0) {
        missingFields.push('missing_steps');
    } else if (validActionSteps.some(s => {
        const stExp = String(s.expected || s.expectedResult || '').trim();
        return !stExp || VAGUE_EXPECTED_RESULT_REGEX.test(stExp);
    })) {
        missingFields.push('missing_step_expected');
    }

    const overallExp = String(tc.expectedResult || tc.overallExpectedResult || tc.expected || '').trim();
    if (!overallExp || VAGUE_EXPECTED_RESULT_REGEX.test(overallExp)) {
        missingFields.push('missing_expected_result');
    }

    const structuredData = Array.isArray(tc.testDataStructured) ? tc.testDataStructured : (Array.isArray(tc.test_data) ? tc.test_data : []);
    const summaryData = typeof tc.testData === 'string' ? tc.testData.trim() : '';
    const hasStepData = validActionSteps.some(s => {
        const d = String(s.testDataReference || s.data || '').trim();
        return Boolean(d && d !== '<ui_action>');
    });
    if (structuredData.length === 0 && !summaryData && !hasStepData && requiresExplicitTestData(tc)) {
        missingFields.push('missing_test_data');
        indicators.push('Missing Test Data');
    }

    const reqIds = Array.isArray(tc.requirement_ids) ? tc.requirement_ids.filter(id => id && id !== 'Unlinked') : [];
    const reqRefs = Array.isArray(tc.requirementReferences) ? tc.requirementReferences : [];
    const hasLinkedRef = reqIds.length > 0 || reqRefs.some(r => r && r.requirementId && r.requirementId !== 'Unlinked' && r.traceabilityStatus !== 'Unlinked');
    if (!hasLinkedRef) {
        missingFields.push('unlinked_requirement');
        indicators.push('Unlinked Requirement');
    }

    const completenessStatus = missingFields.length === 0 ? 'Complete' : 'Needs Review';
    if (completenessStatus === 'Complete') {
        indicators.unshift('Complete');
    } else {
        indicators.unshift('Needs Review');
    }

    return {
        completenessStatus,
        missingFields,
        indicators: [...new Set(indicators)]
    };
}

/**
 * Ensures every step carries ordered stepNumber, action, expectedResult, and placeholder-only data/testDataReference.
 * Never fabricates missing step expected outcomes on incomplete structured steps.
 */
function normalizeAndValidateSteps(tc) {
    const rawSteps = Array.isArray(tc.steps) ? tc.steps : [];
    const fallbackData = typeof tc.testData === 'string' ? sanitizePlaceholderString(tc.testData) : '';

    return rawSteps.map((step, idx) => {
        const stepNumber = Number(step?.stepNumber || step?.step || idx + 1) || (idx + 1);
        if (typeof step === 'string') {
            const cleanAction = sanitizePlaceholderString(step.trim());
            const dataToken = inferStepDataPlaceholder(cleanAction, fallbackData);
            return {
                stepNumber,
                action: cleanAction,
                expected: '',
                expectedResult: '',
                data: dataToken,
                testDataReference: dataToken
            };
        }
        const action = sanitizePlaceholderString(String(step?.action || step?.step || '').trim());
        const rawExpected = String(step?.expectedResult ?? step?.expected ?? step?.result ?? '').trim();
        const expected = rawExpected ? sanitizePlaceholderString(rawExpected) : '';
        const rawRef = sanitizePlaceholderString(String(step?.testDataReference || step?.testData || step?.data || '').trim());
        const data = rawRef && /<[a-z0-9_]+>/i.test(rawRef)
            ? rawRef
            : (rawRef || inferStepDataPlaceholder(action, fallbackData));
        return {
            stepNumber,
            action,
            expected,
            expectedResult: expected,
            data,
            testDataReference: String(step?.testDataReference || rawRef || data || '').trim()
        };
    }).filter(s => s.action.length > 0).map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
}

/**
 * Enforces complete 6-element QA case contract without fabricating missing data:
 * - Canonical type & ID prefix
 * - Canonical requirementId / requirement_ids (REQ_<SUITE>_<NNN>) or explicit 'Unlinked'
 * - Preconditions (filters vague noise; leaves empty if incomplete rather than inventing)
 * - Ordered steps[] ({ stepNumber, action, expected, expectedResult, data, testDataReference })
 * - Structured testData[] ({ name, value, dataType, classification })
 * - Rationale <= 300 chars
 * - Deterministic priority & severity
 * - Strict completenessStatus ('Complete' | 'Needs Review') & missingFields[]
 */
function enforceTestCaseContract(tc, {
    suiteSlug = 'SUITE',
    index = 1,
    activeRequirements = [],
    legacyKeyMap = new Map(),
    confirmedText = '',
    acceptedAssumptions = [],
    allowUnlinked = false
} = {}) {
    const canonicalType = normalizeCanonicalTestType(tc);
    const prefix = CANONICAL_PREFIX_MAP[canonicalType] || 'TC_FUNC';
    const rawId = String(tc.id || tc.testCaseId || '').trim();
    const id = rawId && rawId.startsWith(prefix)
        ? rawId
        : `${prefix}_${String(index).padStart(3, '0')}`;

    const reqKeys = new Set(activeRequirements.map(r => r.key));
    const resolveReqKey = (candidate) => {
        const raw = String(candidate || '').trim();
        if (!raw || raw.toLowerCase() === 'unlinked') return null;
        if (reqKeys.has(raw)) return raw;
        if (legacyKeyMap.has(raw)) return legacyKeyMap.get(raw);
        const normalized = normalizeRequirementKey(raw, suiteSlug, 1);
        if (reqKeys.has(normalized)) return normalized;
        return null;
    };

    const rawReqRefs = [
        ...(Array.isArray(tc.requirement_ids) ? tc.requirement_ids : []),
        ...(Array.isArray(tc.requirementIds) ? tc.requirementIds : []),
        ...(Array.isArray(tc.requirementReferences) ? tc.requirementReferences.map(r => r?.requirementId) : []),
        tc.requirementId,
        tc.reqId,
        tc.requirementRef
    ].filter(Boolean);

    const explicitlyUnlinked = String(tc.requirementId || '').trim().toLowerCase() === 'unlinked';
    let resolvedReqIds = explicitlyUnlinked ? [] : [...new Set(rawReqRefs.map(resolveReqKey).filter(Boolean))];

    // Semantic match ONLY when activeRequirements exist and case wasn't explicitly marked Unlinked
    if (resolvedReqIds.length === 0 && !explicitlyUnlinked && !allowUnlinked && activeRequirements.length > 0) {
        const tcText = `${tc.title || ''} ${tc.testScenario || ''} ${tc.expectedResult || ''}`.toLowerCase();
        let bestReq = activeRequirements[0];
        let bestScore = -1;
        for (const r of activeRequirements) {
            const words = `${r.title} ${r.description}`.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4);
            const score = words.filter(w => tcText.includes(w)).length;
            if (score > bestScore) {
                bestScore = score;
                bestReq = r;
            }
        }
        if (bestReq && bestScore > 0) {
            resolvedReqIds = [bestReq.key];
        } else if (activeRequirements.length === 1) {
            resolvedReqIds = [activeRequirements[0].key];
        }
    }

    const primaryReqKey = resolvedReqIds[0] || 'Unlinked';
    const linkedReqObjs = activeRequirements.filter(r => resolvedReqIds.includes(r.key));
    const requirementReferences = normalizeRequirementReferences(resolvedReqIds, activeRequirements, tc);

    const { priority, severity } = derivePriorityAndSeverity({ ...tc, canonicalType }, linkedReqObjs);

    let steps = normalizeAndValidateSteps(tc);
    const { testDataStructured, testDataSummary } = normalizeStructuredTestData(tc.testData ?? tc.test_data, steps);

    const rawPreconditions = Array.isArray(tc.preconditions)
        ? tc.preconditions
        : (tc.preconditions ? String(tc.preconditions).split(/\n+/) : []);
    const preconditions = rawPreconditions
        .map(p => sanitizePlaceholderString(String(p || '').trim()))
        .filter(p => p.length > 0 && !VAGUE_PRECONDITION_REGEX.test(p));

    const rawExpected = String(tc.overallExpectedResult || tc.expectedResult || tc.expected || '').trim();
    let expectedResult = rawExpected ? sanitizePlaceholderString(rawExpected) : '';

    // Repair hedged outcomes only when a non-empty outcome exists; never fabricate one from nothing
    if (expectedResult && !validateExpectedOutcome(expectedResult).valid) {
        expectedResult = repairHedgedOutcome(expectedResult);
    }
    steps = steps.map(st => {
        const stExp = st.expected && !validateExpectedOutcome(st.expected).valid
            ? repairHedgedOutcome(st.expected)
            : st.expected;
        return {
            ...st,
            expected: stExp,
            expectedResult: stExp
        };
    });

    const primaryReqObj = linkedReqObjs[0] || activeRequirements.find(r => r.key === primaryReqKey) || null;
    const rawRationale = String(tc.rationale || tc.reason || '').trim();
    const rationaleValid = validateRationale(rawRationale, [primaryReqKey, ...resolvedReqIds]).valid;
    const rationaleBase = rationaleValid ? rawRationale : buildSpecificRationale(tc, primaryReqObj);
    const rationale = rationaleBase.length > 300 ? `${rationaleBase.slice(0, 297)}...` : rationaleBase;
    const testingMethod = normalizeTestingMethod(tc, canonicalType);
    const description = String(tc.description || tc.testDescription || '').trim();

    const baseContracted = {
        ...tc,
        id,
        key: id,
        title: String(tc.title || tc.testScenario || `Test Case ${id}`).trim().slice(0, 140),
        description,
        type: CANONICAL_TYPE_DISPLAY[canonicalType] || 'Functional',
        canonicalType,
        priority,
        severity,
        testingMethod,
        testing_method: testingMethod,
        preconditions,
        testData: testDataSummary,
        testDataStructured,
        test_data: testDataStructured,
        steps,
        expectedResult,
        overallExpectedResult: expectedResult,
        expected: expectedResult,
        requirementId: primaryReqKey,
        requirementIds: resolvedReqIds,
        requirement_ids: resolvedReqIds,
        requirementReferences,
        requirement_references: requirementReferences,
        rationale,
        approval_status: 'pending',
        is_approved: false,
        approved_at: null,
        approved_by: null,
        version: 1
    };

    const cleaned = validateAndCleanThresholdsAndSpecifics(baseContracted, confirmedText, acceptedAssumptions);
    const completeness = validateGeneratedCaseCompleteness(cleaned);

    return {
        ...cleaned,
        completenessStatus: completeness.completenessStatus,
        completeness_status: completeness.completenessStatus,
        missingFields: completeness.missingFields,
        missing_fields: completeness.missingFields,
        completenessIndicators: completeness.indicators
    };
}

/**
 * Evaluates deterministic coverage across all active requirements & acceptance criteria,
 * plus depth compliance against backend/config/depth.js.
 */
function evaluateCoverageAndDepth({ cases = [], activeRequirements = [], detailLevel = 'medium' }) {
    const depthConfig = resolveDepthConfig(detailLevel);
    const casesByReq = new Map();

    activeRequirements.forEach(r => casesByReq.set(r.key, []));

    for (const tc of cases) {
        const refs = Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
            ? tc.requirement_ids
            : (tc.requirementId ? [tc.requirementId] : []);
        for (const rKey of refs) {
            if (casesByReq.has(rKey)) {
                casesByReq.get(rKey).push(tc.id);
            }
        }
    }

    const uncovered = [];
    const uncoveredCriteria = [];
    let linkedRequirements = 0;

    for (const req of activeRequirements) {
        const linkedIds = casesByReq.get(req.key) || [];
        if (linkedIds.length > 0) {
            linkedRequirements++;
        } else {
            const entry = {
                id: req.id || req.key,
                key: req.key,
                title: req.title,
                source: req.source,
                source_quote: req.source_quote || '',
                isAcceptanceCriterion: Boolean(req.isAcceptanceCriterion)
            };
            uncovered.push(entry);
            if (req.isAcceptanceCriterion) {
                uncoveredCriteria.push(entry);
            }
        }
    }

    const totalRequirements = activeRequirements.length;
    const linkedPct = totalRequirements > 0 ? Math.round((linkedRequirements / totalRequirements) * 100) : 0;

    const produced = cases.length;
    let depthStatus = 'within_range';
    let depthReason = `Produced ${produced} cases within ${depthConfig.label} target range (${depthConfig.minCases}-${depthConfig.maxCases}).`;
    if (produced < depthConfig.minCases) {
        depthStatus = 'below_minimum';
        depthReason = `Produced ${produced} cases, below ${depthConfig.label} minimum of ${depthConfig.minCases} (bounded by available distinct requirement scenarios or repair cap).`;
    } else if (produced > depthConfig.maxCases) {
        depthStatus = 'above_maximum';
        depthReason = `Produced ${produced} cases, above ${depthConfig.label} maximum of ${depthConfig.maxCases} to ensure complete requirement and criteria coverage.`;
    }

    return {
        coverageReport: {
            totalRequirements,
            linkedRequirements,
            uncoveredCount: uncovered.length,
            linkedPct,
            uncovered,
            uncoveredCriteria
        },
        depthReport: {
            tier: depthConfig.id,
            detailLevel: depthConfig.detailLevel,
            requestedMin: depthConfig.minCases,
            requestedMax: depthConfig.maxCases,
            target: depthConfig.targetCases,
            produced,
            withinRange: depthStatus === 'within_range',
            status: depthStatus,
            reason: depthReason
        }
    };
}

module.exports = {
    CANONICAL_TYPE_DISPLAY,
    CANONICAL_PREFIX_MAP,
    deriveSuiteSlug,
    formatRequirementKey,
    normalizeRequirementKey,
    normalizeSelectedTypes,
    filterCasesBySelectedTypes,
    parseAcceptanceCriteriaList,
    splitRequirementClauses,
    evaluateInputSpecificity,
    verifySourceQuoteInInput,
    compileRequirementsAndCriteria,
    extractStructuredAssumptions,
    validateRationale,
    buildSpecificRationale,
    validateExpectedOutcome,
    repairHedgedOutcome,
    validateAndCleanThresholdsAndSpecifics,
    derivePriorityAndSeverity,
    hasRealisticCredentials,
    sanitizePlaceholderString,
    normalizeTestingMethod,
    normalizeStructuredTestData,
    normalizeRequirementReferences,
    validateGeneratedCaseCompleteness,
    normalizeAndValidateSteps,
    enforceTestCaseContract,
    evaluateCoverageAndDepth
};
