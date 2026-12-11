const { validateGenerateRequest } = require('../services/validation.service');
const orchestrator = require('../services/orchestrator.service');
const logger = require('../utils/logger');
const { formatErrorResponse } = require('../utils/errors');
const crypto = require('crypto');
const supabaseService = require('../services/supabaseData.service');
const ambiguityAnalyzer = require('../services/ambiguity.service');
const domainDetector = require('../services/domain.service');
const { callAI } = require('../services/ai.service');
const usageMeteringService = require('../services/usageMetering.service');
const { invalidateIntelligenceCache } = require('../services/intelligence.service');
const riskService = require('../services/risk.service');
const { calculateRiskScore, RISK_CATEGORIES } = require('../services/riskScoring');
const { resolveDepthConfig, getPublicDepthConfig } = require('../../config/depth');
const {
    deriveSuiteSlug,
    compileRequirementsAndCriteria,
    extractStructuredAssumptions,
    evaluateInputSpecificity,
    buildSpecificRationale,
    normalizeAndValidateSteps
} = require('../services/generationContract.service');

const GENERATION_TIMEOUT_MS = parseInt(process.env.GENERATION_TIMEOUT_MS, 10) || 90000;

// Idempotency tracking for duplicate/double-click generation requests
const idempotencyInFlight = new Map(); // scopedKey -> Promise<{ statusCode, body }>
const idempotencyCompleted = new Map(); // scopedKey -> { timestamp, statusCode, body }

setInterval(() => {
    const now = Date.now();
    for (const [key, val] of idempotencyCompleted.entries()) {
        if (now - val.timestamp > 10 * 60 * 1000) {
            idempotencyCompleted.delete(key);
        }
    }
}, 60 * 1000).unref();

/**
 * GET /api/v1/config/depth
 * Exports canonical depth configuration and canonical test types to the frontend.
 */
const getDepthConfig = (req, res) => {
    return res.json({
        success: true,
        data: getPublicDepthConfig()
    });
};

/**
 * Helper: build canonical response payload from an existing persisted session (for DB-level idempotency replay)
 */
function buildPayloadFromExistingSession(existing) {
    const suiteData = existing.suiteData || existing.suite_data || {};
    const suiteId = existing.id || existing._id;
    return {
        success: true,
        suiteId,
        sessionId: suiteId,
        testSuiteId: suiteId,
        generationId: existing.generationId || '',
        idempotentReplay: true,
        data: {
            ...suiteData,
            suiteId,
            sessionId: suiteId,
            generationId: existing.generationId || ''
        },
        meta: {
            testSuiteId: suiteId,
            suiteId,
            generationId: existing.generationId || '',
            status: 'completed',
            createdAt: existing.createdAt,
            updatedAt: existing.updatedAt
        }
    };
}

/**
 * Enhanced Test Case Generation Controller (JSON & SSE streaming)
 * POST /api/v1/ai/generate-suite (and /api/v1/generate, /api/v1/generations)
 * Creates suite, requirements, cases (pending), case_versions (v1), links, and events in ONE transaction.
 */
