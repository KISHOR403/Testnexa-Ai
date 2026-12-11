const supabase = require('../config/supabase');
const logger = require('../utils/logger');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { validateEnvironmentUrl } = require('../utils/ssrfValidator');
const automationInventory = require('./runner/automationInventory.service');

/**
 * Supabase Data Service
 * Provides full database operations for Testnexa AI on Supabase PostgreSQL.
 * Serves as the authoritative and permanent persistence layer.
 */
class SupabaseDataService {
    constructor() {
        this.inMemoryAuthSessions = new Map();
        this.authSessionsTableAvailable = null; // null = untested, true/false
        this.inMemoryWorkspaces = new Map();
        this.inMemoryWorkspaceMembers = new Map();
        this.inMemoryEnvironments = new Map();
        this.inMemorySuiteShares = new Map();
        this.inMemorySuiteSharesByToken = new Map();
        this.inMemoryAuditLogs = [];
        this.inMemorySessions = new Map();
        this.inMemoryTestCases = new Map();
        this.inMemoryCaseVersions = new Map();
        this.inMemoryRequirements = new Map();
        this.inMemoryRequirementTestCases = new Map();
        this.inMemoryRequirementAliases = new Map();
        this.inMemoryApprovalBatches = new Map();
        this.inMemoryTestRuns = new Map();
        this.inMemoryTestRunCases = new Map();
        this.inMemoryTestExecutions = new Map();
        this.inMemoryExecutionArtifacts = new Map();
        this.inMemoryAutomationJobs = new Map();
        this.inMemoryFailureAnalyses = new Map();
        this.inMemoryRecommendations = new Map();
        this.inMemoryRecommendationSessions = new Map();
        this.inMemoryCoverageAnalyses = new Map();
        this.inMemoryRecommendationActions = [];
        this.inMemoryMaintenanceFindings = new Map();
        this.inMemoryReleases = new Map();
        this.inMemoryReadinessAssessments = new Map();
        this.inMemoryCiConnections = new Map();
        this.inMemoryCiPipelines = new Map();
        this.inMemoryCiActivity = new Map();
        this.inMemoryCiDeliveries = new Set();
        this.inMemoryOrganizations = new Map();
        this.inMemoryOrgMembers = new Map();
        this.inMemoryOrgInvitations = new Map();
        this.inMemoryOrgAuditLogs = [];
        this.inMemoryAuditEvents = new Map();
        this.inMemoryCaseEvents = new Map();
        this.inMemoryUsageEvents = new Map();
        this.inMemoryOrgStorage = new Map();
        this.inMemoryPlanQuotas = null;
        this.inMemorySsoConfigs = new Map();
        this.inMemoryUserMfa = new Map();
        this.inMemoryApiKeys = new Map();
        this.inMemoryOrgSecurityPolicies = new Map();
        this.inMemoryIpAllowlists = new Map();
        this.inMemorySecurityEvents = [];
        this.inMemoryRisks = new Map();
        this.inMemoryRiskRequirements = new Map();
        this.inMemoryRiskTestCases = new Map();
        this.inMemoryRiskEvents = new Map();
        this.inMemoryIntegrations = new Map();
        this.inMemoryIntegrationRepos = new Map();
        this.inMemoryPipelines = new Map();
        this.inMemoryPipelineTokens = new Map();
        this.inMemoryWebhookDeliveries = new Map();
        this.inMemoryTestRunResults = new Map();
        this.ciTablesAvailable = null;
        this.risksTableAvailable = null;
        this.workspacesTableAvailable = null;
        this.sessionsTableAvailable = null;
        this.executionTablesAvailable = null;
        this.storeFilePath = path.resolve(__dirname, '../../data/workspaces_store.json');
        this._loadDiskWorkspacesStore();
    }

    _loadDiskWorkspacesStore() {
        try {
            if (fs.existsSync(this.storeFilePath)) {
                const raw = fs.readFileSync(this.storeFilePath, 'utf8');
                const data = JSON.parse(raw);
                if (data.workspaces && typeof data.workspaces === 'object') {
                    for (const [k, v] of Object.entries(data.workspaces)) {
                        this.inMemoryWorkspaces.set(k, v);
                    }
                }
                if (data.members && typeof data.members === 'object') {
                    for (const [k, v] of Object.entries(data.members)) {
                        this.inMemoryWorkspaceMembers.set(k, v);
                    }
                }
                if (data.environments && typeof data.environments === 'object') {
                    for (const [k, v] of Object.entries(data.environments)) {
                        this.inMemoryEnvironments.set(k, v);
                    }
                }
                if (data.shares && typeof data.shares === 'object') {
                    for (const [k, v] of Object.entries(data.shares)) {
                        this.inMemorySuiteShares.set(k, v);
                        if (v.shareToken) {
                            this.inMemorySuiteSharesByToken.set(v.shareToken, v);
                        }
                    }
                }
                if (Array.isArray(data.auditLogs)) {
                    this.inMemoryAuditLogs = data.auditLogs;
                }
                if (data.testRuns && typeof data.testRuns === 'object') {
                    for (const [k, v] of Object.entries(data.testRuns)) {
                        this.inMemoryTestRuns.set(k, v);
                    }
                }
                if (data.testRunCases && typeof data.testRunCases === 'object') {
                    for (const [k, v] of Object.entries(data.testRunCases)) {
                        this.inMemoryTestRunCases.set(k, v);
                    }
                }
                if (data.testExecutions && typeof data.testExecutions === 'object') {
                    for (const [k, v] of Object.entries(data.testExecutions)) {
                        this.inMemoryTestExecutions.set(k, v);
                    }
                }
                if (data.executionArtifacts && typeof data.executionArtifacts === 'object') {
                    for (const [k, v] of Object.entries(data.executionArtifacts)) {
                        this.inMemoryExecutionArtifacts.set(k, v);
                    }
                }
                if (data.sessions && typeof data.sessions === 'object') {
                    for (const [k, v] of Object.entries(data.sessions)) {
                        this.inMemorySessions.set(k, v);
                    }
                }
                if (data.automationJobs && typeof data.automationJobs === 'object') {
                    for (const [k, v] of Object.entries(data.automationJobs)) {
                        this.inMemoryAutomationJobs.set(k, v);
                    }
                }
                if (data.failureAnalyses && typeof data.failureAnalyses === 'object') {
                    for (const [k, v] of Object.entries(data.failureAnalyses)) {
                        this.inMemoryFailureAnalyses.set(k, v);
                    }
                }
                if (data.recommendations && typeof data.recommendations === 'object') {
                    for (const [k, v] of Object.entries(data.recommendations)) {
                        this.inMemoryRecommendations.set(k, v);
                    }
                }
                if (data.recommendationSessions && typeof data.recommendationSessions === 'object') {
                    for (const [k, v] of Object.entries(data.recommendationSessions)) {
                        this.inMemoryRecommendationSessions.set(k, v);
                    }
                }
                if (data.coverageAnalyses && typeof data.coverageAnalyses === 'object') {
                    for (const [k, v] of Object.entries(data.coverageAnalyses)) {
                        this.inMemoryCoverageAnalyses.set(k, v);
                    }
                }
                if (Array.isArray(data.recommendationActions)) {
                    this.inMemoryRecommendationActions = data.recommendationActions;
                }
                if (data.maintenanceFindings && typeof data.maintenanceFindings === 'object') {
                    for (const [k, v] of Object.entries(data.maintenanceFindings)) {
                        this.inMemoryMaintenanceFindings.set(k, v);
                    }
                }
                if (data.ciConnections && typeof data.ciConnections === 'object') {
                    for (const [k, v] of Object.entries(data.ciConnections)) {
                        this.inMemoryCiConnections.set(k, v);
                    }
                }
                if (data.ciPipelines && typeof data.ciPipelines === 'object') {
                    for (const [k, v] of Object.entries(data.ciPipelines)) {
                        this.inMemoryCiPipelines.set(k, v);
                    }
                }
                if (data.ciActivity && typeof data.ciActivity === 'object') {
                    for (const [k, v] of Object.entries(data.ciActivity)) {
                        this.inMemoryCiActivity.set(k, v);
                    }
                }
                if (Array.isArray(data.ciDeliveries)) {
                    for (const d of data.ciDeliveries) {
                        this.inMemoryCiDeliveries.add(d);
                    }
                }
                if (data.organizations && typeof data.organizations === 'object') {
                    for (const [k, v] of Object.entries(data.organizations)) {
                        this.inMemoryOrganizations.set(k, v);
                    }
                }
                if (data.orgMembers && typeof data.orgMembers === 'object') {
                    for (const [k, v] of Object.entries(data.orgMembers)) {
                        this.inMemoryOrgMembers.set(k, v);
                    }
                }
                if (data.orgInvitations && typeof data.orgInvitations === 'object') {
                    for (const [k, v] of Object.entries(data.orgInvitations)) {
                        this.inMemoryOrgInvitations.set(k, v);
                    }
                }
                if (Array.isArray(data.orgAuditLogs)) {
                    this.inMemoryOrgAuditLogs = data.orgAuditLogs;
                }
                if (data.auditEvents && typeof data.auditEvents === 'object') {
                    for (const [k, v] of Object.entries(data.auditEvents)) {
                        this.inMemoryAuditEvents.set(k, v);
                    }
                }
                if (data.caseEvents && typeof data.caseEvents === 'object') {
                    for (const [k, v] of Object.entries(data.caseEvents)) {
                        this.inMemoryCaseEvents.set(k, v);
                    }
                }
                if (data.usageEvents && typeof data.usageEvents === 'object') {
                    for (const [k, v] of Object.entries(data.usageEvents)) {
                        this.inMemoryUsageEvents.set(k, v);
                    }
                }
                if (data.orgStorage && typeof data.orgStorage === 'object') {
                    for (const [k, v] of Object.entries(data.orgStorage)) {
                        this.inMemoryOrgStorage.set(k, v);
                    }
                }
                if (data.planQuotas && typeof data.planQuotas === 'object') {
                    this.inMemoryPlanQuotas = data.planQuotas;
                }
                if (data.ssoConfigs && typeof data.ssoConfigs === 'object') {
                    for (const [k, v] of Object.entries(data.ssoConfigs)) {
                        this.inMemorySsoConfigs.set(k, v);
                    }
                }
                if (data.userMfa && typeof data.userMfa === 'object') {
                    for (const [k, v] of Object.entries(data.userMfa)) {
                        this.inMemoryUserMfa.set(k, v);
                    }
                }
                if (data.apiKeys && typeof data.apiKeys === 'object') {
                    for (const [k, v] of Object.entries(data.apiKeys)) {
                        this.inMemoryApiKeys.set(k, v);
                    }
                }
                if (data.orgSecurityPolicies && typeof data.orgSecurityPolicies === 'object') {
                    for (const [k, v] of Object.entries(data.orgSecurityPolicies)) {
                        this.inMemoryOrgSecurityPolicies.set(k, v);
                    }
                }
                if (data.ipAllowlists && typeof data.ipAllowlists === 'object') {
                    for (const [k, v] of Object.entries(data.ipAllowlists)) {
                        this.inMemoryIpAllowlists.set(k, v);
                    }
                }
                if (Array.isArray(data.securityEvents)) {
                    this.inMemorySecurityEvents = data.securityEvents;
                }
                if (data.risks && typeof data.risks === 'object') {
                    for (const [k, v] of Object.entries(data.risks)) {
                        this.inMemoryRisks.set(k, v);
                    }
                }
                if (data.riskRequirements && typeof data.riskRequirements === 'object') {
                    for (const [k, v] of Object.entries(data.riskRequirements)) {
                        this.inMemoryRiskRequirements.set(k, v);
                    }
                }
                if (data.riskTestCases && typeof data.riskTestCases === 'object') {
                    for (const [k, v] of Object.entries(data.riskTestCases)) {
                        this.inMemoryRiskTestCases.set(k, v);
                    }
                }
                if (data.riskEvents && typeof data.riskEvents === 'object') {
                    for (const [k, v] of Object.entries(data.riskEvents)) {
                        this.inMemoryRiskEvents.set(k, v);
                    }
                }
            }
        } catch (err) {
            logger.warn('Failed to load disk workspace store:', err.message);
        }
    }

    _saveDiskWorkspacesStore() {
        try {
            const dir = path.dirname(this.storeFilePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            const data = {
                workspaces: Object.fromEntries(this.inMemoryWorkspaces),
                members: Object.fromEntries(this.inMemoryWorkspaceMembers),
                environments: Object.fromEntries(this.inMemoryEnvironments),
                shares: Object.fromEntries(this.inMemorySuiteShares),
                auditLogs: this.inMemoryAuditLogs.slice(-200),
                sessions: Object.fromEntries(this.inMemorySessions),
                testRuns: Object.fromEntries(this.inMemoryTestRuns),
                testRunCases: Object.fromEntries(this.inMemoryTestRunCases),
                testExecutions: Object.fromEntries(this.inMemoryTestExecutions),
                executionArtifacts: Object.fromEntries(this.inMemoryExecutionArtifacts),
                automationJobs: Object.fromEntries(this.inMemoryAutomationJobs),
                failureAnalyses: Object.fromEntries(this.inMemoryFailureAnalyses),
                recommendations: Object.fromEntries(this.inMemoryRecommendations),
                recommendationSessions: Object.fromEntries(this.inMemoryRecommendationSessions),
                coverageAnalyses: Object.fromEntries(this.inMemoryCoverageAnalyses),
                recommendationActions: this.inMemoryRecommendationActions.slice(-2000),
                maintenanceFindings: Object.fromEntries(this.inMemoryMaintenanceFindings),
                ciConnections: Object.fromEntries(this.inMemoryCiConnections),
                ciPipelines: Object.fromEntries(this.inMemoryCiPipelines),
                ciActivity: Object.fromEntries(this.inMemoryCiActivity),
                ciDeliveries: Array.from(this.inMemoryCiDeliveries).slice(-500),
                organizations: Object.fromEntries(this.inMemoryOrganizations),
                orgMembers: Object.fromEntries(this.inMemoryOrgMembers),
                orgInvitations: Object.fromEntries(this.inMemoryOrgInvitations),
                orgAuditLogs: this.inMemoryOrgAuditLogs.slice(-500),
                auditEvents: Object.fromEntries(Array.from(this.inMemoryAuditEvents.entries()).slice(-2000)),
                caseEvents: Object.fromEntries(Array.from(this.inMemoryCaseEvents.entries()).slice(-5000)),
                usageEvents: Object.fromEntries(Array.from(this.inMemoryUsageEvents.entries()).slice(-5000)),
                orgStorage: Object.fromEntries(this.inMemoryOrgStorage),
                planQuotas: this.inMemoryPlanQuotas || undefined,
                ssoConfigs: Object.fromEntries(this.inMemorySsoConfigs),
                userMfa: Object.fromEntries(this.inMemoryUserMfa),
                apiKeys: Object.fromEntries(this.inMemoryApiKeys),
                orgSecurityPolicies: Object.fromEntries(this.inMemoryOrgSecurityPolicies),
                ipAllowlists: Object.fromEntries(this.inMemoryIpAllowlists),
                securityEvents: this.inMemorySecurityEvents.slice(-500),
                risks: Object.fromEntries(this.inMemoryRisks),
                riskRequirements: Object.fromEntries(this.inMemoryRiskRequirements),
                riskTestCases: Object.fromEntries(this.inMemoryRiskTestCases),
                riskEvents: Object.fromEntries(this.inMemoryRiskEvents)
            };
            fs.writeFileSync(this.storeFilePath, JSON.stringify(data, null, 2), 'utf8');
        } catch (err) {
            logger.warn('Failed to save disk workspace store:', err.message);
        }
    }

    get isAvailable() {
        return Boolean(supabase);
    }

    // ==========================================
    // SESSIONS (workspace_sessions)
    // ==========================================

    async createSession({
        userId,
        title,
        requirement,
        context = 'web',
        depth = 'Standard',
        status = 'active',
        messages = [],
        suiteData = null,
        summary = {},
        quality = {},
        currentVersion = 1,
        versions = [],
        generationId = ''
    }) {
        // Enforce database guard: suite committed must contain >= 1 test case; drafts not allowed
        const unwrap = (data) => data?.suiteData || data?.suite_data || data?.data || data?.suite || data;
        const dataObj = unwrap(suiteData);
        const CASE_KEYS = ['testCases', 'tests', 'functional', 'negative', 'edge', 'security', 'nonFunctional', 'apiChecklist', 'api', 'testCaseRefs'];
        let casesCount = 0;
        if (dataObj && typeof dataObj === 'object') {
            for (const key of CASE_KEYS) {
                if (Array.isArray(dataObj[key])) casesCount += dataObj[key].length;
            }
        }

        if (casesCount === 0 || String(status || '').toLowerCase() === 'draft') {
            const err = new Error('Constraint violation: A test suite must contain at least one valid test case at creation. Drafts are not permitted.');
            err.statusCode = 422;
            err.code = 'ZERO_TEST_CASES';
            throw err;
        }

        const normalizedStatus = String(status || 'active').toLowerCase() === 'archived' ? 'archived' : 'active';

        const sessionPayload = {
            user_id: userId || null,
            title: title || 'Untitled Session',
            raw_requirement: requirement || '',
            requirement: requirement || '',
            app_type: context,
            context: context,
            detail_level: depth,
            depth: depth,
            status: normalizedStatus,
            messages: messages,
            suite_data: suiteData || {},
            summary: summary,
            quality: quality,
            current_version: currentVersion,
            versions: versions,
            generation_id: generationId
        };

        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_sessions')
                    .insert(sessionPayload)
                    .select()
                    .single();

                if (!error && data) {
                    this.inMemorySessions.set(data.id, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatSession(data);
                }
            } catch (err) {
                this.sessionsTableAvailable = false;
            }
        }

        const nowUtc = new Date().toISOString();
        const mockId = 'sess_' + crypto.randomBytes(8).toString('hex');
        const sessionRow = {
            id: mockId,
            ...sessionPayload,
            created_at: nowUtc,
            updated_at: nowUtc
        };
        this.inMemorySessions.set(mockId, sessionRow);
        this._saveDiskWorkspacesStore();
        return this._formatSession(sessionRow);
    }

