/**
 * Two-Step Generation Orchestrator
 * Implements accuracy-focused test generation with requirement understanding phase
 * followed by controlled test case generation
 */

const { callAI } = require('./ai.service');
const ambiguityAnalyzer = require('./ambiguity.service');
const assumptionValidator = require('./assumption.service');
const domainDetector = require('./domain.service');
const priorityEngine = require('./priority.service');
const confidenceScorer = require('./confidence.service');
const personaPromptAdapter = require('./persona-prompt.service');
const personaMetadataEnhancer = require('./persona-metadata.service');
const personaMessagingAdapter = require('./persona-messaging.service');
const personaSafetyValidator = require('./persona-safety.service');
const { validateAndRepairTestCase } = require('../utils/testCaseManagement.validation');
const { resolveDepthConfig, CANONICAL_TEST_TYPES } = require('../../config/depth');
const {
    deriveSuiteSlug,
    normalizeSelectedTypes,
    filterCasesBySelectedTypes,
    compileRequirementsAndCriteria,
    extractStructuredAssumptions,
    validateRationale,
    validateExpectedOutcome,
    enforceTestCaseContract,
    evaluateCoverageAndDepth
} = require('./generationContract.service');
const logger = require('../utils/logger');

class TwoStepOrchestrator {
    /**
     * Main orchestration method for test case generation
     * @param {string} requirement - User requirement text
     * @param {Object} config - Generation configuration
     * @returns {Object} Complete test suite with metadata
     */
    async generateTestCases(requirement, config = {}) {
        const emitStage = async (stage, counts = {}) => {
            if (typeof config.onStage === 'function') {
                await config.onStage({
                    stage,
                    timestamp: new Date().toISOString(),
                    counts
                });
            }
        };

        const checkAborted = () => {
            if (config.signal?.aborted) {
                const err = new Error(config.signal.reason?.message || 'Generation aborted');
                err.name = 'AbortError';
                err.statusCode = 499;
                throw err;
            }
        };

        try {
            checkAborted();
            const persona = config.userPersona || 'default';
            const depthConfig = resolveDepthConfig(config.detailLevel || config.depth || 'medium');
            const allowedTypes = normalizeSelectedTypes(config.selectedCategories, config.testFocus || 'mixed');
            const suiteSlug = deriveSuiteSlug(config.title || requirement.split(/[.!?\n]/)[0], 'SUITE');

            const clarificationEntries = (config.clarificationAnswers && typeof config.clarificationAnswers === 'object')
                ? Object.entries(config.clarificationAnswers)
                    .filter(([, ans]) => String(ans || '').trim().length > 0)
                    .map(([q, ans]) => `${q}: ${String(ans).trim()}`)
                : [];
            const effectiveAdditionalContext = [
                config.additionalContext ? String(config.additionalContext).trim() : '',
                clarificationEntries.length > 0 ? `Confirmed Clarifications:\n${clarificationEntries.join('\n')}` : ''
            ].filter(Boolean).join('\n\n');

            // Resolve only explicitly accepted assumptions
            const candidateAssumptions = Array.isArray(config.assumptions) && config.assumptions.length > 0
                ? config.assumptions
                : extractStructuredAssumptions({
                    requirement,
                    acceptanceCriteria: config.acceptanceCriteria || '',
                    additionalContext: effectiveAdditionalContext
                });
            const acceptedAssumptionIdSet = new Set(Array.isArray(config.acceptedAssumptionIds) ? config.acceptedAssumptionIds.map(String) : []);
            const acceptedAssumptions = candidateAssumptions.filter(a => acceptedAssumptionIdSet.has(String(a.id)));

            const fullRequirementText = [
                requirement.trim(),
                config.acceptanceCriteria ? `\n\nAcceptance Criteria:\n${String(config.acceptanceCriteria).trim()}` : '',
                effectiveAdditionalContext ? `\n\nAdditional Context:\n${effectiveAdditionalContext}` : '',
                acceptedAssumptions.length > 0
                    ? `\n\nAccepted Assumptions (ONLY use these):\n${acceptedAssumptions.map(a => `- [${a.id}] ${a.text}`).join('\n')}`
                    : ''
            ].join('');

            // Preliminary requirement + criteria compilation for analyzing stage telemetry
            const preCompiled = compileRequirementsAndCriteria({
                requirement,
                acceptanceCriteria: config.acceptanceCriteria || '',
                additionalContext: effectiveAdditionalContext,
                aiRequirements: config.analyzedRequirements || [],
                suiteSlug,
                acceptedInferredIds: config.acceptedInferredIds || []
            });

            await emitStage('analyzing', {
                requirements: preCompiled.activeRequirements.length,
                criteria: preCompiled.activeRequirements.filter(r => r.isAcceptanceCriterion).length,
                selectedTypes: allowedTypes.length
            });

            logger.info('Starting generation pipeline', {
                persona,
                depth: depthConfig.id,
                selectedTypesCount: allowedTypes.length
            });

            await emitStage('scenarios', {
                requestedMin: depthConfig.minCases,
                requestedMax: depthConfig.maxCases,
                target: depthConfig.targetCases
            });

            const combinedPrompt = this.buildCombinedPrompt(fullRequirementText, {
                ...config,
                detailLevel: depthConfig.detailLevel,
                depthConfig,
                allowedTypes,
                suiteSlug,
                precompiledRequirements: preCompiled.activeRequirements,
                acceptedAssumptions
            });

            const adaptedPrompt = personaPromptAdapter.adaptPrompt(combinedPrompt, persona);

            let combinedResult;
            try {
                checkAborted();
                const response = await callAI(adaptedPrompt, {
                    temperature: 0.2,
                    maxTokens: 65536,
                    signal: config.signal
                });

                combinedResult = this.parseAIResponse(response);
            } catch (aiError) {
                if (aiError.name === 'AbortError' || config.signal?.aborted) {
                    throw aiError;
                }
                if (aiError.statusCode === 429 || aiError.message.includes('429') || aiError.message.includes('RESOURCE_EXHAUSTED')) {
                    throw aiError;
                }
                logger.warn('AI call failed; generating grounded fallback suite', { statusCode: aiError.statusCode || 500 });
                combinedResult = this.generateFallbackTestCases(requirement, {
                    ...config,
                    allowedTypes,
                    depthConfig,
                    activeRequirements: preCompiled.activeRequirements,
                    suiteSlug
                });
            }

            checkAborted();

            const understanding = {
                feature: combinedResult.feature || config.title || 'Unnamed feature',
                business_rules: combinedResult.business_rules || [],
                rules: combinedResult.business_rules || [],
                inputs: combinedResult.inputs || [],
                outputs: combinedResult.outputs || [],
                risk_areas: combinedResult.risk_areas || [],
                non_functional_signals: combinedResult.non_functional_signals || {},
                ambiguities: combinedResult.ambiguities || [],
                missing_information: combinedResult.missing_information || []
            };

            const validated = this.validateUnderstanding(understanding);
            const ambiguityAnalysis = ambiguityAnalyzer.calculateAmbiguityScore(validated);
            const detectedDomains = domainDetector.detect(validated);
            const enhancedUnderstanding = domainDetector.applyDomainRules(validated, detectedDomains);

            const finalSlug = deriveSuiteSlug(config.title || understanding.feature, suiteSlug);
            const compiledReqs = compileRequirementsAndCriteria({
                requirement,
                acceptanceCriteria: config.acceptanceCriteria || '',
                additionalContext: config.additionalContext || '',
                aiRequirements: [
                    ...(Array.isArray(config.analyzedRequirements) ? config.analyzedRequirements : []),
                    ...(Array.isArray(combinedResult.requirements) ? combinedResult.requirements : [])
                ],
                suiteSlug: finalSlug,
                acceptedInferredIds: config.acceptedInferredIds || []
            });

            const collectPool = (src) => [
                ...(Array.isArray(src.functional) ? src.functional.map(c => ({ ...c, _bucket: 'functional' })) : []),
                ...(Array.isArray(src.negative) ? src.negative.map(c => ({ ...c, _bucket: 'negative' })) : []),
                ...(Array.isArray(src.edge) ? src.edge.map(c => ({ ...c, _bucket: 'edge' })) : []),
                ...(Array.isArray(src.security) ? src.security.map(c => ({ ...c, _bucket: 'security' })) : []),
                ...(Array.isArray(src.apiChecklist) ? src.apiChecklist.map(c => ({ ...c, _bucket: 'api' })) : []),
                ...(Array.isArray(src.api) ? src.api.map(c => ({ ...c, _bucket: 'api' })) : []),
                ...(Array.isArray(src.nonFunctional) ? src.nonFunctional.map(c => ({ ...c, _bucket: 'non_functional' })) : []),
                ...(Array.isArray(src.cases) ? src.cases : []),
                ...(Array.isArray(src.testCases) ? src.testCases : [])
            ];

            let rawPool = collectPool(combinedResult);
            let { kept: filteredPool, droppedCount, droppedByType } = filterCasesBySelectedTypes(rawPool, allowedTypes);

            // Targeted quality rewrite pass if rationales are boilerplate or expected outcomes are hedged
            const needsQualityRewrite = filteredPool.filter((rc) => {
                const ratBad = !validateRationale(rc.rationale || rc.reason || '', [rc.requirementId || rc.reqId]).valid;
                const expBad = !validateExpectedOutcome(rc.expectedResult || rc.expected || '').valid ||
                    (Array.isArray(rc.steps) && rc.steps.some(st => typeof st === 'object' && !validateExpectedOutcome(st.expected || '').valid));
                return ratBad || expBad;
            });
            if (needsQualityRewrite.length > 0 && needsQualityRewrite.length <= filteredPool.length && !config.skipQualityRepair) {
                try {
                    checkAborted();
                    const qPrompt = this.buildQualityRewritePrompt(needsQualityRewrite.slice(0, 16), compiledReqs.activeRequirements);
                    const qRes = await callAI(qPrompt, { temperature: 0.15, maxTokens: 8192, signal: config.signal });
                    const parsedQ = this.parseAIResponse(qRes);
                    const rewrites = Array.isArray(parsedQ?.rewrites) ? parsedQ.rewrites : [];
                    if (rewrites.length > 0) {
                        const rewriteMap = new Map(rewrites.map(rw => [String(rw.id || ''), rw]));
                        filteredPool = filteredPool.map(rc => {
                            const rw = rewriteMap.get(String(rc.id || ''));
                            if (!rw) return rc;
                            return {
                                ...rc,
                                rationale: rw.rationale || rc.rationale,
                                expectedResult: rw.expectedResult || rc.expectedResult,
                                steps: Array.isArray(rw.steps) && rw.steps.length > 0 ? rw.steps : rc.steps
                            };
                        });
                    }
                } catch (qErr) {
                    if (qErr.name === 'AbortError' || config.signal?.aborted) throw qErr;
                    logger.warn('Quality rewrite pass notice', { message: qErr.message });
                }
            }

            await emitStage('edge_cases', {
                rawGenerated: rawPool.length,
                keptAfterTypeFilter: filteredPool.length,
                droppedCount
            });

            // Enforce contract (canonical req IDs, priority/severity, step data placeholders, rationale, expected, thresholds)
            const typeCounters = {};
            const normalizePool = (pool) => {
                const seenIds = new Set();
                const normalized = [];
                for (const rawCase of pool) {
                    const cType = rawCase.canonicalType || 'functional';
                    typeCounters[cType] = (typeCounters[cType] || 0) + 1;
                    const contracted = enforceTestCaseContract(rawCase, {
                        suiteSlug: finalSlug,
                        index: typeCounters[cType],
                        activeRequirements: compiledReqs.activeRequirements,
                        legacyKeyMap: compiledReqs.legacyKeyMap,
                        confirmedText: [requirement, config.acceptanceCriteria, effectiveAdditionalContext].filter(Boolean).join('\n'),
                        acceptedAssumptions
                    });
                    if (!seenIds.has(contracted.id)) {
                        seenIds.add(contracted.id);
                        normalized.push(contracted);
                    }
                }
                return normalized;
            };

            let enforcedCases = normalizePool(filteredPool);
            let evalResult = evaluateCoverageAndDepth({
                cases: enforcedCases,
                activeRequirements: compiledReqs.activeRequirements,
                detailLevel: depthConfig.detailLevel
            });

            await emitStage('mapping', {
                requirements: compiledReqs.activeRequirements.length,
                linked: evalResult.coverageReport.linkedRequirements,
                uncovered: evalResult.coverageReport.uncoveredCount
            });

            // Coverage Guard + Depth Repair (cap 2 passes total)
            let repairPassesUsed = 0;
            let addedByRepair = 0;

            // Pass 1: Coverage repair if any requirements or acceptance criteria are uncovered
            if (evalResult.coverageReport.uncovered.length > 0 && repairPassesUsed < depthConfig.maxRepairPasses) {
                checkAborted();
                repairPassesUsed++;
                try {
                    const repairPrompt = this.buildRepairPrompt({
                        requirement: fullRequirementText,
                        uncoveredRequirements: evalResult.coverageReport.uncovered,
                        allowedTypes,
                        targetAddCount: Math.max(
                            evalResult.coverageReport.uncovered.length,
                            Math.max(0, depthConfig.minCases - enforcedCases.length)
                        ),
                        existingTitles: enforcedCases.map(c => c.title),
                        suiteSlug: finalSlug
                    });
                    const repairRes = await callAI(repairPrompt, {
                        temperature: 0.2,
                        maxTokens: 16384,
                        signal: config.signal
                    });
                    const parsedRepair = this.parseAIResponse(repairRes);
                    const repairedRaw = collectPool(parsedRepair);
                    const repairedFilter = filterCasesBySelectedTypes(repairedRaw, allowedTypes);
                    droppedCount += repairedFilter.droppedCount;
                    for (const [k, v] of Object.entries(repairedFilter.droppedByType)) {
                        droppedByType[k] = (droppedByType[k] || 0) + v;
                    }
                    const existingIds = new Set(enforcedCases.map(c => c.id));
                    for (const rc of repairedFilter.kept) {
                        const cType = rc.canonicalType || 'functional';
                        typeCounters[cType] = (typeCounters[cType] || 0) + 1;
                        const contracted = enforceTestCaseContract(rc, {
                            suiteSlug: finalSlug,
                            index: typeCounters[cType],
                            activeRequirements: compiledReqs.activeRequirements,
                            legacyKeyMap: compiledReqs.legacyKeyMap,
                            confirmedText: [requirement, config.acceptanceCriteria, effectiveAdditionalContext].filter(Boolean).join('\n'),
                            acceptedAssumptions
                        });
                        if (!existingIds.has(contracted.id)) {
                            existingIds.add(contracted.id);
                            enforcedCases.push(contracted);
                            addedByRepair++;
                        }
                    }
                } catch (repairErr) {
                    if (repairErr.name === 'AbortError' || config.signal?.aborted) {
                        throw repairErr;
                    }
                    logger.warn('Coverage repair pass notice', { message: repairErr.message });
                }

                evalResult = evaluateCoverageAndDepth({
                    cases: enforcedCases,
                    activeRequirements: compiledReqs.activeRequirements,
                    detailLevel: depthConfig.detailLevel
                });
            }

            // Pass 2: Depth repair if still below minimum case count
            while (
                enforcedCases.length > 0 &&
                enforcedCases.length < depthConfig.minCases &&
                repairPassesUsed < depthConfig.maxRepairPasses
            ) {
                checkAborted();
                repairPassesUsed++;
                const needed = depthConfig.targetCases - enforcedCases.length;
                try {
                    const depthPrompt = this.buildRepairPrompt({
                        requirement: fullRequirementText,
                        uncoveredRequirements: evalResult.coverageReport.uncovered.length > 0
                            ? evalResult.coverageReport.uncovered
                            : compiledReqs.activeRequirements,
                        allowedTypes,
                        targetAddCount: Math.max(1, needed),
                        existingTitles: enforcedCases.map(c => c.title),
                        suiteSlug: finalSlug
                    });
                    const repairRes = await callAI(depthPrompt, {
                        temperature: 0.3,
                        maxTokens: 16384,
                        signal: config.signal
                    });
                    const parsedRepair = this.parseAIResponse(repairRes);
                    const repairedRaw = collectPool(parsedRepair);
                    const repairedFilter = filterCasesBySelectedTypes(repairedRaw, allowedTypes);
                    droppedCount += repairedFilter.droppedCount;
                    const existingIds = new Set(enforcedCases.map(c => c.id));
                    for (const rc of repairedFilter.kept) {
                        const cType = rc.canonicalType || 'functional';
                        typeCounters[cType] = (typeCounters[cType] || 0) + 1;
                        const contracted = enforceTestCaseContract(rc, {
                            suiteSlug: finalSlug,
                            index: typeCounters[cType],
                            activeRequirements: compiledReqs.activeRequirements,
                            legacyKeyMap: compiledReqs.legacyKeyMap,
                            confirmedText: [requirement, config.acceptanceCriteria, effectiveAdditionalContext].filter(Boolean).join('\n'),
                            acceptedAssumptions
                        });
                        if (!existingIds.has(contracted.id)) {
                            existingIds.add(contracted.id);
                            enforcedCases.push(contracted);
                            addedByRepair++;
                        }
                    }
                } catch (depthErr) {
                    if (depthErr.name === 'AbortError' || config.signal?.aborted) {
                        throw depthErr;
                    }
                    logger.warn('Depth repair pass notice', { message: depthErr.message });
                    break;
                }

                evalResult = evaluateCoverageAndDepth({
                    cases: enforcedCases,
                    activeRequirements: compiledReqs.activeRequirements,
                    detailLevel: depthConfig.detailLevel
                });
            }

            await emitStage('repair', {
                repairPasses: repairPassesUsed,
                added: addedByRepair,
                uncovered: evalResult.coverageReport.uncoveredCount
            });

            // Bucket enforced cases strictly by canonicalType
            const bucketed = {
                assumptions: combinedResult.assumptions || [],
                requirements: compiledReqs.activeRequirements,
                functional: enforcedCases.filter(c => c.canonicalType === 'functional'),
                negative: enforcedCases.filter(c => c.canonicalType === 'negative'),
                edge: enforcedCases.filter(c => c.canonicalType === 'edge'),
                security: enforcedCases.filter(c => c.canonicalType === 'security'),
                apiChecklist: enforcedCases.filter(c => c.canonicalType === 'api'),
                nonFunctional: enforcedCases.filter(c => c.canonicalType === 'non_functional'),
                questions: combinedResult.questions || []
            };

            logger.info('Post-processing and validation', {
                keptCases: enforcedCases.length,
                droppedCount,
                requirementsCount: compiledReqs.activeRequirements.length
            });

            const processed = await this.postProcess(
                bucketed,
                enhancedUnderstanding,
                ambiguityAnalysis,
                detectedDomains,
                { ...config, allowedTypes }
            );

            processed.requirements = compiledReqs.activeRequirements;
            processed.inferredProposals = compiledReqs.inferredProposals;
            processed.acceptedInferredIds = compiledReqs.acceptedInferred.map(r => r.inferredId || r.key);
            processed.structuredAssumptions = acceptedAssumptions;
            processed.acceptedAssumptionIds = acceptedAssumptions.map(a => a.id);
            processed.coverageReport = evalResult.coverageReport;
            processed.depthReport = {
                ...evalResult.depthReport,
                repairPassesRun: repairPassesUsed
            };
            processed.droppedCases = {
                count: droppedCount,
                byType: droppedByType
            };
            processed.selectedTypes = allowedTypes;

            logger.info('Test generation completed successfully', {
                total: processed.metadata.totalTestCases,
                requirements: processed.requirements.length,
                uncovered: processed.coverageReport.uncoveredCount
            });
            return processed;

        } catch (error) {
            logger.error('Error in test generation', { message: error.message, code: error.code });
            throw error;
        }
    }

