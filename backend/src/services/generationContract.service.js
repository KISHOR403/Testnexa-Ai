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
const { normalizeCanonicalTestType } = require('./riskScoring');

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
 * Splits main requirement text into distinct factual clauses when AI did not return granular extracted reqs.
 */
function splitRequirementClauses(requirementText = '') {
    if (!requirementText || typeof requirementText !== 'string') return [];
    const rawClauses = requirementText
        .split(/(?:\r?\n)+|(?<=[.;])\s+/)
        .map(s => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
        .filter(s => s.length >= 10);

    const seen = new Set();
    return rawClauses.filter(c => {
        const k = c.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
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
 * Deterministic priority & severity rules (documented in docs/GENERATION.md):
 * - Security, data-loss, auth, verification gating -> High / Critical or Major
 * - Boundary & negative -> Medium-High (High if auth/security/criterion-critical, else Medium) / Major or Minor
 * - Core happy-path functional -> High / Major (or Medium if secondary)
 * - Cosmetic / layout / minor UI polish / trivial -> Low / Minor or Trivial
 */
function derivePriorityAndSeverity(tc, linkedReqs = []) {
    const canonicalType = normalizeCanonicalTestType(tc);
    const text = [
        tc.title || '',
        tc.testScenario || '',
        tc.scenario || '',
        tc.expectedResult || '',
        tc.rationale || ''
    ].join(' ').toLowerCase();

    const isCosmetic = /\b(cosmetic|ui\s*label|font|color|spacing|alignment|tooltip|hover\s*style|placeholder\s*text|typo|icon\s*alignment|footer\s*link|visual\s*polish)\b/i.test(text);
    const isSecurityOrDataLoss = canonicalType === 'security' || /\b(security|sql\s*injection|xss|csrf|bypass|unauthoriz|privilege|tamper|data\s*loss|corrupt|leak|breach|token\s*theft|brute\s*force|rate\s*limit)\b/i.test(text);
    const isAuthOrAccessGate = /\b(auth|login|password|token|verif|unverified|session|duplicate\s*email|expired\s*link|redirect\s*after\s*verification|block|lockout|mfa|2fa|payment|checkout)\b/i.test(text);
    const hasHighReq = linkedReqs.some(r => String(r?.priority || '').toLowerCase() === 'high');

    if (isCosmetic) {
        return {
            priority: 'Low',
            severity: /\b(typo|color|spacing|icon|cosmetic|trivial)\b/i.test(text) ? 'Trivial' : 'Minor'
        };
    }

    if (isSecurityOrDataLoss) {
        const isCrit = /\b(injection|xss|csrf|bypass|unauthoriz|privilege|tamper|data\s*loss|corrupt|leak|breach|token)\b/i.test(text) || canonicalType === 'security';
        return {
            priority: 'High',
            severity: isCrit ? 'Critical' : 'Major'
        };
    }

    if (isAuthOrAccessGate && (canonicalType === 'functional' || canonicalType === 'negative' || canonicalType === 'api')) {
        const isCrit = /\b(unverified|bypass|block|token|expired|lockout|duplicate|payment)\b/i.test(text);
        return {
            priority: 'High',
            severity: isCrit && canonicalType !== 'functional' ? 'Critical' : 'Major'
        };
    }

    if (canonicalType === 'edge') {
        const isLowBoundary = /\b(whitespace|trim|leading|trailing|unicode|emoji|case\s*insensitive|max\s*length|255|double\s*click|rapid)\b/i.test(text);
        if (isLowBoundary && !hasHighReq) {
            return { priority: 'Low', severity: 'Minor' };
        }
        return {
            priority: hasHighReq && isAuthOrAccessGate ? 'High' : 'Medium',
            severity: 'Minor'
        };
    }

    if (canonicalType === 'negative') {
        return {
            priority: hasHighReq || isAuthOrAccessGate ? 'High' : 'Medium',
            severity: 'Major'
        };
    }

    if (canonicalType === 'non_functional') {
        return {
            priority: 'Medium',
            severity: /\b(crash|timeout|outage)\b/i.test(text) ? 'Major' : 'Minor'
        };
    }

    if (canonicalType === 'api') {
        return {
            priority: hasHighReq || isAuthOrAccessGate ? 'High' : 'Medium',
            severity: 'Major'
        };
    }

    // Functional
    if (hasHighReq) {
        return { priority: 'High', severity: 'Major' };
    }
    return { priority: 'Medium', severity: 'Major' };
}

/**
 * Credential & realistic-data validator.
 * Rejects realistic emails, passwords, JWTs, API keys, and credit cards; enforces <placeholder> tokens.
 */
const REALISTIC_CREDENTIAL_PATTERNS = [
    { name: 'realistic_email', regex: /\b[a-zA-Z0-9._%+-]+@(?:gmail|yahoo|outlook|hotmail|example|test|mail|corp|company)\.(?:com|org|net|io)\b/i },
    { name: 'realistic_password', regex: /\b(?:SecurePass123!?|ValidPass123!?|WrongPass999!?|InvalidPass123!?|Password123!?|Admin@123|P@ssw0rd|Pass1234?)\b/i },
    { name: 'hardcoded_password_literal', regex: /password\s*[:=]\s*['"](?!<[a-z0-9_]+>)[^'"]{4,}['"]/i },
    { name: 'jwt_token', regex: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/ },
    { name: 'credit_card_pan', regex: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/ },
    { name: 'api_key', regex: /\b(?:sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{25,})\b/ }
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
function normalizeAndValidateSteps(tc) {
    const rawSteps = Array.isArray(tc.steps) ? tc.steps : [];
    const fallbackData = sanitizePlaceholderString(String(tc.testData || ''));

    return rawSteps.map((step) => {
        if (typeof step === 'string') {
            const cleanAction = sanitizePlaceholderString(step.trim());
            return {
                action: cleanAction,
                expected: sanitizePlaceholderString(tc.expectedResult || 'Expected behavior observed'),
                data: inferStepDataPlaceholder(cleanAction, fallbackData)
            };
        }
        const action = sanitizePlaceholderString(String(step?.action || step?.step || '').trim());
        const expected = sanitizePlaceholderString(String(step?.expected || step?.result || '').trim());
        const rawData = sanitizePlaceholderString(String(step?.data || '').trim());
        const data = rawData && /<[a-z0-9_]+>/i.test(rawData)
            ? rawData
            : inferStepDataPlaceholder(action, rawData || fallbackData);
        return { action, expected, data };
    }).filter(s => s.action.length > 0);
}

/**
 * Enforces complete case contract:
 * - Canonical type & ID prefix
 * - Canonical requirementId / requirement_ids (REQ_<SUITE>_<NNN>)
 * - Rationale <= 300 chars
 * - Deterministic priority & severity
 * - Placeholder-only step test data
 */
function enforceTestCaseContract(tc, {
    suiteSlug = 'SUITE',
    index = 1,
    activeRequirements = [],
    legacyKeyMap = new Map()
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
        if (!raw) return null;
        if (reqKeys.has(raw)) return raw;
        if (legacyKeyMap.has(raw)) return legacyKeyMap.get(raw);
        const normalized = normalizeRequirementKey(raw, suiteSlug, 1);
        if (reqKeys.has(normalized)) return normalized;
        return null;
    };

    const rawReqRefs = [
        ...(Array.isArray(tc.requirement_ids) ? tc.requirement_ids : []),
        ...(Array.isArray(tc.requirementIds) ? tc.requirementIds : []),
        tc.requirementId,
        tc.reqId,
        tc.requirementRef
    ].filter(Boolean);

    let resolvedReqIds = [...new Set(rawReqRefs.map(resolveReqKey).filter(Boolean))];

    // Semantic match if AI omitted or mismatched requirementId
    if (resolvedReqIds.length === 0 && activeRequirements.length > 0) {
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
        } else {
            resolvedReqIds = [activeRequirements[0].key];
        }
    }

    const primaryReqKey = resolvedReqIds[0] || formatRequirementKey(suiteSlug, 1);
    const linkedReqObjs = activeRequirements.filter(r => resolvedReqIds.includes(r.key));

    const { priority, severity } = derivePriorityAndSeverity({ ...tc, canonicalType }, linkedReqObjs);

    const steps = normalizeAndValidateSteps(tc);
    const testData = sanitizePlaceholderString(
        String(tc.testData || steps.map(s => s.data).filter(Boolean).join(', ') || '<valid_input>')
    );
    const preconditions = Array.isArray(tc.preconditions)
        ? tc.preconditions.map(p => sanitizePlaceholderString(String(p)))
        : (tc.preconditions ? [sanitizePlaceholderString(String(tc.preconditions))] : []);
    const expectedResult = sanitizePlaceholderString(String(tc.expectedResult || tc.expected || 'System satisfies expected requirement behavior.'));

    const rawRationale = String(tc.rationale || tc.reason || '').trim();
    const rationaleBase = rawRationale || `Verifies ${primaryReqKey} (${CANONICAL_TYPE_DISPLAY[canonicalType]}): ${String(tc.title || id).trim()}`;
    const rationale = rationaleBase.length > 300 ? `${rationaleBase.slice(0, 297)}...` : rationaleBase;

    return {
        ...tc,
        id,
        key: id,
        title: String(tc.title || tc.testScenario || `Test Case ${id}`).trim().slice(0, 140),
        type: CANONICAL_TYPE_DISPLAY[canonicalType] || 'Functional',
        canonicalType,
        priority,
        severity,
        preconditions,
        testData,
        steps,
        expectedResult,
        expected: expectedResult,
        requirementId: primaryReqKey,
        requirementIds: resolvedReqIds,
        requirement_ids: resolvedReqIds,
        rationale,
        approval_status: 'pending',
        is_approved: false,
        approved_at: null,
        approved_by: null,
        version: 1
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
    verifySourceQuoteInInput,
    compileRequirementsAndCriteria,
    derivePriorityAndSeverity,
    hasRealisticCredentials,
    sanitizePlaceholderString,
    normalizeAndValidateSteps,
    enforceTestCaseContract,
    evaluateCoverageAndDepth
};