const generateTestCases = async (req, res) => {
    const startTime = Date.now();
    let quotaReservation = null;
    let targetOrgId = null;

    const wantsStream = Boolean(
        req.headers?.accept?.includes('text/event-stream') ||
        req.query?.stream === 'true' ||
        req.body?.stream === true
    );

    const targetUserId = req.user ? (req.user._id || req.user.id) : null;
    const rawIdempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'] || req.body?.idempotencyKey;
    const scopedIdempotencyKey = rawIdempotencyKey ? `${targetUserId || 'anon'}:${rawIdempotencyKey}` : null;

    let sseInitialized = false;
    const initSse = () => {
        if (!wantsStream || sseInitialized || typeof res.write !== 'function') return;
        sseInitialized = true;
        if (typeof res.setHeader === 'function') {
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader('X-Accel-Buffering', 'no');
        }
        if (typeof res.flushHeaders === 'function') {
            res.flushHeaders();
        }
    };

    const sendSseEvent = (eventName, payload) => {
        if (!wantsStream || !sseInitialized || typeof res.write !== 'function' || res.writableEnded) return;
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const sendFinal = (statusCode, body) => {
        if (wantsStream && typeof res.write === 'function') {
            initSse();
            if (statusCode >= 400) {
                sendSseEvent('error', {
                    stage: 'error',
                    timestamp: new Date().toISOString(),
                    statusCode,
                    ...body
                });
            } else {
                sendSseEvent('done', {
                    stage: 'done',
                    timestamp: new Date().toISOString(),
                    counts: {
                        total: body.data?.summary?.total || 0,
                        requirements: body.data?.requirements?.length || 0,
                        linked: body.coverageReport?.linkedRequirements || 0,
                        uncovered: body.coverageReport?.uncoveredCount || 0
                    },
                    ...body
                });
            }
            if (typeof res.end === 'function' && !res.writableEnded) res.end();
            return;
        }
        return res.status(statusCode).json(body);
    };

    if (!req.user) {
        return sendFinal(401, {
            success: false,
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please sign in to generate test suites.'
        });
    }

    // Idempotency checks (synchronous in-flight registration prevents concurrent race conditions)
    let resolveInFlight;
    let rejectInFlight;
    if (scopedIdempotencyKey) {
        const cached = idempotencyCompleted.get(scopedIdempotencyKey);
        if (cached) {
            logger.info('Returning cached idempotent generation result', { userId: targetUserId });
            return sendFinal(cached.statusCode, { ...cached.body, idempotentReplay: true });
        }
        const inFlight = idempotencyInFlight.get(scopedIdempotencyKey);
        if (inFlight) {
            logger.info('Awaiting concurrent in-flight generation', { userId: targetUserId });
            try {
                const result = await inFlight;
                return sendFinal(result.statusCode, { ...result.body, idempotentReplay: true });
            } catch (err) {
                return sendFinal(err.statusCode || 500, { success: false, error: err.message });
            }
        }
        const inFlightPromise = new Promise((resolve, reject) => {
            resolveInFlight = resolve;
            rejectInFlight = reject;
        });
        // Prevent unhandled rejection when no concurrent caller awaits
        inFlightPromise.catch(() => {});
        idempotencyInFlight.set(scopedIdempotencyKey, inFlightPromise);

        const existingDb = await supabaseService.findSessionByIdempotencyKey(rawIdempotencyKey, targetUserId);
        if (existingDb) {
            const replayPayload = buildPayloadFromExistingSession(existingDb);
            idempotencyCompleted.set(scopedIdempotencyKey, {
                timestamp: Date.now(),
                statusCode: 200,
                body: replayPayload
            });
            idempotencyInFlight.delete(scopedIdempotencyKey);
            resolveInFlight?.({ statusCode: 200, body: replayPayload });
            return sendFinal(200, replayPayload);
        }
    }

    // Abort & 90s timeout handling
    const abortController = new AbortController();
    let clientDisconnected = false;
    const onClose = () => {
        if (!res.writableEnded) {
            clientDisconnected = true;
            abortController.abort(new Error('Client disconnected'));
        }
    };
    if (typeof req.on === 'function') {
        req.on('close', onClose);
    }
    const timeoutId = setTimeout(() => {
        abortController.abort(new Error('Generation timed out after 90 seconds'));
    }, GENERATION_TIMEOUT_MS);
    if (typeof timeoutId.unref === 'function') timeoutId.unref();

    try {
        const aiConfig = require('../config/ai.config');

        // Step 1: Validate Request
        const validatedData = validateGenerateRequest(req.body);
        const {
            requirement,
            appType,
            detailLevel,
            testFocus,
            acceptanceCriteria,
            additionalContext,
            selectedCategories,
            acceptedInferredIds,
            acceptedAssumptionIds,
            clarificationAnswers,
            title: requestedTitle,
            userPersona
        } = validatedData;

        // Safe logging: IDs and counts ONLY, never requirement text or output
        logger.info('Received suite generation request', {
            userId: targetUserId,
            workspaceId: req.body?.workspaceId || null,
            appType,
            detailLevel,
            selectedCategoriesCount: Array.isArray(selectedCategories) ? selectedCategories.length : 0,
            acceptedInferredCount: Array.isArray(acceptedInferredIds) ? acceptedInferredIds.length : 0,
            requirementLength: requirement.length,
            runtimeProvider: aiConfig.provider,
            stream: wantsStream
        });

        if (req.body.workspaceId) {
            const hasAccess = await supabaseService.verifyUserWorkspaceAccess(req.body.workspaceId, targetUserId);
            if (!hasAccess) {
                const forbiddenPayload = {
                    success: false,
                    code: 'FORBIDDEN',
                    message: 'Forbidden: You do not have permission to generate test suites in the specified workspace.'
                };
                if (scopedIdempotencyKey) {
                    idempotencyInFlight.delete(scopedIdempotencyKey);
                    resolveInFlight?.({ statusCode: 403, body: forbiddenPayload });
                }
                return sendFinal(403, forbiddenPayload);
            }
        }

        // Step 1.5: Enforce Quota
        targetOrgId = await usageMeteringService.resolveOrgForRequest(req, targetUserId);
        if (targetOrgId) {
            try {
                quotaReservation = await usageMeteringService.reserveQuota({
                    orgId: targetOrgId,
                    workspaceId: req.body.workspaceId || null,
                    userId: targetUserId,
                    metric: 'ai.generations',
                    quantity: 1,
                    operationId: `gen_${Date.now()}`
                });
            } catch (qErr) {
                if (qErr.code === 'QUOTA_EXCEEDED') {
                    const qPayload = {
                        success: false,
                        code: 'QUOTA_EXCEEDED',
                        message: qErr.message,
                        data: qErr.data
                    };
                    if (scopedIdempotencyKey) {
                        idempotencyInFlight.delete(scopedIdempotencyKey);
                        resolveInFlight?.({ statusCode: 403, body: qPayload });
                    }
                    return sendFinal(403, qPayload);
                }
                throw qErr;
            }
        } else {
            try {
                const primaryWs = await supabaseService.getUserPrimaryWorkspace(targetUserId, req.user.name || '');
                if (primaryWs) {
                    const billing = await supabaseService.getWorkspaceBilling(primaryWs.id, targetUserId);
                    if (billing && billing.quota && billing.usedGenerations >= billing.quota) {
                        const qPayload = {
                            success: false,
                            code: 'GENERATION_QUOTA_EXCEEDED',
                            message: `Monthly generation quota reached (${billing.usedGenerations}/${billing.quota} suites on ${billing.plan.toUpperCase()} tier).`,
                            data: { plan: billing.plan, quota: billing.quota, used: billing.usedGenerations }
                        };
                        if (scopedIdempotencyKey) {
                            idempotencyInFlight.delete(scopedIdempotencyKey);
                            resolveInFlight?.({ statusCode: 429, body: qPayload });
                        }
                        return sendFinal(429, qPayload);
                    }
                }
            } catch (quotaErr) {
                logger.warn('Quota verification check notice', { message: quotaErr.message });
            }
        }

        if (wantsStream) {
            initSse();
        }

        // Step 2: Orchestrate generation with real SSE stage callbacks & abort signal
        const result = await orchestrator.generateTestCases(requirement, {
            appType,
            detailLevel,
            testFocus: testFocus || 'mixed',
            userPersona,
            title: requestedTitle,
            acceptanceCriteria: acceptanceCriteria || '',
            additionalContext: additionalContext || '',
            selectedCategories,
            acceptedInferredIds: acceptedInferredIds || [],
            acceptedAssumptionIds: acceptedAssumptionIds || [],
            clarificationAnswers: clarificationAnswers || {},
            assumptions: req.body?.assumptions || [],
            analyzedRequirements: req.body?.analyzedRequirements || [],
            signal: abortController.signal,
            onStage: (evt) => {
                sendSseEvent('stage', evt);
            }
        });

        const processingTime = `${((Date.now() - startTime) / 1000).toFixed(2)}s`;

        const functionalCases = result.functional || [];
        const negativeCases = result.negative || [];
        const edgeCases = result.edge || [];
        const nonFunctionalCases = result.nonFunctional || [];
        const apiChecklistCases = result.apiChecklist || [];
        const securityCases = result.security || [];

        const allGeneratedCases = [
            ...functionalCases,
            ...negativeCases,
            ...edgeCases,
            ...securityCases,
            ...apiChecklistCases,
            ...nonFunctionalCases
        ];

        const totalValidCases = allGeneratedCases.length;

        logger.info('Generation orchestration completed', {
            userId: targetUserId,
            totalValidCases,
            requirementsCount: result.requirements?.length || 0,
            uncoveredCount: result.coverageReport?.uncoveredCount || 0,
            droppedCount: result.droppedCases?.count || 0,
            processingTime
        });

        // Step 3: Zero valid cases -> 422 and NOTHING persisted
        if (totalValidCases === 0) {
            logger.warn('AI generation produced zero valid test cases; rejecting creation', { userId: targetUserId });
            if (quotaReservation) {
                usageMeteringService.releaseReservation(quotaReservation.id);
                quotaReservation = null;
            }
            const zeroResponse = {
                success: false,
                code: 'ZERO_TEST_CASES',
                error: 'No valid test cases could be generated from the provided requirement and selected types.',
                droppedCases: result.droppedCases || { count: 0, byType: {} }
            };
            if (scopedIdempotencyKey) {
                idempotencyCompleted.set(scopedIdempotencyKey, {
                    timestamp: Date.now(),
                    statusCode: 422,
                    body: zeroResponse
                });
                idempotencyInFlight.delete(scopedIdempotencyKey);
                resolveInFlight?.({ statusCode: 422, body: zeroResponse });
            }
            return sendFinal(422, zeroResponse);
        }

        // Step 4: Prepare single-transaction persistence payload
        const generationId = 'gen_' + crypto.randomUUID().replace(/-/g, '');
        const depthConfig = resolveDepthConfig(detailLevel);
        const suiteTitle = requestedTitle?.trim() || result.understanding?.feature || requirement.split(/[.!?\n]/)[0].trim().slice(0, 60) || 'Generated Suite';

        const highPriorityCount = allGeneratedCases.filter(c => String(c.priority || '').toLowerCase() === 'high').length;
        const summaryData = {
            total: totalValidCases,
            functional: functionalCases.length,
            negative: negativeCases.length,
            edge: edgeCases.length,
            security: securityCases.length,
            nonFunctional: nonFunctionalCases.length,
            apiChecklist: apiChecklistCases.length,
            highPriority: highPriorityCount
        };

        const qualityData = {
            confidenceLevel: result.quality?.confidenceLevel || '',
            ambiguityScore: result.quality?.ambiguityScore || '',
            coverageConfidence: result.quality?.coverageConfidence || 0
        };

        const suiteDataToSave = {
            feature: result.understanding?.feature || suiteTitle,
            testSuiteName: suiteTitle,
            requirements: result.requirements || [],
            inferredProposals: result.inferredProposals || [],
            acceptedInferredIds: result.acceptedInferredIds || [],
            acceptedAssumptionIds: result.acceptedAssumptionIds || [],
            structuredAssumptions: result.structuredAssumptions || [],
            coverageReport: result.coverageReport,
            depthReport: result.depthReport,
            droppedCases: result.droppedCases,
            selectedTypes: result.selectedTypes,
            functional: functionalCases,
            negative: negativeCases,
            edge: edgeCases,
            security: securityCases,
            apiChecklist: apiChecklistCases,
            nonFunctional: nonFunctionalCases,
            quality: result.quality,
            assumptions: result.assumptions || [],
            assumptionSummary: result.assumptionSummary,
            questions: result.questions || [],
            understanding: result.understanding,
            domainContext: result.domainContext,
            coverageGaps: result.coverageGaps || [],
            warnings: result.warnings || [],
            recommendations: result.recommendations || [],
            summary: summaryData
        };

        // Build explicit requirement_test_cases link records
        const links = [];
        for (const tc of allGeneratedCases) {
            const reqKeys = Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
                ? tc.requirement_ids
                : (tc.requirementId ? [tc.requirementId] : []);
            for (const rKey of reqKeys) {
                links.push({
                    requirementKey: rKey,
                    caseId: tc.id,
                    rationale: tc.rationale || buildSpecificRationale(tc, { key: rKey })
                });
            }
        }

        sendSseEvent('stage', {
            stage: 'saving',
            timestamp: new Date().toISOString(),
            counts: {
                requirements: (result.requirements || []).length,
                cases: totalValidCases,
                links: links.length
            }
        });

        // Single-transaction suite + requirements + cases + versions + links + events
        const createdSession = await supabaseService.createGeneratedSuiteAtomic({
            userId: targetUserId,
            workspaceId: req.body.workspaceId || null,
            title: suiteTitle,
            requirement,
            context: appType || 'web',
            depth: depthConfig.id,
            messages: [
                { role: 'user', content: requirement, timestamp: new Date().toISOString() },
                { role: 'assistant', content: `Generated ${totalValidCases} test cases for "${suiteTitle}".`, timestamp: new Date().toISOString() }
            ],
            suiteData: suiteDataToSave,
            summary: summaryData,
            quality: qualityData,
            generationId,
            idempotencyKey: rawIdempotencyKey || null,
            requirements: result.requirements || [],
            cases: allGeneratedCases,
            links
        });

        const savedSessionId = createdSession.id;

        // Best-effort derived risks & telemetry (non-blocking)
        const generatedCaseIds = allGeneratedCases.map(c => c.id);
        try {
            const rawThreats = Array.isArray(result.threats) ? result.threats : [];
            if (rawThreats.length > 0) {
                for (const th of rawThreats) {
                    if (!th || !th.title || !th.threat) continue;
                    const category = RISK_CATEGORIES.includes(String(th.category).toLowerCase())
                        ? String(th.category).toLowerCase()
                        : 'other';
                    const scoreInfo = calculateRiskScore(th.likelihood || 3, th.impact || 3);
                    const riskRec = await supabaseService.upsertRisk({
                        userId: targetUserId,
                        suiteId: savedSessionId,
                        title: String(th.title).trim(),
                        threat: String(th.threat).trim(),
                        category,
                        likelihood: scoreInfo.likelihood,
                        impact: scoreInfo.impact,
                        score: scoreInfo.score,
                        severity: scoreInfo.severity,
                        status: 'open',
                        source: 'generated'
                    });
                    if (Array.isArray(th.linkedCaseIds) && th.linkedCaseIds.length > 0) {
                        const validLinks = th.linkedCaseIds.filter(cid => generatedCaseIds.includes(String(cid)));
                        if (validLinks.length > 0) {
                            await supabaseService.linkRiskTestCases(riskRec.id, validLinks.map(cid => ({
                                testCaseId: String(cid),
                                rationale: th.rationale || null
                            })));
                        }
                    }
                }
            } else {
                await riskService.backfillDerivedRisks({ userId: targetUserId, confirm: true }).catch(() => {});
            }
        } catch (riskErr) {
            logger.warn('Non-fatal risk persistence notice', { suiteId: savedSessionId });
        }

        invalidateIntelligenceCache(targetUserId);

        if (supabaseService.isAvailable) {
            await supabaseService.saveTestHistory({
                userId: targetUserId,
                generationId,
                sessionId: savedSessionId,
                requirement,
                appType,
                detailLevel: depthConfig.detailLevel,
                testFocus: testFocus || 'mixed',
                feature: suiteTitle,
                summary: summaryData,
                quality: qualityData,
                data: suiteDataToSave,
                processingTime,
                model: process.env.GEMINI_MODEL || 'gemini-2.5-flash'
            }).catch(e => logger.warn('saveTestHistory notice', { message: e.message }));

            try {
                const sbUser = await supabaseService.findUserById(targetUserId);
                if (sbUser) {
                    await supabaseService.updateUser(targetUserId, {
                        total_tests_generated: (sbUser.total_tests_generated || 0) + totalValidCases
                    });
                }
            } catch (uErr) {}
        }

        try {
            const adminService = require('../services/admin.service');
            adminService.recordGenerationEvent({
                requestId: generationId,
                userId: targetUserId,
                workspaceId: req.body.workspaceId || null,
                status: 'success',
                durationMs: Date.now() - startTime,
                appType,
                model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
                testsGenerated: totalValidCases
            });
        } catch (telemetryErr) {}

        if (quotaReservation) {
            await usageMeteringService.commitUsage({
                reservationId: quotaReservation.id,
                orgId: targetOrgId,
                workspaceId: req.body.workspaceId || null,
                userId: targetUserId,
                resourceType: 'suite',
                metric: 'ai.generations',
                quantity: 1,
                operationId: generationId,
                source: 'Web App',
                metadata: { appType, totalTests: totalValidCases }
            }).catch(() => {});
            quotaReservation = null;
        }

        const successPayload = {
            success: true,
            suiteId: savedSessionId,
            sessionId: savedSessionId,
            testSuiteId: savedSessionId,
            generationId,
            coverageReport: result.coverageReport,
            depthReport: result.depthReport,
            droppedCases: result.droppedCases,
            selectedTypes: result.selectedTypes,
            data: {
                ...suiteDataToSave,
                suiteId: savedSessionId,
                sessionId: savedSessionId,
                generationId
            },
            metadata: {
                generatedAt: result.metadata?.generatedAt || createdSession.createdAt,
                createdAt: createdSession.createdAt,
                updatedAt: createdSession.updatedAt,
                model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
                processingTime,
                version: '2.0',
                generationMethod: 'single_transaction_contract'
            },
            meta: {
                suiteId: savedSessionId,
                testSuiteId: savedSessionId,
                generationId,
                status: 'completed',
                createdAt: createdSession.createdAt,
                updatedAt: createdSession.updatedAt
            }
        };

        if (scopedIdempotencyKey) {
            idempotencyCompleted.set(scopedIdempotencyKey, {
                timestamp: Date.now(),
                statusCode: 200,
                body: successPayload
            });
            idempotencyInFlight.delete(scopedIdempotencyKey);
            resolveInFlight?.({ statusCode: 200, body: successPayload });
        }

        return sendFinal(200, successPayload);
    } catch (error) {
        if (quotaReservation) {
            usageMeteringService.releaseReservation(quotaReservation.id);
            quotaReservation = null;
        }

        if (scopedIdempotencyKey) {
            idempotencyInFlight.delete(scopedIdempotencyKey);
            rejectInFlight?.(error);
        }

        const isAbort = error.name === 'AbortError' || clientDisconnected || abortController.signal.aborted;
        const statusCode = isAbort
            ? (String(abortController.signal.reason?.message || '').includes('timed out') ? 504 : 499)
            : (error.statusCode || 500);

        logger.error('Suite generation failed', {
            userId: targetUserId,
            statusCode,
            code: error.code || error.name || 'GENERATION_ERROR',
            aborted: isAbort
        });

        try {
            const adminService = require('../services/admin.service');
            adminService.recordGenerationEvent({
                requestId: `gen_fail_${Date.now()}`,
                userId: targetUserId || 'anonymous',
                workspaceId: req.body?.workspaceId || null,
                status: 'failed',
                durationMs: Date.now() - startTime,
                appType: req.body?.appType || 'web',
                model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
                errorCategory: error.code || error.name || 'AI_GENERATION_ERROR',
                errorMessage: isAbort ? 'Generation aborted or timed out' : (error.message || 'Generation pipeline failed')
            });
        } catch (telemetryErr) {}

        const errorResponse = formatErrorResponse(error);
        if (isAbort) {
            errorResponse.code = statusCode === 504 ? 'GENERATION_TIMEOUT' : 'GENERATION_ABORTED';
            errorResponse.error = statusCode === 504
                ? 'Generation timed out after 90 seconds.'
                : 'Generation was cancelled.';
        }

        if (!clientDisconnected) {
            return sendFinal(statusCode, errorResponse);
        }
    } finally {
        clearTimeout(timeoutId);
        if (typeof req.off === 'function') {
            req.off('close', onClose);
        } else if (typeof req.removeListener === 'function') {
            req.removeListener('close', onClose);
        }
    }
};

/**
 * Get test generation history for the authenticated user
 */
const getTestHistory = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        const userId = req.user._id || req.user.id;
        const page = parseInt(req.query.page, 10) || 1;
        const limit = Math.min(parseInt(req.query.limit, 10) || 20, 50);

        const result = await supabaseService.getTestHistory(userId, { page, limit });
        return res.json({
            success: true,
            data: result.history,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.total,
                totalPages: result.totalPages
            }
        });
    } catch (error) {
        logger.error('Error fetching test history', { message: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Get generation status by generation ID
 * GET /api/v1/generations/:id
 */
const getGenerationStatus = async (req, res) => {
    try {
        const generationId = req.params.id;
        const userId = req.user ? (req.user._id || req.user.id) : null;

        if (!generationId) {
            return res.status(400).json({ success: false, message: 'Generation ID is required' });
        }

        const history = await supabaseService.findHistoryByGenerationId(generationId, userId);
        if (history) {
            return res.json({
                success: true,
                generationId,
                status: 'completed',
                testSuiteId: history.sessionId ? history.sessionId.toString() : null,
                feature: history.feature,
                title: history.feature,
                totalTests: history.summary?.total || 0,
                data: {
                    title: history.feature,
                    feature: history.feature,
                    totalTests: history.summary?.total || 0
                },
                createdAt: history.createdAt
            });
        }

        const sessionByGen = await supabaseService.findSessionByGenerationId(generationId, userId);
        if (sessionByGen) {
            return res.json({
                success: true,
                generationId,
                status: sessionByGen.suiteData ? 'completed' : 'processing',
                testSuiteId: sessionByGen.id || sessionByGen._id,
                title: sessionByGen.title,
                totalTests: sessionByGen.summary?.total || 0,
                data: {
                    title: sessionByGen.title,
                    totalTests: sessionByGen.summary?.total || 0
                },
                createdAt: sessionByGen.createdAt
            });
        }

        const directSession = await supabaseService.getSession(generationId, userId);
        if (directSession) {
            return res.json({
                success: true,
                generationId,
                status: directSession.suiteData ? 'completed' : 'processing',
                testSuiteId: directSession.id || directSession._id,
                title: directSession.title,
                totalTests: directSession.summary?.total || 0,
                data: {
                    title: directSession.title,
                    totalTests: directSession.summary?.total || 0
                },
                createdAt: directSession.createdAt
            });
        }

        return res.status(404).json({ success: false, message: 'Generation not found' });
    } catch (error) {
        logger.error('Error fetching generation status', { message: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Analyze a software requirement: extract grounded requirements, flag inferred proposals,
 * parse acceptance criteria, and read depth estimates from shared backend/config/depth.js.
 * POST /api/v1/generate/analyze (stateless — writes zero DB rows)
 */
const analyzeRequirement = async (req, res) => {
    try {
        const {
            requirement,
            title = '',
            appType = 'web',
            detailLevel = 'medium',
            acceptanceCriteria = '',
            additionalContext = '',
            clarificationAnswers = {}
        } = req.body;

        if (!requirement || requirement.trim().length < 15) {
            return res.status(400).json({
                success: false,
                message: 'Requirement description must be at least 15 characters long.'
            });
        }

        let fullText = requirement.trim();
        if (acceptanceCriteria && acceptanceCriteria.trim()) {
            fullText += `\n\nAcceptance Criteria:\n${acceptanceCriteria.trim()}`;
        }
        if (additionalContext && additionalContext.trim()) {
            fullText += `\n\nAdditional Context:\n${additionalContext.trim()}`;
        }

        let understanding;
        try {
            understanding = await orchestrator.understandRequirement(fullText, { appType, detailLevel });
        } catch (e) {
            logger.warn('AI understandRequirement notice', { message: e.message });
            understanding = {
                feature: title.trim() || requirement.split(/[.!?\n]/)[0].trim().slice(0, 50) || 'Analyzed Feature',
                extracted_requirements: [],
                inferred_requirements: [],
                business_rules: [],
                inputs: [],
                outputs: [],
                risk_areas: ['input_validation', 'error_handling'],
                non_functional_signals: {
                    security_sensitive: /auth|password|token|pay|credit|secret/i.test(fullText),
                    performance_critical: /fast|latency|realtime|high volume|load/i.test(fullText),
                    user_facing: true
                },
                ambiguities: [],
                missing_information: []
            };
        }

        const suiteSlug = deriveSuiteSlug(title || understanding.feature || requirement, 'SUITE');
        const aiCombined = [
            ...(Array.isArray(understanding.extracted_requirements) ? understanding.extracted_requirements : []),
            ...(Array.isArray(understanding.inferred_requirements) ? understanding.inferred_requirements : []),
            ...(Array.isArray(understanding.inferred_proposals)
                ? understanding.inferred_proposals.map(p => (typeof p === 'object' ? { ...p, source: 'inferred' } : { title: String(p), description: String(p), source: 'inferred' }))
                : []),
            ...(Array.isArray(understanding.business_rules)
                ? understanding.business_rules.filter(r => r && typeof r === 'object')
                : [])
        ];

        const compiled = compileRequirementsAndCriteria({
            requirement,
            acceptanceCriteria,
            additionalContext,
            aiRequirements: aiCombined,
            suiteSlug,
            acceptedInferredIds: []
        });

        const depthConfig = resolveDepthConfig(detailLevel);
        const ambiguityScore = ambiguityAnalyzer.calculateAmbiguityScore(understanding);
        const detectedDomains = domainDetector.detect(understanding);
        const specificity = evaluateInputSpecificity(requirement, acceptanceCriteria, additionalContext, clarificationAnswers);
        const assumptions = extractStructuredAssumptions({
            requirement,
            acceptanceCriteria,
            additionalContext,
            aiAssumptions: understanding.assumptions || understanding.missing_information || [],
            activeRequirements: compiled.extractedRequirements
        });

        const businessRules = compiled.extractedRequirements.map(r => r.description);

        res.json({
            success: true,
            data: {
                feature: understanding.feature || title || 'Feature Analysis',
                suiteSlug,
                requirements: [
                    ...compiled.extractedRequirements,
                    ...compiled.inferredProposals
                ],
                extractedRequirements: compiled.extractedRequirements,
                inferredProposals: compiled.inferredProposals,
                assumptions,
                clarifyingQuestions: specificity.clarifyingQuestions,
                needsClarification: specificity.needsClarification,
                specificityScore: specificity.score,
                testableStatementsCount: specificity.testableStatementsCount,
                businessRules: businessRules.length > 0 ? businessRules : (understanding.business_rules || []),
                inputs: understanding.inputs || [],
                outputs: understanding.outputs || [],
                riskAreas: understanding.risk_areas || [],
                nonFunctionalSignals: understanding.non_functional_signals || {},
                ambiguities: understanding.ambiguities || [],
                missingInformation: understanding.missing_information || [],
                ambiguityAnalysis: ambiguityScore,
                domains: detectedDomains,
                scopeSummary: {
                    hasPositive: true,
                    hasNegative: true,
                    hasEdge: true,
                    hasSecurity: Boolean(understanding.non_functional_signals?.security_sensitive || /auth|token|pay|perm/i.test(fullText)),
                    depthTier: depthConfig.id,
                    minCases: depthConfig.minCases,
                    maxCases: depthConfig.maxCases,
                    estimatedCases: depthConfig.estimatedCases,
                    estCountLabel: depthConfig.estCountLabel,
                    estimatedRuntimeSeconds: depthConfig.estimatedRuntimeSeconds,
                    estTimeLabel: depthConfig.estTimeLabel
                }
            }
        });
    } catch (err) {
        logger.error('Error in analyzeRequirement', { message: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Regenerate an individual test case with AI while preserving the rest of the suite
 * POST /api/v1/generate/regenerate-case
 */
const regenerateSingleTestCase = async (req, res) => {
    try {
        const { requirement, testCase, feedback = '' } = req.body;
        if (!testCase) {
            return res.status(400).json({ success: false, message: 'Existing testCase object is required' });
        }

        const prompt = `You are a Senior QA Automation Architect. Regenerate this single test case to improve its thoroughness and precision.
Requirement: ${requirement || 'N/A'}
Current Test Case:
${JSON.stringify(testCase, null, 2)}
Specific User Feedback: ${feedback || 'Improve edge cases and step specificity.'}

Return ONLY valid JSON matching this exact structure:
{
  "id": "${testCase.id || 'TC_FUNC_001'}",
  "title": "Clear, imperative test title",
  "type": "${testCase.type || 'Functional'}",
  "priority": "${testCase.priority || 'High'}",
  "severity": "${testCase.severity || 'Major'}",
  "preconditions": ["Precondition 1"],
  "steps": [
    {"action": "Specific action", "expected": "Specific assertion", "data": "<valid_input>"}
  ],
  "expectedResult": "Overall expected acceptance outcome",
  "requirementId": "${testCase.requirementId || 'REQ_SUITE_001'}",
  "rationale": "Short justification (<= 300 chars)",
  "testData": "Placeholders only (<valid_email>, <valid_password>)"
}`;

        let regeneratedCase;
        try {
            const aiRes = await callAI(prompt, { temperature: 0.2, maxTokens: 2048 });
            regeneratedCase = orchestrator.parseAIResponse(aiRes);
        } catch (e) {
            logger.warn('AI single test case regeneration notice', { message: e.message });
            regeneratedCase = {
                ...testCase,
                title: `${testCase.title} (Refined)`,
                steps: normalizeAndValidateSteps(testCase)
            };
        }

        regeneratedCase.steps = normalizeAndValidateSteps(regeneratedCase);

        res.json({
            success: true,
            data: regeneratedCase
        });
    } catch (err) {
        logger.error('Error in regenerateSingleTestCase', { message: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = {
    getDepthConfig,
    generateTestCases,
    getTestHistory,
    getGenerationStatus,
    analyzeRequirement,
    regenerateSingleTestCase,
};