    /**
     * Build combined prompt for single-pass understanding + test generation
     * @param {string} requirement - Requirement text
     * @param {Object} config - Configuration
     * @returns {string} Combined prompt
     */
    buildCombinedPrompt(requirement, config = {}) {
        const testFocus = (config.testFocus || 'mixed').toLowerCase();
        const depthConfig = config.depthConfig || resolveDepthConfig(config.detailLevel || 'medium');
        const detailLevel = depthConfig.detailLevel;
        const appType = (config.appType || 'web').toLowerCase();
        const allowedTypes = Array.isArray(config.allowedTypes) && config.allowedTypes.length > 0
            ? config.allowedTypes
            : CANONICAL_TEST_TYPES;
        const suiteSlug = config.suiteSlug || 'SUITE';
        const precompiledRequirements = Array.isArray(config.precompiledRequirements) ? config.precompiledRequirements : [];
        const acceptedAssumptions = Array.isArray(config.acceptedAssumptions) ? config.acceptedAssumptions : [];

        const typeToArrayKey = {
            functional: 'functional',
            negative: 'negative',
            edge: 'edge',
            security: 'security',
            api: 'apiChecklist',
            non_functional: 'nonFunctional'
        };

        const allowedArrayKeys = allowedTypes.map(t => typeToArrayKey[t]).filter(Boolean);
        const forbiddenArrayKeys = Object.values(typeToArrayKey).filter(k => !allowedArrayKeys.includes(k));

        const reqListBlock = precompiledRequirements.length > 0
            ? `\nMANDATORY REQUIREMENTS TO COVER (>= 1 test case for EVERY requirement below, using these exact IDs):\n${precompiledRequirements.map(r => `- ${r.key}: ${r.description}`).join('\n')}\n`
            : '';

        const appTypeInstructions = {
            web: 'Focus on UI/UX workflows, client-side state, form validations, and user journeys.',
            mobile: 'Focus on mobile gestures, network connectivity changes, device rotation, and app lifecycle.',
            api: 'Focus on backend API contract validations, headers, status codes, rate limits, and payload schemas.'
        };
        return `You are a Senior QA Architect and SDET with deep industry experience in testing standards (ISTQB, Agile, BDD).
Analyze the following requirement and generate comprehensive, industry-standard test cases in a single pass.

Requirement:
${requirement}
${reqListBlock}
CONTEXT RULES:
Application Type: ${appType} -> ${appTypeInstructions[appType] || appTypeInstructions.web}
Coverage Depth: ${depthConfig.label} -> Generate between ${depthConfig.minCases} and ${depthConfig.maxCases} total test cases (target ${depthConfig.targetCases} cases).
Selected Canonical Test Types (STRICT): ${allowedTypes.join(', ')}
Allowed Output Arrays: ${allowedArrayKeys.join(', ')}
Forbidden Output Arrays (MUST be empty []): ${forbiddenArrayKeys.length > 0 ? forbiddenArrayKeys.join(', ') : 'none'}
Test Focus Category: ${testFocus}

STRICT TEST CASE SCHEMA — Every test case object MUST contain ALL 6 mandatory QA elements:
1. ID & Overview:
- "id": string (e.g. "TC_FUNC_001")
- "title": string (concise actionable title, e.g. "Verify login fails when incorrect password is entered", max 100 chars)
- "description": string (concise scope/objective summary)
- "testScenario": string (high-level functionality being tested)
- "module": string (feature module name)
- "type": string (MUST belong to selected types ONLY: ${allowedTypes.join(', ')})
- "testingMethod": string ("manual", "automated", or "api")
- "priority": string ("High", "Medium-High", "Medium", or "Low" — reflect real risk)
- "severity": string ("Critical", "Major", "Minor", or "Trivial")
2. Preconditions:
- "preconditions": string[] (concrete initial state, e.g. "User has a registered verified account", "User is logged out"; NEVER vague statements like "Application should be working")
3. Test Steps:
- "steps": array of sequential atomic step objects, each with {"stepNumber": number, "action": string, "expectedResult": string, "testDataReference": string}
    - "action": single repeatable tester action
    - "expectedResult": concrete immediate outcome for that step (no hedges like "or" / "if enabled")
    - "testDataReference": exact placeholder or named data key used in this step (e.g. "<valid_email>")
4. Test Data:
- "testData": array of objects {"name": string, "value": string, "dataType": "string|number|boolean|json|object", "classification": "valid|invalid|boundary|empty|sample|reference"} using placeholders/illustrative sample values ONLY — NEVER real credentials or production secrets
5. Overall Expected Result:
- "expectedResult": string (ONE single concrete, measurable final outcome; NEVER vague like "It should work", "The system responds correctly", or "No error should occur"; NEVER use "or", "or similar", "(if enabled)", "approximately", or "etc.")
6. Requirement Traceability & Rationale:
- "requirementId": string (canonical key "REQ_${suiteSlug}_001" matching the requirements list, OR "Unlinked" ONLY if no requirement exists — never invent a requirement ID)
- "rationale": string (<= 300 chars; MUST name the requirement clause and exact failure it catches)
- "assumptionIds": string[] (ONLY IDs from Accepted Assumptions if used, else [])

ABSOLUTE CONSTRAINTS ON FIELD VALUES:
- "id": Prefix MUST strictly match the category: "TC_FUNC_" for Functional, "TC_NEG_" for Negative, "TC_EDGE_" for Edge Case, "TC_SEC_" for Security, "TC_API_" for API, "TC_NF_" for Non-Functional.
- DO NOT generate any test cases in forbidden arrays (${forbiddenArrayKeys.join(', ') || 'none'}). Leave forbidden arrays empty [].
- NEVER write realistic emails, passwords, credit cards, OR invented product SKUs/IDs (e.g. P014, P017, SKU-123). ALWAYS use placeholders: "<product_with_options>", "<product_out_of_stock>", "<valid_email>", "<valid_password>", "<invalid_password>", "<unique_test_user_email>", "<expired_token>", "<mock_credit_card>".
- NEVER invent numeric thresholds (e.g. "500 ms", "5 clicks", "2 seconds", "375 px", stock numbers) unless explicitly stated in the Requirement or Accepted Assumptions; otherwise write the step without a fabricated number and note "threshold not specified".
- Only rely on confirmed requirements${acceptedAssumptions.length > 0 ? ` and these accepted assumptions (${acceptedAssumptions.map(a => `${a.id}: ${a.text}`).join('; ')})` : '; do NOT invent unconfirmed business rules'}.
- Extract requirements into 3-8 atomic testable requirements ONLY from facts explicitly stated in the user's requirement/criteria (with verbatim "source_quote"). Do NOT invent unstated compliance/GDPR rules as extracted facts; mark unstated proposals as "source": "inferred" with "source_quote": "".

Return ONLY valid JSON with this structure:
{
  "feature": "Brief feature name",
  "requirements": [
    {
      "id": "REQ_${suiteSlug}_001",
      "title": "Requirement title",
      "description": "Clear statement of what the requirement entails",
      "source_quote": "Exact verbatim substring from user text (empty string if inferred)",
      "priority": "High|Medium|Low",
      "category": "Functional|Security|API",
      "source": "extracted|inferred"
    }
  ],
  "business_rules": ["Rule 1", "Rule 2"],
  "inputs": [{"name": "field", "type": "string", "constraints": "max 50 chars"}],
  "outputs": [{"name": "response", "type": "object", "structure": "..."}],
  "risk_areas": ["security", "data_integrity"],
  "non_functional_signals": {
    "performance_critical": false,
    "security_sensitive": true,
    "user_facing": true
  },
  "ambiguities": ["What happens if X?"],
  "missing_information": ["Error handling not specified"],
  "assumptions": ["Assumed X as Y because Z"],
  "functional": [],
  "negative": [],
  "edge": [],
  "security": [],
  "apiChecklist": [],
  "nonFunctional": [],
  "questions": ["Clarification question 1?"]
}

CRITICAL RULES:
1. Generate between ${depthConfig.minCases} and ${depthConfig.maxCases} non-duplicate total test cases distributed across ONLY the allowed arrays (${allowedArrayKeys.join(', ')}).
2. Ensure EVERY requirement and acceptance criterion has at least 1 test case with matching "requirementId" (or mark "Unlinked" if none exists).
3. Every step MUST include "stepNumber", "action", "expectedResult", and "testDataReference", and every case MUST include concrete "preconditions", structured "testData[]", explicit "expectedResult", and "testingMethod".
4. Every test case MUST include "rationale" (<= 300 chars).
5. IMPORTANT: Return ONLY valid JSON. START with '{' and END with '}'. DO NOT use markdown code blocks.`;
    }

