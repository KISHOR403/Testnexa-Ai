/**
 * Service to handle test generation requests.
 * Connects to the TestNexa AI backend API (with SSE streaming and shared depth config).
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const normalizeSteps = (rawSteps) => {
    if (!Array.isArray(rawSteps)) return [];
    return rawSteps.map((step) => {
        if (typeof step === 'string') {
            return { action: step, expected: '', data: '<valid_input>' };
        }
        if (step && typeof step === 'object') {
            return {
                action: String(step.action || step.step || ''),
                expected: String(step.expected || step.result || ''),
                data: String(step.data || step.testData || '')
            };
        }
        return { action: String(step), expected: '', data: '<valid_input>' };
    }).filter(s => s.action);
};

const normalizePreconditions = (raw) => {
    if (Array.isArray(raw)) return raw.map(String);
    if (typeof raw === 'string' && raw.trim()) return [raw.trim()];
    return [];
};

const normalizeCaseList = (cases = [], type = 'FUNC', typeLabel = 'Functional') => {
    return (Array.isArray(cases) ? cases : []).map((tc, i) => {
        if (!tc || typeof tc !== 'object') return null;
        const reqIds = Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
            ? tc.requirement_ids
            : (tc.requirementId ? [tc.requirementId] : []);
        return {
            ...tc,
            id: String(tc.id || `TC_${type}_${String(i + 1).padStart(3, '0')}`),
            testScenario: String(tc.testScenario || tc.test_scenario || `${tc.module || 'General'} ${typeLabel}`),
            module: String(tc.module || 'General'),
            title: String(tc.title || 'Untitled Test Case'),
            type: String(tc.type || typeLabel),
            priority: String(tc.priority || 'Medium'),
            severity: String(tc.severity || 'Major'),
            preconditions: normalizePreconditions(tc.preconditions),
            testData: String(tc.testData || tc.test_data || ''),
            steps: normalizeSteps(tc.steps || tc.checkpoints || tc.checks || []),
            expectedResult: String(tc.expectedResult || tc.expected || ''),
            rationale: String(tc.rationale || ''),
            approval_status: String(tc.approval_status || 'pending'),
            version: Number(tc.version || 1),
            requirementId: reqIds[0] || String(tc.requirementId || ''),
            requirement_ids: reqIds
        };
    }).filter(Boolean);
};

const normalizeGenerationPayload = (result) => {
    const data = result.data || {};
    const normalized = {
        feature: String(data.feature || 'Generated Suite'),
        requirements: Array.isArray(data.requirements) ? data.requirements : [],
        inferredProposals: Array.isArray(data.inferredProposals) ? data.inferredProposals : [],
        acceptedInferredIds: Array.isArray(data.acceptedInferredIds) ? data.acceptedInferredIds : [],
        coverageReport: result.coverageReport || data.coverageReport || null,
        depthReport: result.depthReport || data.depthReport || null,
        droppedCases: result.droppedCases || data.droppedCases || { count: 0, byType: {} },
        selectedTypes: result.selectedTypes || data.selectedTypes || [],
        summary: {
            total: Number(data.summary?.total || 0),
            functional: Number(data.summary?.functional || 0),
            negative: Number(data.summary?.negative || 0),
            edge: Number(data.summary?.edge || 0),
            security: Number(data.summary?.security || 0),
            apiChecklist: Number(data.summary?.apiChecklist || 0),
            nonFunctional: Number(data.summary?.nonFunctional || 0),
        },
        functional: normalizeCaseList(data.functional, 'FUNC', 'Functional'),
        negative: normalizeCaseList(data.negative, 'NEG', 'Negative'),
        edge: normalizeCaseList(data.edge, 'EDGE', 'Edge Case'),
        security: normalizeCaseList(data.security, 'SEC', 'Security'),
        api: normalizeCaseList(data.apiChecklist || data.api, 'API', 'API'),
        apiChecklist: normalizeCaseList(data.apiChecklist || data.api, 'API', 'API'),
        nonFunctional: normalizeCaseList(data.nonFunctional, 'NF', 'Non-Functional'),
        assumptions: Array.isArray(data.assumptions) ? data.assumptions.map(a =>
            (a && typeof a === 'object') ? (a.text || a.message || a.assumption || JSON.stringify(a)) : String(a || '')
        ) : [],
        quality: {
            coverageConfidence: Number(data.quality?.coverageConfidence || 0),
            ambiguityScore: String(data.quality?.ambiguityScore || 'Low'),
            confidenceWarnings: Array.isArray(data.quality?.confidenceWarnings) ? data.quality.confidenceWarnings.map(String) : [],
            confidenceBreakdown: data.quality?.confidenceBreakdown || null,
            confidenceByType: data.quality?.confidenceByType || null,
            confidenceLevel: String(data.quality?.confidenceLevel || ''),
        },
        coverageGaps: Array.isArray(data.coverageGaps) ? data.coverageGaps : [],
        recommendations: Array.isArray(data.recommendations) ? data.recommendations.map(String) : [],
        questions: Array.isArray(data.questions) ? data.questions.map(String) : [],
        metadata: result.metadata || result.meta || {},
    };

    return {
        ...normalized,
        generationId: result.generationId || result.data?.generationId || result.meta?.generationId || null,
        suiteId: result.suiteId || result.testSuiteId || result.data?.suiteId || result.sessionId || null,
        testSuiteId: result.testSuiteId || result.suiteId || result.data?.sessionId || result.meta?.testSuiteId || result.sessionId || null,
        sessionId: result.sessionId || result.suiteId || result.data?.sessionId || result.testSuiteId || null,
        status: result.status || result.meta?.status || 'completed'
    };
};

export const apiService = {
    /**
     * Fetch shared depth configuration from backend/config/depth.js
     */
    getDepthConfig: async () => {
        const response = await fetch(`${API_BASE_URL}/config/depth`, {
            method: 'GET',
            credentials: 'include'
        });
        if (!response.ok) {
            throw new Error('Failed to load coverage depth configuration');
        }
        return response.json();
    },

    generateTestSuite: async (requirement, settings = {}) => {
        try {
            const detailLevelMap = {
                'essential': 'basic',
                'standard': 'medium',
                'comprehensive': 'detailed'
            };

            const mappedDetailLevel = detailLevelMap[(settings.level || 'Standard').toLowerCase()] || 'medium';
            const wantsStream = typeof settings.onStage === 'function';

            const token = localStorage.getItem('testnexa_token');
            const headers = {
                'Content-Type': 'application/json',
                'Accept': wantsStream ? 'text/event-stream, application/json' : 'application/json'
            };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            if (settings?.idempotencyKey) headers['Idempotency-Key'] = settings.idempotencyKey;

            const response = await fetch(`${API_BASE_URL}/ai/generate-suite`, {
                method: 'POST',
                headers,
                signal: settings.signal || undefined,
                credentials: 'include',
                body: JSON.stringify({
                    requirement,
                    title: settings.title || undefined,
                    appType: (settings.type || 'web').toLowerCase(),
                    detailLevel: mappedDetailLevel,
                    testFocus: settings.testFocus || 'mixed',
                    language: settings.language || 'en-US',
                    acceptanceCriteria: settings.acceptanceCriteria || undefined,
                    additionalContext: settings.additionalContext || undefined,
                    selectedCategories: Array.isArray(settings.selectedCategories) ? settings.selectedCategories : undefined,
                    acceptedInferredIds: Array.isArray(settings.acceptedInferredIds) ? settings.acceptedInferredIds : [],
                    acceptedAssumptionIds: Array.isArray(settings.acceptedAssumptionIds) ? settings.acceptedAssumptionIds : [],
                    clarificationAnswers: settings.clarificationAnswers || {},
                    assumptions: Array.isArray(settings.assumptions) ? settings.assumptions : [],
                    analyzedRequirements: Array.isArray(settings.analyzedRequirements) ? settings.analyzedRequirements : [],
                    stream: wantsStream
                }),
            });

            const contentType = (response.headers.get('content-type') || '').toLowerCase();

            if (!response.ok && !contentType.includes('text/event-stream')) {
                const errorData = await response.json().catch(() => ({}));
                if (response.status === 422) {
                    throw new Error(errorData.error || errorData.message || 'No valid test cases could be generated from the provided requirement.');
                }
                if (response.status === 429) {
                    throw new Error(errorData.message || errorData.error || 'QUOTA_LIMIT: Generation rate limit reached. Please wait a moment.');
                }
                if (response.status === 400) {
                    throw new Error(errorData.error || errorData.message || 'Please check your input requirement.');
                }
                throw new Error(errorData.error || errorData.message || 'Failed to generate test cases.');
            }

            // Handle SSE stream response
            if (contentType.includes('text/event-stream') && response.body) {
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let finalResult = null;

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });

                    const blocks = buffer.split('\n\n');
                    buffer = blocks.pop() || '';

                    for (const block of blocks) {
                        const lines = block.split('\n');
                        let eventName = 'message';
                        let dataStr = '';
                        for (const line of lines) {
                            if (line.startsWith('event:')) eventName = line.slice(6).trim();
                            else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
                        }
                        if (!dataStr) continue;
                        const payload = JSON.parse(dataStr);
                        if (eventName === 'stage') {
                            settings.onStage?.(payload);
                        } else if (eventName === 'error') {
                            throw new Error(payload.error || payload.message || 'Generation failed.');
                        } else if (eventName === 'done') {
                            finalResult = payload;
                        }
                    }
                }

                if (!finalResult) {
                    throw new Error('Generation stream ended before completion.');
                }
                return normalizeGenerationPayload(finalResult);
            }

            const result = await response.json();
            return normalizeGenerationPayload(result);
        } catch (error) {
            if (error.name === 'AbortError' || error.message?.includes('aborted')) {
                throw error;
            }
            throw new Error(error.message || 'Test generation failed.');
        }
    },

    getHistory: async (page = 1, limit = 20) => {
        const token = localStorage.getItem('testnexa_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${API_BASE_URL}/history?page=${page}&limit=${limit}`, {
            method: 'GET',
            headers,
            credentials: 'include',
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || 'Failed to fetch history');
        }
        return await response.json();
    },

    analyzeRequirement: async (payload) => {
        const token = localStorage.getItem('testnexa_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${API_BASE_URL}/generate/analyze`, {
            method: 'POST',
            headers,
            credentials: 'include',
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || 'Requirement analysis failed.');
        }

        return await response.json();
    },

    regenerateTestCase: async (payload) => {
        const token = localStorage.getItem('testnexa_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${API_BASE_URL}/generate/regenerate-case`, {
            method: 'POST',
            headers,
            credentials: 'include',
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || 'Test case regeneration failed.');
        }

        return await response.json();
    }
};