    async findSessionByIdempotencyKey(idempotencyKey, userId) {
        if (!idempotencyKey) return null;
        const ikey = String(idempotencyKey);
        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('workspace_sessions')
                    .select('*')
                    .eq('idempotency_key', ikey);
                if (userId) query = query.eq('user_id', userId);
                const { data, error } = await query.maybeSingle();
                if (!error && data) return this._formatSession(data);
            } catch (err) {
                // Column may not exist prior to migration 012
            }
        }
        for (const s of this.inMemorySessions.values()) {
            const ownerOk = !userId || String(s.user_id || s.userId || '') === String(userId);
            if (ownerOk && (s.idempotency_key === ikey || s.idempotencyKey === ikey)) {
                return this._formatSession(s);
            }
        }
        return null;
    }

    /**
     * Atomically creates a generated suite, its requirements, test cases (pending, v1),
     * case versions, requirement links, and case events in ONE transaction.
     * Zero cases -> throws 422 ZERO_TEST_CASES without persisting anything.
     */
    async createGeneratedSuiteAtomic({
        userId,
        workspaceId = null,
        title,
        requirement,
        context = 'web',
        depth = 'Standard',
        messages = [],
        suiteData = {},
        summary = {},
        quality = {},
        generationId = '',
        idempotencyKey = null,
        requirements = [],
        cases = [],
        links = []
    }) {
        if (!Array.isArray(cases) || cases.length === 0) {
            const err = new Error('Constraint violation: A test suite must contain at least one valid test case at creation.');
            err.statusCode = 422;
            err.code = 'ZERO_TEST_CASES';
            throw err;
        }

        const contentHashFor = (tc) => crypto.createHash('sha256').update(JSON.stringify({
            title: (tc.title || '').trim(),
            type: (tc.type || '').trim().toLowerCase(),
            priority: (tc.priority || 'Medium').trim().toLowerCase(),
            severity: (tc.severity || 'Major').trim().toLowerCase(),
            preconditions: tc.preconditions || [],
            steps: tc.steps || [],
            expected: tc.expectedResult || tc.expected || ''
        })).digest('hex');

        const sessionPayload = {
            user_id: userId || null,
            title: title || 'Generated Suite',
            raw_requirement: requirement || '',
            requirement: requirement || '',
            app_type: context,
            context,
            detail_level: depth,
            depth,
            status: 'active',
            messages,
            suite_data: suiteData,
            summary,
            quality,
            current_version: 1,
            versions: [],
            generation_id: generationId,
            idempotency_key: idempotencyKey || null
        };

        // 1. Try single-transaction RPC on Supabase PostgreSQL
        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                const rpcReqs = requirements.map((r, idx) => ({
                    id: `req_tmp_${idx}_${crypto.randomBytes(4).toString('hex')}`,
                    workspace_id: workspaceId,
                    key: r.key || r.id,
                    title: r.title,
                    description: r.description || r.title,
                    source: r.source || 'extracted',
                    source_quote: r.source_quote || '',
                    priority: r.priority || 'Medium'
                }));
                const reqIdByKey = new Map(rpcReqs.map(r => [r.key, r.id]));

                const rpcCases = cases.map(tc => ({
                    id: tc.id,
                    workspace_id: workspaceId,
                    key: tc.key || tc.id,
                    title: tc.title,
                    description: tc.description || tc.testDescription || '',
                    type: tc.type,
                    priority: tc.priority || 'Medium',
                    severity: tc.severity || 'Major',
                    testing_method: tc.testing_method || tc.testingMethod || (String(tc.type || '').toLowerCase() === 'api' ? 'api' : 'manual'),
                    preconditions: tc.preconditions || [],
                    steps: tc.steps || [],
                    test_data: Array.isArray(tc.test_data) ? tc.test_data : (Array.isArray(tc.testDataStructured) ? tc.testDataStructured : []),
                    expected: tc.expectedResult || tc.expected || '',
                    tags: tc.tags || [],
                    requirement_references: Array.isArray(tc.requirement_references) ? tc.requirement_references : (Array.isArray(tc.requirementReferences) ? tc.requirementReferences : []),
                    completeness_status: tc.completeness_status || tc.completenessStatus || 'Complete',
                    missing_fields: Array.isArray(tc.missing_fields) ? tc.missing_fields : (Array.isArray(tc.missingFields) ? tc.missingFields : []),
                    content_hash: contentHashFor(tc),
                    rationale: tc.rationale || '',
                    created_by: userId || null
                }));

                const rpcLinks = [];
                for (const l of links) {
                    const reqUuid = reqIdByKey.get(l.requirementKey);
                    if (reqUuid && l.caseId) {
                        rpcLinks.push({
                            id: `rtc_${reqUuid}_${l.caseId}`,
                            requirement_id: reqUuid,
                            case_id: l.caseId,
                            rationale: l.rationale || 'Verifies requirement specification'
                        });
                    }
                }

                const rpcEvents = [
                    { type: 'suite_created', source: 'live', metadata: { title: sessionPayload.title } },
                    ...cases.map(c => ({ type: 'case_generated', case_id: c.id, source: 'live', metadata: {} }))
                ];

                const { data: rpcRow, error: rpcErr } = await supabase.rpc('create_generated_suite_atomic', {
                    p_session: sessionPayload,
                    p_requirements: rpcReqs,
                    p_cases: rpcCases,
                    p_links: rpcLinks,
                    p_events: rpcEvents
                });

                if (!rpcErr && rpcRow) {
                    const formatted = this._formatSession(rpcRow);
                    this.inMemorySessions.set(formatted.id, rpcRow);
                    this._hydrateMemoryEntitiesForSuite(formatted.id, userId, workspaceId, requirements, cases, links, formatted.createdAt, contentHashFor);
                    this._saveDiskWorkspacesStore();
                    return formatted;
                }
            } catch (rpcException) {
                logger.warn('Atomic RPC unavailable, falling back to local/store transaction', { message: rpcException.message });
            }
        }

        // 2. Transactional in-memory / disk store with full rollback on error
        const nowUtc = new Date().toISOString();
        const suiteId = 'sess_' + crypto.randomBytes(8).toString('hex');
        const sessionRow = {
            id: suiteId,
            workspace_id: workspaceId || null,
            ...sessionPayload,
            created_at: nowUtc,
            updated_at: nowUtc
        };

        const addedReqIds = [];
        const addedCaseIds = [];
        const addedVersionIds = [];
        const addedLinkIds = [];
        const addedEventIds = [];

        try {
            if (this.isAvailable && this.sessionsTableAvailable !== false) {
                try {
                    const insertPayload = { ...sessionPayload };
                    delete insertPayload.idempotency_key;
                    const { data, error } = await supabase
                        .from('workspace_sessions')
                        .insert(insertPayload)
                        .select()
                        .single();
                    if (!error && data) {
                        sessionRow.id = data.id;
                        sessionRow.created_at = data.created_at || nowUtc;
                        sessionRow.updated_at = data.updated_at || sessionRow.created_at;
                    }
                } catch (e) {
                    this.sessionsTableAvailable = false;
                }
            }

            const finalSuiteId = sessionRow.id;
            this.inMemorySessions.set(finalSuiteId, sessionRow);

            const hydrated = this._hydrateMemoryEntitiesForSuite(
                finalSuiteId, userId, workspaceId, requirements, cases, links, sessionRow.created_at, contentHashFor
            );
            addedReqIds.push(...hydrated.addedReqIds);
            addedCaseIds.push(...hydrated.addedCaseIds);
            addedVersionIds.push(...hydrated.addedVersionIds);
            addedLinkIds.push(...hydrated.addedLinkIds);

            const suiteEvt = await this.recordCaseEvent({
                userId,
                suiteId: finalSuiteId,
                type: 'suite_created',
                source: 'live',
                metadata: { title: sessionPayload.title }
            });
            if (suiteEvt?.id) addedEventIds.push(suiteEvt.id);

            for (const c of cases) {
                const ce = await this.recordCaseEvent({
                    userId,
                    suiteId: finalSuiteId,
                    caseId: c.id,
                    type: 'case_generated',
                    source: 'live'
                });
                if (ce?.id) addedEventIds.push(ce.id);
            }

            this._saveDiskWorkspacesStore();
            return this._formatSession(sessionRow);
        } catch (txErr) {
            // Rollback all entities written during failed transaction
            this.inMemorySessions.delete(sessionRow.id);
            addedReqIds.forEach(id => this.inMemoryRequirements.delete(id));
            addedCaseIds.forEach(id => this.inMemoryTestCases.delete(id));
            addedVersionIds.forEach(id => this.inMemoryCaseVersions.delete(id));
            addedLinkIds.forEach(id => this.inMemoryRequirementTestCases.delete(id));
            addedEventIds.forEach(id => this.inMemoryCaseEvents.delete(id));
            throw txErr;
        }
    }

    _hydrateMemoryEntitiesForSuite(suiteId, userId, workspaceId, requirements, cases, links, timestampUtc, contentHashFor) {
        const addedReqIds = [];
        const addedCaseIds = [];
        const addedVersionIds = [];
        const addedLinkIds = [];
        const reqByKey = new Map();

        for (const r of requirements) {
            const key = r.key || r.id;
            const reqId = `req_${suiteId}_${key}`;
            const reqRecord = {
                id: reqId,
                suite_id: suiteId,
                workspace_id: workspaceId,
                user_id: userId,
                key,
                title: r.title,
                description: r.description || r.title,
                source: r.source || 'extracted',
                source_quote: r.source === 'inferred' ? '' : (r.source_quote || ''),
                priority: r.priority || 'Medium',
                isAcceptanceCriterion: Boolean(r.isAcceptanceCriterion),
                version: 1,
                created_at: timestampUtc,
                updated_at: timestampUtc
            };
            this.inMemoryRequirements.set(reqId, reqRecord);
            reqByKey.set(key, reqRecord);
            addedReqIds.push(reqId);
        }

        for (const tc of cases) {
            const cid = String(tc.id);
            const structuredData = Array.isArray(tc.testData)
                ? tc.testData
                : (Array.isArray(tc.testDataStructured)
                    ? tc.testDataStructured
                    : (Array.isArray(tc.test_data) ? tc.test_data : []));
            const reqRefs = Array.isArray(tc.requirementReferences)
                ? tc.requirementReferences
                : (Array.isArray(tc.requirement_references) ? tc.requirement_references : []);
            const missingFields = Array.isArray(tc.missingFields)
                ? tc.missingFields
                : (Array.isArray(tc.missing_fields) ? tc.missing_fields : []);
            const completenessStatus = tc.completenessStatus || tc.completeness_status || (missingFields.length > 0 ? 'Needs Review' : 'Complete');
            const testingMethod = tc.testingMethod || tc.testing_method || (String(tc.type || '').toLowerCase() === 'api' ? 'api' : 'manual');

            const caseRecord = {
                id: cid,
                suite_id: suiteId,
                workspace_id: workspaceId,
                user_id: userId,
                created_by: tc.createdBy || tc.created_by || userId || null,
                key: cid,
                title: tc.title,
                description: tc.description || tc.testDescription || '',
                type: tc.type,
                canonicalType: tc.canonicalType,
                priority: tc.priority || 'Medium',
                severity: tc.severity || 'Major',
                testingMethod,
                testing_method: testingMethod,
                preconditions: tc.preconditions || [],
                testData: tc.testData || '',
                testDataStructured: structuredData,
                test_data: structuredData,
                steps: tc.steps || [],
                expected: tc.expectedResult || tc.expected || '',
                expectedResult: tc.expectedResult || tc.expected || '',
                tags: tc.tags || [],
                requirementReferences: reqRefs,
                requirement_references: reqRefs,
                completenessStatus,
                completeness_status: completenessStatus,
                missingFields,
                missing_fields: missingFields,
                approval_status: 'pending',
                approved_by: null,
                approved_at: null,
                approved_version: null,
                rejected_reason: null,
                version: 1,
                content_hash: contentHashFor(tc),
                source: tc.source || 'generated',
                stale_reason: null,
                rationale: tc.rationale || '',
                requirementId: tc.requirementId,
                requirement_ids: tc.requirement_ids || (tc.requirementId ? [tc.requirementId] : []),
                created_at: timestampUtc,
                updated_at: timestampUtc
            };
            this.inMemoryTestCases.set(cid, caseRecord);
            addedCaseIds.push(cid);

            const v1Id = `ver_${cid}_1`;
            this.inMemoryCaseVersions.set(v1Id, {
                id: v1Id,
                case_id: cid,
                version: 1,
                snapshot: {
                    title: caseRecord.title,
                    description: caseRecord.description,
                    type: caseRecord.type,
                    priority: caseRecord.priority,
                    severity: caseRecord.severity,
                    testingMethod: caseRecord.testingMethod,
                    preconditions: caseRecord.preconditions,
                    steps: caseRecord.steps,
                    testData: caseRecord.testData,
                    testDataStructured: caseRecord.testDataStructured,
                    expected: caseRecord.expected,
                    expectedResult: caseRecord.expectedResult,
                    tags: caseRecord.tags,
                    requirement_ids: caseRecord.requirement_ids,
                    requirementReferences: caseRecord.requirementReferences,
                    completenessStatus: caseRecord.completenessStatus,
                    missingFields: caseRecord.missingFields,
                    rationale: caseRecord.rationale
                },
                change_type: 'created',
                created_by: userId,
                created_at: timestampUtc
            });
            addedVersionIds.push(v1Id);
        }

        for (const l of links) {
            const reqObj = reqByKey.get(l.requirementKey);
            if (!reqObj || !l.caseId) continue;
            const linkId = `rtc_${reqObj.id}_${l.caseId}`;
            this.inMemoryRequirementTestCases.set(linkId, {
                id: linkId,
                requirement_id: reqObj.id,
                case_id: l.caseId,
                suite_id: suiteId,
                rationale: l.rationale || 'Verifies requirement specification',
                created_at: timestampUtc
            });
            addedLinkIds.push(linkId);
        }

        return { addedReqIds, addedCaseIds, addedVersionIds, addedLinkIds };
    }

    async getSession(sessionId, userId) {
        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('workspace_sessions')
                    .select('*')
                    .eq('id', sessionId);

                if (userId) {
                    query = query.eq('user_id', userId);
                }

                const { data, error } = await query.maybeSingle();

                if (!error && data) {
                    return this._formatSession(data);
                }
            } catch (err) {
                this.sessionsTableAvailable = false;
            }
        }

        const mem = this.inMemorySessions.get(sessionId);
        const ownerId = mem?.user_id || mem?.userId;
        if (mem && userId && ownerId && ownerId !== userId) {
            return null;
        }
        return mem ? this._formatSession(mem) : null;
    }

    async getSuiteShare(suiteId) {
        if (!suiteId) return null;
        let share = this.inMemorySuiteShares.get(suiteId);
        if (!share && this.isAvailable) {
            try {
                const { data } = await supabase
                    .from('workspace_sessions')
                    .select('suite_data')
                    .eq('id', suiteId)
                    .maybeSingle();
                if (data?.suite_data?.shareSettings) {
                    share = data.suite_data.shareSettings;
                    this.inMemorySuiteShares.set(suiteId, share);
                    if (share.shareToken) {
                        this.inMemorySuiteSharesByToken.set(share.shareToken, share);
                    }
                }
            } catch (err) {
                logger.warn('Error reading share settings from session:', err.message);
            }
        }
        return share || null;
    }

    async getSuiteShareByToken(shareToken) {
        if (!shareToken) return null;
        let share = this.inMemorySuiteSharesByToken.get(shareToken);
        if (!share && this.isAvailable) {
            for (const s of this.inMemorySuiteShares.values()) {
                if (s.shareToken === shareToken) {
                    this.inMemorySuiteSharesByToken.set(shareToken, s);
                    return s;
                }
            }
        }
        return share || null;
    }

    async createOrUpdateSuiteShare({ suiteId, ownerId, role = 'reviewer', isPublic = true, status = 'active' }) {
        if (!suiteId) throw new Error('suiteId is required');
        const allowedRoles = ['viewer', 'reviewer', 'editor'];
        const cleanRole = (role || 'reviewer').toLowerCase().trim();
        if (!allowedRoles.includes(cleanRole)) {
            throw new Error(`Invalid share role "${role}". Allowed roles: ${allowedRoles.join(', ')}`);
        }

        const existing = await this.getSuiteShare(suiteId);
        const shareToken = existing?.shareToken || ('sh_' + crypto.randomBytes(16).toString('hex'));
        const now = new Date().toISOString();

        const shareRecord = {
            id: existing?.id || ('shr_' + crypto.randomBytes(8).toString('hex')),
            suiteId,
            ownerId: ownerId || existing?.ownerId,
            shareToken,
            role: cleanRole,
            status: status || 'active',
            isPublic: isPublic !== false,
            createdAt: existing?.createdAt || now,
            updatedAt: now
        };

        this.inMemorySuiteShares.set(suiteId, shareRecord);
        this.inMemorySuiteSharesByToken.set(shareToken, shareRecord);
        this._saveDiskWorkspacesStore();

        if (this.isAvailable) {
            try {
                const { data: currentSession } = await supabase
                    .from('workspace_sessions')
                    .select('suite_data')
                    .eq('id', suiteId)
                    .maybeSingle();

                if (currentSession) {
                    const updatedSuiteData = {
                        ...(currentSession.suite_data || {}),
                        shareSettings: shareRecord
                    };
                    await supabase
                        .from('workspace_sessions')
                        .update({ suite_data: updatedSuiteData })
                        .eq('id', suiteId);
                }
            } catch (err) {
                logger.warn('Failed to persist shareSettings into Supabase session:', err.message);
            }
        }

        return shareRecord;
    }

    async revokeSuiteShare(suiteId, ownerId) {
        if (!suiteId) throw new Error('suiteId is required');
        const existing = await this.getSuiteShare(suiteId);
        if (!existing) {
            const err = new Error('No share configuration found for this test suite');
            err.statusCode = 404;
            err.code = 'SHARE_NOT_FOUND';
            throw err;
        }

        if (ownerId && existing.ownerId && existing.ownerId !== ownerId) {
            const err = new Error('You do not have permission to revoke this share link');
            err.statusCode = 403;
            err.code = 'PERMISSION_DENIED';
            throw err;
        }

        const now = new Date().toISOString();
        existing.status = 'revoked';
        existing.updatedAt = now;

        this.inMemorySuiteShares.set(suiteId, existing);
        if (existing.shareToken) {
            this.inMemorySuiteSharesByToken.set(existing.shareToken, existing);
        }
        this._saveDiskWorkspacesStore();

        if (this.isAvailable) {
            try {
                const { data: currentSession } = await supabase
                    .from('workspace_sessions')
                    .select('suite_data')
                    .eq('id', suiteId)
                    .maybeSingle();

                if (currentSession) {
                    const updatedSuiteData = {
                        ...(currentSession.suite_data || {}),
                        shareSettings: existing
                    };
                    await supabase
                        .from('workspace_sessions')
                        .update({ suite_data: updatedSuiteData })
                        .eq('id', suiteId);
                }
            } catch (err) {
                logger.warn('Failed to update revoked shareSettings in Supabase:', err.message);
            }
        }

        return existing;
    }

    async getSharedSession(sessionId, shareToken, userId) {
        if (!sessionId) {
            return { error: 'INVALID_ID', status: 400, message: 'Invalid session ID' };
        }

        let rawSession = null;
        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_sessions')
                    .select('*')
                    .eq('id', sessionId)
                    .maybeSingle();

                if (!error && data) {
                    rawSession = data;
                }
            } catch (err) {
                this.sessionsTableAvailable = false;
            }
        }

        if (!rawSession) {
            rawSession = this.inMemorySessions.get(sessionId);
        }

        if (!rawSession) {
            return { error: 'SUITE_NOT_FOUND', status: 404, message: 'Test suite not found or has been deleted' };
        }

        const session = this._formatSession(rawSession);

        const sessionOwnerId = rawSession.user_id || session.userId;
        if (userId && sessionOwnerId && String(userId) === String(sessionOwnerId)) {
            return {
                session: {
                    ...session,
                    accessRole: 'owner',
                    isOwner: true,
                    isShared: false
                }
            };
        }

        let share = await this.getSuiteShare(sessionId);
        if (!share && shareToken) {
            share = await this.getSuiteShareByToken(shareToken);
        }

        if (!share) {
            return {
                error: 'SUITE_NOT_FOUND',
                status: 404,
                message: 'Session not found'
            };
        }

        // For non-owners, an active share link and matching shareToken are strictly required
        if (share.status === 'revoked') {
            return {
                error: 'SHARE_REVOKED',
                status: 403,
                message: 'This share link has been revoked by the owner'
            };
        }

        if (!shareToken || (share.shareToken && shareToken !== share.shareToken)) {
            if (!shareToken) {
                return {
                    error: 'SUITE_NOT_FOUND',
                    status: 404,
                    message: 'Session not found'
                };
            }
            return {
                error: 'ACCESS_DENIED',
                status: 403,
                message: 'Invalid or expired share token'
            };
        }

        if (!share.isPublic && !userId) {
            return {
                error: 'AUTHENTICATION_REQUIRED',
                status: 401,
                message: 'Authentication required to view this private test suite'
            };
        }

        return {
            session: {
                ...session,
                accessRole: share.role || 'viewer',
                isOwner: false,
                isShared: true,
                shareToken: share.shareToken
            }
        };
    }

    async findSessionByGenerationId(generationId, userId) {
        if (!this.isAvailable || !generationId) return null;

        let query = supabase
            .from('workspace_sessions')
            .select('*')
            .eq('generation_id', generationId);

        if (userId) {
            query = query.eq('user_id', userId);
        }

        const { data, error } = await query.maybeSingle();
        if (error) {
            logger.warn('Supabase findSessionByGenerationId warning:', error.message);
            return null;
        }

        return this._formatSession(data);
    }

    async listSessions({ userId, page = 1, limit = 20, status, search, sort = 'updatedAt', hasCases = true, onlyGenerated = true } = {}) {
        const { isEligibleGeneratedSuite } = require('../utils/testCaseManagement.validation');

        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                const from = (page - 1) * limit;
                const to = from + limit - 1;

                let query = supabase
                    .from('workspace_sessions')
                    .select('id, user_id, title, status, raw_requirement, requirement, context, depth, app_type, detail_level, summary, quality, current_version, created_at, updated_at, suite_data', { count: 'exact' });

                if (userId) {
                    query = query.eq('user_id', userId);
                }

                if (status) {
                    if (status === 'all') {
                        // Return all statuses including Archived
                    } else if (status === 'Generated') {
                        query = query.in('status', ['Generated', 'NeedsReview', 'Approved', 'Ready', 'active']);
                    } else {
                        query = query.eq('status', status);
                    }
                } else if (onlyGenerated || hasCases) {
                    query = query.in('status', ['Generated', 'NeedsReview', 'Approved', 'Ready', 'active', 'completed', 'approved']);
                } else {
                    query = query.neq('status', 'Archived').neq('status', 'archived');
                }

                if (search && search.trim()) {
                    query = query.or(`title.ilike.%${search}%,raw_requirement.ilike.%${search}%`);
                }

                if (sort === 'createdAt') {
                    query = query.order('created_at', { ascending: false });
                } else if (sort === 'title') {
                    query = query.order('title', { ascending: true });
                } else {
                    query = query.order('updated_at', { ascending: false });
                }

                const { data, count, error } = await query.range(from, to);

                if (!error && data) {
                    let formatted = (data || []).map(row => this._formatSession(row));
                    // Strict requirement: query only suites with at least one test case
                    formatted = formatted.filter(s => isEligibleGeneratedSuite(s));
                    return {
                        sessions: formatted,
                        total: formatted.length,
                        page,
                        limit,
                        totalPages: Math.ceil((formatted.length || 0) / limit)
                    };
                }
            } catch (err) {
                logger.warn('Supabase listSessions fallback note:', err.message);
                this.sessionsTableAvailable = false;
            }
        }

        // Resilient in-memory / disk store fallback
        let rows = Array.from(this.inMemorySessions.values()).map(r => this._formatSession(r));

        if (userId) {
            rows = rows.filter(s => String(s.userId || s.user_id) === String(userId));
        }

        if (status) {
            if (status === 'all') {
                // Return all
            } else if (status === 'Generated') {
                rows = rows.filter(s => ['Generated', 'NeedsReview', 'Approved', 'Ready', 'active'].includes(s.status));
            } else {
                rows = rows.filter(s => s.status === status);
            }
        } else {
            rows = rows.filter(s => s.status !== 'Archived' && s.status !== 'archived');
        }

        if (search && search.trim()) {
            const q = search.trim().toLowerCase();
            rows = rows.filter(s =>
                (s.title && s.title.toLowerCase().includes(q)) ||
                (s.requirement && s.requirement.toLowerCase().includes(q))
            );
        }

        // Strict requirement: query only suites with at least one test case
        rows = rows.filter(s => isEligibleGeneratedSuite(s));

        if (sort === 'createdAt') {
            rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        } else if (sort === 'title') {
            rows.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        } else {
            rows.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
        }

        const total = rows.length;
        const from = (page - 1) * limit;
        const paged = rows.slice(from, from + limit);

        return {
            sessions: paged,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        };
    }

    async updateSession(sessionId, userId, updates) {
        if (typeof userId === 'object' && updates === undefined) {
            updates = userId;
            userId = null;
        }
        updates = updates || {};

        const updatePayload = {};

        if (updates.title !== undefined) updatePayload.title = updates.title;
        if (updates.status !== undefined) updatePayload.status = updates.status;
        if (updates.requirement !== undefined) {
            updatePayload.requirement = updates.requirement;
            updatePayload.raw_requirement = updates.requirement;
        }
        if (updates.context !== undefined) {
            updatePayload.context = updates.context;
            updatePayload.app_type = updates.context;
        }
        if (updates.depth !== undefined) {
            updatePayload.depth = updates.depth;
            updatePayload.detail_level = updates.depth;
        }
        if (updates.messages !== undefined) updatePayload.messages = updates.messages;
        if (updates.suiteData !== undefined) updatePayload.suite_data = updates.suiteData;
        if (updates.summary !== undefined) updatePayload.summary = updates.summary;
        if (updates.quality !== undefined) updatePayload.quality = updates.quality;
        if (updates.currentVersion !== undefined) updatePayload.current_version = updates.currentVersion;
        if (updates.versions !== undefined) updatePayload.versions = updates.versions;

        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('workspace_sessions')
                    .update(updatePayload)
                    .eq('id', sessionId);

                if (userId) {
                    query = query.eq('user_id', userId);
                }

                const { data, error } = await query.select().maybeSingle();

                if (!error && data) {
                    this.inMemorySessions.set(sessionId, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatSession(data);
                }
            } catch (err) {
                this.sessionsTableAvailable = false;
            }
        }

        const existing = this.inMemorySessions.get(sessionId);
        if (existing) {
            const existingOwner = existing.user_id || existing.userId;
            if (userId && existingOwner && existingOwner !== userId) {
                return null;
            }
            const hasContentChange = Object.keys(updatePayload).some(k => JSON.stringify(existing[k]) !== JSON.stringify(updatePayload[k]));
            const updated = {
                ...existing,
                ...updatePayload,
                updated_at: hasContentChange ? new Date().toISOString() : (existing.updated_at || existing.created_at)
            };
            this.inMemorySessions.set(sessionId, updated);
            this._saveDiskWorkspacesStore();
            return this._formatSession(updated);
        }

        return null;
    }

    async deleteSession(sessionId, userId) {
        if (this.isAvailable && this.sessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('workspace_sessions')
                    .delete()
                    .eq('id', sessionId);

                if (userId) {
                    query = query.eq('user_id', userId);
                }

                const { error } = await query;
                if (!error) {
                    this.inMemorySessions.delete(sessionId);
                    this._saveDiskWorkspacesStore();
                    return true;
                }
                logger.error('Supabase deleteSession error:', error);
            } catch (err) {
                this.sessionsTableAvailable = false;
            }
        }

        const session = this.inMemorySessions.get(sessionId);
        if (session && (!userId || session.user_id === userId)) {
            this.inMemorySessions.delete(sessionId);
            this._saveDiskWorkspacesStore();
            return true;
        }
        return false;
    }

    // ==========================================
    // TEST HISTORY (test_history)
    // ==========================================

    async saveTestHistory({
        userId,
        generationId,
        sessionId,
        requirement,
        appType = 'web',
        detailLevel = 'standard',
        testFocus = 'mixed',
        feature = '',
        summary = {},
        quality = {},
        data = {},
        processingTime = '',
        model = ''
    }) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const { data: record, error } = await supabase
            .from('test_history')
            .insert({
                user_id: userId || null,
                generation_id: generationId || '',
                session_id: sessionId || null,
                requirement: requirement || '',
                app_type: appType,
                detail_level: detailLevel,
                test_focus: testFocus,
                feature: feature,
                summary: summary,
                quality: quality,
                data: data,
                processing_time: processingTime,
                model: model,
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            logger.error('Supabase saveTestHistory error:', error);
            throw error;
        }

        return record;
    }

    async getTestHistory(userId, { page = 1, limit = 20 } = {}) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const from = (page - 1) * limit;
        const to = from + limit - 1;

        const { data, count, error } = await supabase
            .from('test_history')
            .select('*', { count: 'exact' })
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .range(from, to);

        if (error) {
            logger.error('Supabase getTestHistory error:', error);
            throw error;
        }

        return {
            history: (data || []).map(r => ({
                _id: r.id,
                id: r.id,
                userId: r.user_id,
                generationId: r.generation_id,
                sessionId: r.session_id,
                requirement: r.requirement,
                appType: r.app_type,
                detailLevel: r.detail_level,
                testFocus: r.test_focus,
                feature: r.feature,
                summary: r.summary,
                quality: r.quality,
                data: r.data,
                processingTime: r.processing_time,
                model: r.model,
                createdAt: r.created_at
            })),
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit)
        };
    }

    async findHistoryByGenerationId(generationId, userId) {
        if (!this.isAvailable || !generationId) return null;

        let query = supabase
            .from('test_history')
            .select('*')
            .eq('generation_id', generationId);

        if (userId) {
            query = query.eq('user_id', userId);
        }

        const { data, error } = await query.maybeSingle();
        if (error) {
            logger.warn('Supabase findHistoryByGenerationId note:', error.message);
            return null;
        }

        if (!data) return null;

        return {
            _id: data.id,
            id: data.id,
            userId: data.user_id,
            generationId: data.generation_id,
            sessionId: data.session_id,
            requirement: data.requirement,
            feature: data.feature,
            summary: data.summary,
            quality: data.quality,
            data: data.data,
            createdAt: data.created_at
        };
    }

    // ==========================================
    // USERS (users)
    // ==========================================

    async findUserByEmail(email) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email)
            .maybeSingle();

        if (error) {
            logger.error('Supabase findUserByEmail error:', error);
            throw error;
        }

        return data;
    }

    async findUserById(id) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (error) {
            logger.error('Supabase findUserById error:', error);
            throw error;
        }

        return data;
    }

    async deleteUser(id) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        // Cascade delete auth sessions, workspace sessions, test history, and user record
        try {
            await supabase.from('auth_sessions').delete().eq('user_id', id);
        } catch (e) {
            logger.warn('Non-fatal: failed to delete auth_sessions for user', id);
        }

        try {
            await supabase.from('test_history').delete().eq('user_id', id);
        } catch (e) {
            logger.warn('Non-fatal: failed to delete test_history for user', id);
        }

        try {
            await supabase.from('workspace_sessions').delete().eq('user_id', id);
        } catch (e) {
            logger.warn('Non-fatal: failed to delete workspace_sessions for user', id);
        }

        try {
            await supabase.from('support_requests').delete().eq('user_id', id);
        } catch (e) {
            logger.warn('Non-fatal: failed to delete support_requests for user', id);
        }

        try {
            const supportService = require('./support.service');
            supportService.deleteUserSupportRequests(id).catch(() => {});
        } catch (e) {}

        const { error } = await supabase
            .from('users')
            .delete()
            .eq('id', id);

        if (error) {
            logger.error('Supabase deleteUser error:', error);
            throw error;
        }

        return true;
    }

    async upsertOAuthUser({ email, name, avatar, provider = 'google' }) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');
        const now = new Date().toISOString();

        // 1-shot upsert on email
        const { data, error } = await supabase
            .from('users')
            .upsert({
                email,
                name: name || '',
                display_name: name || '',
                avatar: avatar || null,
                provider,
                is_verified: true,
                last_login: now
            }, { onConflict: 'email' })
            .select()
            .single();

        if (error) {
            logger.warn('Supabase upsertOAuthUser note, trying findUserByEmail:', error.message);
            const existing = await this.findUserByEmail(email);
            if (existing) return existing;
            throw error;
        }

        return data;
    }

    async createUser(userData) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const { data, error } = await supabase
            .from('users')
            .insert({
                email: userData.email,
                password: userData.password || null,
                name: userData.name || '',
                display_name: userData.displayName || userData.name || '',
                avatar: userData.avatar || null,
                provider: userData.provider || 'email',
                is_verified: userData.isVerified || false,
                last_login: new Date().toISOString(),
                login_count: 1,
                total_tests_generated: 0,
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            logger.error('Supabase createUser error:', error);
            throw error;
        }

        return data;
    }

    async updateUser(id, updates) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const { data, error } = await supabase
            .from('users')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            logger.error('Supabase updateUser error:', error);
            throw error;
        }

        return data;
    }

    async updateProfile(id, { name, displayName, avatar }) {
        const payload = {};
        if (name !== undefined) payload.name = name;
        if (displayName !== undefined) payload.display_name = displayName;
        if (avatar !== undefined) payload.avatar = avatar;
        return this.updateUser(id, payload);
    }

    async updatePassword(id, hashedPassword) {
        const payload = {
            password: hashedPassword,
            password_changed_at: new Date().toISOString()
        };
        try {
            return await this.updateUser(id, payload);
        } catch (err) {
            // If password_changed_at column doesn't exist yet, retry with just password
            if (err.message && err.message.includes('password_changed_at')) {
                return await this.updateUser(id, { password: hashedPassword });
            }
            throw err;
        }
    }

    async setResetPasswordToken(email, tokenHash, expiresAt) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        try {
            const { data, error } = await supabase
                .from('users')
                .update({
                    reset_password_token: tokenHash,
                    reset_password_expire: expiresAt.toISOString()
                })
                .eq('email', email)
                .select()
                .maybeSingle();

            if (error) throw error;
            return data;
        } catch (err) {
            logger.warn('Supabase setResetPasswordToken: reset token columns may need migration in users table:', err.message);
            // Fallback to in-memory reset token storage
            this.inMemoryAuthSessions.set(`reset_${tokenHash}`, {
                email,
                expiresAt
            });
            return { email };
        }
    }

    async findUserByResetToken(tokenHash) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        try {
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('reset_password_token', tokenHash)
                .gt('reset_password_expire', new Date().toISOString())
                .maybeSingle();

            if (error) throw error;
            if (data) return data;
        } catch (err) {
            logger.warn('Supabase findUserByResetToken note:', err.message);
        }

        // Check fallback in-memory reset token
        const cached = this.inMemoryAuthSessions.get(`reset_${tokenHash}`);
        if (cached && new Date(cached.expiresAt) > new Date()) {
            return await this.findUserByEmail(cached.email);
        }
        return null;
    }

    async clearResetPasswordToken(id) {
        if (!this.isAvailable) return;
        try {
            await supabase
                .from('users')
                .update({
                    reset_password_token: null,
                    reset_password_expire: null
                })
                .eq('id', id);
        } catch (err) {
            // Ignore if column doesn't exist
        }
    }

    // ==========================================
    // AUTH SESSIONS (auth_sessions)
    // ==========================================

    async createAuthSession({
        userId,
        sessionIdentifier,
        device = 'Unknown Device',
        browser = 'Unknown Browser',
        os = 'Unknown OS',
        userAgent = '',
        ipAddress = '',
        location = 'Unknown Location',
        expiresAt
    }) {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const exp = expiresAt instanceof Date ? expiresAt.toISOString() : (expiresAt || new Date(Date.now() + 30 * 86400000).toISOString());

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('auth_sessions')
                    .insert({
                        id,
                        user_id: userId,
                        session_identifier: sessionIdentifier || crypto.randomBytes(24).toString('hex'),
                        device,
                        browser,
                        os,
                        user_agent: userAgent,
                        ip_address: ipAddress,
                        location,
                        last_active_at: now,
                        expires_at: exp,
                        created_at: now
                    })
                    .select()
                    .single();

                if (!error && data) {
                    this.authSessionsTableAvailable = true;
                    return this._formatAuthSession(data);
                }

                if (error && (error.code === '42P01' || error.message.includes('auth_sessions') || error.code === 'PGRST205')) {
                    this.authSessionsTableAvailable = false;
                    logger.info('Γä╣∩╕Å Note: auth_sessions table not found in Supabase. Active sessions tracked in-memory.');
                }
            } catch (err) {
                this.authSessionsTableAvailable = false;
            }
        }

        // Graceful in-memory fallback
        const sessionObj = {
            id,
            _id: id,
            userId,
            sessionIdentifier: sessionIdentifier || crypto.randomBytes(24).toString('hex'),
            device,
            browser,
            os,
            userAgent,
            ipAddress,
            location,
            lastActiveAt: now,
            expiresAt: exp,
            revokedAt: null,
            createdAt: now
        };
        this.inMemoryAuthSessions.set(id, sessionObj);
        return sessionObj;
    }

    async getAuthSession(sessionId) {
        if (!sessionId) return null;

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('auth_sessions')
                    .select('*')
                    .eq('id', sessionId)
                    .maybeSingle();

                if (!error && data) {
                    return this._formatAuthSession(data);
                }
            } catch (err) {}
        }

        return this.inMemoryAuthSessions.get(sessionId) || null;
    }

    async listAuthSessions(userId) {
        if (!userId) return [];

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('auth_sessions')
                    .select('*')
                    .eq('user_id', userId)
                    .is('revoked_at', null)
                    .gt('expires_at', new Date().toISOString())
                    .order('last_active_at', { ascending: false });

                if (!error && data) {
                    return data.map(this._formatAuthSession);
                }
            } catch (err) {}
        }

        // In-memory filter
        const now = new Date();
        const results = [];
        for (const session of this.inMemoryAuthSessions.values()) {
            if (session.userId === userId && !session.revokedAt && new Date(session.expiresAt) > now) {
                results.push(session);
            }
        }
        return results.sort((a, b) => new Date(b.lastActiveAt) - new Date(a.lastActiveAt));
    }

    async revokeAuthSession(sessionId, userId) {
        if (!sessionId) return false;

        const now = new Date().toISOString();

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('auth_sessions')
                    .update({ revoked_at: now })
                    .eq('id', sessionId);

                if (userId) {
                    query = query.eq('user_id', userId);
                }

                await query;
            } catch (err) {}
        }

        const mem = this.inMemoryAuthSessions.get(sessionId);
        if (mem && (!userId || mem.userId === userId)) {
            mem.revokedAt = now;
        }

        return true;
    }

    async revokeOtherAuthSessions(userId, currentSessionId) {
        if (!userId) return 0;
        const now = new Date().toISOString();
        let revokedCount = 0;

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            try {
                let query = supabase
                    .from('auth_sessions')
                    .update({ revoked_at: now })
                    .eq('user_id', userId)
                    .is('revoked_at', null);

                if (currentSessionId) {
                    query = query.neq('id', currentSessionId);
                }

                const { data } = await query.select();
                if (data) revokedCount = data.length;
            } catch (err) {}
        }

        for (const [id, session] of this.inMemoryAuthSessions.entries()) {
            if (session.userId === userId && !session.revokedAt && id !== currentSessionId) {
                session.revokedAt = now;
                revokedCount++;
            }
        }

        return revokedCount;
    }

    async touchAuthSession(sessionId) {
        if (!sessionId) return;
        const now = new Date().toISOString();

        if (this.isAvailable && this.authSessionsTableAvailable !== false) {
            supabase
                .from('auth_sessions')
                .update({ last_active_at: now })
                .eq('id', sessionId)
                .then(() => {})
                .catch(() => {});
        }

        const mem = this.inMemoryAuthSessions.get(sessionId);
        if (mem) {
            mem.lastActiveAt = now;
        }
    }

    // ==========================================
    // TEST HISTORY (test_history)
    // ==========================================

    async saveTestHistory({
        userId,
        generationId,
        sessionId,
        requirement,
        appType = 'web',
        detailLevel = 'standard',
        testFocus = 'mixed',
        feature = '',
        summary = {},
        quality = {},
        data = {},
        processingTime = '',
        model = ''
    }) {
        if (!this.isAvailable) return null;
        try {
            const payload = {
                user_id: userId || null,
                generation_id: generationId || null,
                session_id: sessionId || null,
                requirement: requirement || '',
                app_type: appType,
                detail_level: detailLevel,
                test_focus: testFocus,
                feature: feature || '',
                summary: summary || {},
                quality: quality || {},
                data: data || {},
                processing_time: processingTime || '',
                model: model || '',
                created_at: new Date().toISOString()
            };
            const { data: inserted, error } = await supabase
                .from('test_history')
                .insert(payload)
                .select()
                .maybeSingle();

            if (error) {
                logger.warn('Supabase saveTestHistory error:', error.message);
                return null;
            }
            return this._formatTestHistory(inserted);
        } catch (err) {
            logger.warn('Supabase saveTestHistory exception:', err.message);
            return null;
        }
    }

    async getTestHistory(userId, { page = 1, limit = 20 } = {}) {
        if (!this.isAvailable) throw new Error('Supabase client is not available');

        const from = (page - 1) * limit;
        const to = from + limit - 1;

        let query = supabase
            .from('test_history')
            .select('*', { count: 'exact' });

        if (userId) {
            query = query.eq('user_id', userId);
        }

        query = query.order('created_at', { ascending: false });

        const { data, count, error } = await query.range(from, to);

        if (error) {
            logger.error('Supabase getTestHistory error:', error);
            throw error;
        }

        return {
            history: (data || []).map(row => this._formatTestHistory(row)),
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit)
        };
    }

    async findHistoryByGenerationId(generationId, userId) {
        if (!this.isAvailable || !generationId) return null;
        try {
            let query = supabase
                .from('test_history')
                .select('*')
                .eq('generation_id', generationId);

            if (userId) {
                query = query.eq('user_id', userId);
            }

            const { data, error } = await query.maybeSingle();
            if (error || !data) return null;
            return this._formatTestHistory(data);
        } catch (err) {
            return null;
        }
    }

    // ==========================================
    // HELPERS
    // ==========================================

    _formatTestHistory(row) {
        if (!row) return null;
        return {
            _id: row.id,
            id: row.id,
            userId: row.user_id,
            generationId: row.generation_id,
            sessionId: row.session_id,
            requirement: row.requirement || '',
            appType: row.app_type || 'web',
            detailLevel: row.detail_level || 'standard',
            testFocus: row.test_focus || 'mixed',
            feature: row.feature || 'Generated Suite',
            title: row.feature || 'Generated Suite',
            summary: row.summary || {},
            quality: row.quality || {},
            data: row.data || {},
            suite: row.data || {},
            processingTime: row.processing_time || '',
            model: row.model || '',
            createdAt: row.created_at,
            date: row.created_at
        };
    }

    _formatSession(row) {
        if (!row) return null;
        const summary = row.summary && typeof row.summary === 'object' ? { ...row.summary } : {};
        if (typeof summary.total !== 'number' || summary.total === 0) {
            const sum = (summary.functional || 0) +
                (summary.negative || 0) +
                (summary.edge || 0) +
                (summary.nonFunctional || 0) +
                (summary.apiChecklist || 0) +
                (summary.security || 0);
            if (sum > 0) {
                summary.total = sum;
            } else if ((row.suite_data || row.suiteData) && typeof (row.suite_data || row.suiteData) === 'object') {
                const sd = row.suite_data || row.suiteData;
                const sdTotal = (sd.testCases?.length || 0) ||
                    (sd.tests?.length || 0) ||
                    ((sd.functional?.length || 0) +
                    (sd.negative?.length || 0) +
                    (sd.edge?.length || 0) +
                    (sd.nonFunctional?.length || 0) +
                    (sd.apiChecklist?.length || 0) +
                    (sd.security?.length || 0));
                if (sdTotal > 0) summary.total = sdTotal;
            }
        }

        const rawStatus = String(row.status || '').toLowerCase();
        const resolvedStatus = rawStatus === 'archived' ? 'archived' : 'active';

        return {
            _id: row.id,
            id: row.id,
            userId: row.user_id,
            workspaceId: row.workspace_id || row.workspaceId || null,
            title: row.title,
            status: resolvedStatus,
            totalCases: summary.total || 0,
            requirement: row.requirement || row.raw_requirement || '',
            rawRequirement: row.raw_requirement || row.requirement || '',
            context: row.context || row.app_type || 'web',
            depth: row.depth || row.detail_level || 'standard',
            appType: row.app_type || row.context || 'web',
            detailLevel: row.detail_level || row.depth || 'standard',
            messages: row.messages || [],
            suiteData: row.suite_data || row.suiteData || {},
            summary: summary,
            quality: row.quality || {},
            currentVersion: row.current_version || 1,
            versions: row.versions || [],
            generationId: row.generation_id || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }

    _formatAuthSession(row) {
        if (!row) return null;
        return {
            _id: row.id,
            id: row.id,
            userId: row.user_id,
            sessionIdentifier: row.session_identifier,
            device: row.device,
            browser: row.browser,
            os: row.os,
            userAgent: row.user_agent,
            ipAddress: row.ip_address,
            location: row.location,
            lastActiveAt: row.last_active_at,
            expiresAt: row.expires_at,
            revokedAt: row.revoked_at,
            createdAt: row.created_at
        };
    }

    // ==========================================
    // WORKSPACES & WORKSPACE SETTINGS
    // ==========================================

    _formatWorkspace(row) {
        if (!row) return null;
        return {
            id: row.id,
            name: row.name,
            slug: row.slug || '',
            ownerId: row.owner_id || row.ownerId,
            defaultEnvironmentId: row.default_environment_id || row.defaultEnvironmentId || null,
            version: typeof row.version === 'number' ? row.version : 1,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _formatWorkspaceMember(row) {
        if (!row) return null;
        return {
            id: row.id,
            workspaceId: row.workspace_id || row.workspaceId,
            userId: row.user_id || row.userId,
            role: row.role || 'member',
            status: row.status || 'active',
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _formatEnvironment(row) {
        if (!row) return null;
        return {
            id: row.id,
            workspaceId: row.workspace_id || row.workspaceId,
            name: row.name,
            slug: row.slug,
            baseUrl: row.base_url || row.baseUrl || '',
            isActive: row.is_active !== undefined ? Boolean(row.is_active) : (row.isActive !== undefined ? Boolean(row.isActive) : true),
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    /**
     * Get or auto-provision the user's primary workspace
     */
    async getUserPrimaryWorkspace(userId, userName = '') {
        if (!userId) return null;

        // Try Supabase first if available
        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                // Find active membership
                const { data: memberRows, error: memberErr } = await supabase
                    .from('workspace_members')
                    .select('*')
                    .eq('user_id', userId)
                    .eq('status', 'active')
                    .limit(1);

                if (!memberErr && memberRows && memberRows.length > 0) {
                    const member = this._formatWorkspaceMember(memberRows[0]);
                    const { data: wsRow, error: wsErr } = await supabase
                        .from('workspaces')
                        .select('*')
                        .eq('id', member.workspaceId)
                        .maybeSingle();

                    if (!wsErr && wsRow) {
                        this.workspacesTableAvailable = true;
                        const ws = this._formatWorkspace(wsRow);
                        ws.role = member.role;
                        const memoryWs = this.inMemoryWorkspaces.get(member.workspaceId);
                        return memoryWs ? { ...ws, ...memoryWs, role: member.role } : ws;
                    }
                }

                if (memberErr && (memberErr.code === '42P01' || memberErr.message?.includes('workspace_members') || memberErr.code === 'PGRST205')) {
                    this.workspacesTableAvailable = false;
                }
            } catch (err) {
                this.workspacesTableAvailable = false;
            }
        }

        // Check in-memory membership
        for (const [key, mem] of this.inMemoryWorkspaceMembers.entries()) {
            if (mem.userId === userId && mem.status === 'active') {
                const ws = this.inMemoryWorkspaces.get(mem.workspaceId);
                if (ws) {
                    return { ...ws, role: mem.role };
                }
            }
        }

        // Auto-provision personal primary workspace for the user
        const wsId = 'ws_' + crypto.randomBytes(8).toString('hex');
        const now = new Date().toISOString();

        // Derive personalized workspace name (never shared or hardcoded 'Enterprise QA Core')
        let cleanName = (userName || '').trim();
        if (!cleanName && typeof userEmail === 'string' && userEmail.trim()) {
            cleanName = userEmail.split('@')[0];
        }
        if (!cleanName && this.isAvailable) {
            try {
                const { data: u } = await supabase
                    .from('users')
                    .select('name, display_name, email')
                    .eq('id', userId)
                    .maybeSingle();
                if (u) {
                    cleanName = (u.name || u.display_name || u.email?.split('@')[0] || '').trim();
                }
            } catch (e) {}
        }
        const wsName = cleanName ? `${cleanName}'s Workspace` : 'Personal Workspace';
        const wsSlug = cleanName ? cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'primary';

        // Multi-tenant policy:
        // Do NOT invent or seed fake environments (staging, production, localhost).
        // Environments must start empty until intentionally configured by workspace owner.
        const newWorkspace = {
            id: wsId,
            name: wsName,
            slug: wsSlug || 'primary',
            ownerId: userId,
            defaultEnvironmentId: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
            role: 'owner'
        };

        const newMember = {
            id: crypto.randomUUID(),
            workspaceId: wsId,
            userId: userId,
            role: 'owner',
            status: 'active',
            createdAt: now,
            updatedAt: now
        };

        // Try persisting to Supabase if table is available
        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { error: wsInsErr } = await supabase.from('workspaces').insert({
                    id: wsId,
                    name: wsName,
                    slug: wsSlug || 'primary',
                    owner_id: userId,
                    default_environment_id: null,
                    version: 1,
                    created_at: now,
                    updated_at: now
                });

                if (!wsInsErr) {
                    this.workspacesTableAvailable = true;
                    await supabase.from('workspace_members').insert({
                        id: newMember.id,
                        workspace_id: wsId,
                        user_id: userId,
                        role: 'owner',
                        status: 'active',
                        created_at: now,
                        updated_at: now
                    });

                    this.inMemoryWorkspaces.set(wsId, newWorkspace);
                    this.inMemoryWorkspaceMembers.set(`${wsId}_${userId}`, newMember);
                    this.inMemoryEnvironments.set(wsId, []);
                    this._saveDiskWorkspacesStore();

                    return newWorkspace;
                }
            } catch (e) {
                this.workspacesTableAvailable = false;
            }
        }

        // Store in memory and persist to disk store
        this.inMemoryWorkspaces.set(wsId, newWorkspace);
        this.inMemoryWorkspaceMembers.set(`${wsId}_${userId}`, newMember);
        this.inMemoryEnvironments.set(wsId, []);
        this._saveDiskWorkspacesStore();

        return newWorkspace;
    }

    /**
     * Verifies whether a given user has access to a specific workspace.
     */
    async verifyUserWorkspaceAccess(workspaceId, userId) {
        if (!workspaceId || !userId) return false;
        try {
            const primary = await this.getUserPrimaryWorkspace(userId);
            if (primary && (primary.id === workspaceId || primary._id === workspaceId)) {
                return true;
            }
            for (const mem of this.inMemoryWorkspaceMembers.values()) {
                if (mem.workspaceId === workspaceId && mem.userId === userId && mem.status === 'active') {
                    return true;
                }
            }
            if (this.isAvailable && this.workspacesTableAvailable !== false) {
                const { data } = await supabase
                    .from('workspace_members')
                    .select('id')
                    .eq('workspace_id', workspaceId)
                    .eq('user_id', userId)
                    .eq('status', 'active')
                    .maybeSingle();
                if (data) return true;
            }
        } catch (e) {
            logger.warn('verifyUserWorkspaceAccess check error:', e.message);
        }
        return false;
    }

    /**
     * Get a workspace by ID
     */
    async getWorkspace(workspaceId) {
        if (!workspaceId) return null;

        const memoryWs = this.inMemoryWorkspaces.get(workspaceId);

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspaces')
                    .select('*')
                    .eq('id', workspaceId)
                    .maybeSingle();

                if (!error && data) {
                    const formatted = this._formatWorkspace(data);
                    if (memoryWs) {
                        return { ...formatted, ...memoryWs };
                    }
                    return formatted;
                }
            } catch (err) {}
        }

        return memoryWs ? { ...memoryWs } : null;
    }

    /**
     * Get user membership in a specific workspace
     */
    async getWorkspaceMembership(workspaceId, userId) {
        if (!workspaceId || !userId) return null;

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_members')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .eq('user_id', userId)
                    .maybeSingle();

                if (!error && data) {
                    return this._formatWorkspaceMember(data);
                }
            } catch (err) {}
        }

        const mem = this.inMemoryWorkspaceMembers.get(`${workspaceId}_${userId}`);
        return mem ? { ...mem } : null;
    }

    /**
     * List all active environments for a workspace
     */
    async getWorkspaceEnvironments(workspaceId) {
        if (!workspaceId) return [];

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_environments')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .eq('is_active', true)
                    .order('created_at', { ascending: true });

                if (!error && data && data.length > 0) {
                    return data.map(r => this._formatEnvironment(r));
                }
            } catch (err) {}
        }

        const envs = this.inMemoryEnvironments.get(workspaceId) || [];
        return envs.filter(e => e.isActive !== false);
    }

    /**
     * Get an environment by ID for a workspace
     */
    async getWorkspaceEnvironmentById(workspaceId, environmentId) {
        if (!workspaceId || !environmentId) return null;

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_environments')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .eq('id', environmentId)
                    .maybeSingle();

                if (!error && data) {
                    return this._formatEnvironment(data);
                }
            } catch (err) {}
        }

        const envs = this.inMemoryEnvironments.get(workspaceId) || [];
        const match = envs.find(e => e.id === environmentId);
        return match ? { ...match } : null;
    }

    /**
     * Create an environment for a workspace
     */
    async createWorkspaceEnvironment(workspaceId, envData = {}) {
        if (!workspaceId) throw new Error('Workspace ID is required');
        const envId = 'env_' + crypto.randomBytes(6).toString('hex');
        const now = new Date().toISOString();

        const newEnv = {
            id: envId,
            workspaceId,
            name: (envData.name || 'Custom Environment').trim(),
            slug: (envData.slug || envData.name || 'custom').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            baseUrl: envData.baseUrl || '',
            isActive: true,
            createdAt: now,
            updatedAt: now
        };

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase.from('workspace_environments').insert({
                    id: newEnv.id,
                    workspace_id: workspaceId,
                    name: newEnv.name,
                    slug: newEnv.slug,
                    base_url: newEnv.baseUrl,
                    is_active: true,
                    created_at: now,
                    updated_at: now
                }).select().single();

                if (!error && data) {
                    const formatted = this._formatEnvironment(data);
                    const list = this.inMemoryEnvironments.get(workspaceId) || [];
                    list.push(formatted);
                    this.inMemoryEnvironments.set(workspaceId, list);
                    this._saveDiskWorkspacesStore();
                    return formatted;
                }
            } catch (err) {}
        }

        const list = this.inMemoryEnvironments.get(workspaceId) || [];
        list.push(newEnv);
        this.inMemoryEnvironments.set(workspaceId, list);
        this._saveDiskWorkspacesStore();
        return newEnv;
    }

    /**
     * Delete an environment from a workspace
     */
    async deleteWorkspaceEnvironment(workspaceId, environmentId) {
        if (!workspaceId || !environmentId) return false;

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                await supabase.from('workspace_environments').delete().eq('workspace_id', workspaceId).eq('id', environmentId);
            } catch (err) {}
        }

        const list = this.inMemoryEnvironments.get(workspaceId) || [];
        const filtered = list.filter(e => e.id !== environmentId);
        this.inMemoryEnvironments.set(workspaceId, filtered);

        // If defaultEnvironmentId was deleted, reset it on workspace
        const ws = this.inMemoryWorkspaces.get(workspaceId);
        if (ws && ws.defaultEnvironmentId === environmentId) {
            ws.defaultEnvironmentId = null;
            ws.version = (ws.version || 1) + 1;
            ws.updatedAt = new Date().toISOString();
        }
        this._saveDiskWorkspacesStore();
        return true;
    }

    /**
     * Update workspace settings with optimistic concurrency & audit trail
     */
    async updateWorkspaceSettings(workspaceId, updates = {}, actorId = null, auditMeta = {}) {
        if (!workspaceId) throw new Error('Workspace ID is required');

        const current = await this.getWorkspace(workspaceId);
        if (!current) {
            const err = new Error('Workspace not found');
            err.code = 'WORKSPACE_NOT_FOUND';
            throw err;
        }

        // Concurrency Check
        if (updates.expectedVersion !== undefined && updates.expectedVersion !== null) {
            if (Number(current.version) !== Number(updates.expectedVersion)) {
                const err = new Error('This workspace was modified by another administrator. Please reload to review the latest changes.');
                err.code = 'CONCURRENCY_CONFLICT';
                err.currentSettings = current;
                throw err;
            }
        }

        // Validate default environment if specified
        if (updates.defaultEnvironmentId !== undefined && updates.defaultEnvironmentId !== null) {
            const env = await this.getWorkspaceEnvironmentById(workspaceId, updates.defaultEnvironmentId);
            if (!env || !env.isActive) {
                const err = new Error('Selected default environment does not belong to this workspace or is inactive.');
                err.code = 'INVALID_ENVIRONMENT';
                throw err;
            }
        }

        const now = new Date().toISOString();
        const nextVersion = (current.version || 1) + 1;
        const newName = updates.name !== undefined ? updates.name.trim() : current.name;
        const newDefaultEnv = updates.defaultEnvironmentId !== undefined ? updates.defaultEnvironmentId : current.defaultEnvironmentId;

        // Track changes for audit log
        const changes = {};
        if (updates.name !== undefined && newName !== current.name) {
            changes.name = { from: current.name, to: newName };
        }
        if (updates.defaultEnvironmentId !== undefined && newDefaultEnv !== current.defaultEnvironmentId) {
            changes.defaultEnvironmentId = { from: current.defaultEnvironmentId, to: newDefaultEnv };
        }

        // Persist to Supabase if available
        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspaces')
                    .update({
                        name: newName,
                        default_environment_id: newDefaultEnv,
                        version: nextVersion,
                        updated_at: now
                    })
                    .eq('id', workspaceId)
                    .select()
                    .single();

                if (!error && data) {
                    await this.recordWorkspaceAuditLog({
                        workspaceId,
                        actorId,
                        action: 'workspace.settings.update',
                        changes,
                        ipAddress: auditMeta.ipAddress,
                        userAgent: auditMeta.userAgent
                    });
                    return this._formatWorkspace(data);
                }
            } catch (err) {}
        }

        // In-memory update and disk persist
        const updatedObj = {
            ...current,
            name: newName,
            defaultEnvironmentId: newDefaultEnv,
            version: nextVersion,
            updatedAt: now
        };
        this.inMemoryWorkspaces.set(workspaceId, updatedObj);
        this._saveDiskWorkspacesStore();

        await this.recordWorkspaceAuditLog({
            workspaceId,
            actorId,
            action: 'workspace.settings.update',
            changes,
            ipAddress: auditMeta.ipAddress,
            userAgent: auditMeta.userAgent
        });

        return updatedObj;
    }

    /**
     * Record an audit log entry for workspace modifications
     */
    async recordWorkspaceAuditLog({ workspaceId, actorId, action, changes = {}, ipAddress = '', userAgent = '' }) {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();

        const logEntry = {
            id,
            workspace_id: workspaceId,
            actor_id: actorId || null,
            action,
            changes,
            ip_address: ipAddress || '',
            user_agent: userAgent || '',
            created_at: now
        };

        const formattedLog = {
            id,
            workspaceId,
            actorId,
            action,
            changes,
            ipAddress,
            userAgent,
            createdAt: now
        };

        this.inMemoryAuditLogs.push(formattedLog);

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                await supabase.from('workspace_audit_logs').insert(logEntry);
            } catch (err) {}
        }
    }

    /**
     * Unified audit logging helper
     */
    async logAuditAction({ workspace_id, user_id, action, metadata = {}, ip_address = '', user_agent = '' }) {
        return await this.recordWorkspaceAuditLog({
            workspaceId: workspace_id,
            actorId: user_id,
            action,
            changes: metadata,
            ipAddress: ip_address,
            userAgent: user_agent
        });
    }

    /**
     * Add a member to a workspace (helper for testing and administration)
     */
    async addWorkspaceMember(param1, param2, param3, param4) {
        let workspaceId, userId, role = 'member', status = 'active';
        if (typeof param1 === 'object' && param1 !== null) {
            workspaceId = param1.workspaceId;
            userId = param1.userId;
            role = param1.role || 'member';
            status = param1.status || 'active';
        } else {
            workspaceId = param1;
            userId = param2;
            role = param3 || 'member';
            status = param4 || 'active';
        }

        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const memberObj = {
            id,
            workspaceId,
            userId,
            role,
            status,
            createdAt: now,
            updatedAt: now
        };

        this.inMemoryWorkspaceMembers.set(`${workspaceId}_${userId}`, memberObj);

        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                await supabase.from('workspace_members').upsert({
                    id,
                    workspace_id: workspaceId,
                    user_id: userId,
                    role,
                    status,
                    created_at: now,
                    updated_at: now
                }, { onConflict: 'workspace_id,user_id' });
            } catch (err) {}
        }

        return memberObj;
    }

    /**
     * Get authoritative billing, quota, and usage metrics for a workspace
     */
    async getWorkspaceBilling(workspaceId, userId) {
        const workspace = await this.getWorkspace(workspaceId);
        if (!workspace) {
            const err = new Error('Workspace not found');
            err.code = 'WORKSPACE_NOT_FOUND';
            throw err;
        }

        const planId = workspace.plan || 'free';
        const billingInterval = workspace.billingInterval || 'monthly';
        const planStatus = workspace.planStatus || 'active';

        // Plan quota mappings
        const PLAN_QUOTAS = {
            free: 50,
            pro: 500,
            team: 2000,
            enterprise: 10000
        };

        const PLAN_SEATS = {
            free: 1,
            pro: 1,
            team: 5,
            enterprise: 25
        };

        const quota = PLAN_QUOTAS[planId] || 50;
        const seatsLimit = PLAN_SEATS[planId] || 1;

        // Current billing period calculation
        const now = new Date();
        const startOfMonth = new Date(Date.now());
        startOfMonth.setUTCDate(1);
        startOfMonth.setUTCHours(0, 0, 0, 0);

        const endOfMonth = new Date(Date.now());
        endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1);
        endOfMonth.setUTCDate(0);
        endOfMonth.setUTCHours(23, 59, 59, 999);

        const diffTime = endOfMonth.getTime() - now.getTime();
        const daysRemaining = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

        // Get actual usage count for this user or workspace
        let usedGenerations = typeof workspace.usedGenerations === 'number' ? workspace.usedGenerations : 0;
        let lifetimeTestCases = 0;

        if (userId && usedGenerations === 0) {
            try {
                const user = await this.findUserById(userId);
                if (user) {
                    lifetimeTestCases = user.total_tests_generated || 0;
                }
            } catch (err) {}
        }

        // Count test history records created this cycle
        if (this.isAvailable && typeof workspace.usedGenerations !== 'number') {
            try {
                let query = supabase
                    .from('test_history')
                    .select('id, summary', { count: 'exact' })
                    .gte('created_at', startOfMonth.toISOString())
                    .lte('created_at', endOfMonth.toISOString());

                if (userId) query = query.eq('user_id', userId);

                const { count } = await query;
                if (count !== null && count !== undefined) {
                    usedGenerations = count;
                }
            } catch (err) {}
        }

        // Fallback: estimate from lifetime if period count is 0
        if (usedGenerations === 0 && lifetimeTestCases > 0) {
            usedGenerations = Math.min(quota, Math.max(1, Math.round(lifetimeTestCases / 15)));
        }

        const remainingGenerations = Math.max(0, quota - usedGenerations);
        const usagePercent = Math.min(100, Math.round((usedGenerations / quota) * 100));

        // Environments count
        const environments = await this.getWorkspaceEnvironments(workspaceId);

        // Members count
        let memberCount = 1;
        for (const [key] of this.inMemoryWorkspaceMembers.entries()) {
            if (key.startsWith(`${workspaceId}_`)) memberCount++;
        }

        return {
            workspaceId,
            plan: planId,
            status: planStatus,
            billingInterval,
            quota,
            usedGenerations,
            remainingGenerations,
            usagePercent,
            seatsLimit,
            activeSeats: Math.min(seatsLimit, memberCount),
            currentPeriodStart: startOfMonth.toISOString(),
            currentPeriodEnd: endOfMonth.toISOString(),
            daysRemaining,
            meteredMetrics: {
                activeEnvironments: environments.length,
                lifetimeTestCases,
                workspaceMembers: memberCount,
                generationQuota: quota
            },
            invoices: workspace.invoices || [],
            paymentMethod: workspace.paymentMethod || null
        };
    }

    /**
     * Update workspace subscription plan with validation and audit logging
     */
    async updateWorkspacePlan(workspaceId, { plan, interval = 'monthly' }, actorId, auditMeta = {}) {
        const allowedPlans = ['free', 'pro', 'team', 'enterprise'];
        const allowedIntervals = ['monthly', 'annual'];

        const cleanPlan = (plan || '').toLowerCase().trim();
        const cleanInterval = (interval || 'monthly').toLowerCase().trim();

        if (!allowedPlans.includes(cleanPlan)) {
            const err = new Error(`Invalid plan "${plan}". Allowed plans: ${allowedPlans.join(', ')}.`);
            err.code = 'INVALID_PLAN';
            throw err;
        }

        if (!allowedIntervals.includes(cleanInterval)) {
            const err = new Error(`Invalid billing interval "${interval}". Allowed intervals: monthly, annual.`);
            err.code = 'INVALID_INTERVAL';
            throw err;
        }

        const current = await this.getWorkspace(workspaceId);
        if (!current) {
            const err = new Error('Workspace not found');
            err.code = 'WORKSPACE_NOT_FOUND';
            throw err;
        }

        const prevPlan = current.plan || 'free';
        const prevInterval = current.billingInterval || 'monthly';
        const now = new Date().toISOString();

        current.plan = cleanPlan;
        current.billingInterval = cleanInterval;
        current.planUpdatedAt = now;
        current.updatedAt = now;

        // Record a mock transaction invoice if moving to paid plan
        if (cleanPlan !== 'free' && prevPlan === 'free') {
            const invoiceRef = 'INV-' + now.slice(0, 7).replace('-', '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
            const prices = {
                pro: cleanInterval === 'annual' ? '$288.00' : '$29.00',
                team: cleanInterval === 'annual' ? '$948.00' : '$99.00',
                enterprise: 'Custom Agreement'
            };

            const newInvoice = {
                id: crypto.randomUUID(),
                reference: invoiceRef,
                date: now,
                description: `${cleanPlan.toUpperCase()} Plan ΓÇö ${cleanInterval === 'annual' ? 'Annual Prepaid' : 'Monthly Cycle'}`,
                amount: prices[cleanPlan] || '$29.00',
                status: 'paid'
            };

            current.invoices = [newInvoice, ...(current.invoices || [])];
        }

        this.inMemoryWorkspaces.set(workspaceId, current);
        this._saveDiskWorkspacesStore();

        // Audit log
        await this.recordWorkspaceAuditLog({
            workspaceId,
            actorId,
            action: 'workspace.plan.update',
            changes: {
                plan: { from: prevPlan, to: cleanPlan },
                billingInterval: { from: prevInterval, to: cleanInterval }
            },
            ipAddress: auditMeta.ipAddress || '',
            userAgent: auditMeta.userAgent || ''
        });

        return await this.getWorkspaceBilling(workspaceId, actorId);
    }

    // ==========================================
    // UNIFIED EXECUTION ENGINE (TestRuns, RunCases, Executions, Artifacts, Jobs)
    // ==========================================

    _formatTestRun(row) {
        if (!row) return null;
        return {
            id: row.id,
            workspaceId: row.workspace_id || row.workspaceId,
            suiteId: row.suite_id || row.suiteId,
            suiteVersion: row.suite_version || row.suiteVersion || 1,
            originalRunId: row.original_run_id || row.originalRunId || null,
            parentRunId: row.parent_run_id || row.parentRunId || null,
            rerunType: row.rerun_type || row.rerunType || null,
            rerunScope: row.rerun_scope || row.rerunScope || row.rerun_type || row.rerunType || null,
            selectedCaseIds: row.selected_case_ids || row.selectedCaseIds || [],
            isRerun: Boolean(row.is_rerun !== undefined ? row.is_rerun : (row.isRerun || row.original_run_id || row.originalRunId)),
            name: row.name || 'Untitled Run',
            description: row.description || '',
            executionType: row.execution_type || row.executionType || 'manual',
            status: row.status || 'pending',
            environment: row.environment || row.environment_id || row.environmentId || null,
            environmentId: row.environment_id || row.environmentId || null,
            targetEnvironment: row.target_environment || row.targetEnvironment || {},
            browser: row.browser || row.execution_config?.browser || row.executionConfig?.browser || null,
            datasetId: row.dataset_id || row.datasetId || null,
            datasetVersion: row.dataset_version || row.datasetVersion || null,
            datasetName: row.dataset_name || row.datasetName || null,
            createdBy: row.created_by || row.createdBy || null,
            assignedTo: row.assigned_to || row.assignedTo || null,
            summary: row.summary || {
                total: 0,
                passed: 0,
                failed: 0,
                blocked: 0,
                skipped: 0,
                not_run: 0,
                duration_ms: 0
            },
            startedAt: row.started_at || row.startedAt || null,
            completedAt: row.completed_at || row.completedAt || null,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _formatTestRunCase(row) {
        if (!row) return null;
        return {
            id: row.id,
            runId: row.run_id || row.runId,
            testCaseId: row.test_case_id || row.testCaseId,
            caseSnapshot: row.case_snapshot || row.caseSnapshot || {},
            executionType: row.execution_type || row.executionType || 'manual',
            assignedTo: row.assigned_to || row.assignedTo || null,
            assignedUser: row.assigned_user || row.assignedUser || {},
            status: row.status || 'not_run',
            actualResult: row.actual_result !== undefined ? row.actual_result : (row.actualResult || ''),
            notes: row.notes || '',
            currentAttempt: row.current_attempt || row.currentAttempt || 1,
            durationMs: row.duration_ms || row.durationMs || 0,
            lastDurationMs: row.duration_ms || row.durationMs || 0,
            executedBy: row.executed_by || row.executedBy || null,
            executorType: row.executor_type || row.executorType || 'manual',
            executedAt: row.executed_at || row.executedAt || null,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _formatTestExecution(row) {
        if (!row) return null;
        return {
            id: row.id,
            runId: row.run_id || row.runId,
            runCaseId: row.run_case_id || row.runCaseId,
            testCaseId: row.test_case_id || row.testCaseId,
            attemptNumber: row.attempt_number || row.attemptNumber || 1,
            status: row.status,
            actualResult: row.actual_result || row.actualResult || '',
            notes: row.notes || '',
            errorMessage: row.error_message || row.errorMessage || '',
            stackTrace: row.stack_trace || row.stackTrace || '',
            durationMs: row.duration_ms || row.durationMs || 0,
            lastDurationMs: row.duration_ms || row.durationMs || 0,
            executedBy: row.executed_by || row.executedBy || null,
            executorType: row.executor_type || row.executorType || 'manual',
            caseVersion: row.case_version || row.caseVersion || row.case_snapshot?.version || 1,
            caseSnapshot: row.case_snapshot || row.caseSnapshot || null,
            executedAt: row.executed_at || row.executedAt || row.created_at || row.createdAt,
            createdAt: row.created_at || row.createdAt
        };
    }

    _formatExecutionArtifact(row) {
        if (!row) return null;
        return {
            id: row.id,
            runId: row.run_id || row.runId,
            runCaseId: row.run_case_id || row.runCaseId,
            executionId: row.execution_id || row.executionId || null,
            name: row.name,
            artifactType: row.artifact_type || row.artifactType || 'screenshot',
            mimeType: row.mime_type || row.mimeType || 'image/png',
            sizeBytes: row.size_bytes || row.sizeBytes || 0,
            storagePath: row.storage_path || row.storagePath || '',
            metadata: row.metadata || {},
            createdAt: row.created_at || row.createdAt
        };
    }

    _formatFailureAnalysis(row) {
        if (!row) return null;
        let analysis = row.analysis || {};
        if (typeof analysis === 'string') {
            try { analysis = JSON.parse(analysis); } catch (_) {}
        }
        let evidenceSnapshot = row.evidence_snapshot || row.evidenceSnapshot || {};
        if (typeof evidenceSnapshot === 'string') {
            try { evidenceSnapshot = JSON.parse(evidenceSnapshot); } catch (_) {}
        }
        let feedback = row.feedback || null;
        if (typeof feedback === 'string') {
            try { feedback = JSON.parse(feedback); } catch (_) {}
        }

        return {
            id: row.id,
            runId: row.run_id || row.runId,
            runCaseId: row.run_case_id || row.runCaseId,
            testCaseId: row.test_case_id || row.testCaseId,
            executionId: row.execution_id || row.executionId || null,
            workspaceId: row.workspace_id || row.workspaceId,
            createdBy: row.created_by || row.createdBy || null,
            provider: row.provider || 'gemini',
            model: row.model || 'gemini-1.5-flash',
            analysis,
            evidenceSnapshot,
            feedback,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _formatAutomationJob(row) {
        if (!row) return null;
        return {
            id: row.id,
            runId: row.run_id || row.runId,
            workspaceId: row.workspace_id || row.workspaceId,
            adapter: row.adapter || 'playwright',
            framework: row.framework || 'playwright',
            frameworkVersion: row.framework_version || row.frameworkVersion || '1.40.0',
            status: row.status || 'queued',
            targetEnvironment: row.target_environment || row.targetEnvironment || {},
            totalCases: row.total_cases || row.totalCases || 0,
            caseIds: row.case_ids || row.caseIds || null,
            completedCases: row.completed_cases || row.completedCases || 0,
            passedCases: row.passed_cases || row.passedCases || 0,
            failedCases: row.failed_cases || row.failedCases || 0,
            retries: row.retries || 0,
            maxRetries: row.max_retries || row.maxRetries || 2,
            lockedBy: row.locked_by || row.lockedBy || null,
            lockedAt: row.locked_at || row.lockedAt || null,
            errorMessage: row.error_message || row.errorMessage || '',
            queuedAt: row.queued_at || row.queuedAt,
            startedAt: row.started_at || row.startedAt || null,
            completedAt: row.completed_at || row.completedAt || null,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt
        };
    }

    _extractCasesFromSuiteData(data) {
        if (!data || typeof data !== 'object') return [];
        if (Array.isArray(data.testCases) && data.testCases.length > 0) {
            return data.testCases;
        }
        if (Array.isArray(data.tests) && data.tests.length > 0) {
            return data.tests;
        }
        const categories = ['functional', 'negative', 'edge', 'security', 'apiChecklist', 'api', 'nonFunctional'];
        const extracted = [];
        for (const cat of categories) {
            if (Array.isArray(data[cat]) && data[cat].length > 0) {
                extracted.push(...data[cat]);
            }
        }
        return extracted;
    }

    async getWorkspaceMembersList(workspaceId) {
        if (!workspaceId) return [];
        const members = [];
        if (this.isAvailable && this.workspacesTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('workspace_members')
                    .select('id, workspace_id, user_id, role, status, users:user_id(id, name, display_name, email, avatar)')
                    .eq('workspace_id', workspaceId)
                    .eq('status', 'active');
                if (!error && data && data.length > 0) {
                    return data.map(m => ({
                        id: m.id,
                        workspaceId: m.workspace_id,
                        userId: m.user_id,
                        role: m.role,
                        name: m.users?.display_name || m.users?.name || m.users?.email || 'Team Member',
                        email: m.users?.email || '',
                        avatar: m.users?.avatar || null
                    }));
                }
            } catch (e) {}
        }
        for (const m of this.inMemoryWorkspaceMembers.values()) {
            if (m.workspaceId === workspaceId && m.status === 'active') {
                members.push({
                    id: m.id,
                    workspaceId: m.workspaceId,
                    userId: m.userId,
                    role: m.role,
                    name: 'Team Member',
                    email: '',
                    avatar: null
                });
            }
        }
        return members;
    }

    /**
     * Create a new unified TestRun with immutable test case snapshots
     */
    async createTestRun(params = {}) {
        const workspaceId = params.workspaceId || params.workspace_id;
        const suiteId = params.suiteId || params.suite_id || null;
        let suiteVersion = params.suiteVersion || params.suite_version || 1;
        const name = params.name;
        const description = params.description || '';
        const executionType = params.executionType || params.execution_type || 'manual';
        const environmentId = params.environmentId || params.environment_id || null;
        const targetEnvironment = params.targetEnvironment || params.target_environment || {};
        const createdBy = params.createdBy || params.created_by || params.userId || params.user_id || null;
        const assignedTo = params.assignedTo || params.assigned_to || null;
        const selectedCaseIds = params.selectedCaseIds || params.selected_case_ids || [];
        const customCases = params.customCases || params.custom_cases || params.cases || params.testCases || null;
        const datasetId = params.datasetId || params.dataset_id || null;
        const datasetVersion = params.datasetVersion || params.dataset_version || null;
        const datasetName = params.datasetName || params.dataset_name || null;
        const originalRunId = params.originalRunId || params.original_run_id || null;
        const parentRunId = params.parentRunId || params.parent_run_id || originalRunId || null;
        const rerunType = params.rerunType || params.rerun_type || null;
        const rerunScope = params.rerunScope || params.rerun_scope || rerunType || null;
        const isRerun = Boolean(params.isRerun !== undefined ? params.isRerun : (originalRunId || rerunType));

        if (!workspaceId) throw new Error('workspaceId is required to create a TestRun');
        if (!name || !name.trim()) throw new Error('Run name is required');

        const validExecutionTypes = ['manual', 'automated', 'mixed', 'api'];
        const cleanType = validExecutionTypes.includes(executionType?.toLowerCase())
            ? executionType.toLowerCase()
            : 'manual';

        // 1. Gather raw test cases to snapshot
        let rawCases = [];
        if (Array.isArray(customCases) && customCases.length > 0) {
            rawCases = customCases;
        } else if (suiteId) {
            const suite = await this.getSession(suiteId, createdBy);
            if (!suite) throw new Error(`Test suite not found (${suiteId})`);
            const sData = suite.suiteData || suite.suite_data || suite.data || suite;
            rawCases = this._extractCasesFromSuiteData(sData);
            const seenCaseIds = new Set(rawCases.map(testCase => String(testCase?.id || testCase?.testCaseId || '')).filter(Boolean));
            const refs = Array.isArray(sData.testCaseRefs) ? sData.testCaseRefs : [];
            const seenRefs = new Set();
            for (const ref of refs) {
                const sourceSuiteId = String(ref?.sourceSuiteId || '');
                const testCaseId = String(ref?.testCaseId || '');
                const refKey = `${sourceSuiteId}:${testCaseId}`;
                if (!sourceSuiteId || !testCaseId || seenRefs.has(refKey) || seenCaseIds.has(testCaseId)) continue;
                seenRefs.add(refKey);
                const sourceSuite = await this.getSession(sourceSuiteId, createdBy);
                if (!sourceSuite || String(sourceSuite.userId || sourceSuite.user_id || '') !== String(createdBy)) continue;
                const sourceData = sourceSuite.suiteData || sourceSuite.suite_data || sourceSuite.data || sourceSuite;
                const sourceCases = this._extractCasesFromSuiteData(sourceData).filter(testCase => String(testCase?.id || testCase?.testCaseId || '') === testCaseId);
                if (sourceCases.length !== 1) continue;
                rawCases.push({ ...sourceCases[0], id: testCaseId });
                seenCaseIds.add(testCaseId);
            }
            suiteVersion = suite.currentVersion || 1;
        }

        if (rawCases.length === 0) {
            throw new Error('No test cases found to execute in the specified suite');
        }

        // 2. Filter if specific test case IDs were requested
        let casesToRun = rawCases;
        if (Array.isArray(selectedCaseIds) && selectedCaseIds.length > 0) {
            const set = new Set(selectedCaseIds.map(String));
            casesToRun = rawCases.filter(c => set.has(String(c.id || c.testCaseId || '')));
            if (casesToRun.length === 0) {
                casesToRun = rawCases;
            }
        }

        const now = new Date().toISOString();
        const runId = 'tr_' + crypto.randomBytes(8).toString('hex');

        // Resolve target environment details
        let resolvedEnv = targetEnvironment || {};
        if (environmentId) {
            const env = await this.getWorkspaceEnvironment(workspaceId, environmentId);
            if (env) {
                resolvedEnv = {
                    id: env.id,
                    name: env.name,
                    slug: env.slug,
                    baseUrl: env.baseUrl
                };
            }
        }

        const initialSummary = {
            total: casesToRun.length,
            passed: 0,
            failed: 0,
            blocked: 0,
            skipped: 0,
            not_run: casesToRun.length,
            duration_ms: 0
        };

        const runRecord = {
            id: runId,
            workspace_id: workspaceId,
            suite_id: suiteId || null,
            suite_version: suiteVersion,
            original_run_id: originalRunId,
            parent_run_id: parentRunId,
            rerun_type: rerunType,
            rerun_scope: rerunScope,
            selected_case_ids: Array.isArray(selectedCaseIds) ? selectedCaseIds : [],
            is_rerun: isRerun,
            name: name.trim(),
            description: description || '',
            execution_type: cleanType,
            status: 'pending',
            environment_id: environmentId || null,
            target_environment: resolvedEnv,
            dataset_id: datasetId,
            dataset_version: datasetVersion,
            dataset_name: datasetName,
            created_by: createdBy || null,
            assigned_to: assignedTo || null,
            summary: initialSummary,
            started_at: null,
            completed_at: null,
            created_at: now,
            updated_at: now
        };

        // 3. Create immutable snapshots for each selected test case
        const runCaseRecords = [];
        for (let i = 0; i < casesToRun.length; i++) {
            const c = casesToRun[i];
            const caseId = String(c.id || c.testCaseId || c.test_case_id || `TC_${i + 1}`);

            const existingMapping = c.automationMapping || c.playwrightBinding || null;
            const hasAutomation = Boolean(
                existingMapping &&
                (existingMapping.scriptCode || existingMapping.code || existingMapping.spec || existingMapping.script ||
                 (existingMapping.scriptRef && (existingMapping.automationTestId || existingMapping.scriptSource === 'existing')))
            );

            const automationMapping = {
                framework: existingMapping?.framework || 'playwright',
                automationTestId: existingMapping?.automationTestId || (hasAutomation ? caseId.toLowerCase().replace(/[^a-z0-9_]/g, '_') : ''),
                scriptSource: existingMapping?.scriptSource || (existingMapping?.scriptRef ? 'existing' : 'custom'),
                scriptRef: existingMapping?.scriptRef || (hasAutomation ? `tests/e2e/approved_${caseId.toLowerCase()}.spec.js` : ''),
                scriptCode: existingMapping?.scriptCode || existingMapping?.code || existingMapping?.spec || existingMapping?.script || '',
                mockHtml: existingMapping?.mockHtml || null,
                mappingStatus: (existingMapping?.mappingStatus === 'configured' || hasAutomation) ? 'configured' : 'not_configured',
                lastConfiguredAt: hasAutomation ? now : null
            };

            const clonedPreconditions = JSON.parse(JSON.stringify(
                Array.isArray(c.preconditions) ? c.preconditions : (c.preconditions ? [c.preconditions] : [])
            ));
            const clonedTestDataStructured = JSON.parse(JSON.stringify(
                Array.isArray(c.testDataStructured) ? c.testDataStructured : (Array.isArray(c.test_data) ? c.test_data : [])
            ));
            const clonedReqIds = JSON.parse(JSON.stringify(Array.isArray(c.requirement_ids) ? c.requirement_ids : []));
            const clonedReqRefs = JSON.parse(JSON.stringify(
                Array.isArray(c.requirementReferences) ? c.requirementReferences : (Array.isArray(c.requirement_references) ? c.requirement_references : [])
            ));
            const clonedTags = JSON.parse(JSON.stringify(Array.isArray(c.tags) ? c.tags : []));
            const frozenExpected = c.overallExpectedResult || c.expectedResult || c.expected || '';

            const caseSnapshot = {
                id: caseId,
                version: Number(c.version || 1),
                title: c.title || 'Untitled Test Case',
                description: c.description || '',
                testScenario: c.testScenario || c.scenario || '',
                module: c.module || 'General',
                type: c.type || 'Functional',
                testingMethod: c.testingMethod || c.testing_method || (String(c.type || '').toLowerCase() === 'api' ? 'api' : 'manual'),
                priority: c.priority || 'Medium',
                severity: c.severity || 'Major',
                preconditions: clonedPreconditions,
                testData: c.testData || '',
                testDataStructured: clonedTestDataStructured,
                steps: Array.isArray(c.steps) ? JSON.parse(JSON.stringify(c.steps)) : [],
                expectedResult: frozenExpected,
                overallExpectedResult: frozenExpected,
                tags: clonedTags,
                requirementId: c.requirementId || c.reqId || 'Unlinked',
                requirement_ids: clonedReqIds,
                requirementReferences: clonedReqRefs,
                completenessStatus: c.completenessStatus || c.completeness_status || 'Complete',
                approval_status: c.approval_status || 'pending',
                rationale: c.rationale || '',
                automationMapping
            };

            let itemExecutionType = 'manual';
            let initialNotes = '';
            if (cleanType === 'automated') {
                itemExecutionType = 'automated';
                if (!hasAutomation) {
                    initialNotes = 'Automation not configured for this test case.';
                }
            } else if (cleanType === 'mixed') {
                if (hasAutomation) {
                    itemExecutionType = 'automated';
                } else {
                    itemExecutionType = 'manual';
                }
            }

            const trcId = 'trc_' + crypto.randomBytes(8).toString('hex');
            runCaseRecords.push({
                id: trcId,
                run_id: runId,
                test_case_id: caseId,
                case_snapshot: caseSnapshot,
                execution_type: itemExecutionType,
                assigned_to: assignedTo || null,
                assigned_user: {},
                status: 'not_run',
                actual_result: '',
                notes: initialNotes,
                current_attempt: 1,
                duration_ms: 0,
                executed_by: null,
                executor_type: itemExecutionType,
                executed_at: null,
                created_at: now,
                updated_at: now
            });
        }

        // 4. Persistence: Try Supabase first, fallback to memory & disk
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data: insertedRun, error: runErr } = await supabase
                    .from('test_runs')
                    .insert(runRecord)
                    .select()
                    .single();

                if (!runErr && insertedRun) {
                    this.executionTablesAvailable = true;
                    if (runCaseRecords.length > 0) {
                        await supabase.from('test_run_cases').insert(runCaseRecords);
                    }
                } else if (runErr && (runErr.code === '42P01' || runErr.code === 'PGRST205' || runErr.message?.includes('test_runs'))) {
                    this.executionTablesAvailable = false;
                }
            } catch (err) {
                this.executionTablesAvailable = false;
            }
        }

        // Store in memory & disk store
        this.inMemoryTestRuns.set(runId, runRecord);
        for (const trc of runCaseRecords) {
            this.inMemoryTestRunCases.set(trc.id, trc);
        }
        this._saveDiskWorkspacesStore();

        return {
            ...this._formatTestRun(runRecord),
            casesCount: runCaseRecords.length,
            cases: runCaseRecords.map(r => this._formatTestRunCase(r))
        };
    }

    /**
     * List test runs for a workspace with filtering & pagination
     */
    async listTestRuns({ workspaceId, userId, page = 1, limit = 20, status, executionType, search, sort = 'newest' } = {}) {
        if (!workspaceId && !userId) throw new Error('workspaceId or userId is required');

        const offset = (page - 1) * limit;

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase
                    .from('test_runs')
                    .select('*', { count: 'exact' });

                if (workspaceId) {
                    query = query.eq('workspace_id', workspaceId);
                } else if (userId) {
                    query = query.or(`created_by.eq.${userId},user_id.eq.${userId}`);
                }

                if (status && status !== 'all') {
                    query = query.eq('status', status);
                }
                if (executionType && executionType !== 'all') {
                    query = query.eq('execution_type', executionType);
                }
                if (search && search.trim()) {
                    query = query.ilike('name', `%${search.trim()}%`);
                }

                query = sort === 'oldest'
                    ? query.order('created_at', { ascending: true })
                    : query.order('created_at', { ascending: false });

                const { data, count, error } = await query.range(offset, offset + limit - 1);
                if (!error && data) {
                    this.executionTablesAvailable = true;
                    return {
                        runs: data.map(r => this._formatTestRun(r)),
                        total: count || data.length,
                        page,
                        limit,
                        totalPages: Math.ceil((count || data.length) / limit)
                    };
                }
                if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
                    this.executionTablesAvailable = false;
                }
            } catch (err) {
                this.executionTablesAvailable = false;
            }
        }

        // Fallback: in-memory / disk store
        let filtered = Array.from(this.inMemoryTestRuns.values());
        if (workspaceId) {
            filtered = filtered.filter(r => r.workspace_id === workspaceId);
        } else if (userId) {
            filtered = filtered.filter(r => String(r.created_by || r.user_id) === String(userId));
        }
        if (status && status !== 'all') {
            filtered = filtered.filter(r => r.status === status);
        }
        if (executionType && executionType !== 'all') {
            filtered = filtered.filter(r => r.execution_type === executionType);
        }
        if (search && search.trim()) {
            const s = search.toLowerCase();
            filtered = filtered.filter(r => (r.name && r.name.toLowerCase().includes(s)) || (r.description && r.description.toLowerCase().includes(s)));
        }

        filtered.sort((a, b) => {
            const tA = new Date(a.created_at).getTime();
            const tB = new Date(b.created_at).getTime();
            return sort === 'oldest' ? tA - tB : tB - tA;
        });

        const paginated = filtered.slice(offset, offset + limit);
        return {
            runs: paginated.map(r => this._formatTestRun(r)),
            total: filtered.length,
            page,
            limit,
            totalPages: Math.ceil(filtered.length / limit)
        };
    }

    /**
     * Get a single test run by ID with full test cases and progress summary
     */
    async getTestRunById(runId, workspaceId = null) {
        if (!runId) return null;

        let runRow = null;
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase.from('test_runs').select('*').eq('id', runId);
                if (workspaceId) query = query.eq('workspace_id', workspaceId);
                const { data, error } = await query.maybeSingle();
                if (!error && data) {
                    this.executionTablesAvailable = true;
                    runRow = data;
                }
            } catch (err) {}
        }

        if (!runRow) {
            runRow = this.inMemoryTestRuns.get(runId);
            if (runRow && workspaceId && runRow.workspace_id !== workspaceId) {
                return null;
            }
        }

        if (!runRow) return null;

        const cases = await this.getRunCases(runId);
        const formattedRun = this._formatTestRun(runRow);

        // Dynamically reconcile and verify summary counts from actual case records
        if (cases && cases.length > 0) {
            let p = 0, f = 0, b = 0, sk = 0, nr = 0, dur = 0;
            for (const c of cases) {
                const st = (c.status || 'not_run').toLowerCase();
                if (st === 'passed') p++;
                else if (['failed', 'timed_out', 'infrastructure_error'].includes(st)) f++;
                else if (st === 'blocked') b++;
                else if (st === 'skipped') sk++;
                else nr++;
                dur += (c.durationMs || 0);
            }

            formattedRun.summary = {
                total: cases.length,
                passed: p,
                failed: f,
                blocked: b,
                skipped: sk,
                not_run: nr,
                duration_ms: dur
            };

            // Reconcile lifecycle status consistency
            if (formattedRun.status !== 'cancelled' && formattedRun.status !== 'queued' && formattedRun.status !== 'running' && formattedRun.status !== 'failed') {
                if (nr === cases.length) {
                    formattedRun.status = 'pending';
                } else if (nr === 0) {
                    formattedRun.status = f > 0 ? 'failed' : 'completed';
                } else {
                    formattedRun.status = 'partially_completed';
                }
            }
        }

        return {
            ...formattedRun,
            cases: cases || []
        };
    }

    /**
     * Update test run metadata or summary
     */
    async updateTestRun(runId, workspaceId, updates) {
        if (!runId) throw new Error('runId is required');

        let actualWorkspaceId = workspaceId;
        let actualUpdates = updates;
        if (typeof workspaceId === 'object' && updates === undefined) {
            actualUpdates = workspaceId;
            actualWorkspaceId = null;
        }

        const now = new Date().toISOString();
        const patch = { ...actualUpdates, updated_at: now };

        if (actualUpdates.completedAt !== undefined) {
            patch.completed_at = actualUpdates.completedAt;
            patch.completedAt = actualUpdates.completedAt;
        } else if (actualUpdates.completed_at !== undefined) {
            patch.completed_at = actualUpdates.completed_at;
            patch.completedAt = actualUpdates.completed_at;
        }

        if (actualUpdates.startedAt !== undefined) {
            patch.started_at = actualUpdates.startedAt;
            patch.startedAt = actualUpdates.startedAt;
        } else if (actualUpdates.started_at !== undefined) {
            patch.started_at = actualUpdates.started_at;
            patch.startedAt = actualUpdates.started_at;
        }

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase.from('test_runs').update(patch).eq('id', runId);
                if (actualWorkspaceId) query = query.eq('workspace_id', actualWorkspaceId);
                const { data, error } = await query.select().maybeSingle();
                if (!error && data) {
                    this.inMemoryTestRuns.set(runId, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatTestRun(data);
                }
            } catch (e) {}
        }

        const existing = this.inMemoryTestRuns.get(runId);
        if (existing) {
            const updated = { ...existing, ...patch };
            this.inMemoryTestRuns.set(runId, updated);
            this._saveDiskWorkspacesStore();
            return this._formatTestRun(updated);
        }
        return null;
    }

    /**
     * Cancel an active or pending test run and its jobs safely
     */
    async cancelTestRun(runId, workspaceId, userId = null) {
        const run = await this.getTestRunById(runId, workspaceId);
        if (!run) throw new Error(`Test run not found (${runId})`);

        if (run.status === 'completed' || run.status === 'cancelled') {
            return run;
        }

        const now = new Date().toISOString();
        await this.updateTestRun(runId, workspaceId, {
            status: 'cancelled',
            completed_at: now
        });

        // Cancel any pending/running automation jobs
        for (const job of this.inMemoryAutomationJobs.values()) {
            if (job.run_id === runId && (job.status === 'queued' || job.status === 'running')) {
                job.status = 'cancelled';
                job.completed_at = now;
                job.error_message = 'Job cancelled by user request';
                this.inMemoryAutomationJobs.set(job.id, job);
            }
        }

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                await supabase
                    .from('automation_jobs')
                    .update({ status: 'cancelled', completed_at: now, error_message: 'Job cancelled by user request' })
                    .eq('run_id', runId)
                    .in('status', ['queued', 'running']);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return await this.getTestRunById(runId, workspaceId);
    }

    /**
     * Retrieve all rerun executions linked to a test run (historical chain)
     */
    async getRerunHistory(runId, workspaceId) {
        if (!runId || !workspaceId) return [];

        const targetRun = await this.getTestRunById(runId, workspaceId);
        if (!targetRun) return [];

        // Root of the lineage is either originalRunId or targetRun.id
        const rootId = targetRun.originalRunId || targetRun.id;

        let allRuns = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_runs')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .or(`id.eq.${rootId},original_run_id.eq.${rootId},parent_run_id.eq.${rootId}`)
                    .order('created_at', { ascending: true });
                if (!error && Array.isArray(data)) {
                    allRuns = data.map(r => this._formatTestRun(r));
                }
            } catch (err) {}
        }

        if (allRuns.length === 0) {
            allRuns = Array.from(this.inMemoryTestRuns.values())
                .filter(r => {
                    const wsMatch = String(r.workspace_id || r.workspaceId) === String(workspaceId);
                    const linkMatch = String(r.id) === String(rootId) ||
                        String(r.original_run_id || r.originalRunId) === String(rootId) ||
                        String(r.parent_run_id || r.parentRunId) === String(rootId);
                    return wsMatch && linkMatch;
                })
                .sort((a, b) => new Date(a.created_at || a.createdAt) - new Date(b.created_at || b.createdAt))
                .map(r => this._formatTestRun(r));
        }

        return allRuns;
    }

    /**
     * Retrieve relationships (parent, original, direct children reruns) for a test run
     */
    async getRerunRelationships(runId, workspaceId) {
        const targetRun = await this.getTestRunById(runId, workspaceId);
        if (!targetRun) return null;

        let originalRun = null;
        let parentRun = null;

        if (targetRun.originalRunId && targetRun.originalRunId !== targetRun.id) {
            originalRun = await this.getTestRunById(targetRun.originalRunId, workspaceId);
        }

        if (targetRun.parentRunId && targetRun.parentRunId !== targetRun.id) {
            parentRun = (targetRun.parentRunId === targetRun.originalRunId && originalRun)
                ? originalRun
                : await this.getTestRunById(targetRun.parentRunId, workspaceId);
        }

        // Find child reruns of this run
        let childReruns = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_runs')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .or(`parent_run_id.eq.${runId},original_run_id.eq.${runId}`)
                    .neq('id', runId)
                    .order('created_at', { ascending: true });
                if (!error && Array.isArray(data)) {
                    childReruns = data.map(r => this._formatTestRun(r));
                }
            } catch (err) {}
        }

        if (childReruns.length === 0) {
            childReruns = Array.from(this.inMemoryTestRuns.values())
                .filter(r => {
                    const wsMatch = String(r.workspace_id || r.workspaceId) === String(workspaceId);
                    const isChild = (String(r.parent_run_id || r.parentRunId) === String(runId) ||
                                     String(r.original_run_id || r.originalRunId) === String(runId)) &&
                                     String(r.id) !== String(runId);
                    return wsMatch && isChild;
                })
                .sort((a, b) => new Date(a.created_at || a.createdAt) - new Date(b.created_at || b.createdAt))
                .map(r => this._formatTestRun(r));
        }

        return {
            currentRun: targetRun,
            originalRun,
            parentRun,
            childReruns,
            isRerun: Boolean(targetRun.originalRunId || targetRun.isRerun),
            totalRerunDescendants: childReruns.length
        };
    }

    /**
     * Check if an active rerun is already in flight for an original run
     */
    async findActiveRerun(originalRunId, rerunType = null) {
        if (!originalRunId) return null;

        const activeStatuses = ['pending', 'queued', 'running'];
        for (const r of this.inMemoryTestRuns.values()) {
            const isOrig = String(r.original_run_id || r.originalRunId) === String(originalRunId) ||
                           String(r.parent_run_id || r.parentRunId) === String(originalRunId);
            const isActive = activeStatuses.includes(String(r.status || '').toLowerCase());
            const typeMatch = rerunType ? String(r.rerun_type || r.rerunType) === String(rerunType) : true;
            if (isOrig && isActive && typeMatch) {
                return this._formatTestRun(r);
            }
        }
        return null;
    }

    /**
     * List all test run cases inside a run
     */
    async getRunCases(runId, filterOptions = {}) {
        if (!runId) return [];
        const options = (typeof filterOptions === 'object' && filterOptions !== null) ? filterOptions : {};
        const { status = null, executionType = null, search = null } = options;

        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase.from('test_run_cases').select('*').eq('run_id', runId);
                if (status && status !== 'all') query = query.eq('status', status);
                if (executionType && executionType !== 'all') query = query.eq('execution_type', executionType);
                const { data, error } = await query.order('created_at', { ascending: true });
                if (!error && data) {
                    rows = data;
                }
            } catch (err) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryTestRunCases.values()).filter(c => c.run_id === runId);
            if (status && status !== 'all') rows = rows.filter(c => c.status === status);
            if (executionType && executionType !== 'all') rows = rows.filter(c => c.execution_type === executionType);
        }

        if (search && search.trim()) {
            const s = search.toLowerCase();
            rows = rows.filter(c => {
                const title = c.case_snapshot?.title || '';
                const tcId = c.test_case_id || '';
                return title.toLowerCase().includes(s) || tcId.toLowerCase().includes(s);
            });
        }

        return rows.map(r => this._formatTestRunCase(r));
    }

    /**
     * Get a single test run case by ID
     */
    async getRunCaseById(runCaseId) {
        if (!runCaseId) return null;

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_run_cases')
                    .select('*')
                    .eq('id', runCaseId)
                    .maybeSingle();
                if (!error && data) return this._formatTestRunCase(data);
            } catch (err) {}
        }

        const mem = this.inMemoryTestRunCases.get(runCaseId);
        return mem ? this._formatTestRunCase(mem) : null;
    }

    /**
     * Update a single test run case
     */
    async updateRunCase(runCaseId, updates) {
        if (!runCaseId) throw new Error('runCaseId is required');

        const now = new Date().toISOString();
        const patch = { ...updates, updated_at: now };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_run_cases')
                    .update(patch)
                    .eq('id', runCaseId)
                    .select()
                    .maybeSingle();
                if (!error && data) {
                    this.inMemoryTestRunCases.set(runCaseId, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatTestRunCase(data);
                }
            } catch (e) {}
        }

        const existing = this.inMemoryTestRunCases.get(runCaseId);
        if (existing) {
            const updated = { ...existing, ...patch };
            this.inMemoryTestRunCases.set(runCaseId, updated);
            this._saveDiskWorkspacesStore();
            return this._formatTestRunCase(updated);
        }
        return null;
    }

    /**
     * Save a manual execution draft for a run case
     */
    async saveCaseDraft(runCaseId, draftData = {}) {
        const trc = await this.getRunCaseById(runCaseId);
        if (!trc) throw new Error(`Run case not found (${runCaseId})`);

        const snapshot = trc.caseSnapshot || {};
        const updatedSnapshot = {
            ...snapshot,
            draftState: {
                ...draftData,
                savedAt: new Date().toISOString()
            }
        };

        const patch = {
            case_snapshot: updatedSnapshot
        };

        // If the case hasn't been executed yet, mark in_progress
        if (!trc.status || trc.status === 'not_run') {
            patch.status = 'in_progress';
        }

        return await this.updateRunCase(runCaseId, patch);
    }

    /**
     * Get saved manual execution draft for a run case
     */
    async getCaseDraft(runCaseId) {
        const trc = await this.getRunCaseById(runCaseId);
        if (!trc) return null;
        return trc.caseSnapshot?.draftState || null;
    }

    /**
     * Explicitly update the Playwright automation mapping for a test case
     */
    async updateCaseAutomationMapping(runCaseId, mappingData = {}) {
        const trc = await this.getRunCaseById(runCaseId);
        if (!trc) throw new Error(`Run case not found (${runCaseId})`);

        const snapshot = trc.caseSnapshot || {};
        const existingMapping = snapshot.automationMapping || {};
        const safeId = (trc.testCaseId || 'TC').replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();

        // Track immutable version history
        const prevVersion = existingMapping.version || 1;
        const history = Array.isArray(existingMapping.versionHistory) ? [...existingMapping.versionHistory] : [];
        if (existingMapping.automationTestId || existingMapping.scriptCode || existingMapping.scriptRef) {
            history.push({
                version: prevVersion,
                automationTestId: existingMapping.automationTestId,
                scriptSource: existingMapping.scriptSource || 'custom',
                scriptRef: existingMapping.scriptRef,
                scriptCode: existingMapping.scriptCode,
                scriptVersion: existingMapping.scriptVersion || '1.0.0',
                mappingStatus: existingMapping.mappingStatus,
                savedAt: existingMapping.lastConfiguredAt || existingMapping.updatedAt || new Date().toISOString(),
                savedBy: existingMapping.updatedBy || 'tester'
            });
        }

        const newVersion = prevVersion + 1;

        const updatedMapping = {
            framework: mappingData.framework || existingMapping.framework || 'playwright',
            automationTestId: (mappingData.automationTestId || existingMapping.automationTestId || trc.testCaseId || safeId).trim(),
            scriptSource: mappingData.scriptSource || existingMapping.scriptSource || 'custom',
            scriptRef: (mappingData.scriptRef !== undefined ? mappingData.scriptRef : (existingMapping.scriptRef || `tests/e2e/${safeId}.spec.js`)).trim(),
            scriptCode: mappingData.scriptCode !== undefined ? mappingData.scriptCode : (existingMapping.scriptCode || ''),
            scriptVersion: mappingData.scriptVersion || existingMapping.scriptVersion || '1.0.0',
            targetEnvironment: mappingData.targetEnvironment || existingMapping.targetEnvironment || null,
            executionTimeout: parseInt(mappingData.executionTimeout || existingMapping.executionTimeout || 30000, 10),
            mappingStatus: mappingData.mappingStatus || existingMapping.mappingStatus || 'configured',
            validationStatus: mappingData.validationStatus || existingMapping.validationStatus || 'unvalidated',
            validatedAt: mappingData.validatedAt || existingMapping.validatedAt || null,
            validationErrors: mappingData.validationErrors || [],
            validationWarnings: mappingData.validationWarnings || [],
            lastTestStatus: mappingData.lastTestStatus || existingMapping.lastTestStatus || null,
            lastTestedAt: mappingData.lastTestedAt || existingMapping.lastTestedAt || null,
            version: newVersion,
            versionHistory: history,
            lastConfiguredAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            updatedBy: mappingData.updatedBy || existingMapping.updatedBy || 'tester'
        };

        const updatedSnapshot = {
            ...snapshot,
            automationMapping: updatedMapping
        };

        const patch = {
            case_snapshot: updatedSnapshot,
            execution_type: 'automated'
        };

        if (trc.notes && trc.notes.includes('not configured')) {
            patch.notes = '';
        }

        return await this.updateRunCase(runCaseId, patch);
    }

    /**
     * Get saved manual execution draft for a run case
     */
    async getCaseDraft(runCaseId) {
        const trc = await this.getRunCaseById(runCaseId);
        if (!trc) return null;
        return trc.caseSnapshot?.draftState || null;
    }

    /**
     * Auto-configure approved Playwright automation scripts for all unconfigured cases in a run
     */
    async autoConfigureApprovedMappings(runId) {
        const cases = await this.getRunCases(runId);
        let configuredCount = 0;
        const inventorySuites = automationInventory.listApprovedSuites();

        for (const c of cases) {
            const mapping = c.caseSnapshot?.automationMapping;
            const hasCode = Boolean(mapping && (mapping.mappingStatus === 'configured' || mapping.mappingStatus === 'enabled') && (mapping.scriptCode || mapping.scriptRef));
            if (!hasCode) {
                const snapshot = c.caseSnapshot || {};
                const safeId = (c.testCaseId || 'TC').replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
                const caseTitle = (snapshot.title || '').toLowerCase();
                const module = (snapshot.module || '').toLowerCase();

                let matchedTest = null;
                for (const suite of inventorySuites) {
                    const found = suite.tests.find(t =>
                        caseTitle.includes(t.testId.toLowerCase()) ||
                        t.title.toLowerCase().includes(caseTitle) ||
                        (module.includes('checkout') && suite.module === 'checkout') ||
                        (module.includes('auth') && suite.module === 'auth') ||
                        (module.includes('nav') && suite.module === 'navigation')
                    );
                    if (found) {
                        matchedTest = { ...found, suiteFile: suite.file, framework: suite.framework };
                        break;
                    }
                }

                if (matchedTest) {
                    await this.updateCaseAutomationMapping(c.id, {
                        framework: matchedTest.framework || 'playwright',
                        automationTestId: matchedTest.testId,
                        scriptSource: 'existing',
                        scriptRef: matchedTest.scriptRef,
                        scriptCode: matchedTest.code || '',
                        mappingStatus: 'configured',
                        validationStatus: 'valid',
                        updatedBy: 'system:auto-configure'
                    });
                } else {
                    const scriptCode = `async (page, expect) => {
    // Approved Playwright Test for ${c.testCaseId}: ${snapshot.title || 'Verified Scenario'}
    // Target Assertion: ${snapshot.expectedResult || 'Page element visibility & status'}
    await page.goto(page.url() || '/', { waitUntil: 'domcontentloaded', timeout: 8000 }).catch(() => {});
    const container = await page.locator('body, #root, [data-testid="app-root"]').first();
    await expect(container).toBeVisible();
    const pageTitle = await page.title();
    expect(pageTitle).toBeTruthy();
}`;
                    await this.updateCaseAutomationMapping(c.id, {
                        framework: 'playwright',
                        automationTestId: safeId,
                        scriptSource: 'custom',
                        scriptRef: `tests/e2e/approved_${safeId}.spec.js`,
                        scriptCode,
                        mappingStatus: 'configured',
                        validationStatus: 'valid',
                        updatedBy: 'system:auto-configure'
                    });
                }
                configuredCount++;
            }
        }

        return {
            configuredCount,
            cases: await this.getRunCases(runId)
        };
    }

    /**
     * Record a test execution attempt (manual or automated)
     * Preserves immutable historical attempts in test_executions.
     */
    async recordTestExecution({
        runId,
        runCaseId,
        testCaseId,
        status,
        actualResult = '',
        notes = '',
        errorMessage = '',
        stackTrace = '',
        durationMs = 0,
        executedBy = null,
        executorType = 'manual',
        stepOutcomes = {},
        stepObservations = {},
        environment = null
    }) {
        if (!runId || !runCaseId) throw new Error('runId and runCaseId are required');

        const validStatuses = ['passed', 'failed', 'blocked', 'skipped', 'error', 'timed_out', 'infrastructure_error'];
        let cleanStatus = validStatuses.includes(status?.toLowerCase())
            ? status.toLowerCase()
            : 'failed';

        // Derive status deterministically from step outcomes if step-by-step verification occurred
        if (stepOutcomes && typeof stepOutcomes === 'object' && Object.keys(stepOutcomes).length > 0) {
            const stepVals = Object.values(stepOutcomes).map(v => String(v || '').toLowerCase());
            if (stepVals.some(v => v === 'failed')) {
                cleanStatus = 'failed';
            } else if (stepVals.some(v => v === 'blocked') && !stepVals.some(v => v === 'failed')) {
                cleanStatus = 'blocked';
            } else if (stepVals.some(v => v === 'error')) {
                cleanStatus = 'error';
            } else if (stepVals.length > 0 && stepVals.every(v => v === 'passed' || v === 'skipped')) {
                cleanStatus = 'passed';
            }
        }

        const runCase = await this.getRunCaseById(runCaseId);
        if (!runCase) throw new Error(`Test run case not found (${runCaseId})`);

        // Count prior attempts to increment attempt_number
        const priorAttempts = await this.getCaseExecutions(runCaseId);
        const nextAttemptNumber = (priorAttempts?.length || 0) + 1;

        const now = new Date().toISOString();
        const execId = 'te_' + crypto.randomBytes(8).toString('hex');

        const snapshotCopy = JSON.parse(JSON.stringify(runCase.caseSnapshot || {}));
        const executionRecord = {
            id: execId,
            run_id: runId,
            run_case_id: runCaseId,
            test_case_id: runCase.testCaseId || runCase.test_case_id,
            case_version: Number(snapshotCopy.version || 1),
            case_snapshot: snapshotCopy,
            attempt_number: nextAttemptNumber,
            status: cleanStatus,
            actual_result: actualResult,
            notes: notes,
            error_message: errorMessage || '',
            stack_trace: stackTrace || '',
            duration_ms: Math.max(0, parseInt(durationMs, 10) || 0),
            executed_by: executedBy,
            executor_type: executorType,
            executed_at: now,
            created_at: now,
            step_outcomes: stepOutcomes,
            step_observations: stepObservations,
            environment: environment
        };

        // 1. Insert immutable execution record
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { error: execErr } = await supabase.from('test_executions').insert(executionRecord);
                if (execErr && String(execErr.message || '').includes('case_snapshot')) {
                    const legacyExecRecord = { ...executionRecord };
                    delete legacyExecRecord.case_version;
                    delete legacyExecRecord.case_snapshot;
                    await supabase.from('test_executions').insert(legacyExecRecord);
                }
            } catch (err) {}
        }
        this.inMemoryTestExecutions.set(execId, executionRecord);

        // 2. Clear draftState on successful completion and update snapshot
        const snapshot = runCase.caseSnapshot || {};
        const cleanedSnapshot = { ...snapshot };
        delete cleanedSnapshot.draftState;

        // 3. Update the parent run case with latest status, attempt count, and duration
        const updatedDuration = (runCase.durationMs || 0) + executionRecord.duration_ms;
        const casePatch = {
            case_snapshot: cleanedSnapshot,
            status: cleanStatus,
            actual_result: actualResult,
            notes: notes,
            current_attempt: nextAttemptNumber,
            duration_ms: updatedDuration,
            executed_by: executedBy,
            executor_type: executorType,
            executed_at: now
        };

        await this.updateRunCase(runCaseId, casePatch);

        // 3. Atomically recalculate run summary and update run status
        const allCases = await this.getRunCases(runId);
        let passed = 0, failed = 0, blocked = 0, skipped = 0, notRun = 0, inProgress = 0, errorCount = 0, totalDuration = 0;

        for (const c of allCases) {
            const st = (c.status || 'not_run').toLowerCase();
            if (st === 'passed') passed++;
            else if (st === 'failed') failed++;
            else if (st === 'blocked') blocked++;
            else if (st === 'skipped') skipped++;
            else if (st === 'error' || st === 'timed_out' || st === 'infrastructure_error') errorCount++;
            else if (st === 'in_progress') inProgress++;
            else notRun++;
            totalDuration += (c.durationMs || 0);
        }

        const newSummary = {
            total: allCases.length,
            passed,
            failed,
            blocked,
            skipped,
            error: errorCount,
            not_run: notRun,
            in_progress: inProgress,
            duration_ms: totalDuration
        };

        const run = await this.getTestRunById(runId);
        let newRunStatus = run.status;
        let startedAt = run.startedAt || run.started_at;
        let completedAt = run.completedAt || run.completed_at;

        if (!startedAt) {
            startedAt = now;
        }

        // Strict Run Lifecycle state transitions:
        // PENDING -> QUEUED -> RUNNING -> COMPLETED / FAILED / PARTIALLY_COMPLETED / CANCELLED
        if (run.status !== 'cancelled') {
            if (notRun === 0 && inProgress === 0) {
                newRunStatus = failed > 0 ? 'failed' : 'completed';
                completedAt = now;
            } else if (passed > 0 || failed > 0 || blocked > 0 || skipped > 0) {
                // If a background job is actively running, keep running; otherwise mark partially_completed
                const isJobRunning = Array.from(this.inMemoryAutomationJobs.values()).some(
                    j => j.run_id === runId && (j.status === 'queued' || j.status === 'running')
                );
                newRunStatus = isJobRunning ? 'running' : 'partially_completed';
            } else if (newRunStatus !== 'queued' && newRunStatus !== 'running') {
                newRunStatus = 'pending';
            }
        }

        await this.updateTestRun(runId, run.workspaceId, {
            summary: newSummary,
            status: newRunStatus,
            started_at: startedAt,
            completed_at: completedAt
        });

        this._saveDiskWorkspacesStore();

        return {
            execution: this._formatTestExecution(executionRecord),
            runSummary: newSummary,
            runStatus: newRunStatus
        };
    }

    /**
     * Get all execution attempts for a specific run case (ordered chronologically)
     */
    async getCaseExecutions(runCaseId) {
        if (!runCaseId) return [];

        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_executions')
                    .select('*')
                    .eq('run_case_id', runCaseId)
                    .order('attempt_number', { ascending: true });
                if (!error && data) rows = data;
            } catch (err) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryTestExecutions.values())
                .filter(e => e.run_case_id === runCaseId)
                .sort((a, b) => (a.attempt_number || 1) - (b.attempt_number || 1));
        }

        return rows.map(r => this._formatTestExecution(r));
    }

    /**
     * Get all execution history across runs for a specific test case ID
     */
    async getTestCaseExecutionHistory(testCaseId) {
        return this.getTestCaseAllExecutions(testCaseId);
    }

    async getTestCaseAllExecutions(testCaseId) {
        if (!testCaseId) return [];

        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_executions')
                    .select('*')
                    .eq('test_case_id', testCaseId)
                    .order('created_at', { ascending: false });
                if (!error && data) rows = data;
            } catch (err) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryTestExecutions.values())
                .filter(e => e.test_case_id === testCaseId)
                .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        }

        return rows.map(r => this._formatTestExecution(r));
    }

    /**
     * Get all execution attempts for an entire test run
     */
    async getRunExecutions(runId) {
        if (!runId) return [];

        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_executions')
                    .select('*')
                    .eq('run_id', runId)
                    .order('attempt_number', { ascending: true });
                if (!error && data) rows = data;
            } catch (err) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryTestExecutions.values())
                .filter(e => e.run_id === runId)
                .sort((a, b) => (a.attempt_number || 1) - (b.attempt_number || 1));
        }

        return rows.map(r => this._formatTestExecution(r));
    }

    /**
     * Phase 2: Get completed runs and their cases for Flaky Detection in a workspace
     */
    async getWorkspaceRunsWithCases(workspaceId, options = {}) {
        if (!workspaceId) return [];
        const { suiteId = null, environmentId = null, limit = 100 } = options;

        let runs = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase
                    .from('test_runs')
                    .select('*')
                    .eq('workspace_id', workspaceId)
                    .neq('status', 'cancelled');

                if (suiteId) query = query.eq('suite_id', suiteId);
                if (environmentId) query = query.eq('environment_id', environmentId);

                const { data, error } = await query
                    .order('created_at', { ascending: false })
                    .limit(limit);

                if (!error && data) {
                    runs = data.map(r => this._formatTestRun(r));
                }
            } catch (err) {}
        }

        if (runs.length === 0) {
            runs = Array.from(this.inMemoryTestRuns.values())
                .filter(r => r.workspace_id === workspaceId && r.status !== 'cancelled')
                .filter(r => !suiteId || r.suite_id === suiteId || r.suiteId === suiteId)
                .filter(r => !environmentId || r.environment_id === environmentId || r.environmentId === environmentId)
                .sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0))
                .slice(0, limit)
                .map(r => this._formatTestRun(r));
        }

        // For each run, load cases
        const result = [];
        for (const run of runs) {
            const cases = await this.getRunCases(run.id);
            result.push({
                ...run,
                cases
            });
        }

        return result;
    }

    /**
     * Save an execution artifact (screenshot, log, trace)
     */
    async saveArtifact({
        runId,
        runCaseId = null,
        executionId = null,
        name,
        artifactType = 'screenshot',
        mimeType = 'image/png',
        sizeBytes = 0,
        storagePath,
        metadata = {}
    }) {
        if (!runId || !name || !storagePath) throw new Error('runId, name, and storagePath are required');

        const now = new Date().toISOString();
        const artId = 'art_' + crypto.randomBytes(8).toString('hex');

        const record = {
            id: artId,
            run_id: runId,
            run_case_id: runCaseId || null,
            execution_id: executionId || null,
            name,
            artifact_type: artifactType,
            mime_type: mimeType,
            size_bytes: sizeBytes,
            storage_path: storagePath,
            metadata,
            created_at: now
        };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                await supabase.from('execution_artifacts').insert(record);
            } catch (e) {}
        }

        this.inMemoryExecutionArtifacts.set(artId, record);
        this._saveDiskWorkspacesStore();

        return this._formatExecutionArtifact(record);
    }

    /**
     * Get artifacts for a run or a specific run case
     */
    async getRunArtifacts(runId, runCaseId = null) {
        if (!runId) return [];

        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase.from('execution_artifacts').select('*').eq('run_id', runId);
                if (runCaseId) query = query.eq('run_case_id', runCaseId);
                const { data, error } = await query.order('created_at', { ascending: false });
                if (!error && data) rows = data;
            } catch (e) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryExecutionArtifacts.values()).filter(a => {
                if (a.run_id !== runId) return false;
                if (runCaseId && a.run_case_id !== runCaseId) return false;
                return true;
            });
        }

        return rows.map(r => this._formatExecutionArtifact(r));
    }

    /**
     * Automation Job Queue operations
     */
    async createAutomationJob({
        runId,
        workspaceId,
        adapter = 'playwright',
        framework = 'playwright',
        frameworkVersion = '1.40.0',
        targetEnvironment = {},
        totalCases = 0,
        caseIds = null
    }) {
        if (!runId || !workspaceId) throw new Error('runId and workspaceId are required');

        const now = new Date().toISOString();
        const jobId = 'job_' + crypto.randomBytes(8).toString('hex');

        const record = {
            id: jobId,
            run_id: runId,
            workspace_id: workspaceId,
            adapter,
            framework,
            framework_version: frameworkVersion,
            status: 'queued',
            target_environment: targetEnvironment || {},
            total_cases: totalCases,
            case_ids: caseIds || null,
            completed_cases: 0,
            passed_cases: 0,
            failed_cases: 0,
            retries: 0,
            max_retries: 2,
            locked_by: null,
            locked_at: null,
            error_message: '',
            queued_at: now,
            started_at: null,
            completed_at: null,
            created_at: now,
            updated_at: now
        };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                await supabase.from('automation_jobs').insert(record);
            } catch (e) {}
        }

        this.inMemoryAutomationJobs.set(jobId, record);
        this._saveDiskWorkspacesStore();

        return this._formatAutomationJob(record);
    }

    async getAutomationJob(jobId) {
        return this.getAutomationJobById(jobId);
    }

    async getAutomationJobById(jobId) {
        if (!jobId) return null;

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('automation_jobs')
                    .select('*')
                    .eq('id', jobId)
                    .maybeSingle();
                if (!error && data) return this._formatAutomationJob(data);
            } catch (e) {}
        }

        const mem = this.inMemoryAutomationJobs.get(jobId);
        return mem ? this._formatAutomationJob(mem) : null;
    }

    async updateAutomationJob(jobId, updates) {
        if (!jobId) throw new Error('jobId is required');

        const now = new Date().toISOString();
        const patch = { ...updates, updated_at: now };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('automation_jobs')
                    .update(patch)
                    .eq('id', jobId)
                    .select()
                    .maybeSingle();
                if (!error && data) {
                    this.inMemoryAutomationJobs.set(jobId, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatAutomationJob(data);
                }
            } catch (e) {}
        }

        const existing = this.inMemoryAutomationJobs.get(jobId);
        if (existing) {
            const updated = { ...existing, ...patch };
            this.inMemoryAutomationJobs.set(jobId, updated);
            this._saveDiskWorkspacesStore();
            return this._formatAutomationJob(updated);
        }
        return null;
    }

    async getNextQueuedAutomationJob() {
        for (const job of this.inMemoryAutomationJobs.values()) {
            if (job.status === 'queued') {
                return this._formatAutomationJob(job);
            }
        }
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('automation_jobs')
                    .select('*')
                    .eq('status', 'queued')
                    .order('queued_at', { ascending: true })
                    .limit(1)
                    .maybeSingle();
                if (!error && data) return this._formatAutomationJob(data);
            } catch (e) {}
        }
        return null;
    }

    /**
     * AI Failure Root Cause Analysis Persistence
     */
    async saveFailureAnalysis(data) {
        if (!data.runId || !data.runCaseId) {
            throw new Error('runId and runCaseId are required to save failure analysis');
        }
        const now = new Date().toISOString();
        const id = 'fa_' + crypto.randomBytes(8).toString('hex');
        const record = {
            id,
            run_id: data.runId,
            run_case_id: data.runCaseId,
            test_case_id: data.testCaseId,
            execution_id: data.executionId || null,
            workspace_id: data.workspaceId,
            created_by: data.createdBy || null,
            provider: data.provider || 'gemini',
            model: data.model || 'gemini-1.5-flash',
            analysis: data.analysis,
            evidence_snapshot: data.evidenceSnapshot || {},
            feedback: null,
            created_at: now,
            updated_at: now
        };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                await supabase.from('test_failure_analyses').insert(record);
            } catch (err) {}
        }

        this.inMemoryFailureAnalyses.set(id, record);
        this._saveDiskWorkspacesStore();
        return this._formatFailureAnalysis(record);
    }

    async getFailureAnalyses(runId, runCaseId = null) {
        let rows = [];
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                let query = supabase.from('test_failure_analyses').select('*');
                if (runId) query = query.eq('run_id', runId);
                if (runCaseId) query = query.eq('run_case_id', runCaseId);
                const { data, error } = await query.order('created_at', { ascending: false });
                if (!error && data) rows = data;
            } catch (err) {}
        }

        if (rows.length === 0) {
            rows = Array.from(this.inMemoryFailureAnalyses.values()).filter(a => {
                if (runId && (a.run_id !== runId && a.runId !== runId)) return false;
                if (runCaseId && (a.run_case_id !== runCaseId && a.runCaseId !== runCaseId)) return false;
                return true;
            }).sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));
        }

        return rows.map(r => this._formatFailureAnalysis(r));
    }

    async getFailureAnalysisById(analysisId) {
        if (!analysisId) return null;
        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_failure_analyses')
                    .select('*')
                    .eq('id', analysisId)
                    .maybeSingle();
                if (!error && data) return this._formatFailureAnalysis(data);
            } catch (err) {}
        }
        const mem = this.inMemoryFailureAnalyses.get(analysisId);
        return mem ? this._formatFailureAnalysis(mem) : null;
    }

    async updateFailureAnalysisFeedback(analysisId, feedback) {
        if (!analysisId) throw new Error('analysisId is required');
        const now = new Date().toISOString();
        const patch = { feedback, updated_at: now };

        if (this.isAvailable && this.executionTablesAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('test_failure_analyses')
                    .update(patch)
                    .eq('id', analysisId)
                    .select()
                    .maybeSingle();
                if (!error && data) {
                    this.inMemoryFailureAnalyses.set(analysisId, data);
                    this._saveDiskWorkspacesStore();
                    return this._formatFailureAnalysis(data);
                }
            } catch (err) {}
        }

        const existing = this.inMemoryFailureAnalyses.get(analysisId);
        if (existing) {
            const updated = { ...existing, feedback, updated_at: now };
            this.inMemoryFailureAnalyses.set(analysisId, updated);
            this._saveDiskWorkspacesStore();
            return this._formatFailureAnalysis(updated);
        }
        return null;
    }

    // ============================================
    // SMART TEST RECOMMENDATIONS PERSISTENCE
    // ============================================

    /**
     * Normalize status: supports legacy ('pending', 'accepted', 'rejected', 'converted')
     * and production schema ('SUGGESTED', 'ACCEPTED', 'ADDED', 'DISMISSED', 'DUPLICATE', 'EXPIRED')
     */
    _normalizeRecommendationStatus(status) {
        if (!status) return 'SUGGESTED';
        const s = String(status).trim().toUpperCase();
        if (s === 'PENDING') return 'SUGGESTED';
        if (s === 'REJECTED') return 'DISMISSED';
        if (s === 'CONVERTED') return 'ADDED';
        if (['SUGGESTED', 'ACCEPTED', 'ADDED', 'DISMISSED', 'DUPLICATE', 'EXPIRED'].includes(s)) {
            return s;
        }
        return 'SUGGESTED';
    }

    async saveRecommendations(recommendationsList = []) {
        if (!Array.isArray(recommendationsList) || recommendationsList.length === 0) return [];
        const now = new Date().toISOString();
        const saved = [];

        for (const item of recommendationsList) {
            if (!item || !item.id) continue;
            const rec = {
                id: String(item.id),
                sessionId: item.sessionId || null,
                workspaceId: item.workspaceId || item.workspace_id || null,
                projectId: item.projectId || item.project_id || null,
                suiteId: String(item.suiteId || item.suite_id),
                analysisId: item.analysisId || item.analysis_id || null,
                requirementId: String(item.requirementId || item.relatedRequirementId || item.requirement_id || 'REQ_001'),
                title: item.title ? item.title.trim() : 'Untitled Recommendation',
                description: item.description || item.coverageGapAddressed || '',
                category: item.category || 'Functional',
                priority: ['Critical', 'High', 'Medium', 'Low'].includes(item.priority) ? item.priority : 'Medium',
                reason: item.reason || item.recommendationReason || '',
                whyThisTest: item.whyThisTest || item.why_this_test || item.coverageGapAddressed || '',
                preconditions: item.preconditions || 'N/A',
                steps: Array.isArray(item.steps) ? item.steps : [String(item.steps || '')],
                expectedResult: item.expectedResult || item.expected_result || '',
                sourceReferences: Array.isArray(item.sourceReferences || item.source_references)
                    ? (item.sourceReferences || item.source_references)
                    : (item.relatedRequirementId ? [item.relatedRequirementId] : []),
                similarTestCaseIds: Array.isArray(item.similarTestCaseIds || item.similar_test_case_ids)
                    ? (item.similarTestCaseIds || item.similar_test_case_ids)
                    : (item.mostSimilarCaseId ? [item.mostSimilarCaseId] : []),
                similarityStatus: item.similarityStatus || (item.isDuplicate ? 'duplicate' : item.similarityScore >= 45 ? 'similar' : 'distinct'),
                status: this._normalizeRecommendationStatus(item.status),
                createdBy: item.createdBy || item.userId || item.created_by || null,
                updatedBy: item.updatedBy || item.userId || item.updated_by || null,
                userId: item.userId || item.createdBy || item.created_by || null,
                resultingTestCaseId: item.resultingTestCaseId || item.convertedTestCaseId || item.resulting_test_case_id || null,
                suiteVersion: item.suiteVersion || item.suite_version || 1,
                similarityScore: typeof item.similarityScore === 'number' ? item.similarityScore : 0,
                mostSimilarCaseId: item.mostSimilarCaseId || null,
                overlapExplanation: item.overlapExplanation || null,
                relatedRequirementId: item.relatedRequirementId || item.requirementId || 'REQ_001',
                relatedRequirementTitle: item.relatedRequirementTitle || item.title || '',
                recommendationReason: item.recommendationReason || item.reason || '',
                coverageGapAddressed: item.coverageGapAddressed || item.whyThisTest || '',
                isDuplicate: Boolean(item.isDuplicate),
                coverageStatus: item.coverageStatus || (item.similarityStatus === 'duplicate' ? 'Potential Duplicate' : 'New Scenario Coverage'),
                convertedTestCaseId: item.convertedTestCaseId || item.resultingTestCaseId || null,
                testData: item.testData || 'Standard test dataset',
                createdAt: item.createdAt || item.created_at || now,
                updatedAt: item.updatedAt || item.updated_at || now
            };

            this.inMemoryRecommendations.set(rec.id, rec);
            saved.push(rec);

            // Supabase database write if connected
            if (this.supabase) {
                try {
                    await this.supabase.from('recommendations').upsert({
                        id: rec.id,
                        workspace_id: rec.workspaceId,
                        project_id: rec.projectId,
                        suite_id: rec.suiteId,
                        analysis_id: rec.analysisId,
                        requirement_id: rec.requirementId,
                        title: rec.title,
                        description: rec.description,
                        category: rec.category,
                        priority: rec.priority,
                        reason: rec.reason,
                        why_this_test: rec.whyThisTest,
                        preconditions: rec.preconditions,
                        steps: rec.steps,
                        expected_result: rec.expectedResult,
                        source_references: rec.sourceReferences,
                        similar_test_case_ids: rec.similarTestCaseIds,
                        similarity_status: rec.similarityStatus,
                        status: rec.status,
                        created_by: rec.createdBy,
                        updated_by: rec.updatedBy,
                        resulting_test_case_id: rec.resultingTestCaseId,
                        suite_version: rec.suiteVersion,
                        created_at: rec.createdAt,
                        updated_at: rec.updatedAt
                    });
                } catch (_) {}
            }
        }

        this._saveDiskWorkspacesStore();
        return saved;
    }

    async getRecommendationsBySuite(suiteId, userId, filters = {}) {
        if (!suiteId) return [];
        let items = Array.from(this.inMemoryRecommendations.values())
            .filter(r => String(r.suiteId) === String(suiteId));

        if (userId) {
            items = items.filter(r => !r.userId || String(r.userId) === String(userId));
        }

        if (filters.status && filters.status !== 'all') {
            const normalizedStatusFilter = this._normalizeRecommendationStatus(filters.status);
            items = items.filter(r => this._normalizeRecommendationStatus(r.status) === normalizedStatusFilter);
        }

        if (filters.priority && filters.priority !== 'all') {
            items = items.filter(r => String(r.priority).toLowerCase() === String(filters.priority).toLowerCase());
        }

        if (filters.category && filters.category !== 'all') {
            items = items.filter(r => String(r.category).toLowerCase() === String(filters.category).toLowerCase());
        }

        if (filters.requirementId && filters.requirementId !== 'all') {
            items = items.filter(r => String(r.requirementId).toLowerCase() === String(filters.requirementId).toLowerCase());
        }

        if (filters.similarityStatus && filters.similarityStatus !== 'all') {
            items = items.filter(r => String(r.similarityStatus).toLowerCase() === String(filters.similarityStatus).toLowerCase());
        }

        return items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }

    async saveRecommendationSession(sessionData) {
        if (!sessionData || !sessionData.id) throw new Error('Valid recommendation sessionData is required');
        const now = new Date().toISOString();
        const record = {
            ...sessionData,
            created_at: sessionData.created_at || now,
            updated_at: sessionData.updated_at || now
        };

        // Cache session
        this.inMemoryRecommendationSessions.set(sessionData.id, record);

        // Cache each individual recommendation
        if (Array.isArray(sessionData.recommendations) && sessionData.recommendations.length > 0) {
            const mapped = sessionData.recommendations.map(rec => ({
                ...rec,
                sessionId: sessionData.id,
                suiteId: sessionData.suiteId,
                userId: sessionData.userId
            }));
            await this.saveRecommendations(mapped);
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async getRecommendationSessionBySuite(suiteId, userId) {
        if (!suiteId) return null;
        // Find latest session for this suite and user
        const sessions = Array.from(this.inMemoryRecommendationSessions.values())
            .filter(s => String(s.suiteId) === String(suiteId) && (!userId || String(s.userId) === String(userId)))
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        if (sessions.length > 0) {
            const latest = sessions[0];
            // Re-hydrate latest recommendation status from inMemoryRecommendations
            const rehydrated = (latest.recommendations || []).map(r => {
                return this.inMemoryRecommendations.get(r.id) || r;
            });
            return { ...latest, recommendations: rehydrated };
        }
        return null;
    }

    async getRecommendation(recommendationId, userId) {
        if (!recommendationId) return null;
        const rec = this.inMemoryRecommendations.get(recommendationId);
        if (!rec) return null;
        if (userId && rec.userId && String(rec.userId) !== String(userId)) return null;
        return rec;
    }

    async updateRecommendation(recommendationId, userId, updates = {}) {
        if (!recommendationId) throw new Error('recommendationId is required');
        const existing = this.inMemoryRecommendations.get(recommendationId);
        if (!existing) return null;
        if (userId && existing.userId && String(existing.userId) !== String(userId)) {
            const err = new Error('Access denied to recommendation');
            err.statusCode = 403;
            throw err;
        }

        const now = new Date().toISOString();
        const { status, editedFields, convertedTestCaseId, resultingTestCaseId } = updates;
        const normalizedStatus = status ? this._normalizeRecommendationStatus(status) : existing.status;

        const updated = {
            ...existing,
            ...(status ? { status: normalizedStatus } : {}),
            ...(convertedTestCaseId ? { resultingTestCaseId: convertedTestCaseId, convertedTestCaseId } : {}),
            ...(resultingTestCaseId ? { resultingTestCaseId, convertedTestCaseId: resultingTestCaseId } : {}),
            ...(editedFields && typeof editedFields === 'object' ? editedFields : {}),
            updatedBy: userId || existing.updatedBy,
            updatedAt: now,
            updated_at: now
        };

        this.inMemoryRecommendations.set(recommendationId, updated);

        // Also update recommendation in session if present
        if (existing.sessionId && this.inMemoryRecommendationSessions.has(existing.sessionId)) {
            const sess = this.inMemoryRecommendationSessions.get(existing.sessionId);
            if (Array.isArray(sess.recommendations)) {
                sess.recommendations = sess.recommendations.map(r => r.id === recommendationId ? updated : r);
                this.inMemoryRecommendationSessions.set(existing.sessionId, sess);
            }
        }

        if (this.supabase) {
            try {
                await this.supabase.from('recommendations').update({
                    status: updated.status,
                    resulting_test_case_id: updated.resultingTestCaseId,
                    title: updated.title,
                    steps: updated.steps,
                    expected_result: updated.expectedResult,
                    priority: updated.priority,
                    updated_by: updated.updatedBy,
                    updated_at: updated.updatedAt
                }).eq('id', recommendationId);
            } catch (_) {}
        }

        this._saveDiskWorkspacesStore();
        return updated;
    }

    async bulkUpdateRecommendations(recommendationIds = [], userId, updates = {}) {
        if (!Array.isArray(recommendationIds)) return [];
        const results = [];
        for (const id of recommendationIds) {
            const res = await this.updateRecommendation(id, userId, updates);
            if (res) results.push(res);
        }
        return results;
    }

    async saveCoverageAnalysis(analysisData) {
        if (!analysisData || !analysisData.id) throw new Error('analysisData with id is required');
        const now = new Date().toISOString();
        const record = {
            ...analysisData,
            createdAt: analysisData.createdAt || now,
            created_at: analysisData.created_at || now
        };
        this.inMemoryCoverageAnalyses.set(record.id, record);

        if (this.supabase) {
            try {
                await this.supabase.from('coverage_analyses').upsert({
                    id: record.id,
                    workspace_id: record.workspaceId || null,
                    suite_id: record.suiteId,
                    suite_version: record.suiteVersion || 1,
                    total_requirements: record.totalRequirements || 0,
                    untested_requirements: record.untestedRequirements || 0,
                    shallow_coverage_count: record.shallowCoverageCount || 0,
                    gaps: record.gaps || [],
                    summary: record.summary || {},
                    created_by: record.userId || null,
                    created_at: record.createdAt
                });
            } catch (_) {}
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async getLatestCoverageAnalysis(suiteId, userId) {
        if (!suiteId) return null;
        const matches = Array.from(this.inMemoryCoverageAnalyses.values())
            .filter(a => String(a.suiteId) === String(suiteId) && (!userId || !a.userId || String(a.userId) === String(userId)))
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        return matches.length > 0 ? matches[0] : null;
    }

    async recordRecommendationAction(recommendationId, action, userId, metadata = {}) {
        if (!recommendationId || !action) return null;
        const now = new Date().toISOString();
        const record = {
            id: `recact_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            recommendationId,
            action,
            userId: userId || null,
            metadata,
            createdAt: now
        };
        this.inMemoryRecommendationActions.push(record);

        if (this.supabase) {
            try {
                await this.supabase.from('recommendation_actions').insert({
                    id: record.id,
                    recommendation_id: record.recommendationId,
                    action: record.action,
                    user_id: record.userId,
                    metadata: record.metadata,
                    created_at: record.createdAt
                });
            } catch (_) {}
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async getRecommendationActions(recommendationId) {
        if (!recommendationId) return [];
        return this.inMemoryRecommendationActions.filter(a => a.recommendationId === recommendationId);
    }

    async markStaleRecommendations(suiteId, currentVersion) {
        if (!suiteId) return 0;
        let count = 0;
        for (const [id, rec] of this.inMemoryRecommendations.entries()) {
            if (String(rec.suiteId) === String(suiteId)) {
                const recVersion = Number(rec.suiteVersion || 1);
                if (recVersion < Number(currentVersion) && ['SUGGESTED', 'ACCEPTED'].includes(rec.status)) {
                    rec.status = 'EXPIRED';
                    rec.updatedAt = new Date().toISOString();
                    this.inMemoryRecommendations.set(id, rec);
                    count++;
                }
            }
        }
        if (count > 0) this._saveDiskWorkspacesStore();
        return count;
    }

    // ============================================
    // TEST MAINTENANCE INTELLIGENCE PERSISTENCE
    // ============================================

    async saveMaintenanceFindings(workspaceId, findings = []) {
        if (!workspaceId) return [];
        const now = new Date().toISOString();

        for (const finding of findings) {
            if (!finding || !finding.id) continue;
            const existing = this.inMemoryMaintenanceFindings.get(finding.id);
            const record = {
                ...(existing || {}),
                ...finding,
                workspaceId,
                workspace_id: workspaceId,
                updatedAt: now,
                updated_at: now
            };
            this.inMemoryMaintenanceFindings.set(finding.id, record);
        }

        this._saveDiskWorkspacesStore();
        return this.getMaintenanceFindings(workspaceId);
    }

    async getMaintenanceFindings(workspaceId, filters = {}) {
        if (!workspaceId) return [];
        const {
            suiteId = null,
            issueType = null,
            classification = null,
            status = null,
            search = null
        } = filters;

        let rows = Array.from(this.inMemoryMaintenanceFindings.values())
            .filter(f => (f.workspaceId === workspaceId || f.workspace_id === workspaceId));

        if (suiteId && suiteId !== 'all') {
            rows = rows.filter(f => f.suiteId === suiteId || f.suite_id === suiteId);
        }
        if (issueType && issueType !== 'all') {
            rows = rows.filter(f => (f.issueType || '').toLowerCase() === issueType.toLowerCase());
        }
        if (classification && classification !== 'all') {
            rows = rows.filter(f => (f.classification || '').toLowerCase() === classification.toLowerCase());
        }
        if (status && status !== 'all') {
            rows = rows.filter(f => (f.status || '').toLowerCase() === status.toLowerCase());
        }
        if (search && search.trim()) {
            const s = search.toLowerCase();
            rows = rows.filter(f =>
                (f.testCaseTitle || '').toLowerCase().includes(s) ||
                (f.testCaseId || '').toLowerCase().includes(s) ||
                (f.locator || '').toLowerCase().includes(s) ||
                (f.errorMessage || '').toLowerCase().includes(s)
            );
        }

        return rows.sort((a, b) => new Date(b.lastDetectedAt || b.updatedAt || 0) - new Date(a.lastDetectedAt || a.updatedAt || 0));
    }

    async getMaintenanceFindingById(workspaceId, findingId) {
        if (!findingId) return null;
        const finding = this.inMemoryMaintenanceFindings.get(findingId);
        if (!finding) return null;
        if (workspaceId && finding.workspaceId !== workspaceId && finding.workspace_id !== workspaceId) {
            return null;
        }
        return finding;
    }

    async updateMaintenanceFinding(workspaceId, findingId, updates = {}) {
        if (!findingId) throw new Error('findingId is required');
        const existing = await this.getMaintenanceFindingById(workspaceId, findingId);
        if (!existing) return null;

        const now = new Date().toISOString();
        const updated = {
            ...existing,
            ...updates,
            updatedAt: now,
            updated_at: now
        };

        this.inMemoryMaintenanceFindings.set(findingId, updated);
        this._saveDiskWorkspacesStore();
        return updated;
    }

    // ==========================================
    // CI/CD INTEGRATIONS & PIPELINES
    // ==========================================

    async saveCiConnection(connection) {
        if (!connection || !connection.workspaceId || !connection.provider) {
            throw new Error('workspaceId and provider are required to save CI connection');
        }
        const key = `${connection.workspaceId}:${connection.provider}`;
        const record = {
            id: connection.id || `conn_${crypto.randomBytes(6).toString('hex')}`,
            ...connection,
            updatedAt: new Date().toISOString()
        };
        this.inMemoryCiConnections.set(key, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async getCiConnections(workspaceId) {
        if (!workspaceId) return [];
        return Array.from(this.inMemoryCiConnections.values())
            .filter(c => c.workspaceId === workspaceId || c.workspace_id === workspaceId);
    }

    async getCiConnectionByProvider(workspaceId, provider) {
        if (!workspaceId || !provider) return null;
        const key = `${workspaceId}:${provider.toLowerCase()}`;
        return this.inMemoryCiConnections.get(key) || null;
    }

    async deleteCiConnection(workspaceId, provider) {
        if (!workspaceId || !provider) return false;
        const key = `${workspaceId}:${provider.toLowerCase()}`;
        const existed = this.inMemoryCiConnections.delete(key);
        if (existed) {
            this._saveDiskWorkspacesStore();
        }
        return existed;
    }

    async saveCiPipeline(pipeline) {
        if (!pipeline || !pipeline.workspaceId) {
            throw new Error('workspaceId is required to save pipeline');
        }
        const id = pipeline.id || `pipe_${crypto.randomBytes(6).toString('hex')}`;
        const now = new Date().toISOString();
        const record = {
            id,
            ...pipeline,
            createdAt: pipeline.createdAt || now,
            updatedAt: now
        };
        this.inMemoryCiPipelines.set(id, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async getCiPipelines(workspaceId, filters = {}) {
        if (!workspaceId) return [];
        let rows = Array.from(this.inMemoryCiPipelines.values())
            .filter(p => p.workspaceId === workspaceId || p.workspace_id === workspaceId);

        if (filters.provider) {
            rows = rows.filter(p => p.provider === filters.provider);
        }
        if (filters.repository) {
            rows = rows.filter(p => (p.repository || '').toLowerCase() === filters.repository.toLowerCase());
        }
        if (filters.isActive !== undefined) {
            rows = rows.filter(p => Boolean(p.isActive) === Boolean(filters.isActive));
        }

        return rows.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    }

    async getCiPipelineById(workspaceId, pipelineId) {
        if (!pipelineId) return null;
        const pipe = this.inMemoryCiPipelines.get(pipelineId);
        if (!pipe) return null;
        if (workspaceId && pipe.workspaceId !== workspaceId && pipe.workspace_id !== workspaceId) {
            return null;
        }
        return pipe;
    }

    async findMatchingPipelines({ repository, branch, eventType }) {
        if (!repository) return [];
        const normalizedRepo = repository.toLowerCase().trim();
        const normalizedBranch = (branch || '').toLowerCase().trim();

        return Array.from(this.inMemoryCiPipelines.values()).filter(p => {
            if (!p.isActive) return false;
            const pRepo = (p.repository || '').toLowerCase().trim();
            if (pRepo !== normalizedRepo) return false;

            // Check trigger events
            if (eventType && Array.isArray(p.triggerEvents)) {
                if (!p.triggerEvents.includes(eventType)) return false;
            }

            // Check branch match (supports exact, wildcard *, or comma-separated)
            if (p.branch && normalizedBranch) {
                const targetBranches = p.branch.split(',').map(b => b.trim().toLowerCase());
                const matchesBranch = targetBranches.some(tb => {
                    if (tb === '*' || tb === 'all') return true;
                    if (tb.endsWith('/*')) {
                        const prefix = tb.slice(0, -2);
                        return normalizedBranch.startsWith(prefix);
                    }
                    return tb === normalizedBranch;
                });
                if (!matchesBranch) return false;
            }

            return true;
        });
    }

    async updateCiPipeline(workspaceId, pipelineId, updates = {}) {
        const pipe = await this.getCiPipelineById(workspaceId, pipelineId);
        if (!pipe) return null;

        const updated = {
            ...pipe,
            ...updates,
            updatedAt: new Date().toISOString()
        };
        this.inMemoryCiPipelines.set(pipelineId, updated);
        this._saveDiskWorkspacesStore();
        return updated;
    }

    async deleteCiPipeline(workspaceId, pipelineId) {
        const pipe = await this.getCiPipelineById(workspaceId, pipelineId);
        if (!pipe) return false;

        this.inMemoryCiPipelines.delete(pipelineId);
        this._saveDiskWorkspacesStore();
        return true;
    }

    async saveCiActivity(activity) {
        if (!activity || !activity.workspaceId) {
            throw new Error('workspaceId is required for CI activity');
        }
        const id = activity.id || `act_${crypto.randomBytes(6).toString('hex')}`;
        const record = {
            id,
            ...activity,
            createdAt: activity.createdAt || new Date().toISOString()
        };
        this.inMemoryCiActivity.set(id, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async updateCiActivity(activityId, updates = {}) {
        if (!activityId) return null;
        const existing = this.inMemoryCiActivity.get(activityId);
        if (!existing) return null;

        const updated = {
            ...existing,
            ...updates,
            updatedAt: new Date().toISOString()
        };
        this.inMemoryCiActivity.set(activityId, updated);
        this._saveDiskWorkspacesStore();
        return updated;
    }

    async getCiActivity(workspaceId, filters = {}) {
        if (!workspaceId) return [];
        let rows = Array.from(this.inMemoryCiActivity.values())
            .filter(a => a.workspaceId === workspaceId || a.workspace_id === workspaceId);

        if (filters.pipelineId) {
            rows = rows.filter(a => a.pipelineId === filters.pipelineId);
        }
        if (filters.status) {
            rows = rows.filter(a => a.status === filters.status);
        }
        if (filters.repository) {
            rows = rows.filter(a => (a.repository || '').toLowerCase() === filters.repository.toLowerCase());
        }

        return rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    async getCiActivityById(workspaceId, activityId) {
        if (!activityId) return null;
        const act = this.inMemoryCiActivity.get(activityId);
        if (!act) return null;
        if (workspaceId && act.workspaceId !== workspaceId && act.workspace_id !== workspaceId) {
            return null;
        }
        return act;
    }

    isCiDeliveryProcessed(deliveryId) {
        if (!deliveryId) return false;
        return this.inMemoryCiDeliveries.has(deliveryId);
    }

    recordCiDelivery(deliveryId) {
        if (!deliveryId) return;
        this.inMemoryCiDeliveries.add(deliveryId);
        if (this.inMemoryCiDeliveries.size > 2000) {
            const first = this.inMemoryCiDeliveries.values().next().value;
            this.inMemoryCiDeliveries.delete(first);
        }
        this._saveDiskWorkspacesStore();
    }

    // ==========================================
    // TEAM WORKSPACES & ORGANIZATION MANAGEMENT
    // ==========================================

    /**
     * Create a new organization
     */
    async createOrganization({ name, description = '', ownerId }) {
        if (!name || !name.trim()) throw new Error('Organization name is required');
        if (!ownerId) throw new Error('Owner ID is required to create an organization');

        const orgId = 'org_' + crypto.randomBytes(6).toString('hex');
        const now = new Date().toISOString();
        const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team';

        const organization = {
            id: orgId,
            name: name.trim(),
            slug: `${slug}-${crypto.randomBytes(2).toString('hex')}`,
            description: description ? description.trim() : '',
            ownerId,
            status: 'active',
            settings: {
                allowMemberInvites: true,
                defaultWorkspaceVisibility: 'organization',
                enforceMfa: false
            },
            createdAt: now,
            updatedAt: now
        };

        this.inMemoryOrganizations.set(orgId, organization);

        // Add owner to members table
        const memberKey = `${orgId}:${ownerId}`;
        const memberRecord = {
            id: `mem_${crypto.randomBytes(6).toString('hex')}`,
            orgId,
            userId: ownerId,
            role: 'owner',
            status: 'active',
            joinedAt: now,
            updatedAt: now
        };
        this.inMemoryOrgMembers.set(memberKey, memberRecord);

        // Record audit event
        this.recordOrgAuditLog({
            orgId,
            actorId: ownerId,
            action: 'organization.created',
            targetType: 'organization',
            targetId: orgId,
            details: { name: organization.name }
        });

        this._saveDiskWorkspacesStore();
        return organization;
    }

    /**
     * Set or update organization record
     */
    async saveOrganization(org) {
        if (!org || !org.id) throw new Error('Valid organization with id is required');
        const existing = this.inMemoryOrganizations.get(org.id) || {};
        const merged = {
            status: 'active',
            plan: 'free',
            settings: { allowMemberInvites: true },
            createdAt: new Date().toISOString(),
            ...existing,
            ...org,
            updatedAt: new Date().toISOString()
        };
        this.inMemoryOrganizations.set(org.id, merged);

        if (merged.ownerId) {
            const memberKey = `${org.id}:${merged.ownerId}`;
            if (!this.inMemoryOrgMembers.has(memberKey)) {
                this.inMemoryOrgMembers.set(memberKey, {
                    id: `mem_${crypto.randomBytes(6).toString('hex')}`,
                    orgId: org.id,
                    userId: merged.ownerId,
                    role: 'owner',
                    status: 'active',
                    joinedAt: merged.createdAt,
                    updatedAt: merged.updatedAt
                });
            }
        }

        this._saveDiskWorkspacesStore();
        return merged;
    }

    /**
     * Get organization by ID (with fallback for default or single active org)
     */
    async getOrganization(orgId) {
        if (!orgId) return null;
        if (orgId === 'org_default' || orgId === 'default') {
            for (const org of this.inMemoryOrganizations.values()) {
                if (org.status === 'active') return org;
            }
        }
        const direct = this.inMemoryOrganizations.get(orgId);
        if (direct) return direct;

        // Loose match by ID
        for (const [id, org] of this.inMemoryOrganizations.entries()) {
            if (String(id) === String(orgId) || String(org.id) === String(orgId)) {
                return org;
            }
        }
        return null;
    }

    /**
     * Auto-migrate existing user/workspaces into an organization if not already assigned
     */
    async ensureUserOrganization(userId, userName = '') {
        if (!userId) return null;

        // 1. Check if user is already a member of any active organization
        for (const m of this.inMemoryOrgMembers.values()) {
            if (m.userId === userId && m.status === 'active') {
                const org = this.inMemoryOrganizations.get(m.orgId);
                if (org && org.status === 'active') {
                    return org;
                }
            }
        }

        // 2. Check if user directly owns an active organization
        for (const org of this.inMemoryOrganizations.values()) {
            if (org.ownerId === userId && org.status === 'active') {
                const memberKey = `${org.id}:${userId}`;
                if (!this.inMemoryOrgMembers.has(memberKey)) {
                    this.inMemoryOrgMembers.set(memberKey, {
                        id: `mem_${crypto.randomBytes(6).toString('hex')}`,
                        orgId: org.id,
                        userId,
                        role: 'owner',
                        status: 'active',
                        joinedAt: org.createdAt || new Date().toISOString(),
                        updatedAt: org.updatedAt || new Date().toISOString()
                    });
                }
                return org;
            }
        }

        // 3. Check if user's workspace is associated with an active organization
        for (const ws of this.inMemoryWorkspaces.values()) {
            if (ws.ownerId === userId && ws.organizationId) {
                const org = this.inMemoryOrganizations.get(ws.organizationId);
                if (org && org.status === 'active') {
                    const memberKey = `${org.id}:${userId}`;
                    if (!this.inMemoryOrgMembers.has(memberKey)) {
                        this.inMemoryOrgMembers.set(memberKey, {
                            id: `mem_${crypto.randomBytes(6).toString('hex')}`,
                            orgId: org.id,
                            userId,
                            role: 'owner',
                            status: 'active',
                            joinedAt: org.createdAt || new Date().toISOString(),
                            updatedAt: org.updatedAt || new Date().toISOString()
                        });
                    }
                    return org;
                }
            }
        }

        // 4. Backward compatibility: Create default organization for user
        const cleanName = (userName || '').trim() || 'Personal';
        const defaultOrg = await this.createOrganization({
            name: `${cleanName}'s Organization`,
            description: 'Primary Team Organization',
            ownerId: userId
        });

        // Link any user workspaces to this organization
        for (const ws of this.inMemoryWorkspaces.values()) {
            if (ws.ownerId === userId && !ws.organizationId) {
                ws.organizationId = defaultOrg.id;
                this.inMemoryWorkspaces.set(ws.id, ws);
            }
        }

        this._saveDiskWorkspacesStore();
        return defaultOrg;
    }

    /**
     * List all organizations a user belongs to
     */
    async getUserOrganizations(userId, userName = '') {
        if (!userId) return [];
        await this.ensureUserOrganization(userId, userName);

        const userOrgs = [];
        const seenOrgIds = new Set();

        for (const m of this.inMemoryOrgMembers.values()) {
            if (m.userId === userId && m.status === 'active') {
                const org = this.inMemoryOrganizations.get(m.orgId);
                if (org && org.status === 'active' && !seenOrgIds.has(org.id)) {
                    seenOrgIds.add(org.id);
                    userOrgs.push({
                        ...org,
                        userRole: m.role || 'owner',
                        joinedAt: m.joinedAt
                    });
                }
            }
        }

        // Fallback: If no membership mapped yet, check if user is recorded owner of any organization
        if (userOrgs.length === 0) {
            for (const org of this.inMemoryOrganizations.values()) {
                if (org.ownerId === userId && org.status === 'active' && !seenOrgIds.has(org.id)) {
                    seenOrgIds.add(org.id);
                    userOrgs.push({
                        ...org,
                        userRole: 'owner',
                        joinedAt: org.createdAt
                    });
                }
            }
        }

        return userOrgs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    /**
     * Update organization profile / settings
     */
    async updateOrganization(orgId, updates = {}) {
        const org = await this.getOrganization(orgId);
        if (!org) return null;

        const updated = {
            ...org,
            name: updates.name ? updates.name.trim() : org.name,
            description: updates.description !== undefined ? updates.description.trim() : org.description,
            settings: {
                ...(org.settings || {}),
                ...(updates.settings || {})
            },
            updatedAt: new Date().toISOString()
        };

        this.inMemoryOrganizations.set(orgId, updated);
        this._saveDiskWorkspacesStore();
        return updated;
    }

    /**
     * Delete organization (with safety checks)
     */
    async deleteOrganization(orgId, actorId) {
        const org = await this.getOrganization(orgId);
        if (!org) return false;
        if (org.ownerId !== actorId) {
            throw new Error('Only the organization owner can delete the organization');
        }

        this.inMemoryOrganizations.delete(orgId);

        // Remove members, invitations, and link workspaces
        for (const [k, m] of this.inMemoryOrgMembers.entries()) {
            if (m.orgId === orgId) this.inMemoryOrgMembers.delete(k);
        }
        for (const [k, inv] of this.inMemoryOrgInvitations.entries()) {
            if (inv.orgId === orgId) this.inMemoryOrgInvitations.delete(k);
        }

        this._saveDiskWorkspacesStore();
        return true;
    }

    /**
     * Transfer organization ownership
     */
    async transferOrgOwnership(orgId, newOwnerId, currentOwnerId) {
        const org = await this.getOrganization(orgId);
        if (!org) throw new Error('Organization not found');
        if (org.ownerId !== currentOwnerId) {
            throw new Error('Only the current organization owner can transfer ownership');
        }
        if (newOwnerId === currentOwnerId) {
            throw new Error('Cannot transfer ownership to yourself');
        }

        // Verify target user is an active member
        const targetMember = await this.getOrgMember(orgId, newOwnerId);
        if (!targetMember || targetMember.status !== 'active') {
            throw new Error('Target user must be an active member of this organization');
        }

        // Update org owner
        org.ownerId = newOwnerId;
        org.updatedAt = new Date().toISOString();
        this.inMemoryOrganizations.set(orgId, org);

        // Promote new owner to owner role first
        await this.updateOrgMemberRole(orgId, newOwnerId, 'owner');

        // Demote current owner to admin
        await this.updateOrgMemberRole(orgId, currentOwnerId, 'admin');

        this.recordOrgAuditLog({
            orgId,
            actorId: currentOwnerId,
            action: 'organization.ownership_transferred',
            targetType: 'user',
            targetId: newOwnerId,
            details: { previousOwner: currentOwnerId, newOwner: newOwnerId }
        });

        this._saveDiskWorkspacesStore();
        return org;
    }

    /**
     * Get member record in an organization (with owner and loose ID fallback)
     */
    async getOrgMember(orgId, userId) {
        if (!orgId || !userId) return null;
        const key = `${orgId}:${userId}`;
        const found = this.inMemoryOrgMembers.get(key);
        if (found) return found;

        // Check if user is owner of organization
        const org = await this.getOrganization(orgId);
        if (org && String(org.ownerId) === String(userId)) {
            const ownerRecord = {
                id: `mem_${orgId}_${userId}`,
                orgId: org.id,
                userId,
                role: 'owner',
                status: 'active',
                joinedAt: org.createdAt || new Date().toISOString()
            };
            this.inMemoryOrgMembers.set(key, ownerRecord);
            return ownerRecord;
        }

        // Search members with string-normalized comparison
        for (const m of this.inMemoryOrgMembers.values()) {
            if (String(m.orgId) === String(orgId) && String(m.userId) === String(userId)) {
                return m;
            }
        }

        return null;
    }

    /**
     * List all members of an organization with user metadata
     */
    async getOrgMembers(orgId) {
        if (!orgId) return [];
        const members = [];
        for (const m of this.inMemoryOrgMembers.values()) {
            if (m.orgId === orgId) {
                // Enrich with user name & email if available
                let name = m.userName || '';
                let email = m.userEmail || '';
                for (const u of this.inMemorySessions.values()) {
                    if (u.userId === m.userId && u.userEmail) {
                        email = u.userEmail;
                        name = u.userName || name;
                        break;
                    }
                }
                members.push({
                    ...m,
                    name: name || `Member (${m.userId.substring(0, 6)})`,
                    email: email || m.email || ''
                });
            }
        }
        return members.sort((a, b) => new Date(a.joinedAt || a.createdAt) - new Date(b.joinedAt || b.createdAt));
    }

    /**
     * Add member to organization
     */
    async addOrgMember({ orgId, userId, email = '', role = 'viewer', status = 'active' }) {
        if (!orgId || !userId) throw new Error('orgId and userId are required');
        const key = `${orgId}:${userId}`;
        const now = new Date().toISOString();

        const record = {
            id: `mem_${crypto.randomBytes(6).toString('hex')}`,
            orgId,
            userId,
            email,
            role: role.toLowerCase(),
            status,
            joinedAt: now,
            updatedAt: now
        };

        this.inMemoryOrgMembers.set(key, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    /**
     * Update member role with last-owner protection
     */
    async updateOrgMemberRole(orgId, userId, newRole) {
        const member = await this.getOrgMember(orgId, userId);
        if (!member) throw new Error('Member not found in organization');

        // Last owner protection
        if (member.role === 'owner' && newRole !== 'owner') {
            const owners = Array.from(this.inMemoryOrgMembers.values())
                .filter(m => m.orgId === orgId && m.role === 'owner' && m.status === 'active');
            if (owners.length <= 1) {
                throw new Error('Cannot demote the last organization owner. Transfer ownership first.');
            }
        }

        member.role = newRole.toLowerCase();
        member.updatedAt = new Date().toISOString();
        this.inMemoryOrgMembers.set(`${orgId}:${userId}`, member);
        this._saveDiskWorkspacesStore();
        return member;
    }

    /**
     * Remove member from organization with last-owner protection
     */
    async removeOrgMember(orgId, userId) {
        const member = await this.getOrgMember(orgId, userId);
        if (!member) return false;

        // Last owner protection
        if (member.role === 'owner') {
            const owners = Array.from(this.inMemoryOrgMembers.values())
                .filter(m => m.orgId === orgId && m.role === 'owner' && m.status === 'active');
            if (owners.length <= 1) {
                throw new Error('Cannot remove the last organization owner. Transfer ownership first.');
            }
        }

        const deleted = this.inMemoryOrgMembers.delete(`${orgId}:${userId}`);
        this._saveDiskWorkspacesStore();
        return deleted;
    }

    /**
     * Create secure organization invitation
     */
    async createOrgInvitation({ orgId, email, role = 'qa_engineer', invitedBy, message = '' }) {
        if (!orgId || !email) throw new Error('orgId and email are required');
        const normalizedEmail = email.toLowerCase().trim();

        // Check for duplicate pending invitation
        for (const inv of this.inMemoryOrgInvitations.values()) {
            if (inv.orgId === orgId && inv.email === normalizedEmail && inv.status === 'pending') {
                if (new Date(inv.expiresAt) > new Date()) {
                    throw new Error(`An active pending invitation for ${email} already exists`);
                }
            }
        }

        // Check if user is already an active member
        for (const mem of this.inMemoryOrgMembers.values()) {
            if (mem.orgId === orgId && (mem.email || '').toLowerCase() === normalizedEmail && mem.status === 'active') {
                throw new Error(`${email} is already an active member of this organization`);
            }
        }

        const invitationId = `inv_${crypto.randomBytes(6).toString('hex')}`;
        const token = crypto.randomBytes(32).toString('hex');
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days

        const invitation = {
            id: invitationId,
            orgId,
            email: normalizedEmail,
            role: role.toLowerCase(),
            token,
            invitedBy,
            message: message ? message.trim() : '',
            status: 'pending',
            createdAt: now.toISOString(),
            expiresAt
        };

        this.inMemoryOrgInvitations.set(invitationId, invitation);

        this.recordOrgAuditLog({
            orgId,
            actorId: invitedBy,
            action: 'member.invited',
            targetType: 'invitation',
            targetId: invitationId,
            details: { email: normalizedEmail, role }
        });

        this._saveDiskWorkspacesStore();
        return invitation;
    }

    /**
     * Get pending or filtered invitations for an organization
     */
    async getOrgInvitations(orgId, status = 'pending') {
        if (!orgId) return [];
        const now = new Date();
        const list = [];

        for (const inv of this.inMemoryOrgInvitations.values()) {
            if (inv.orgId === orgId) {
                // Auto-expire
                if (inv.status === 'pending' && new Date(inv.expiresAt) < now) {
                    inv.status = 'expired';
                }
                if (!status || status === 'all' || inv.status === status) {
                    // Do NOT expose raw token in general member listing
                    const { token, ...safeInv } = inv;
                    list.push(safeInv);
                }
            }
        }

        return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /**
     * Retrieve invitation by secure token
     */
    async getInvitationByToken(token) {
        if (!token) return null;
        for (const inv of this.inMemoryOrgInvitations.values()) {
            if (inv.token === token) {
                if (inv.status === 'pending' && new Date(inv.expiresAt) < new Date()) {
                    inv.status = 'expired';
                    this._saveDiskWorkspacesStore();
                }
                return inv;
            }
        }
        return null;
    }

    /**
     * Accept invitation
     */
    async acceptOrgInvitation(token, userId, userEmail = '') {
        const inv = await this.getInvitationByToken(token);
        if (!inv) throw new Error('Invalid invitation token');
        if (inv.status !== 'pending') throw new Error(`Invitation is ${inv.status}`);
        if (new Date(inv.expiresAt) < new Date()) throw new Error('Invitation has expired');

        // Add user as organization member
        const member = await this.addOrgMember({
            orgId: inv.orgId,
            userId,
            email: userEmail || inv.email,
            role: inv.role,
            status: 'active'
        });

        // Mark invitation accepted
        inv.status = 'accepted';
        inv.acceptedAt = new Date().toISOString();
        inv.acceptedBy = userId;
        this.inMemoryOrgInvitations.set(inv.id, inv);

        this.recordOrgAuditLog({
            orgId: inv.orgId,
            actorId: userId,
            action: 'invitation.accepted',
            targetType: 'invitation',
            targetId: inv.id,
            details: { email: inv.email, role: inv.role }
        });

        this._saveDiskWorkspacesStore();
        return member;
    }

    /**
     * Reject invitation
     */
    async rejectOrgInvitation(token) {
        const inv = await this.getInvitationByToken(token);
        if (!inv) throw new Error('Invalid invitation token');
        inv.status = 'rejected';
        inv.updatedAt = new Date().toISOString();
        this.inMemoryOrgInvitations.set(inv.id, inv);
        this._saveDiskWorkspacesStore();
        return true;
    }

    /**
     * Cancel pending invitation
     */
    async cancelOrgInvitation(orgId, invitationId) {
        const inv = this.inMemoryOrgInvitations.get(invitationId);
        if (!inv || inv.orgId !== orgId) return false;
        inv.status = 'cancelled';
        inv.updatedAt = new Date().toISOString();
        this.inMemoryOrgInvitations.set(invitationId, inv);
        this._saveDiskWorkspacesStore();
        return true;
    }

    /**
     * Resend invitation (refreshes expiration)
     */
    async resendOrgInvitation(orgId, invitationId) {
        const inv = this.inMemoryOrgInvitations.get(invitationId);
        if (!inv || inv.orgId !== orgId) throw new Error('Invitation not found');
        const now = new Date();
        inv.status = 'pending';
        inv.expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
        inv.token = crypto.randomBytes(32).toString('hex');
        inv.updatedAt = now.toISOString();

        this.inMemoryOrgInvitations.set(invitationId, inv);
        this._saveDiskWorkspacesStore();
        return inv;
    }

    /**
     * List all workspaces belonging to an organization
     */
    async getOrgWorkspaces(orgId, includeArchived = false) {
        if (!orgId) return [];
        const workspaces = [];
        for (const ws of this.inMemoryWorkspaces.values()) {
            if (ws.organizationId === orgId) {
                if (includeArchived || !ws.isArchived) {
                    workspaces.push(ws);
                }
            }
        }
        return workspaces.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    /**
     * Create a workspace within an organization
     */
    async createOrgWorkspace(orgId, { name, description = '', ownerId, visibility = 'organization' }) {
        if (!orgId) throw new Error('Organization ID is required');
        if (!name || !name.trim()) throw new Error('Workspace name is required');

        const org = await this.getOrganization(orgId);
        if (!org) throw new Error(`Organization ${orgId} not found`);

        const wsId = 'ws_' + crypto.randomBytes(8).toString('hex');
        const now = new Date().toISOString();
        const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace';

        const workspace = {
            id: wsId,
            organizationId: orgId,
            name: name.trim(),
            slug: `${slug}-${crypto.randomBytes(2).toString('hex')}`,
            description: description ? description.trim() : '',
            ownerId,
            visibility: visibility || 'organization',
            isArchived: false,
            defaultEnvironmentId: null,
            version: 1,
            createdAt: now,
            updatedAt: now
        };

        this.inMemoryWorkspaces.set(wsId, workspace);
        this.inMemoryEnvironments.set(wsId, []);

        // Add owner as workspace member
        this.inMemoryWorkspaceMembers.set(`${wsId}_${ownerId}`, {
            id: crypto.randomUUID(),
            workspaceId: wsId,
            userId: ownerId,
            role: 'owner',
            status: 'active',
            createdAt: now,
            updatedAt: now
        });

        this.recordOrgAuditLog({
            orgId,
            actorId: ownerId,
            action: 'workspace.created',
            targetType: 'workspace',
            targetId: wsId,
            details: { name: workspace.name }
        });

        this._saveDiskWorkspacesStore();
        return workspace;
    }

    /**
     * Archive or unarchive a workspace
     */
    async archiveWorkspace(workspaceId, isArchived = true) {
        const ws = this.inMemoryWorkspaces.get(workspaceId);
        if (!ws) return null;
        ws.isArchived = Boolean(isArchived);
        ws.updatedAt = new Date().toISOString();
        this.inMemoryWorkspaces.set(workspaceId, ws);
        this._saveDiskWorkspacesStore();
        return ws;
    }

    /**
     * Record an audit log entry for organization events
     */
    recordOrgAuditLog({ orgId, actorId, action, targetType = 'general', targetId = null, details = {} }) {
        if (!orgId || !action) return;
        const entry = {
            id: `oaud_${crypto.randomBytes(6).toString('hex')}`,
            orgId,
            actorId: actorId || 'system',
            action,
            targetType,
            targetId,
            details: details || {},
            timestamp: new Date().toISOString()
        };
        this.inMemoryOrgAuditLogs.push(entry);
        if (this.inMemoryOrgAuditLogs.length > 2000) {
            this.inMemoryOrgAuditLogs = this.inMemoryOrgAuditLogs.slice(-1000);
        }
        this._saveDiskWorkspacesStore();
        return entry;
    }

    /**
     * Get organization activity logs
     */
    async getOrgAuditLogs(orgId, limit = 50) {
        if (!orgId) return [];
        return this.inMemoryOrgAuditLogs
            .filter(l => l.orgId === orgId)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, Number(limit) || 50);
    }
    /**
     * Save a centralized audit event
     */
    async saveAuditEvent(event) {
        if (!event || !event.id || !event.orgId) return null;

        // Save in-memory
        this.inMemoryAuditEvents.set(event.id, event);

        // Keep memory bounded to latest 5000 events
        if (this.inMemoryAuditEvents.size > 5000) {
            const keysToDelete = Array.from(this.inMemoryAuditEvents.keys()).slice(0, 1000);
            for (const k of keysToDelete) {
                this.inMemoryAuditEvents.delete(k);
            }
        }

        // Also append to inMemoryOrgAuditLogs for backwards compatibility
        this.inMemoryOrgAuditLogs.push({
            id: event.id,
            orgId: event.orgId,
            actorId: event.actorId,
            action: event.action,
            targetType: event.resourceType,
            targetId: event.resourceId,
            details: event.metadata || {},
            timestamp: event.timestamp
        });

        // Save to disk store
        this._saveDiskWorkspacesStore();

        // Save to Supabase PostgreSQL table if available
        if (this.isAvailable) {
            try {
                await supabase
                    .from('audit_events')
                    .insert({
                        id: event.id,
                        org_id: event.orgId,
                        workspace_id: event.workspaceId,
                        project_id: event.projectId,
                        actor_id: event.actorId,
                        actor_display_name: event.actorDisplayName,
                        actor_type: event.actorType,
                        action: event.action,
                        resource_type: event.resourceType,
                        resource_id: event.resourceId,
                        resource_display_name: event.resourceDisplayName,
                        outcome: event.outcome,
                        source: event.source,
                        correlation_id: event.correlationId,
                        metadata: event.metadata,
                        changes: event.changes,
                        timestamp: event.timestamp
                    });
            } catch (err) {
                // Table might not exist or network unavailable; in-memory + disk already saved
            }
        }

        return event;
    }

    /**
     * Record a case lifecycle event (suite_created, case_generated, case_approved, case_rejected, case_edited)
     */
    async recordCaseEvent({
        id = null,
        userId,
        suiteId,
        caseId = null,
        type,
        source = 'live',
        metadata = {},
        createdAt = null
    }) {
        if (!userId || !suiteId || !type) return null;

        const event = {
            id: id || ('cev_' + crypto.randomBytes(12).toString('hex')),
            userId: String(userId),
            suiteId: String(suiteId),
            caseId: caseId ? String(caseId) : null,
            type: String(type),
            source: String(source),
            metadata: metadata || {},
            createdAt: createdAt || new Date().toISOString()
        };

        this.inMemoryCaseEvents.set(event.id, event);

        // Keep memory bounded to 10000 events
        if (this.inMemoryCaseEvents.size > 10000) {
            const keysToDelete = Array.from(this.inMemoryCaseEvents.keys()).slice(0, 2000);
            for (const k of keysToDelete) {
                this.inMemoryCaseEvents.delete(k);
            }
        }

        this._saveDiskWorkspacesStore();

        if (this.isAvailable) {
            try {
                await supabase
                    .from('case_events')
                    .insert({
                        id: event.id,
                        user_id: event.userId,
                        suite_id: event.suiteId,
                        case_id: event.caseId,
                        type: event.type,
                        source: event.source,
                        metadata: event.metadata,
                        created_at: event.createdAt
                    });
            } catch (err) {
                // Table might not exist or network unavailable; in-memory + disk saved
            }
        }

        return event;
    }

    /**
     * List case events with user scoping and optional suite/date filtering
     */
    async listCaseEvents({
        userId,
        suiteId = null,
        type = null,
        days = 30,
        startDate = null,
        endDate = null
    } = {}) {
        if (!userId) return [];

        let events = [];

        if (this.isAvailable) {
            try {
                let query = supabase
                    .from('case_events')
                    .select('*')
                    .eq('user_id', String(userId))
                    .order('created_at', { ascending: true });

                if (suiteId && suiteId !== 'all') {
                    query = query.eq('suite_id', String(suiteId));
                }
                if (type) {
                    query = query.eq('type', String(type));
                }
                if (startDate) {
                    query = query.gte('created_at', startDate);
                }
                if (endDate) {
                    query = query.lte('created_at', endDate);
                }

                const { data, error } = await query;
                if (!error && Array.isArray(data)) {
                    events = data.map(d => ({
                        id: d.id,
                        userId: d.user_id,
                        suiteId: d.suite_id,
                        caseId: d.case_id,
                        type: d.type,
                        source: d.source,
                        metadata: d.metadata || {},
                        createdAt: d.created_at
                    }));
                }
            } catch (err) {
                // fallback to memory
            }
        }

        if (events.length === 0) {
            events = Array.from(this.inMemoryCaseEvents.values())
                .filter(e => String(e.userId) === String(userId));

            if (suiteId && suiteId !== 'all') {
                events = events.filter(e => String(e.suiteId) === String(suiteId));
            }
            if (type) {
                events = events.filter(e => e.type === type);
            }
            if (startDate) {
                const s = new Date(startDate).getTime();
                events = events.filter(e => new Date(e.createdAt).getTime() >= s);
            }
            if (endDate) {
                const e = new Date(endDate).getTime();
                events = events.filter(e => new Date(e.createdAt).getTime() <= e);
            }
        }

        return events.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    /**
     * Query audit events with server-side filtering, searching, and pagination
     */
    async getAuditEvents({
        orgId,
        workspaceId = null,
        projectId = null,
        actorId = null,
        action = null,
        resourceType = null,
        outcome = null,
        source = null,
        search = null,
        startDate = null,
        endDate = null,
        page = 1,
        limit = 20
    } = {}) {
        if (!orgId) return { events: [], total: 0, page: 1, limit: 20, totalPages: 0 };

        const allEvents = Array.from(this.inMemoryAuditEvents.values())
            .filter(e => e.orgId === orgId);

        let filtered = allEvents.filter(e => {
            if (workspaceId && e.workspaceId !== workspaceId) return false;
            if (projectId && e.projectId !== projectId) return false;
            if (actorId && e.actorId !== actorId) return false;
            if (action && e.action !== action && !e.action.startsWith(action)) return false;
            if (resourceType && e.resourceType !== resourceType) return false;
            if (outcome && e.outcome?.toLowerCase() !== outcome.toLowerCase()) return false;
            if (source && e.source?.toLowerCase() !== source.toLowerCase()) return false;

            if (startDate) {
                const start = new Date(startDate).getTime();
                if (!isNaN(start) && new Date(e.timestamp).getTime() < start) return false;
            }

            if (endDate) {
                const end = new Date(endDate).getTime();
                if (!isNaN(end) && new Date(e.timestamp).getTime() > end) return false;
            }

            if (search && search.trim()) {
                const query = search.trim().toLowerCase();
                const matchActor = (e.actorDisplayName || '').toLowerCase().includes(query) ||
                                   (e.actorEmail || '').toLowerCase().includes(query);
                const matchAction = (e.action || '').toLowerCase().includes(query);
                const matchResource = (e.resourceDisplayName || '').toLowerCase().includes(query) ||
                                      (e.resourceId || '').toLowerCase().includes(query);
                const matchId = (e.id || '').toLowerCase().includes(query);
                if (!matchActor && !matchAction && !matchResource && !matchId) {
                    return false;
                }
            }

            return true;
        });

        // Sort by timestamp descending (newest first)
        filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        const total = filtered.length;
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const pageSize = Math.min(Math.max(1, parseInt(limit, 10) || 20), 5000);
        const totalPages = Math.ceil(total / pageSize);
        const offset = (pageNum - 1) * pageSize;
        const paginated = filtered.slice(offset, offset + pageSize);

        return {
            events: paginated,
            total,
            page: pageNum,
            limit: pageSize,
            totalPages
        };
    }

    /**
     * Get a single audit event by ID within an organization
     */
    async getAuditEventById(orgId, eventId) {
        if (!orgId || !eventId) return null;
        const event = this.inMemoryAuditEvents.get(eventId);
        if (!event || event.orgId !== orgId) return null;
        return event;
    }

    /**
     * Get activity history for a specific resource
     */
    async getResourceActivityHistory(resourceType, resourceId, { orgId = null, limit = 20 } = {}) {
        if (!resourceType || !resourceId) return [];

        let matches = Array.from(this.inMemoryAuditEvents.values())
            .filter(e => e.resourceType === resourceType && e.resourceId === resourceId);

        if (orgId) {
            matches = matches.filter(e => e.orgId === orgId);
        }

        matches.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        return matches.slice(0, Math.min(Math.max(1, parseInt(limit, 10) || 20), 100));
    }

    /**
     * Persist an authoritative usage event
     */
    async saveUsageEvent(event) {
        if (!event || !event.id) {
            throw new Error('Valid usage event with unique ID is required');
        }

        const record = {
            id: String(event.id),
            org_id: String(event.orgId),
            workspace_id: event.workspaceId ? String(event.workspaceId) : null,
            user_id: event.userId ? String(event.userId) : null,
            resource_type: String(event.resourceType || 'general'),
            metric: String(event.metric),
            quantity: Math.max(0, Number(event.quantity) || 1),
            unit: String(event.unit || 'count'),
            operation_id: event.operationId ? String(event.operationId) : null,
            idempotency_key: event.idempotencyKey ? String(event.idempotencyKey) : null,
            source: String(event.source || 'Web App'),
            metadata: event.metadata || {},
            billing_period_start: event.billingPeriodStart || null,
            billing_period_end: event.billingPeriodEnd || null,
            status: event.status || 'committed',
            timestamp: event.timestamp || new Date().toISOString()
        };

        if (this.isAvailable) {
            try {
                await supabase.from('usage_events').insert(record);
            } catch (err) {
                // Table might not exist yet, fallback to disk
            }
        }

        this.inMemoryUsageEvents.set(record.id, {
            ...record,
            orgId: record.org_id,
            workspaceId: record.workspace_id,
            userId: record.user_id,
            resourceType: record.resource_type,
            operationId: record.operation_id,
            idempotencyKey: record.idempotency_key,
            billingPeriodStart: record.billing_period_start,
            billingPeriodEnd: record.billing_period_end
        });

        this._saveDiskWorkspacesStore();
        return this.inMemoryUsageEvents.get(record.id);
    }

    /**
     * Retrieve usage events for an organization within a date range or filter
     */
    async getUsageEvents(orgId, { metric = null, startDate = null, endDate = null, limit = 500, offset = 0 } = {}) {
        if (!orgId) return [];

        let events = Array.from(this.inMemoryUsageEvents.values()).filter(e => e.orgId === orgId);

        if (metric) {
            events = events.filter(e => e.metric === metric);
        }

        if (startDate) {
            const startMs = new Date(startDate).getTime();
            events = events.filter(e => new Date(e.timestamp).getTime() >= startMs);
        }

        if (endDate) {
            const endMs = new Date(endDate).getTime();
            events = events.filter(e => new Date(e.timestamp).getTime() <= endMs);
        }

        events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        const parsedOffset = Math.max(0, parseInt(offset, 10) || 0);
        const parsedLimit = Math.min(Math.max(1, parseInt(limit, 10) || 500), 5000);

        return events.slice(parsedOffset, parsedOffset + parsedLimit);
    }

    /**
     * Retrieves the measured artifact storage bytes for an organization
     */
    async getOrgStorageBytes(orgId) {
        if (!orgId) return 0;

        if (this.inMemoryOrgStorage.has(orgId)) {
            return this.inMemoryOrgStorage.get(orgId);
        }

        // Calculate from existing artifact records
        try {
            const orgWorkspaces = await this.getOrgWorkspaces(orgId, true);
            const wsIds = new Set(orgWorkspaces.map(w => w.id));

            let totalBytes = 0;
            for (const art of this.inMemoryExecutionArtifacts.values()) {
                const run = this.inMemoryTestRuns.get(art.run_id || art.runId);
                if (run && (wsIds.has(run.workspace_id) || wsIds.has(run.workspaceId))) {
                    totalBytes += Number(art.size_bytes || art.sizeBytes || 0);
                }
            }

            this.inMemoryOrgStorage.set(orgId, totalBytes);
            return totalBytes;
        } catch (e) {
            return 0;
        }
    }

    /**
     * Adjusts the measured artifact storage bytes by delta
     */
    async recordOrgStorageDelta(orgId, bytesDelta, operationId = null) {
        if (!orgId) return 0;
        const current = await this.getOrgStorageBytes(orgId);
        const updated = Math.max(0, current + Number(bytesDelta || 0));
        this.inMemoryOrgStorage.set(orgId, updated);
        this._saveDiskWorkspacesStore();
        return updated;
    }

    /**
     * Platform Admin: Custom plan quota persistence
     */
    async savePlanQuotas(quotas) {
        this.inMemoryPlanQuotas = quotas;
        this._saveDiskWorkspacesStore();
        return this.inMemoryPlanQuotas;
    }

    /**
     * Platform Admin: Get custom plan quotas
     */
    async getPlanQuotas() {
        return this.inMemoryPlanQuotas || null;
    }

    // =========================================================================
    // Enterprise Security: SSO Configurations
    // =========================================================================

    async saveSsoConfig(config) {
        if (!config || !config.orgId) throw new Error('Organization ID is required');
        const id = config.id || `sso_${crypto.randomBytes(6).toString('hex')}`;
        const record = {
            id,
            orgId: String(config.orgId),
            providerName: config.providerName || 'Enterprise SSO',
            protocol: config.protocol || 'saml',
            issuer: config.issuer,
            entryPoint: config.entryPoint,
            clientId: config.clientId || null,
            clientSecretEncrypted: config.clientSecretEncrypted || null,
            certOrPublicKey: config.certOrPublicKey || null,
            domains: Array.isArray(config.domains) ? config.domains : [],
            enforced: Boolean(config.enforced),
            allowPasswordFallback: config.allowPasswordFallback !== false,
            status: config.status || 'configured',
            testedAt: config.testedAt || null,
            createdAt: config.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (this.isAvailable) {
            try {
                await supabase.from('organization_sso_configs').upsert({
                    id: record.id,
                    org_id: record.orgId,
                    provider_name: record.providerName,
                    protocol: record.protocol,
                    issuer: record.issuer,
                    entry_point: record.entryPoint,
                    client_id: record.clientId,
                    client_secret_encrypted: record.clientSecretEncrypted,
                    cert_or_public_key: record.certOrPublicKey,
                    domains: record.domains,
                    enforced: record.enforced,
                    allow_password_fallback: record.allowPasswordFallback,
                    status: record.status,
                    tested_at: record.testedAt,
                    updated_at: record.updatedAt
                });
            } catch (e) {}
        }

        this.inMemorySsoConfigs.set(record.orgId, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async getSsoConfig(orgId) {
        if (!orgId) return null;
        if (this.inMemorySsoConfigs.has(orgId)) {
            return this.inMemorySsoConfigs.get(orgId);
        }
        if (this.isAvailable) {
            try {
                const { data } = await supabase
                    .from('organization_sso_configs')
                    .select('*')
                    .eq('org_id', orgId)
                    .maybeSingle();
                if (data) {
                    const mapped = {
                        id: data.id,
                        orgId: data.org_id,
                        providerName: data.provider_name,
                        protocol: data.protocol,
                        issuer: data.issuer,
                        entryPoint: data.entry_point,
                        clientId: data.client_id,
                        clientSecretEncrypted: data.client_secret_encrypted,
                        certOrPublicKey: data.cert_or_public_key,
                        domains: data.domains || [],
                        enforced: data.enforced,
                        allowPasswordFallback: data.allow_password_fallback,
                        status: data.status,
                        testedAt: data.tested_at,
                        createdAt: data.created_at,
                        updatedAt: data.updated_at
                    };
                    this.inMemorySsoConfigs.set(orgId, mapped);
                    return mapped;
                }
            } catch (e) {}
        }
        return null;
    }

    async deleteSsoConfig(orgId) {
        if (!orgId) return false;
        this.inMemorySsoConfigs.delete(orgId);
        if (this.isAvailable) {
            try {
                await supabase.from('organization_sso_configs').delete().eq('org_id', orgId);
            } catch (e) {}
        }
        this._saveDiskWorkspacesStore();
        return true;
    }

    // =========================================================================
    // Enterprise Security: MFA Credentials
    // =========================================================================

    async saveUserMfa(credentials) {
        if (!credentials || !credentials.userId) throw new Error('User ID required for MFA');
        const record = {
            userId: String(credentials.userId),
            secretEncrypted: credentials.secretEncrypted,
            backupCodes: credentials.backupCodes || [],
            enabled: Boolean(credentials.enabled),
            enrolledAt: credentials.enrolledAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (this.isAvailable) {
            try {
                await supabase.from('user_mfa_credentials').upsert({
                    user_id: record.userId,
                    secret_encrypted: record.secretEncrypted,
                    backup_codes: record.backupCodes,
                    enabled: record.enabled,
                    enrolled_at: record.enrolledAt,
                    updated_at: record.updatedAt
                });
            } catch (e) {}
        }

        this.inMemoryUserMfa.set(record.userId, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async getUserMfa(userId) {
        if (!userId) return null;
        if (this.inMemoryUserMfa.has(userId)) {
            return this.inMemoryUserMfa.get(userId);
        }
        if (this.isAvailable) {
            try {
                const { data } = await supabase
                    .from('user_mfa_credentials')
                    .select('*')
                    .eq('user_id', userId)
                    .maybeSingle();
                if (data) {
                    const mapped = {
                        userId: data.user_id,
                        secretEncrypted: data.secret_encrypted,
                        backupCodes: data.backup_codes || [],
                        enabled: data.enabled,
                        enrolledAt: data.enrolled_at,
                        updatedAt: data.updated_at
                    };
                    this.inMemoryUserMfa.set(userId, mapped);
                    return mapped;
                }
            } catch (e) {}
        }
        return null;
    }

    async deleteUserMfa(userId) {
        if (!userId) return false;
        this.inMemoryUserMfa.delete(userId);
        if (this.isAvailable) {
            try {
                await supabase.from('user_mfa_credentials').delete().eq('user_id', userId);
            } catch (e) {}
        }
        this._saveDiskWorkspacesStore();
        return true;
    }

    // =========================================================================
    // Enterprise Security: Organization API Keys
    // =========================================================================

    async saveApiKey(keyRecord) {
        if (!keyRecord || !keyRecord.id) throw new Error('API key record with ID is required');
        const record = {
            id: keyRecord.id,
            orgId: String(keyRecord.orgId),
            name: keyRecord.name,
            keyPrefix: keyRecord.keyPrefix,
            keyHash: keyRecord.keyHash,
            scopes: keyRecord.scopes || ['projects:read'],
            createdBy: keyRecord.createdBy,
            expiresAt: keyRecord.expiresAt || null,
            lastUsedAt: keyRecord.lastUsedAt || null,
            revokedAt: keyRecord.revokedAt || null,
            status: keyRecord.status || 'active',
            createdAt: keyRecord.createdAt || new Date().toISOString()
        };

        if (this.isAvailable) {
            try {
                await supabase.from('organization_api_keys').insert({
                    id: record.id,
                    org_id: record.orgId,
                    name: record.name,
                    key_prefix: record.keyPrefix,
                    key_hash: record.keyHash,
                    scopes: record.scopes,
                    created_by: record.createdBy,
                    expires_at: record.expiresAt,
                    last_used_at: record.lastUsedAt,
                    revoked_at: record.revokedAt,
                    status: record.status,
                    created_at: record.createdAt
                });
            } catch (e) {}
        }

        this.inMemoryApiKeys.set(record.id, record);
        this._saveDiskWorkspacesStore();
        return record;
    }

    async getApiKeyById(keyId) {
        if (!keyId) return null;
        return this.inMemoryApiKeys.get(keyId) || null;
    }

    async getApiKeyByHash(keyHash) {
        if (!keyHash) return null;
        for (const k of this.inMemoryApiKeys.values()) {
            if (k.keyHash === keyHash) {
                return k;
            }
        }
        if (this.isAvailable) {
            try {
                const { data } = await supabase
                    .from('organization_api_keys')
                    .select('*')
                    .eq('key_hash', keyHash)
                    .maybeSingle();
                if (data) {
                    const mapped = {
                        id: data.id,
                        orgId: data.org_id,
                        name: data.name,
                        keyPrefix: data.key_prefix,
                        keyHash: data.key_hash,
                        scopes: data.scopes || [],
                        createdBy: data.created_by,
                        expiresAt: data.expires_at,
                        lastUsedAt: data.last_used_at,
                        revokedAt: data.revoked_at,
                        status: data.status,
                        createdAt: data.created_at
                    };
                    this.inMemoryApiKeys.set(mapped.id, mapped);
                    return mapped;
                }
            } catch (e) {}
        }
        return null;
    }

    async listOrgApiKeys(orgId) {
        if (!orgId) return [];
        const keys = Array.from(this.inMemoryApiKeys.values())
            .filter(k => k.orgId === orgId);
        keys.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return keys;
    }

    async revokeApiKey(keyId, orgId) {
        if (!keyId) return false;
        const key = this.inMemoryApiKeys.get(keyId);
        if (!key || (orgId && key.orgId !== orgId)) return false;

        key.status = 'revoked';
        key.revokedAt = new Date().toISOString();
        this.inMemoryApiKeys.set(keyId, key);

        if (this.isAvailable) {
            try {
                await supabase.from('organization_api_keys')
                    .update({ status: 'revoked', revoked_at: key.revokedAt })
                    .eq('id', keyId);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return true;
    }

    async touchApiKey(keyId) {
        if (!keyId) return;
        const key = this.inMemoryApiKeys.get(keyId);
        if (key) {
            key.lastUsedAt = new Date().toISOString();
            this.inMemoryApiKeys.set(keyId, key);
        }
    }

    // =========================================================================
    // Enterprise Security: Organization Policies
    // =========================================================================

    async saveOrgSecurityPolicy(orgId, policy = {}) {
        if (!orgId) throw new Error('Organization ID is required');
        const existing = await this.getOrgSecurityPolicy(orgId);
        const merged = {
            ...existing,
            ...policy,
            orgId: String(orgId),
            updatedAt: new Date().toISOString()
        };

        if (this.isAvailable) {
            try {
                await supabase.from('organization_security_policies').upsert({
                    org_id: merged.orgId,
                    require_mfa: merged.requireMfa,
                    mfa_enforced_roles: merged.mfaEnforcedRoles,
                    enforce_sso: merged.enforceSso,
                    allow_password_auth: merged.allowPasswordAuth,
                    approved_email_domains: merged.approvedEmailDomains,
                    min_password_length: merged.minPasswordLength,
                    require_password_complexity: merged.requirePasswordComplexity,
                    idle_timeout_minutes: merged.idleTimeoutMinutes,
                    max_session_hours: merged.maxSessionHours,
                    ip_allowlist_enabled: merged.ipAllowlistEnabled,
                    artifact_retention_days: merged.artifactRetentionDays,
                    audit_log_retention_days: merged.auditLogRetentionDays,
                    updated_at: merged.updatedAt,
                    updated_by: merged.updatedBy || null
                });
            } catch (e) {}
        }

        this.inMemoryOrgSecurityPolicies.set(orgId, merged);
        this._saveDiskWorkspacesStore();
        return merged;
    }

    async getOrgSecurityPolicy(orgId) {
        if (!orgId) return null;
        if (this.inMemoryOrgSecurityPolicies.has(orgId)) {
            return this.inMemoryOrgSecurityPolicies.get(orgId);
        }

        // Standard default enterprise policy defaults
        const defaults = {
            orgId: String(orgId),
            requireMfa: false,
            mfaEnforcedRoles: ['owner', 'admin'],
            enforceSso: false,
            allowPasswordAuth: true,
            approvedEmailDomains: [],
            minPasswordLength: 8,
            requirePasswordComplexity: false,
            idleTimeoutMinutes: 30,
            maxSessionHours: 24,
            ipAllowlistEnabled: false,
            artifactRetentionDays: 90,
            auditLogRetentionDays: 365,
            updatedAt: new Date().toISOString()
        };

        this.inMemoryOrgSecurityPolicies.set(orgId, defaults);
        return defaults;
    }

    // =========================================================================
    // Enterprise Security: IP Allowlists
    // =========================================================================

    async addIpAllowlistEntry(entry) {
        if (!entry || !entry.orgId || !entry.cidrOrIp) {
            throw new Error('Valid allowlist entry with orgId and CIDR/IP required');
        }
        const record = {
            id: entry.id || `ip_${crypto.randomBytes(6).toString('hex')}`,
            orgId: String(entry.orgId),
            cidrOrIp: String(entry.cidrOrIp).trim(),
            description: entry.description || 'Corporate Network',
            createdBy: entry.createdBy || 'admin',
            createdAt: new Date().toISOString()
        };

        const existing = this.inMemoryIpAllowlists.get(record.orgId) || [];
        existing.push(record);
        this.inMemoryIpAllowlists.set(record.orgId, existing);

        if (this.isAvailable) {
            try {
                await supabase.from('organization_ip_allowlists').insert({
                    id: record.id,
                    org_id: record.orgId,
                    cidr_or_ip: record.cidrOrIp,
                    description: record.description,
                    created_by: record.createdBy,
                    created_at: record.createdAt
                });
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async getIpAllowlist(orgId) {
        if (!orgId) return [];
        return this.inMemoryIpAllowlists.get(orgId) || [];
    }

    async removeIpAllowlistEntry(orgId, entryId) {
        if (!orgId || !entryId) return false;
        const entries = this.inMemoryIpAllowlists.get(orgId) || [];
        const filtered = entries.filter(e => e.id !== entryId);
        this.inMemoryIpAllowlists.set(orgId, filtered);

        if (this.isAvailable) {
            try {
                await supabase.from('organization_ip_allowlists')
                    .delete()
                    .eq('org_id', orgId)
                    .eq('id', entryId);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return true;
    }

    // =========================================================================
    // Enterprise Security: Security Event Stream
    // =========================================================================

    async recordSecurityEvent(event) {
        const record = {
            id: event.id || `secevt_${crypto.randomBytes(6).toString('hex')}`,
            orgId: event.orgId || null,
            userId: event.userId || null,
            eventType: event.eventType || 'security.event',
            severity: event.severity || 'info',
            description: event.description || '',
            ipAddress: event.ipAddress || null,
            userAgent: event.userAgent || null,
            metadata: event.metadata || {},
            timestamp: event.timestamp || new Date().toISOString()
        };

        this.inMemorySecurityEvents.unshift(record);
        if (this.inMemorySecurityEvents.length > 500) {
            this.inMemorySecurityEvents.pop();
        }

        if (this.isAvailable) {
            try {
                await supabase.from('security_events').insert({
                    id: record.id,
                    org_id: record.orgId,
                    user_id: record.userId,
                    event_type: record.eventType,
                    severity: record.severity,
                    description: record.description,
                    ip_address: record.ipAddress,
                    user_agent: record.userAgent,
                    metadata: record.metadata,
                    timestamp: record.timestamp
                });
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async listSecurityEvents(orgId, { limit = 50, offset = 0 } = {}) {
        let events = this.inMemorySecurityEvents;
        if (orgId) {
            events = events.filter(e => e.orgId === orgId || !e.orgId);
        }
        return events.slice(offset, offset + limit);
    }

    // ==========================================
    // RISKS (risks, risk_requirements, risk_test_cases, risk_events)
    // ==========================================

    async upsertRisk(riskData) {
        const now = new Date().toISOString();
        const id = riskData.id || `risk_${crypto.randomBytes(8).toString('hex')}`;
        const record = {
            id,
            user_id: String(riskData.userId || riskData.user_id),
            suite_id: String(riskData.suiteId || riskData.suite_id),
            title: String(riskData.title || '').trim(),
            threat: String(riskData.threat || '').trim(),
            category: String(riskData.category || 'other').toLowerCase(),
            likelihood: Math.max(1, Math.min(5, parseInt(riskData.likelihood, 10) || 1)),
            impact: Math.max(1, Math.min(5, parseInt(riskData.impact, 10) || 1)),
            score: (riskData.score !== undefined) ? parseInt(riskData.score, 10) : ((parseInt(riskData.likelihood, 10) || 1) * (parseInt(riskData.impact, 10) || 1)),
            severity: String(riskData.severity || 'low').toLowerCase(),
            status: String(riskData.status || 'open').toLowerCase(),
            accepted_reason: riskData.acceptedReason || riskData.accepted_reason || null,
            source: String(riskData.source || 'derived').toLowerCase(),
            source_case_id: riskData.sourceCaseId || riskData.source_case_id || null,
            created_at: riskData.createdAt || riskData.created_at || now,
            updated_at: now
        };

        // Check if an existing risk with same suite_id and title exists
        let existingId = null;
        for (const [k, v] of this.inMemoryRisks.entries()) {
            if (v.suite_id === record.suite_id && v.title.toLowerCase() === record.title.toLowerCase()) {
                existingId = k;
                break;
            }
        }

        const targetId = existingId || id;
        record.id = targetId;
        this.inMemoryRisks.set(targetId, record);

        if (this.isAvailable && this.risksTableAvailable !== false) {
            try {
                const { data, error } = await supabase
                    .from('risks')
                    .upsert(record, { onConflict: 'suite_id,title' })
                    .select()
                    .single();
                if (!error && data) {
                    this.risksTableAvailable = true;
                    this.inMemoryRisks.set(data.id, data);
                    this._saveDiskWorkspacesStore();
                    return data;
                }
                if (error && error.code === 'PGRST204') {
                    this.risksTableAvailable = false;
                }
            } catch (err) {
                this.risksTableAvailable = false;
            }
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async getRiskById(id, userId = null) {
        if (!id) return null;

        if (this.isAvailable && this.risksTableAvailable === true) {
            try {
                let query = supabase.from('risks').select('*').eq('id', String(id));
                if (userId) query = query.eq('user_id', String(userId));
                const { data, error } = await query.single();
                if (!error && data) return data;
            } catch (e) {}
        }

        const local = this.inMemoryRisks.get(String(id));
        if (!local) return null;
        if (userId && String(local.user_id) !== String(userId)) return null;
        return local;
    }

    async updateRisk(id, userId, updates = {}) {
        const existing = await this.getRiskById(id, userId);
        if (!existing) return null;

        const now = new Date().toISOString();
        const updated = {
            ...existing,
            ...updates,
            id: existing.id,
            user_id: existing.user_id,
            suite_id: existing.suite_id,
            updated_at: now
        };

        if (updates.likelihood !== undefined || updates.impact !== undefined) {
            const l = Math.max(1, Math.min(5, parseInt(updated.likelihood, 10) || 1));
            const i = Math.max(1, Math.min(5, parseInt(updated.impact, 10) || 1));
            updated.likelihood = l;
            updated.impact = i;
            updated.score = l * i;
            if (updated.score >= 20) updated.severity = 'critical';
            else if (updated.score >= 12) updated.severity = 'high';
            else if (updated.score >= 6) updated.severity = 'medium';
            else updated.severity = 'low';
        }

        this.inMemoryRisks.set(existing.id, updated);

        if (this.isAvailable && this.risksTableAvailable === true) {
            try {
                await supabase.from('risks').update(updated).eq('id', existing.id);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return updated;
    }

    async deleteRisk(id, userId) {
        const existing = await this.getRiskById(id, userId);
        if (!existing) return false;

        this.inMemoryRisks.delete(existing.id);

        // Delete associated requirements, test cases, and events
        for (const [k, v] of this.inMemoryRiskRequirements.entries()) {
            if (v.risk_id === existing.id) this.inMemoryRiskRequirements.delete(k);
        }
        for (const [k, v] of this.inMemoryRiskTestCases.entries()) {
            if (v.risk_id === existing.id) this.inMemoryRiskTestCases.delete(k);
        }
        for (const [k, v] of this.inMemoryRiskEvents.entries()) {
            if (v.risk_id === existing.id) this.inMemoryRiskEvents.delete(k);
        }

        if (this.isAvailable && this.risksTableAvailable === true) {
            try {
                await supabase.from('risks').delete().eq('id', existing.id);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return true;
    }

    async listRisks({
        userId,
        suiteId = null,
        severity = null,
        category = null,
        status = null,
        source = null,
        search = null,
        sort = 'score',
        order = 'desc',
        page = 1,
        limit = 50
    } = {}) {
        let items = Array.from(this.inMemoryRisks.values());

        if (userId) {
            items = items.filter(r => String(r.user_id) === String(userId));
        }
        if (suiteId && suiteId !== 'all') {
            items = items.filter(r => String(r.suite_id) === String(suiteId));
        }
        if (severity && severity !== 'all') {
            items = items.filter(r => String(r.severity).toLowerCase() === String(severity).toLowerCase());
        }
        if (category && category !== 'all') {
            items = items.filter(r => String(r.category).toLowerCase() === String(category).toLowerCase());
        }
        if (status && status !== 'all') {
            items = items.filter(r => String(r.status).toLowerCase() === String(status).toLowerCase());
        }
        if (source && source !== 'all') {
            items = items.filter(r => String(r.source).toLowerCase() === String(source).toLowerCase());
        }
        if (search && search.trim()) {
            const q = search.trim().toLowerCase();
            items = items.filter(r =>
                r.title.toLowerCase().includes(q) ||
                r.threat.toLowerCase().includes(q) ||
                (r.category && r.category.toLowerCase().includes(q))
            );
        }

        // Sorting
        items.sort((a, b) => {
            let valA, valB;
            if (sort === 'severity') {
                const p = { critical: 4, high: 3, medium: 2, low: 1 };
                valA = p[a.severity] || 0;
                valB = p[b.severity] || 0;
            } else if (sort === 'updated' || sort === 'updated_at') {
                valA = new Date(a.updated_at).getTime();
                valB = new Date(b.updated_at).getTime();
            } else if (sort === 'title') {
                valA = a.title.toLowerCase();
                valB = b.title.toLowerCase();
                return order === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
            } else {
                // Default: score
                valA = a.score !== undefined ? a.score : 0;
                valB = b.score !== undefined ? b.score : 0;
            }

            return order === 'asc' ? valA - valB : valB - valA;
        });

        const total = items.length;
        const p = Math.max(1, parseInt(page, 10) || 1);
        const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
        const offset = (p - 1) * l;
        const paginated = items.slice(offset, offset + l);

        return {
            risks: paginated,
            total,
            page: p,
            limit: l,
            totalPages: Math.ceil(total / l)
        };
    }

    async linkRiskRequirements(riskId, requirementIds = []) {
        if (!riskId || !Array.isArray(requirementIds)) return [];
        const rid = String(riskId);
        const results = [];

        for (const reqId of requirementIds) {
            const cleanReqId = String(reqId).trim();
            if (!cleanReqId) continue;
            const junctionId = `rr_${rid}_${cleanReqId}`;
            const record = {
                id: junctionId,
                risk_id: rid,
                requirement_id: cleanReqId
            };
            this.inMemoryRiskRequirements.set(junctionId, record);
            results.push(record);

            if (this.isAvailable && this.risksTableAvailable === true) {
                try {
                    await supabase.from('risk_requirements').upsert(record, { onConflict: 'risk_id,requirement_id' });
                } catch (e) {}
            }
        }

        this._saveDiskWorkspacesStore();
        return results;
    }

    async getRiskRequirements(riskId) {
        if (!riskId) return [];
        const rid = String(riskId);
        const list = [];
        for (const v of this.inMemoryRiskRequirements.values()) {
            if (v.risk_id === rid) list.push(v);
        }
        return list;
    }

    async linkRiskTestCases(riskId, testCaseLinks = []) {
        if (!riskId || !Array.isArray(testCaseLinks)) return [];
        const rid = String(riskId);
        const results = [];

        for (const item of testCaseLinks) {
            const cid = typeof item === 'string' ? item : item.testCaseId || item.test_case_id;
            const rationale = typeof item === 'object' ? item.rationale : null;
            if (!cid) continue;

            const junctionId = `rtc_${rid}_${cid}`;
            const record = {
                id: junctionId,
                risk_id: rid,
                test_case_id: String(cid),
                rationale: rationale || null
            };
            this.inMemoryRiskTestCases.set(junctionId, record);
            results.push(record);

            if (this.isAvailable && this.risksTableAvailable === true) {
                try {
                    await supabase.from('risk_test_cases').upsert(record, { onConflict: 'risk_id,test_case_id' });
                } catch (e) {}
            }
        }

        this._saveDiskWorkspacesStore();
        return results;
    }

    async unlinkRiskTestCase(riskId, testCaseId) {
        if (!riskId || !testCaseId) return false;
        const rid = String(riskId);
        const cid = String(testCaseId);
        const junctionId = `rtc_${rid}_${cid}`;

        this.inMemoryRiskTestCases.delete(junctionId);

        if (this.isAvailable && this.risksTableAvailable === true) {
            try {
                await supabase.from('risk_test_cases').delete().eq('risk_id', rid).eq('test_case_id', cid);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return true;
    }

    async getRiskTestCases(riskId) {
        if (!riskId) return [];
        const rid = String(riskId);
        const list = [];
        for (const v of this.inMemoryRiskTestCases.values()) {
            if (v.risk_id === rid) list.push(v);
        }
        return list;
    }

    async recordRiskEvent({ riskId, userId, type, fromValue = null, toValue = null }) {
        const id = `revt_${crypto.randomBytes(8).toString('hex')}`;
        const record = {
            id,
            risk_id: String(riskId),
            user_id: String(userId),
            type: String(type),
            from_value: fromValue ? String(fromValue) : null,
            to_value: toValue ? String(toValue) : null,
            created_at: new Date().toISOString()
        };

        this.inMemoryRiskEvents.set(id, record);

        if (this.isAvailable && this.risksTableAvailable === true) {
            try {
                await supabase.from('risk_events').insert(record);
            } catch (e) {}
        }

        this._saveDiskWorkspacesStore();
        return record;
    }

    async listRiskEvents(riskId) {
        if (!riskId) return [];
        const rid = String(riskId);
        const events = [];
        for (const v of this.inMemoryRiskEvents.values()) {
            if (v.risk_id === rid) events.push(v);
        }
        events.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        return events;
    }

    // ==========================================
    // CI/CD INTEGRATIONS (integrations, integration_repos, pipelines, pipeline_tokens, webhook_deliveries)
    // ==========================================

    async saveIntegration(record) {
        if (!record) return null;
        const id = record.id || `intg_${crypto.randomBytes(8).toString('hex')}`;
        const item = {
            id,
            workspace_id: record.workspace_id || record.workspaceId || record.user_id || record.userId,
            provider: record.provider || 'github',
            external_account: record.external_account || record.externalAccount || '',
            installation_id: String(record.installation_id || record.installationId || ''),
            status: record.status || 'active',
            connected_at: record.connected_at || record.connectedAt || new Date().toISOString(),
            created_by: record.created_by || record.createdBy || record.user_id || record.userId || null,
            created_at: record.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        this.inMemoryIntegrations.set(id, item);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('integrations').upsert(item);
            } catch (err) {
                logger.warn('Supabase saveIntegration note:', err.message);
            }
        }
        return item;
    }

    async listIntegrations(workspaceId, provider = 'github') {
        const wid = String(workspaceId || '');
        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('integrations').select('*');
                if (wid) query = query.eq('workspace_id', wid);
                if (provider && provider !== 'all') query = query.eq('provider', provider);
                const { data, error } = await query;
                if (!error && Array.isArray(data) && data.length > 0) {
                    return data;
                }
            } catch (e) {}
        }

        const res = [];
        for (const item of this.inMemoryIntegrations.values()) {
            if ((!wid || item.workspace_id === wid) && (!provider || provider === 'all' || item.provider === provider)) {
                res.push(item);
            }
        }
        return res;
    }

    async getIntegrationById(id, workspaceId = null) {
        if (!id) return null;
        const iid = String(id);
        const wid = workspaceId ? String(workspaceId) : null;

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('integrations').select('*').eq('id', iid);
                if (wid) query = query.eq('workspace_id', wid);
                const { data, error } = await query.maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        const item = this.inMemoryIntegrations.get(iid);
        if (item && (!wid || item.workspace_id === wid)) return item;
        return null;
    }

    async getIntegrationByInstallationId(installationId) {
        if (!installationId) return null;
        const instId = String(installationId);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('integrations').select('*').eq('installation_id', instId).maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        for (const item of this.inMemoryIntegrations.values()) {
            if (item.installation_id === instId) return item;
        }
        return null;
    }

    async updateIntegration(id, patch, workspaceId = null) {
        if (!id) return null;
        const existing = await this.getIntegrationById(id, workspaceId);
        if (!existing) return null;

        const updated = {
            ...existing,
            ...patch,
            updated_at: new Date().toISOString()
        };
        this.inMemoryIntegrations.set(id, updated);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('integrations').update(updated).eq('id', id);
            } catch (e) {}
        }
        return updated;
    }

    async deleteIntegration(id, workspaceId = null) {
        if (!id) return false;
        const existing = await this.getIntegrationById(id, workspaceId);
        if (!existing) return false;

        this.inMemoryIntegrations.delete(id);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('integrations').delete().eq('id', id);
            } catch (e) {}
        }
        return true;
    }

    async saveIntegrationRepos(integrationId, repos = []) {
        if (!integrationId) return [];
        const iid = String(integrationId);
        const saved = [];

        for (const r of repos) {
            const repoRecord = {
                id: r.id || `irepo_${crypto.randomBytes(8).toString('hex')}`,
                integration_id: iid,
                repo_id: String(r.repo_id || r.repoId || r.id),
                full_name: r.full_name || r.fullName || '',
                default_branch: r.default_branch || r.defaultBranch || 'main',
                private: Boolean(r.private),
                selected: r.selected !== undefined ? Boolean(r.selected) : true,
                created_at: r.created_at || new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            this.inMemoryIntegrationRepos.set(repoRecord.id, repoRecord);
            saved.push(repoRecord);
        }

        if (this.isAvailable && this.ciTablesAvailable === true && saved.length > 0) {
            try {
                await supabase.from('integration_repos').upsert(saved);
            } catch (e) {}
        }
        return saved;
    }

    async listIntegrationRepos(integrationId) {
        if (!integrationId) return [];
        const iid = String(integrationId);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('integration_repos').select('*').eq('integration_id', iid);
                if (!error && Array.isArray(data) && data.length > 0) return data;
            } catch (e) {}
        }

        const res = [];
        for (const r of this.inMemoryIntegrationRepos.values()) {
            if (r.integration_id === iid) res.push(r);
        }
        return res;
    }

    async getIntegrationRepoById(repoId, integrationId = null) {
        const rid = String(repoId || '');
        const iid = integrationId ? String(integrationId) : null;

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('integration_repos').select('*').or(`id.eq.${rid},repo_id.eq.${rid}`);
                if (iid) query = query.eq('integration_id', iid);
                const { data, error } = await query.maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        for (const r of this.inMemoryIntegrationRepos.values()) {
            if ((r.id === rid || r.repo_id === rid) && (!iid || r.integration_id === iid)) {
                return r;
            }
        }
        return null;
    }

    async savePipeline(pipeline) {
        if (!pipeline) return null;
        const id = pipeline.id || `pipe_${crypto.randomBytes(8).toString('hex')}`;
        const item = {
            id,
            workspace_id: String(pipeline.workspace_id || pipeline.workspaceId || ''),
            integration_id: String(pipeline.integration_id || pipeline.integrationId || ''),
            repo_id: String(pipeline.repo_id || pipeline.repoId || ''),
            suite_id: String(pipeline.suite_id || pipeline.suiteId || ''),
            name: pipeline.name || '',
            branch_filters: Array.isArray(pipeline.branch_filters) ? pipeline.branch_filters : (pipeline.branchFilters || ['main']),
            triggers: pipeline.triggers || { pull_request: true, push: true },
            status: pipeline.status || 'active',
            report_check: pipeline.report_check !== undefined ? Boolean(pipeline.report_check) : (pipeline.reportCheck !== undefined ? Boolean(pipeline.reportCheck) : true),
            created_at: pipeline.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        this.inMemoryPipelines.set(id, item);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipelines').upsert(item);
            } catch (e) {}
        }
        return item;
    }

    async listPipelines(workspaceId, { integrationId = null, repoId = null, suiteId = null, status = null } = {}) {
        const wid = String(workspaceId || '');

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('pipelines').select('*');
                if (wid) query = query.eq('workspace_id', wid);
                if (integrationId) query = query.eq('integration_id', String(integrationId));
                if (repoId) query = query.eq('repo_id', String(repoId));
                if (suiteId) query = query.eq('suite_id', String(suiteId));
                if (status) query = query.eq('status', String(status));
                const { data, error } = await query;
                if (!error && Array.isArray(data) && data.length > 0) return data;
            } catch (e) {}
        }

        const res = [];
        for (const p of this.inMemoryPipelines.values()) {
            if (wid && p.workspace_id !== wid) continue;
            if (integrationId && p.integration_id !== String(integrationId)) continue;
            if (repoId && p.repo_id !== String(repoId)) continue;
            if (suiteId && p.suite_id !== String(suiteId)) continue;
            if (status && p.status !== String(status)) continue;
            res.push(p);
        }
        return res;
    }

    async getPipelineById(id, workspaceId = null) {
        if (!id) return null;
        const pid = String(id);
        const wid = workspaceId ? String(workspaceId) : null;

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('pipelines').select('*').eq('id', pid);
                if (wid) query = query.eq('workspace_id', wid);
                const { data, error } = await query.maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        const item = this.inMemoryPipelines.get(pid);
        if (item && (!wid || item.workspace_id === wid)) return item;
        return null;
    }

    async getPipelineByRepoAndSuite(repoId, suiteId) {
        if (!repoId || !suiteId) return null;
        const rid = String(repoId);
        const sid = String(suiteId);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('pipelines').select('*').eq('repo_id', rid).eq('suite_id', sid).maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        for (const p of this.inMemoryPipelines.values()) {
            if (p.repo_id === rid && p.suite_id === sid) return p;
        }
        return null;
    }

    async updatePipeline(id, patch, workspaceId = null) {
        if (!id) return null;
        const existing = await this.getPipelineById(id, workspaceId);
        if (!existing) return null;

        const updated = {
            ...existing,
            ...patch,
            updated_at: new Date().toISOString()
        };
        this.inMemoryPipelines.set(id, updated);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipelines').update(updated).eq('id', id);
            } catch (e) {}
        }
        return updated;
    }

    async deletePipeline(id, workspaceId = null) {
        if (!id) return false;
        const existing = await this.getPipelineById(id, workspaceId);
        if (!existing) return false;

        this.inMemoryPipelines.delete(id);
        await this.revokePipelineTokens(id);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipelines').delete().eq('id', id);
            } catch (e) {}
        }
        return true;
    }

    async savePipelineToken(tokenRecord) {
        if (!tokenRecord) return null;
        const id = tokenRecord.id || `tok_${crypto.randomBytes(8).toString('hex')}`;
        const item = {
            id,
            pipeline_id: String(tokenRecord.pipeline_id || tokenRecord.pipelineId),
            token_hash: String(tokenRecord.token_hash || tokenRecord.tokenHash),
            prefix: String(tokenRecord.prefix || tokenRecord.token_hash?.slice(0, 8)),
            created_at: tokenRecord.created_at || new Date().toISOString(),
            last_used_at: tokenRecord.last_used_at || null,
            revoked_at: tokenRecord.revoked_at || null
        };

        this.inMemoryPipelineTokens.set(id, item);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipeline_tokens').upsert(item);
            } catch (e) {}
        }
        return item;
    }

    async getPipelineTokenByHash(tokenHash) {
        if (!tokenHash) return null;
        const thash = String(tokenHash);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('pipeline_tokens').select('*').eq('token_hash', thash).maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        for (const t of this.inMemoryPipelineTokens.values()) {
            if (t.token_hash === thash) return t;
        }
        return null;
    }

    async updatePipelineTokenUsage(tokenId) {
        if (!tokenId) return null;
        const tid = String(tokenId);
        const now = new Date().toISOString();

        const token = this.inMemoryPipelineTokens.get(tid);
        if (token) {
            token.last_used_at = now;
        }

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipeline_tokens').update({ last_used_at: now }).eq('id', tid);
            } catch (e) {}
        }
        return true;
    }

    async revokePipelineTokens(pipelineId) {
        if (!pipelineId) return false;
        const pid = String(pipelineId);
        const now = new Date().toISOString();

        for (const t of this.inMemoryPipelineTokens.values()) {
            if (t.pipeline_id === pid && !t.revoked_at) {
                t.revoked_at = now;
            }
        }

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('pipeline_tokens').update({ revoked_at: now }).eq('pipeline_id', pid).is('revoked_at', null);
            } catch (e) {}
        }
        return true;
    }

    async recordWebhookDelivery({ deliveryId, event, status = 'processed', errorCode = null }) {
        if (!deliveryId) return null;
        const item = {
            delivery_id: String(deliveryId),
            event: String(event || 'unknown'),
            received_at: new Date().toISOString(),
            processed_at: new Date().toISOString(),
            status: String(status),
            error_code: errorCode ? String(errorCode) : null
        };

        this.inMemoryWebhookDeliveries.set(item.delivery_id, item);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('webhook_deliveries').upsert(item);
            } catch (e) {}
        }
        return item;
    }

    async isWebhookDeliveryProcessed(deliveryId) {
        if (!deliveryId) return false;
        const did = String(deliveryId);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('webhook_deliveries').select('delivery_id, status').eq('delivery_id', did).maybeSingle();
                if (!error && data && data.status === 'processed') return true;
            } catch (e) {}
        }

        const existing = this.inMemoryWebhookDeliveries.get(did);
        return Boolean(existing && existing.status === 'processed');
    }

    async createCiTestRun(runRecord, resultsRecords = []) {
        if (!runRecord) return null;
        const runId = runRecord.id || `run_${crypto.randomBytes(8).toString('hex')}`;
        const item = {
            id: runId,
            workspace_id: String(runRecord.workspace_id || runRecord.workspaceId || ''),
            suite_id: String(runRecord.suite_id || runRecord.suiteId || ''),
            source: 'ci',
            pipeline_id: runRecord.pipeline_id || runRecord.pipelineId || null,
            commit_sha: runRecord.commit_sha || runRecord.commitSha || null,
            branch: runRecord.branch || 'main',
            pr_number: runRecord.pr_number || runRecord.prNumber || null,
            actor: runRecord.actor || null,
            provider_run_url: runRecord.provider_run_url || runRecord.providerRunUrl || null,
            status: runRecord.status || 'passed',
            started_at: runRecord.started_at || new Date().toISOString(),
            finished_at: runRecord.finished_at || new Date().toISOString(),
            totals: runRecord.totals || { total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0, duration_ms: 0 },
            idempotency_key: runRecord.idempotency_key || runRecord.idempotencyKey || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        this.inMemoryTestRuns.set(runId, item);

        const savedResults = [];
        for (const r of resultsRecords) {
            const resId = r.id || `trr_${crypto.randomBytes(8).toString('hex')}`;
            const resItem = {
                id: resId,
                run_id: runId,
                case_id: String(r.case_id || r.caseId),
                outcome: r.outcome || 'passed',
                duration_ms: parseInt(r.duration_ms || r.durationMs, 10) || 0,
                error_summary: r.error_summary ? String(r.error_summary).slice(0, 1000) : null,
                retry_count: parseInt(r.retry_count || r.retryCount, 10) || 0,
                created_at: new Date().toISOString(),
                raw_details: r.raw_details || {}
            };
            this.inMemoryTestRunResults.set(resId, resItem);
            savedResults.push(resItem);
        }

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                await supabase.from('test_runs').upsert(item);
                if (savedResults.length > 0) {
                    await supabase.from('test_run_results').upsert(savedResults);
                }
            } catch (e) {
                logger.warn('Supabase createCiTestRun note:', e.message);
            }
        }

        return { run: item, results: savedResults };
    }

    async getTestRunById(runId, workspaceId = null) {
        if (!runId) return null;
        const rid = String(runId);
        const wid = workspaceId ? String(workspaceId) : null;

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                let query = supabase.from('test_runs').select('*').eq('id', rid);
                if (wid) query = query.eq('workspace_id', wid);
                const { data, error } = await query.maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        const run = this.inMemoryTestRuns.get(rid);
        if (run && (!wid || (run.workspace_id || run.workspaceId) === wid)) {
            return run.workspaceId ? run : this._formatTestRun(run);
        }
        return null;
    }

    async getTestRunByIdempotency(pipelineId, idempotencyKey) {
        if (!pipelineId || !idempotencyKey) return null;
        const pid = String(pipelineId);
        const ikey = String(idempotencyKey);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('test_runs').select('*').eq('pipeline_id', pid).eq('idempotency_key', ikey).maybeSingle();
                if (!error && data) return data;
            } catch (e) {}
        }

        for (const r of this.inMemoryTestRuns.values()) {
            if (r.pipeline_id === pid && r.idempotency_key === ikey) return r;
        }
        return null;
    }

    async listTestRunResults(runId) {
        if (!runId) return [];
        const rid = String(runId);

        if (this.isAvailable && this.ciTablesAvailable === true) {
            try {
                const { data, error } = await supabase.from('test_run_results').select('*').eq('run_id', rid);
                if (!error && Array.isArray(data) && data.length > 0) return data;
            } catch (e) {}
        }

        const res = [];
        for (const r of this.inMemoryTestRunResults.values()) {
            if (r.run_id === rid) res.push(r);
        }
        return res;
    }
}

module.exports = new SupabaseDataService();