    buildQualityRewritePrompt(cases = [], activeRequirements = []) {
        const reqMap = Object.fromEntries(activeRequirements.map(r => [r.key, r.description || r.title]));
        const items = cases.map(c => ({
            id: c.id,
            title: c.title,
            requirementId: c.requirementId,
            requirementText: reqMap[c.requirementId] || '',
            rationale: c.rationale || '',
            expectedResult: c.expectedResult || '',
            steps: Array.isArray(c.steps) ? c.steps : []
        }));
        return `Rewrite ONLY the invalid "rationale", "expectedResult", and hedged "steps[].expected" entries below so they satisfy strict QA rules:
1. "rationale" (<= 300 chars): MUST name both the requirement clause and the exact failure the test catches (for example "Catches add-to-cart failing when a required option is not selected."). NEVER write "Verifies REQ_... specification."
2. "expectedResult" and every "steps[].expected": MUST state ONE concrete, observable outcome. NEVER use "or", "or similar", "(if enabled)", "approximately", or "etc.".

Input Cases:
${JSON.stringify(items, null, 2)}

Return ONLY valid JSON:
{
  "rewrites": [
    {
      "id": "TC_...",
      "rationale": "...",
      "expectedResult": "...",
      "steps": [{"action": "...", "expected": "...", "data": "..."}]
    }
  ]
}`;
    }

    buildRepairPrompt({ requirement, uncoveredRequirements = [], allowedTypes = [], targetAddCount = 4, existingTitles = [], suiteSlug = 'SUITE' }) {
        return `You are a Senior QA Architect. Generate ONLY the missing test cases needed to satisfy coverage and depth requirements.

Requirement Context:
${requirement}

Target Requirements / Acceptance Criteria Needing Tests:
${uncoveredRequirements.map(r => `- ${r.key}: ${r.description || r.title}`).join('\n')}

Existing Case Titles (DO NOT duplicate):
${existingTitles.slice(0, 30).map(t => `- ${t}`).join('\n')}

STRICT CONSTRAINTS:
- Generate ${targetAddCount} new, distinct test cases (all 6 mandatory QA elements included).
- Allowed Canonical Types ONLY: ${allowedTypes.join(', ')}. Do NOT output any other type!
- Each case MUST include non-vague "preconditions[]", "testingMethod", structured "testData[]", explicit measurable "expectedResult", and link to one of the target requirement keys via "requirementId" (or "Unlinked" if absent).
- Each step MUST include {"stepNumber", "action", "expectedResult", "testDataReference"} with placeholder-only data (<valid_email>, <valid_password>, <unique_test_user_email>).
- Each case MUST include "rationale" (<= 300 chars).
- Return ONLY valid JSON with arrays matching allowed types ("functional", "negative", "edge", "security", "apiChecklist", "nonFunctional") and no markdown blocks.`;
    }

    /**
     * Phase 1: Understand the requirement (kept as fallback)
     * @param {string} requirement - Requirement text
     * @param {Object} config - Configuration
     * @returns {Object} Structured understanding
     */
    async understandRequirement(requirement, config) {
        const understandingPrompt = this.buildUnderstandingPrompt(requirement);

        const response = await callAI(understandingPrompt, {
            temperature: 0.1,
            maxTokens: 4096
        });

        const understanding = this.parseAIResponse(response);
        return understanding;
    }

    /**
     * Build understanding phase prompt
     * @param {string} requirement - Requirement text
     * @returns {string} Prompt
     */
    buildUnderstandingPrompt(requirement) {
        return `You are a requirements analyst. Extract structured information from the following requirement.

Requirement:
${requirement}

Extract and return ONLY valid JSON with this exact structure:
{
  "feature": "Brief feature name",
  "extracted_requirements": [
    {
      "title": "Short requirement title",
      "description": "Clear factual statement strictly from user text",
      "source_quote": "Exact verbatim substring from the user requirement or criteria",
      "priority": "High|Medium|Low",
      "category": "Functional|Security|API",
      "source": "extracted"
    }
  ],
  "inferred_requirements": [
    {
      "id": "INF_001",
      "title": "Optional proposed requirement NOT explicitly stated (e.g. GDPR consent, rate limit)",
      "description": "Why this might be considered",
      "source_quote": "",
      "priority": "Medium",
      "category": "Compliance|Security",
      "source": "inferred"
    }
  ],
  "business_rules": ["Rule 1", "Rule 2"],
  "inputs": [{"name": "field", "type": "string", "constraints": "max 50 chars"}],
  "outputs": [{"name": "response", "type": "object", "structure": "..."}],
  "risk_areas": ["security", "data_integrity"],
  "non_functional_signals": {
    "performance_critical": true/false,
    "security_sensitive": true/false,
    "user_facing": true/false
  },
  "ambiguities": ["What happens if X?", "Is Y required?"],
  "missing_information": ["Error handling not specified"]
}

Rules:
- Decompose compound requirements into 3 to 8 atomic testable statements whenever the input contains multiple rules or behaviors.
- "extracted_requirements" MUST contain ONLY facts explicitly stated in the requirement text with an exact "source_quote" from the text.
- Any compliance, regulatory (e.g. GDPR), or implicit behavior NOT written by the user MUST go in "inferred_requirements" with "source": "inferred" and "source_quote": "" — NEVER present inferred items as extracted facts.
- If information is unclear, add to "ambiguities"
- If information is missing, add to "missing_information"
- IMPORTANT: Return ONLY valid JSON. START your response with '{' and END with '}'.
- DO NOT use markdown code blocks (like \`\`\`json).
- DO NOT include any preamble, introduction, or concluding text.`;
    }

    /**
     * Phase 2: Generate test cases
     * @param {Object} understanding - Enhanced understanding
     * @param {Object} ambiguityAnalysis - Ambiguity analysis
     * @param {Array} domains - Detected domains
     * @param {Object} config - Configuration
     * @returns {Object} Generated test cases
     */
    async generateTests(understanding, ambiguityAnalysis, domains, config) {
        const basePrompt = this.buildTestnexaerationPrompt(
            understanding,
            ambiguityAnalysis,
            domains,
            config
        );

        // Adapt prompt for persona
        const persona = config.userPersona || 'default';
        const adaptedPrompt = personaPromptAdapter.adaptPrompt(basePrompt, persona);

        const response = await callAI(adaptedPrompt, {
            temperature: 0.3, // Slightly higher for variety
            maxTokens: 8192
        });

        const testCases = this.parseAIResponse(response);

        return testCases;
    }

    /**
     * Build test generation prompt
     * @param {Object} understanding - Understanding
     * @param {Object} ambiguityAnalysis - Ambiguity
     * @param {Array} domains - Domains
     * @param {Object} config - Config
     * @returns {string} Prompt
     */
    buildTestGenerationPrompt(understanding, ambiguityAnalysis, domains, config) {
        const domainContext = domains.length > 0 ? domains[0].domain : 'general';
        const mandatoryScenarios = understanding.mandatory_scenarios || [];
        const detailLevel = (config?.detailLevel || 'medium').toLowerCase();
        const appType = (config?.appType || 'web').toLowerCase();

        const detailInstructions = {
            basic: 'Limit to 3-5 high-priority test cases per category. Focus ONLY on the most critical essential paths.',
            medium: 'Provide a balanced test suite with 5-8 test cases per category, covering typical paths and common edge cases.',
            detailed: 'Provide an exhaustive test suite with 8-12+ test cases per category, deeply uncovering security, boundaries, and complex interactions.'
        };

        const appTypeInstructions = {
            web: 'Focus heavily on UI/UX workflows, responsive behaviors, client-side state, and browser-specific validations. MANDATORY: You MUST also generate backend API validation tests in the apiChecklist array.',
            mobile: 'Focus heavily on mobile gestures, network connectivity changes, device rotation, interruptions, and app lifecycle. MANDATORY: You MUST also generate backend API validation tests in the apiChecklist array.',
            api: 'Focus entirely on backend logic. Deeply populate the apiChecklist with contract validations, headers, limits, and payload schemas. While focusing on API, you may still include critical functional integration tests in other categories.'
        };

        return `You are a Senior QA Architect. Generate industry-standard test cases based on this validated requirement understanding:

${JSON.stringify(understanding, null, 2)}

Domain Context: ${domainContext}
Ambiguity Level: ${ambiguityAnalysis.level}
Mandatory Scenarios: ${mandatoryScenarios.join(', ')}

CONTEXT RULES:
Application Type: ${appType} -> ${appTypeInstructions[appType] || appTypeInstructions.web}
Detail Depth: ${detailLevel} -> ${detailInstructions[detailLevel] || detailInstructions.medium}

STRICT TEST CASE SCHEMA — Every test case MUST contain exactly these 12 fields:
- "id", "testScenario", "module", "title", "type", "priority", "severity", "preconditions", "testData", "steps", "expectedResult", "requirementId"

CRITICAL ASSUMPTION RULES:
1. You MUST list every assumption you make in the "assumptions" array
2. If you use a default value, state it explicitly
3. Format: "Assumed [what] as [value] because [reason]"

Return ONLY a JSON object with this exact structure:
{
  "assumptions": ["Explicit assumption 1", "Assumption 2"],
  "functional": [
    {
      "id": "TC_FUNC_001",
      "testScenario": "Feature Scenario",
      "module": "Feature Module",
      "title": "Test case title",
      "type": "Functional",
      "priority": "High|Medium|Low",
      "severity": "Critical|Major|Minor|Trivial",
      "preconditions": "Pre-conditions for this test",
      "testData": "Input values needed",
      "steps": ["Step 1", "Step 2"],
      "expectedResult": "Expected result",
      "requirementId": "REQ_001"
    }
  ],
  "negative": [{ "id": "TC_NEG_001", "testScenario": "Scenario", "module": "Module", "title": "...", "type": "Negative", "priority": "...", "severity": "...", "preconditions": "...", "testData": "...", "steps": ["..."], "expectedResult": "...", "requirementId": "REQ_001" }],
  "edge": [{ "id": "TC_EDGE_001", "testScenario": "Scenario", "module": "Module", "title": "...", "type": "Edge Case", "priority": "...", "severity": "...", "preconditions": "...", "testData": "...", "steps": ["..."], "expectedResult": "...", "requirementId": "REQ_001" }],
  "security": [{ "id": "TC_SEC_001", "testScenario": "Security Scenario", "module": "Security", "title": "...", "type": "Security", "priority": "High", "severity": "Critical", "preconditions": "...", "testData": "...", "steps": ["..."], "expectedResult": "...", "requirementId": "REQ_SEC_001" }],
  "apiChecklist": [{ "id": "TC_API_001", "testScenario": "API Scenario", "module": "API Module", "title": "...", "type": "API", "priority": "High", "severity": "Critical", "preconditions": "...", "testData": "...", "steps": ["Check 1"], "expectedResult": "...", "requirementId": "REQ_API_001" }],
  "nonFunctional": [{ "id": "TC_NF_001", "testScenario": "NFR Scenario", "module": "Module", "title": "...", "type": "Non-Functional", "priority": "...", "severity": "...", "preconditions": "...", "testData": "...", "steps": ["..."], "expectedResult": "...", "requirementId": "REQ_NF_001" }],
  "questions": ["Clarification question 1?"]
}

Generate comprehensive coverage across all categories.
CRITICAL FORMATTING INSTRUCTIONS for INDUSTRY STANDARD OUTPUT:
- Steps MUST use BDD formulation (Given/When/Then) or explicit setup/execution/verification formats.
- Preconditions go in the "preconditions" field, NOT as step 1.
- Expected Results must be formal pass/fail criteria.
- Expected Results must establish absolute, formal pass/fail criteria (e.g., "HTTP 200 OK with schema X", or "Button is disabled and red"). Do not use colloquial language.
- For API endpoints, validate headers, tokens, parameters, and payload schemas rigorously.
- IMPORTANT: Return ONLY valid JSON. START your response with '{' and END with '}'.
- DO NOT use markdown code blocks (like \`\`\`json).
- DO NOT include any preamble, introduction, or concluding text.`;
    }

    /**
     * Phase 3: Post-process test cases
     * @param {Object} testCases - Generated tests
     * @param {Object} understanding - Understanding
     * @param {Object} ambiguityAnalysis - Ambiguity
     * @param {Array} domains - Domains
     * @param {Object} config - Configuration
     * @returns {Object} Processed test suite
     */
    async postProcess(testCases, understanding, ambiguityAnalysis, domains, config = {}) {
        // Step 1: Validate and format assumptions
        logger.info('Validating assumptions');
        const withAssumptions = assumptionValidator.validate(testCases, understanding);

        // Step 2: Preserve deterministic contract priorities (do not squash all cases to Medium)
        const withPriorities = withAssumptions;

        // Step 3: Adjust confidence based on ambiguity
        logger.info('Calculating confidence scores');
        const withConfidence = confidenceScorer.adjustConfidenceByAmbiguity(
            withPriorities,
            ambiguityAnalysis.score
        );

        // Step 4: Calculate overall confidence
        const confidenceAnalysis = confidenceScorer.calculateCoverageConfidence(
            withConfidence,
            understanding,
            ambiguityAnalysis.score
        );

        // Step 5: Check domain coverage
        logger.info('Checking domain coverage');
        const withDomainCoverage = domainDetector.ensureMandatoryScenarios(
            withConfidence,
            understanding.mandatory_scenarios || []
        );

        // Step 6: Add persona-specific enhancements
        const persona = config.userPersona || 'default';
        let personaEnhanced = withDomainCoverage;

        if (persona && persona !== 'default') {
            logger.info('Applying persona enhancements', { persona });

            personaEnhanced = personaMetadataEnhancer.enhanceWithPersonaMetadata(
                withDomainCoverage,
                persona,
                understanding
            );

            personaEnhanced = personaMessagingAdapter.adaptMessaging(personaEnhanced, persona);

            const safetyCheck = personaSafetyValidator.validateSafety(personaEnhanced, persona);
            if (!safetyCheck.isValid) {
                logger.warn('Persona safety validation notice', { violationsCount: safetyCheck.violations?.length || 0 });
            }

            personaEnhanced.personaSafetyCheck = safetyCheck;
        }

        // Step 6.5: Schema validation, type-prefix agreement repair, and credential sanitization
        const allowedSet = Array.isArray(config.allowedTypes) && config.allowedTypes.length > 0
            ? new Set(config.allowedTypes)
            : null;
        const testCaseCategories = ['functional', 'negative', 'edge', 'security', 'apiChecklist', 'nonFunctional'];
        testCaseCategories.forEach(cat => {
            const defaultType = cat === 'functional' ? 'Functional'
                : cat === 'negative' ? 'Negative'
                : cat === 'edge' ? 'Edge Case'
                : cat === 'security' ? 'Security'
                : cat === 'apiChecklist' ? 'API'
                : 'Non-Functional';
            if (Array.isArray(personaEnhanced[cat])) {
                personaEnhanced[cat] = personaEnhanced[cat].map(tc => validateAndRepairTestCase(tc, defaultType));
            }
        });

        // Only move security tests out of nonFunctional if 'security' is actually selected
        if (allowedSet && !allowedSet.has('security')) {
            personaEnhanced.security = [];
        }
        if (allowedSet && !allowedSet.has('non_functional')) {
            personaEnhanced.nonFunctional = [];
        }
        if (allowedSet && !allowedSet.has('api')) {
            personaEnhanced.apiChecklist = [];
        }

        // Ensure structured requirements are compiled with source metadata
        const rawReqs = testCases.requirements || understanding.requirements || [];
        const structuredReqs = (Array.isArray(rawReqs) && rawReqs.length > 0)
            ? rawReqs.map((r, idx) => ({
                id: r.id || r.key || `REQ_SUITE_${String(idx + 1).padStart(3, '0')}`,
                key: r.key || r.id || `REQ_SUITE_${String(idx + 1).padStart(3, '0')}`,
                title: r.title || `Requirement ${idx + 1}`,
                description: r.description || r.title || '',
                source_quote: r.source === 'inferred' ? '' : (r.source_quote || r.description || r.title || ''),
                priority: r.priority || 'Medium',
                category: r.category || 'Functional',
                source: r.source || 'extracted',
                isAcceptanceCriterion: Boolean(r.isAcceptanceCriterion)
            }))
            : [];

        // Step 7: Compile final response
        const finalResponse = {
            // Extracted requirements provenance
            requirements: structuredReqs,

            // Original AI output
            understanding: {
                feature: understanding.feature,
                rules: understanding.business_rules || understanding.rules || [],
                inputs: understanding.inputs || [],
                outputs: understanding.outputs || [],
                ambiguities: understanding.ambiguities || []
            },

            // Quality metrics
            quality: {
                ambiguityScore: ambiguityAnalysis.level,
                ambiguityScoreNumeric: ambiguityAnalysis.score,
                coverageConfidence: confidenceAnalysis.overall_confidence,
                confidenceLevel: confidenceAnalysis.confidence_level,
                confidenceWarnings: ambiguityAnalysis.warnings,
                confidenceBreakdown: confidenceAnalysis.breakdown,
                confidenceByType: confidenceAnalysis.breakdown_by_type
            },

            // Assumptions
            assumptions: personaEnhanced.assumptions || [],
            assumptionSummary: personaEnhanced.assumption_summary,

            // Test cases
            functional: personaEnhanced.functional || [],
            negative: personaEnhanced.negative || [],
            edge: personaEnhanced.edge || [],
            security: personaEnhanced.security || [],
            apiChecklist: personaEnhanced.apiChecklist || personaEnhanced.api || [],
            nonFunctional: personaEnhanced.nonFunctional || [],

            // Clarification questions
            questions: [
                ...(personaEnhanced.questions || []),
                ...(understanding.clarification_questions?.questions || []).map(q => q.question)
            ],

            // Domain context
            domainContext: {
                detectedDomains: domains,
                primaryDomain: domains.length > 0 ? domains[0].domain : 'general',
                domainCoverage: personaEnhanced.domain_coverage
            },

            // Coverage gaps and warnings
            coverageGaps: personaEnhanced.coverage_gaps || [],
            warnings: personaEnhanced.warnings || [],
            recommendations: personaEnhanced.recommendations || confidenceAnalysis.recommendations,

            // Metadata
            metadata: {
                generatedAt: new Date().toISOString(),
                totalTestCases: this.countTotalTests(personaEnhanced),
                generationMethod: 'two_step_orchestration',
                version: '2.0',
                persona: persona !== 'default' ? persona : undefined
            }
        };

        // Add persona-specific summary metadata if present
        if (personaEnhanced.sdetMetadata) {
            finalResponse.sdetMetadata = personaEnhanced.sdetMetadata;
        }
        if (personaEnhanced.product_managerMetadata) {
            finalResponse.pmMetadata = personaEnhanced.product_managerMetadata;
        }
        if (personaEnhanced.fresherMetadata) {
            finalResponse.fresherMetadata = personaEnhanced.fresherMetadata;
        }

        return finalResponse;
    }

    /**
     * Validate understanding structure
     * @param {Object} understanding - Understanding object
     * @returns {Object} Validated understanding
     */
    validateUnderstanding(understanding) {
        // Ensure required fields exist
        return {
            feature: understanding.feature || 'Unnamed feature',
            business_rules: understanding.business_rules || understanding.rules || [],
            rules: understanding.business_rules || understanding.rules || [],
            inputs: understanding.inputs || [],
            outputs: understanding.outputs || [],
            risk_areas: understanding.risk_areas || [],
            non_functional_signals: understanding.non_functional_signals || {},
            ambiguities: understanding.ambiguities || [],
            missing_information: understanding.missing_information || []
        };
    }

    /**
     * Parse AI response (handle both JSON and text)
     * @param {string} response - AI response
     * @returns {Object} Parsed object
     */
    parseAIResponse(response) {
        if (!response || typeof response !== 'string') {
            throw new Error('Empty or invalid response from AI');
        }

        // Step 1: Extract JSON string from response
        let targetString = this.extractJSONString(response);

        // Step 2: Try progressively aggressive parsing strategies
        const strategies = [
            { name: 'direct', fn: (s) => JSON.parse(s) },
            { name: 'sanitized', fn: (s) => JSON.parse(this.sanitizeJSONString(s)) },
            { name: 'repaired', fn: (s) => JSON.parse(this.repairTruncatedJSON(this.sanitizeJSONString(s))) },
            { name: 'aggressive', fn: (s) => JSON.parse(this.aggressiveJSONRepair(s)) },
        ];

        for (const strategy of strategies) {
            try {
                const result = strategy.fn(targetString);
                if (strategy.name !== 'direct') {
                    logger.info(`JSON parsed successfully with strategy: ${strategy.name}`);
                }
                return result;
            } catch (err) {
                logger.warn(`JSON parse strategy '${strategy.name}' failed: ${err.message}`);
            }
        }

        // Step 3: Last resort — try to extract partial data (log counts/lengths only, never raw AI text)
        logger.error('All JSON parse strategies failed, attempting partial extraction', { length: targetString.length });
        const partial = this.extractPartialJSON(targetString);
        if (partial) {
            logger.warn('Returning partially extracted JSON data', { keysCount: Object.keys(partial).length });
            return partial;
        }

        throw new Error(`Invalid JSON response from AI (${response.length} chars). All repair strategies failed.`);
    }

    /**
     * Extract JSON string from AI response (handles markdown blocks, preamble, etc.)
     * @param {string} response - Raw AI response
     * @returns {string} Extracted JSON string
     */
    extractJSONString(response) {
        let str = response.trim();

        // Strategy 1: Look for markdown code blocks
        const markdownMatch = str.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (markdownMatch) {
            str = markdownMatch[1].trim();
        }

        // Strategy 2: Extract outermost JSON object using brace matching
        if (!str.startsWith('{')) {
            const firstBrace = str.indexOf('{');
            if (firstBrace !== -1) {
                str = str.substring(firstBrace);
            }
        }

        // Remove any trailing text after the last closing brace
        const lastBrace = str.lastIndexOf('}');
        if (lastBrace !== -1 && lastBrace < str.length - 1) {
            str = str.substring(0, lastBrace + 1);
        }

        return str;
    }

    /**
     * Sanitize a JSON string by fixing common AI response issues
     * @param {string} json - JSON string to sanitize
     * @returns {string} Sanitized JSON string
     */
    sanitizeJSONString(json) {
        let str = json;

        // Fix unescaped control characters inside string values
        // Replace literal tabs, carriage returns, form feeds, backspaces
        str = str.replace(/[\t]/g, '\\t');
        str = str.replace(/[\r]/g, '');
        str = str.replace(/[\f]/g, '\\f');
        str = str.replace(/[\b]/g, '\\b');

        // Fix unescaped newlines inside JSON string values
        // We rebuild the string, tracking whether we're inside a JSON string
        let result = '';
        let inString = false;
        let escaped = false;

        for (let i = 0; i < str.length; i++) {
            const ch = str[i];

            if (escaped) {
                result += ch;
                escaped = false;
                continue;
            }

            if (ch === '\\' && inString) {
                result += ch;
                escaped = true;
                continue;
            }

            if (ch === '"') {
                inString = !inString;
                result += ch;
                continue;
            }

            if (inString && ch === '\n') {
                result += '\\n';
                continue;
            }

            result += ch;
        }

        str = result;

        // Fix trailing commas before } or ]
        str = str.replace(/,\s*([\]}])/g, '$1');

        return str;
    }

    /**
     * Attempt to repair truncated JSON by closing unclosed brackets/braces
     * @param {string} json - Potentially truncated JSON string
     * @returns {string} Repaired JSON string
     */
    repairTruncatedJSON(json) {
        let str = json.trim();

        // Remove trailing comma if present
        str = str.replace(/,\s*$/, '');

        // Remove incomplete key-value pairs at the end
        // e.g., "someKey": "incomplete value without closing quote
        str = str.replace(/,\s*"[^"]*"?\s*:\s*"[^"]*$/g, '');
        // e.g., "someKey": [incomplete array
        str = str.replace(/,\s*"[^"]*"?\s*:\s*\[[^\]]*$/g, '');
        // e.g., trailing incomplete key without value
        str = str.replace(/,\s*"[^"]*$/, '');
        // e.g., `: "incomplete`
        str = str.replace(/:\s*"[^"]*$/, ': ""');

        // Remove trailing comma again after truncation cleanup
        str = str.replace(/,\s*$/, '');

        // Count unclosed brackets and braces
        let openBraces = 0;
        let openBrackets = 0;
        let inString = false;
        let escaped = false;

        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (escaped) { escaped = false; continue; }
            if (ch === '\\') { escaped = true; continue; }
            if (ch === '"') { inString = !inString; continue; }
            if (inString) continue;
            if (ch === '{') openBraces++;
            else if (ch === '}') openBraces--;
            else if (ch === '[') openBrackets++;
            else if (ch === ']') openBrackets--;
        }

        // If we ended inside a string, close it
        if (inString) {
            str += '"';
            // Recount after closing the string
            str = str.replace(/,\s*$/, '');
        }

        // Close any unclosed brackets and braces (in correct order)
        for (let i = 0; i < openBrackets; i++) str += ']';
        for (let i = 0; i < openBraces; i++) str += '}';

        // Final trailing comma cleanup
        str = str.replace(/,\s*([\]}])/g, '$1');

        return str;
    }

    /**
     * Aggressive JSON repair — handles deeply malformed responses
     * @param {string} json - Malformed JSON string
     * @returns {string} Repaired JSON string
     */
    aggressiveJSONRepair(json) {
        let str = this.sanitizeJSONString(json);

        // Remove any non-JSON content before the first {
        const firstBrace = str.indexOf('{');
        if (firstBrace > 0) {
            str = str.substring(firstBrace);
        }

        // Try to find balanced JSON by walking character by character
        let depth = 0;
        let inString = false;
        let escaped = false;
        let endPos = -1;

        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (escaped) { escaped = false; continue; }
            if (ch === '\\' && inString) { escaped = true; continue; }
            if (ch === '"') { inString = !inString; continue; }
            if (inString) continue;
            if (ch === '{' || ch === '[') depth++;
            else if (ch === '}' || ch === ']') {
                depth--;
                if (depth === 0) {
                    endPos = i;
                    break;
                }
            }
        }

        // If we found a balanced JSON object, use it
        if (endPos !== -1) {
            str = str.substring(0, endPos + 1);
        } else {
            // Otherwise, repair the truncated version
            str = this.repairTruncatedJSON(str);
        }

        return str;
    }

    /**
     * Last resort: Extract partial data from malformed JSON
     * @param {string} json - Malformed JSON string
     * @returns {Object|null} Partially extracted data or null
     */
    extractPartialJSON(json) {
        try {
            const sanitized = this.sanitizeJSONString(json);
            const result = {};

            // Try to extract top-level arrays by key name
            const arrayKeys = ['assumptions', 'functional', 'negative', 'edge', 'security', 'apiChecklist', 'nonFunctional', 'questions'];

            for (const key of arrayKeys) {
                const regex = new RegExp(`"${key}"\\s*:\\s*\\[`, 'g');
                const match = regex.exec(sanitized);
                if (match) {
                    // Find the matching closing bracket
                    const startIdx = match.index + match[0].length;
                    let depth = 1;
                    let inStr = false;
                    let esc = false;
                    let endIdx = -1;

                    for (let i = startIdx; i < sanitized.length && depth > 0; i++) {
                        const ch = sanitized[i];
                        if (esc) { esc = false; continue; }
                        if (ch === '\\' && inStr) { esc = true; continue; }
                        if (ch === '"') { inStr = !inStr; continue; }
                        if (inStr) continue;
                        if (ch === '[') depth++;
                        else if (ch === ']') {
                            depth--;
                            if (depth === 0) endIdx = i;
                        }
                    }

                    if (endIdx !== -1) {
                        const arrayStr = sanitized.substring(startIdx, endIdx);
                        try {
                            result[key] = JSON.parse('[' + arrayStr + ']');
                        } catch (e) {
                            // Try repair on the array content
                            try {
                                const repairedArray = this.repairTruncatedJSON('[' + arrayStr + ']');
                                result[key] = JSON.parse(repairedArray);
                            } catch (e2) {
                                // Skip this key
                            }
                        }
                    }
                }
            }

            return Object.keys(result).length > 0 ? result : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Count total test cases
     * @param {Object} testCases - Test cases object
     * @returns {number} Total count
     */
    countTotalTests(testCases) {
        let total = 0;
        ['functional', 'negative', 'edge', 'security', 'nonFunctional', 'apiChecklist'].forEach(category => {
            if (testCases[category] && Array.isArray(testCases[category])) {
                total += testCases[category].length;
            }
        });
        return total;
    }

    /**
     * Generate fallback test cases when AI call fails.
     * Derives basic but useful test cases from the requirement text.
     * @param {string} requirement - Original requirement text
     * @param {Object} config - Configuration
     * @returns {Object} Fallback test case structure
     */
    generateFallbackTestCases(requirement, config = {}) {
        logger.info('Generating grounded fallback test cases', {
            detailLevel: config.detailLevel || 'medium',
            allowedTypesCount: config.allowedTypes?.length || 0
        });

        const depthConfig = config.depthConfig || resolveDepthConfig(config.detailLevel || 'medium');
        const allowedTypes = Array.isArray(config.allowedTypes) && config.allowedTypes.length > 0
            ? config.allowedTypes
            : ['functional', 'negative', 'edge'];
        const suiteSlug = config.suiteSlug || deriveSuiteSlug(config.title || requirement, 'SUITE');
        const activeReqs = Array.isArray(config.activeRequirements) && config.activeRequirements.length > 0
            ? config.activeRequirements
            : compileRequirementsAndCriteria({
                requirement,
                acceptanceCriteria: config.acceptanceCriteria || '',
                additionalContext: config.additionalContext || '',
                suiteSlug
            }).activeRequirements;

        const featureName = String(config.title || requirement.split(/[.!?\n]/)[0]).slice(0, 60).trim() || 'Feature Under Test';

        const result = {
            feature: featureName,
            requirements: activeReqs,
            business_rules: activeReqs.map(r => r.description),
            inputs: [{ name: 'user_input', type: 'string', constraints: 'As specified' }],
            outputs: [{ name: 'result', type: 'object', structure: 'Expected outcome' }],
            risk_areas: ['input_validation', 'error_handling', 'authentication'],
            non_functional_signals: {
                performance_critical: /latency|fast|load|performance/i.test(requirement),
                security_sensitive: /auth|password|token|verif|email|payment/i.test(requirement),
                user_facing: true
            },
            ambiguities: [],
            missing_information: [],
            assumptions: ['Fallback synthesized strictly from provided requirement and acceptance criteria'],
            functional: [],
            negative: [],
            edge: [],
            security: [],
            apiChecklist: [],
            nonFunctional: [],
            questions: []
        };

        const typeBuckets = {
            functional: 'functional',
            negative: 'negative',
            edge: 'edge',
            security: 'security',
            api: 'apiChecklist',
            non_functional: 'nonFunctional'
        };

        const counters = { functional: 0, negative: 0, edge: 0, security: 0, api: 0, non_functional: 0 };
        const prefixes = { functional: 'TC_FUNC', negative: 'TC_NEG', edge: 'TC_EDGE', security: 'TC_SEC', api: 'TC_API', non_functional: 'TC_NF' };
        const labels = { functional: 'Functional', negative: 'Negative', edge: 'Edge Case', security: 'Security', api: 'API', non_functional: 'Non-Functional' };

        const pushCase = (cType, reqObj, variantDesc, stepDataPlaceholder, prioHint = 'Medium') => {
            if (!allowedTypes.includes(cType)) return;
            counters[cType] += 1;
            const id = `${prefixes[cType]}_${String(counters[cType]).padStart(3, '0')}`;
            result[typeBuckets[cType]].push({
                id,
                testScenario: reqObj.title,
                module: featureName,
                title: `${variantDesc}: ${reqObj.title}`.slice(0, 80),
                type: labels[cType],
                priority: prioHint,
                preconditions: ['Application environment is ready with <unique_test_user_email>'],
                testData: stepDataPlaceholder,
                steps: [
                    { action: `Prepare test condition for ${reqObj.key}`, expected: 'Preconditions established', data: stepDataPlaceholder },
                    { action: `Execute ${variantDesc.toLowerCase()} flow for ${reqObj.title}`, expected: reqObj.description, data: stepDataPlaceholder }
                ],
                expectedResult: reqObj.description,
                requirementId: reqObj.key,
                rationale: `Catches ${variantDesc.toLowerCase()} failure on "${reqObj.title.slice(0, 60)}" violating ${reqObj.key}`.slice(0, 300)
            });
        };

        // Ensure at least 1 test per requirement and criterion using selected types
        activeReqs.forEach((reqObj, idx) => {
            const lower = `${reqObj.title} ${reqObj.description}`.toLowerCase();
            const isNegativeCrit = /reject|duplicate|block|unverified|invalid|fail|error|denied|expir/.test(lower);
            const preferredType = isNegativeCrit && allowedTypes.includes('negative')
                ? 'negative'
                : (allowedTypes.includes('functional') ? 'functional' : allowedTypes[0]);

            const placeholder = /duplicate|email/.test(lower)
                ? '<unique_test_user_email>'
                : /password/.test(lower)
                    ? '<valid_password>'
                    : /token|link|verif|24h|24\s*hour/.test(lower)
                        ? '<verification_token>'
                        : '<valid_input>';

            pushCase(preferredType, reqObj, preferredType === 'negative' ? 'Reject invalid condition' : 'Verify requirement', placeholder, 'High');

            // Add complementary coverage across remaining selected types up to targetCases
            if (allowedTypes.length > 1) {
                const secondType = allowedTypes[(idx + 1) % allowedTypes.length];
                if (secondType !== preferredType) {
                    pushCase(secondType, reqObj, `${labels[secondType]} validation`, placeholder, secondType === 'security' ? 'High' : 'Medium');
                }
            }
        });

        // Expand up to depthConfig.targetCases using round-robin over selected types and active requirements
        let currentTotal = allowedTypes.reduce((sum, t) => sum + result[typeBuckets[t]].length, 0);
        let round = 0;
        while (currentTotal < depthConfig.targetCases && activeReqs.length > 0 && round < 60) {
            const reqObj = activeReqs[round % activeReqs.length];
            const cType = allowedTypes[round % allowedTypes.length];
            const variantLabels = ['Core scenario', 'Boundary check', 'Negative rejection', 'State transition', 'UI label alignment'];
            const variant = variantLabels[round % variantLabels.length];
            const prioHint = variant.includes('UI label') ? 'Low' : 'Medium';
            pushCase(cType, reqObj, `${variant} #${Math.floor(round / allowedTypes.length) + 1}`, '<valid_email>', prioHint);
            currentTotal++;
            round++;
        }

        return result;
    }

    /**
     * Extracts structured requirements provenance directly from user requirement text
     * @param {string} requirementText - Input requirement text
     * @returns {Array<Object>} Structured requirements array
     */
    extractStructuredRequirementsFromInput(requirementText) {
        if (!requirementText || typeof requirementText !== 'string') return [];
        const lines = requirementText
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l.length > 5 && !l.startsWith('#'));

        if (lines.length <= 1) {
            const clean = requirementText.trim();
            const firstPeriod = clean.indexOf('.');
            const title = (firstPeriod > 10 && firstPeriod < 80) ? clean.slice(0, firstPeriod).trim() : clean.slice(0, 60).trim();
            return [{
                id: 'REQ_001',
                title: title || 'Core Feature Requirement',
                description: clean,
                source_quote: clean.slice(0, 160),
                priority: 'High',
                category: 'Functional',
                source: 'extracted'
            }];
        }

        return lines.slice(0, 10).map((line, idx) => {
            const clean = line.replace(/^[0-9]+[.)\-*]\s*/, '').trim();
            const id = `REQ_${String(idx + 1).padStart(3, '0')}`;
            const title = clean.length > 60 ? `${clean.slice(0, 60)}…` : clean;
            return {
                id,
                title,
                description: clean,
                source_quote: line,
                priority: idx === 0 ? 'High' : 'Medium',
                category: 'Functional',
                source: 'extracted'
            };
        });
    }
}

module.exports = new TwoStepOrchestrator();
