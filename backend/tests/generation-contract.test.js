const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const EventEmitter = require('node:events');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Hook callAI BEFORE loading orchestrator/generate.controller so destructured import binds to mockable wrapper
let activeCallAIHandler = null;
const aiService = require('../src/services/ai.service');
aiService.callAI = async (prompt, options) => {
    if (options?.signal?.aborted) {
        const err = new Error('Operation aborted by client or timeout');
        err.name = 'AbortError';
        err.code = 'ABORT_ERR';
        err.statusCode = 499;
        throw err;
    }
    if (!activeCallAIHandler) {
        throw new Error('Test forgot to configure activeCallAIHandler');
    }
    return activeCallAIHandler(prompt, options);
};

const supabaseService = require('../src/services/supabaseData.service');
const generateController = require('../src/controllers/generate.controller');
const caseReviewController = require('../src/controllers/caseReview.controller');
const sessionController = require('../src/controllers/session.controller');
const orchestrator = require('../src/services/orchestrator.service');
const qualityMetricsService = require('../src/services/qualityMetrics.service');
const usageMeteringService = require('../src/services/usageMetering.service');
const contract = require('../src/services/generationContract.service');
const depthConfig = require('../config/depth');

const createMockRes = () => {
    const res = {
        statusCode: 200,
        headers: {},
        data: null,
        chunks: [],
        writableEnded: false,
        setHeader(name, val) {
            this.headers[name.toLowerCase()] = val;
        },
        flushHeaders() {},
        write(chunk) {
            this.chunks.push(chunk);
        },
        end() {
            this.writableEnded = true;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.data = payload;
            this.writableEnded = true;
            return this;
        }
    };
    return res;
};

const parseSseEvents = (chunks) => {
    const raw = chunks.join('');
    return raw
        .split('\n\n')
        .map(block => block.trim())
        .filter(Boolean)
        .map(block => {
            const eventMatch = block.match(/^event:\s*(.+)$/m);
            const dataMatch = block.match(/^data:\s*(.+)$/m);
            return {
                event: eventMatch ? eventMatch[1].trim() : 'message',
                data: dataMatch ? JSON.parse(dataMatch[1]) : null
            };
        });
};

const SAMPLE_REQUIREMENT_237 =
    'New users can register with an email address, password, and full name. System validates email format, enforces password complexity (min 8 chars, 1 uppercase, 1 symbol), sends email verification token, and prevents duplicate registration.';

const SAMPLE_CRITERIA_4 = [
    '1. Duplicate email addresses are rejected with friendly error.',
    '2. Verification link valid for 24 hours.',
    '3. Unverified users cannot access workspace features.',
    '4. Verification success redirects user to welcome onboarding.'
].join('\n');

function buildMockCase(id, {
    type = 'Functional',
    title = 'Valid scenario',
    reqKey = 'REQ_USERREGI_001',
    priority = 'Medium',
    severity = 'Major',
    data = '<valid_email>'
} = {}) {
    return {
        id,
        title,
        type,
        priority,
        severity,
        requirementId: reqKey,
        requirement_ids: [reqKey],
        rationale: `Verifies ${title} against ${reqKey}.`,
        preconditions: 'User is on registration page.',
        steps: [
            { action: `Enter input for ${title}`, data, expected: 'System validates input' },
            { action: 'Submit registration form', data: '<valid_password>', expected: 'Expected behavior occurs' }
        ],
        expectedResult: `${title} completes as specified.`
    };
}

describe('STEP 5: Generation Contract, Coverage Guard, Review Alignment & SSE Tests', () => {
    const testUser = {
        id: `test_user_gen_contract_${Date.now()}`,
        _id: `test_user_gen_contract_${Date.now()}`,
        name: 'Contract QA Engineer',
        email: 'contract.qa@testnexa.ai'
    };

    const createdSuiteIds = [];

    before(() => {
        supabaseService.sessionsTableAvailable = false;
        supabaseService.executionTablesAvailable = false;
        supabaseService.saveTestHistory = async () => ({ id: 'mock_hist' });
        supabaseService.findUserById = async () => null;
        supabaseService.getUserPrimaryWorkspace = async () => null;
        supabaseService.verifyUserWorkspaceAccess = async () => true;
        usageMeteringService.resolveOrgForRequest = async () => null;
    });

    after(async () => {
        for (const sid of createdSuiteIds) {
            try {
                await supabaseService.deleteSession(sid, testUser.id);
            } catch (_) {}
        }
        activeCallAIHandler = null;
    });

    it('1. Shared depth config exports Essential (6-8), Standard (18-24), Comprehensive (40-55)', () => {
        const res = createMockRes();
        generateController.getDepthConfig({}, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.data.success, true);

        const byId = Object.fromEntries(res.data.data.tiers.map(t => [t.id, t]));
        assert.equal(byId.Essential.minCases, 6);
        assert.equal(byId.Essential.maxCases, 8);
        assert.equal(byId.Standard.minCases, 18);
        assert.equal(byId.Standard.maxCases, 24);
        assert.equal(byId.Comprehensive.minCases, 40);
        assert.equal(byId.Comprehensive.maxCases, 55);
        assert.deepEqual(res.data.data.canonicalTypes, [
            'functional', 'negative', 'edge', 'non_functional', 'security', 'api'
        ]);
    });

    it('2. Idempotency-Key deduplicates generation; 0 valid cases returns 422 & persists nothing; Analyze persists 0 rows', async () => {
        const beforeList = await supabaseService.listSessions({ userId: testUser.id, hasCases: false });
        const startCount = beforeList.sessions.length;

        // A. Analyze writes 0 rows
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            business_rules: [
                {
                    id: 'R1',
                    title: 'Email format check',
                    description: 'System validates email format',
                    source: 'extracted',
                    source_quote: 'System validates email format'
                },
                {
                    id: 'inf_gdpr',
                    title: 'GDPR marketing consent',
                    description: 'GDPR consent checkbox for marketing communications',
                    source: 'inferred',
                    source_quote: ''
                }
            ],
            inferred_proposals: [],
            risk_areas: ['duplicate email'],
            ambiguities: []
        });

        const analyzeRes = createMockRes();
        await generateController.analyzeRequirement({
            user: testUser,
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                acceptanceCriteria: SAMPLE_CRITERIA_4,
                appType: 'web',
                detailLevel: 'medium'
            }
        }, analyzeRes);

        assert.equal(analyzeRes.statusCode, 200);
        const afterAnalyzeList = await supabaseService.listSessions({ userId: testUser.id, hasCases: false });
        assert.equal(afterAnalyzeList.sessions.length, startCount, 'Analyze must insert 0 rows');

        // B. 0 valid cases (e.g. only non_functional generated when only functional requested) -> 422 & 0 rows
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            requirements: [],
            functional: [],
            negative: [],
            edge: [],
            nonFunctional: [
                buildMockCase('TC_NF_001', { type: 'Non-Functional', title: 'Response time under 200ms' })
            ],
            security: [],
            apiChecklist: []
        });

        const zeroRes = createMockRes();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-zero-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                acceptanceCriteria: SAMPLE_CRITERIA_4,
                selectedCategories: ['functional'],
                appType: 'web',
                detailLevel: 'basic'
            }
        }, zeroRes);

        assert.equal(zeroRes.statusCode, 422, '0 valid surviving cases must return HTTP 422');
        assert.equal(zeroRes.data.code, 'ZERO_TEST_CASES');
        const afterZeroList = await supabaseService.listSessions({ userId: testUser.id, hasCases: false });
        assert.equal(afterZeroList.sessions.length, startCount, '0 rows persisted when generation returns 422');

        // C. Atomic rollback when DB write fails mid-transaction
        const origAtomic = supabaseService.createGeneratedSuiteAtomic;
        supabaseService.createGeneratedSuiteAtomic = async () => {
            throw new Error('Simulated transaction failure');
        };
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            functional: Array.from({ length: 6 }, (_, i) =>
                buildMockCase(`TC_FUNC_00${i + 1}`, { type: 'Functional', title: `Flow ${i + 1}`, reqKey: 'REQ_001' })
            )
        });
        try {
            const txFailRes = createMockRes();
            await generateController.generateTestCases({
                user: testUser,
                headers: { 'idempotency-key': `idem-txfail-${Date.now()}` },
                body: {
                    requirement: SAMPLE_REQUIREMENT_237,
                    selectedCategories: ['functional'],
                    appType: 'web',
                    detailLevel: 'basic'
                }
            }, txFailRes);
            assert.equal(txFailRes.statusCode, 500);
            const afterTxFailList = await supabaseService.listSessions({ userId: testUser.id, hasCases: false });
            assert.equal(afterTxFailList.sessions.length, startCount, 'No partial suite left on atomic TX failure');
        } finally {
            supabaseService.createGeneratedSuiteAtomic = origAtomic;
        }

        // D. Same Idempotency-Key twice creates only 1 suite
        const idemKey = `idem-once-${Date.now()}`;
        const req1 = {
            user: testUser,
            headers: { 'idempotency-key': idemKey },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                title: 'User Reg',
                selectedCategories: ['functional'],
                appType: 'web',
                detailLevel: 'basic'
            }
        };
        const res1 = createMockRes();
        await generateController.generateTestCases(req1, res1);
        assert.equal(res1.statusCode, 200);
        const suiteId1 = res1.data.suiteId;
        assert.ok(suiteId1);
        createdSuiteIds.push(suiteId1);

        const res2 = createMockRes();
        await generateController.generateTestCases(req1, res2);
        assert.equal(res2.statusCode, 200);
        assert.equal(res2.data.suiteId, suiteId1);
        assert.equal(res2.data.idempotentReplay, true);

        const afterIdemList = await supabaseService.listSessions({ userId: testUser.id, hasCases: false });
        assert.equal(afterIdemList.sessions.length, startCount + 1, 'Duplicate Idempotency-Key must create exactly 1 suite');
    });

    it('3. Selected types enforced (no TC_NF_001 when non_functional not selected; validation->negative, traceability removed)', async () => {
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            requirements: [
                { id: 'REQ_001', title: 'Email format check', source: 'extracted', source_quote: 'System validates email format' }
            ],
            functional: Array.from({ length: 4 }, (_, i) =>
                buildMockCase(`TC_FUNC_00${i + 1}`, { type: 'Functional', title: `Happy registration ${i + 1}`, reqKey: 'REQ_001' })
            ),
            negative: Array.from({ length: 2 }, (_, i) =>
                buildMockCase(`TC_NEG_00${i + 1}`, { type: 'Negative', title: `Invalid email rejected ${i + 1}`, reqKey: 'REQ_001' })
            ),
            nonFunctional: [
                buildMockCase('TC_NF_001', { type: 'Non-Functional', title: 'Page load under 100ms', reqKey: 'REQ_001' })
            ]
        });

        const res = createMockRes();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-types-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                title: 'UserReg',
                // Simulates Screenshot #2 user selection: Functional, Negative, Edge, Validation, Traceability (no Non-functional)
                selectedCategories: ['functional', 'negative', 'edge', 'validation', 'traceability'],
                appType: 'web',
                detailLevel: 'basic'
            }
        }, res);

        assert.equal(res.statusCode, 200);
        createdSuiteIds.push(res.data.suiteId);

        assert.equal(res.data.data.nonFunctional.length, 0, 'Non-functional cases must be dropped when not selected');
        assert.ok(res.data.droppedCases.count >= 1, 'Dropped extra non-functional case must be counted');
        assert.equal(res.data.droppedCases.byType.non_functional, 1);
        assert.ok(!res.data.data.selectedTypes.includes('traceability'));
        assert.ok(!res.data.data.selectedTypes.includes('non_functional'));
    });

    it('4. 237-char sample + 4 criteria triggers coverage repair pass OR explicitly reports uncovered[] without fake 100%', async () => {
        // Test A: First pass misses criteria 3 & 4 -> repair pass adds coverage -> 100% genuinely linked
        let repairCalls = 0;
        activeCallAIHandler = async (prompt) => {
            if (prompt.includes('You are a requirements analyst')) {
                return JSON.stringify({
                    feature: 'User Registration',
                    extracted_requirements: [
                        { id: 'REQ_001', title: 'Valid user registration', description: 'New users can register with an email address, password, and full name.', source: 'extracted', source_quote: 'New users can register with an email address' },
                        { id: 'REQ_002', title: 'Password complexity rule', description: 'enforces password complexity (min 8 chars, 1 uppercase, 1 symbol)', source: 'extracted', source_quote: 'enforces password complexity' }
                    ],
                    inferred_requirements: [
                        { id: 'inf_gdpr_1', title: 'GDPR marketing consent', description: 'GDPR consent checkbox for marketing communications', source: 'inferred', source_quote: '' }
                    ],
                    risk_areas: ['auth'],
                    ambiguities: []
                });
            }
            if (prompt.includes('Generate ONLY the missing test cases')) {
                repairCalls++;
                const extra = [];
                for (let i = 1; i <= 14; i++) {
                    const targetReq = i === 1 ? 'REQ_USERREG_005' : i === 2 ? 'REQ_USERREG_006' : `REQ_USERREG_00${(i % 6) + 1}`;
                    extra.push(buildMockCase(`TC_FUNC_10${repairCalls}_${i}`, {
                        type: i % 2 === 0 ? 'Negative' : 'Functional',
                        title: i === 1 ? 'Unverified user blocked from workspace' : i === 2 ? 'Verification redirects to welcome onboarding' : `Additional scenario ${repairCalls}-${i}`,
                        reqKey: targetReq
                    }));
                }
                return JSON.stringify({ cases: extra });
            }
            return JSON.stringify({
                feature: 'User Registration',
                requirements: [
                    { id: 'REQ_001', title: 'Valid user registration', source: 'extracted', source_quote: 'New users can register with an email address' },
                    { id: 'REQ_002', title: 'Password complexity rule', source: 'extracted', source_quote: 'enforces password complexity' },
                    { id: 'inf_gdpr_1', title: 'GDPR marketing consent', source: 'inferred', source_quote: '' }
                ],
                functional: [
                    buildMockCase('TC_FUNC_001', { type: 'Functional', title: 'Valid registration flow', reqKey: 'REQ_USERREG_001' }),
                    buildMockCase('TC_FUNC_002', { type: 'Functional', title: 'Verification link valid 24h', reqKey: 'REQ_USERREG_004' })
                ],
                negative: [
                    buildMockCase('TC_NEG_001', { type: 'Negative', title: 'Weak password rejected', reqKey: 'REQ_USERREG_002' }),
                    buildMockCase('TC_NEG_002', { type: 'Negative', title: 'Duplicate email rejected', reqKey: 'REQ_USERREG_003' })
                ],
                edge: []
            });
        };

        const resA = createMockRes();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-cov-repair-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                acceptanceCriteria: SAMPLE_CRITERIA_4,
                title: 'UserReg',
                selectedCategories: ['functional', 'negative', 'edge'],
                acceptedInferredIds: [], // Exclude GDPR
                appType: 'web',
                detailLevel: 'medium'
            }
        }, resA);

        assert.equal(resA.statusCode, 200);
        createdSuiteIds.push(resA.data.suiteId);

        const reqsA = resA.data.data.requirements;
        // 2 extracted requirements + 4 acceptance criteria = 6 active requirements; GDPR inferred excluded!
        assert.equal(reqsA.length, 6, 'All extracted analysis requirements + all 4 criteria persisted');
        assert.ok(reqsA.every(r => /^REQ_USERREG_\d{3}$/.test(r.key)), 'All requirement keys follow ONE canonical REQ_<SUITE>_<NNN> format');
        assert.ok(!reqsA.some(r => /GDPR/i.test(r.title)), 'Unaccepted inferred GDPR requirement excluded');
        assert.equal(resA.data.coverageReport.uncoveredCount, 0, 'Repair pass covered missing criteria');
        assert.ok(repairCalls >= 1, 'Repair pass was invoked');
        assert.equal(resA.data.coverageReport.linkedPct, 100);
        assert.ok(resA.data.depthReport.produced >= 18 && resA.data.depthReport.produced <= 24, 'Standard depth count inside 18-24');
        assert.equal(resA.data.depthReport.withinRange, true);

        // Test B: Repair fails to cover criterion -> explicit uncovered[] reported, NOT 100% linked
        activeCallAIHandler = async (prompt) => {
            if (prompt.includes('You are a requirements analyst')) {
                return JSON.stringify({
                    feature: 'User Registration',
                    extracted_requirements: [
                        { id: 'REQ_001', title: 'Valid user registration', description: 'New users can register with an email address', source: 'extracted', source_quote: 'New users can register with an email address' }
                    ],
                    inferred_requirements: [],
                    risk_areas: [],
                    ambiguities: []
                });
            }
            if (prompt.includes('Generate ONLY the missing test cases')) {
                return JSON.stringify({ cases: [] });
            }
            return JSON.stringify({
                feature: 'User Registration',
                requirements: [
                    { id: 'REQ_001', title: 'Valid user registration', source: 'extracted', source_quote: 'New users can register with an email address' }
                ],
                functional: [
                    buildMockCase('TC_FUNC_001', { type: 'Functional', title: 'Only covers registration', reqKey: 'REQ_USERREG2_001' }),
                    buildMockCase('TC_FUNC_002', { type: 'Functional', title: 'Covers criterion 1', reqKey: 'REQ_USERREG2_002' })
                ]
            });
        };

        const resB = createMockRes();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-uncovered-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                acceptanceCriteria: SAMPLE_CRITERIA_4,
                title: 'UserReg2',
                selectedCategories: ['functional', 'negative', 'edge'],
                appType: 'web',
                detailLevel: 'medium'
            }
        }, resB);

        assert.equal(resB.statusCode, 200);
        createdSuiteIds.push(resB.data.suiteId);

        assert.ok(resB.data.coverageReport.uncoveredCount >= 3, 'Uncovered criteria explicitly reported');
        assert.ok(resB.data.coverageReport.linkedPct < 100, 'Must NEVER report 100% linked when criteria lack cases');
        assert.equal(resB.data.depthReport.withinRange, false);
        assert.equal(resB.data.depthReport.status, 'below_minimum');
    });

    it('5. Inferred requirements ARE persisted only when client sends acceptedInferredIds[]', async () => {
        // First analyze to discover the inferred item ID produced by compileRequirementsAndCriteria / orchestrator
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            business_rules: [
                { id: 'R1', title: 'Email registration', description: 'New users can register with an email address', source: 'extracted', source_quote: 'New users can register with an email address' },
                { id: 'inf_gdpr_consent', title: 'GDPR marketing consent', description: 'GDPR compliance consent checkbox', source: 'inferred', source_quote: '' }
            ],
            inferred_proposals: [
                { id: 'inf_gdpr_consent', title: 'GDPR marketing consent', description: 'GDPR compliance consent checkbox' }
            ],
            ambiguities: []
        });

        const analyzeRes = createMockRes();
        await generateController.analyzeRequirement({
            user: testUser,
            body: { requirement: SAMPLE_REQUIREMENT_237, appType: 'web', detailLevel: 'basic' }
        }, analyzeRes);

        const inferred = analyzeRes.data.data.inferredProposals;
        assert.ok(inferred.length >= 1);
        const acceptedId = inferred[0].id;

        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            requirements: [
                { id: 'R1', title: 'Email registration', source: 'extracted', source_quote: 'New users can register with an email address' },
                { id: acceptedId, title: 'GDPR marketing consent', source: 'inferred', source_quote: '' }
            ],
            functional: Array.from({ length: 6 }, (_, i) =>
                buildMockCase(`TC_FUNC_00${i + 1}`, {
                    type: 'Functional',
                    title: i === 5 ? 'GDPR consent verified' : `Scenario ${i + 1}`,
                    reqKey: i === 5 ? 'REQ_OPTIN_002' : 'REQ_OPTIN_001'
                })
            )
        });

        const genRes = createMockRes();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-optin-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                title: 'OptIn',
                selectedCategories: ['functional'],
                acceptedInferredIds: [acceptedId],
                appType: 'web',
                detailLevel: 'basic'
            }
        }, genRes);

        assert.equal(genRes.statusCode, 200);
        createdSuiteIds.push(genRes.data.suiteId);
        const inferredRow = genRes.data.data.requirements.find(r => r.source === 'inferred');
        assert.ok(inferredRow, 'Accepted inferred requirement must be persisted with source="inferred"');
    });

    it('6. UTC timestamps (never Sep 13), Review endpoint & Suite/Metrics return identical counts, and approval syncs across both', async () => {
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'User Registration',
            requirements: [
                { id: 'R1', title: 'Email verification', source: 'extracted', source_quote: 'sends email verification token' }
            ],
            functional: [
                buildMockCase('TC_FUNC_001', { type: 'Functional', title: 'Happy registration', reqKey: 'REQ_SYNC_001' }),
                buildMockCase('TC_FUNC_002', { type: 'Functional', title: 'Cosmetic label alignment', reqKey: 'REQ_SYNC_001' })
            ],
            negative: [
                buildMockCase('TC_NEG_001', { type: 'Negative', title: 'Duplicate email rejected', reqKey: 'REQ_SYNC_002' })
            ],
            security: [
                buildMockCase('TC_SEC_001', { type: 'Security', title: 'SQL injection blocked on registration email', reqKey: 'REQ_SYNC_001' })
            ],
            edge: [
                buildMockCase('TC_EDGE_001', { type: 'Edge Case', title: 'Whitespace trimmed in email input', reqKey: 'REQ_SYNC_001' }),
                buildMockCase('TC_EDGE_002', { type: 'Edge Case', title: 'Expired 24h link rejected', reqKey: 'REQ_SYNC_003' })
            ]
        });

        const genRes = createMockRes();
        const beforeIso = Date.now();
        await generateController.generateTestCases({
            user: testUser,
            headers: { 'idempotency-key': `idem-review-${Date.now()}` },
            body: {
                requirement: SAMPLE_REQUIREMENT_237,
                acceptanceCriteria: '1. Duplicate email rejected.\n2. Verification link expires after 24h.',
                title: 'Sync',
                selectedCategories: ['functional', 'negative', 'edge', 'security'],
                appType: 'web',
                detailLevel: 'basic'
            }
        }, genRes);
        const afterIso = Date.now();

        assert.equal(genRes.statusCode, 200);
        const suiteId = genRes.data.suiteId;
        createdSuiteIds.push(suiteId);

        // Verify createdAt/updatedAt are UTC near now (not hardcoded Sep 13, 2026)
        const createdMs = new Date(genRes.data.meta.createdAt).getTime();
        const updatedMs = new Date(genRes.data.meta.updatedAt).getTime();
        assert.ok(createdMs >= beforeIso - 5000 && createdMs <= afterIso + 5000, 'createdAt must equal generation time');
        assert.ok(updatedMs >= beforeIso - 5000 && updatedMs <= afterIso + 5000, 'updatedAt must equal generation time');
        assert.ok(!String(genRes.data.meta.updatedAt).startsWith('2026-09-13'));

        // Verify priority distribution is NOT uniform Medium and no realistic credentials leaked
        const cases = [
            ...genRes.data.data.functional,
            ...genRes.data.data.negative,
            ...genRes.data.data.edge,
            ...genRes.data.data.security
        ];
        const priorities = new Set(cases.map(c => c.priority));
        assert.ok(priorities.has('High'), 'Security / Auth cases must have High priority');
        assert.ok(priorities.has('Low'), 'Cosmetic / whitespace boundary cases must have Low priority');
        assert.equal(contract.hasRealisticCredentials(cases).violations.length, 0, 'No realistic credentials allowed');
        assert.ok(cases.every(c => c.rationale && c.rationale.length > 0 && c.rationale.length <= 300), 'Every case has rationale <= 300 chars');

        // Verify GET /api/v1/suites/:id/review matches suite endpoint + metrics service
        const reviewRes = createMockRes();
        await caseReviewController.getSuiteReview({ user: testUser, params: { id: suiteId }, query: {} }, reviewRes);
        assert.equal(reviewRes.statusCode, 200);

        const sessionRes = createMockRes();
        await sessionController.getSession({ user: testUser, params: { id: suiteId }, query: {} }, sessionRes);
        assert.equal(sessionRes.statusCode, 200);

        const directMetrics = await qualityMetricsService.getQualityMetrics({ suiteId, userId: testUser.id });
        const revPayload = reviewRes.data.data;

        assert.equal(revPayload.metrics.totalCount, cases.length);
        assert.equal(revPayload.metrics.pendingCount, cases.length);
        assert.equal(revPayload.metrics.approvedCount, 0);
        assert.equal(revPayload.metrics.totalCount, directMetrics.cases);
        assert.equal(revPayload.metrics.pendingCount, directMetrics.pendingCount);
        assert.equal(revPayload.metrics.linkedCount, directMetrics.linkedRequirements);
        assert.equal(revPayload.metrics.uncoveredCount, directMetrics.uncoveredCount);
        assert.equal(sessionRes.data.data.summary.total, revPayload.metrics.totalCount);
        assert.ok(Array.isArray(revPayload.groupedByRequirement) && revPayload.groupedByRequirement.length > 0);
    });

    it('7. Realistic credential validator flags leaks and sanitizes placeholders', () => {
        const credCheck = contract.hasRealisticCredentials([
            { action: 'Type email', data: 'alice@gmail.com' },
            { action: 'Type password', data: 'SecurePass123!' }
        ]);
        assert.equal(credCheck.valid, false);
        assert.equal(credCheck.violations.length, 2);

        const sanitized = contract.sanitizePlaceholderString('Login with alice@gmail.com and SecurePass123!');
        assert.ok(sanitized.includes('<valid_email>'));
        assert.ok(sanitized.includes('<valid_password>'));
        assert.equal(contract.hasRealisticCredentials(sanitized).violations.length, 0);
    });

    it('8. SSE streams stages in exact order and client abort cancels in-flight AI call without saving', async () => {
        const startCount = (await supabaseService.listSessions({ userId: testUser.id, hasCases: false })).sessions.length;

        activeCallAIHandler = async () => JSON.stringify({
            feature: 'SSE Flow',
            requirements: [
                { id: 'R1', title: 'Login auth', source: 'extracted', source_quote: 'Users can authenticate securely' }
            ],
            functional: Array.from({ length: 6 }, (_, i) =>
                buildMockCase(`TC_FUNC_00${i + 1}`, { type: 'Functional', title: `Auth check ${i + 1}`, reqKey: 'REQ_SSE_001' })
            )
        });

        const sseReq = new EventEmitter();
        sseReq.user = testUser;
        sseReq.headers = {
            accept: 'text/event-stream',
            'idempotency-key': `idem-sse-${Date.now()}`
        };
        sseReq.query = { stream: 'true' };
        sseReq.body = {
            requirement: 'Users can authenticate securely with email and password.',
            title: 'SSE',
            selectedCategories: ['functional'],
            appType: 'web',
            detailLevel: 'basic',
            stream: true
        };
        const sseRes = createMockRes();
        await generateController.generateTestCases(sseReq, sseRes);

        assert.equal(sseRes.headers['content-type'], 'text/event-stream; charset=utf-8');
        const events = parseSseEvents(sseRes.chunks);
        const stages = events.map(e => e.data?.stage);
        assert.deepEqual(stages, ['analyzing', 'scenarios', 'edge_cases', 'mapping', 'repair', 'saving', 'done']);
        assert.ok(events.every(e => typeof e.data?.timestamp === 'string' && !Number.isNaN(Date.parse(e.data.timestamp))));

        const doneEvent = events.find(e => e.event === 'done');
        assert.ok(doneEvent?.data?.suiteId);
        createdSuiteIds.push(doneEvent.data.suiteId);

        // Client abort test
        let observedSignalAborted = false;
        activeCallAIHandler = async (_prompt, options) => {
            await new Promise((resolve) => {
                if (options.signal.aborted) {
                    observedSignalAborted = true;
                    return resolve();
                }
                options.signal.addEventListener('abort', () => {
                    observedSignalAborted = true;
                    resolve();
                }, { once: true });
            });
            const err = new Error('Client disconnected');
            err.name = 'AbortError';
            throw err;
        };

        const abortReq = new EventEmitter();
        abortReq.user = testUser;
        abortReq.headers = { accept: 'text/event-stream', 'idempotency-key': `idem-abort-${Date.now()}` };
        abortReq.body = {
            requirement: 'Users can authenticate securely with email and password.',
            selectedCategories: ['functional'],
            appType: 'web',
            detailLevel: 'basic',
            stream: true
        };
        const abortRes = createMockRes();
        const promise = generateController.generateTestCases(abortReq, abortRes);
        setTimeout(() => abortReq.emit('close'), 20);
        await promise;

        assert.equal(observedSignalAborted, true, 'Client disconnect must abort in-flight AI call signal');
        const afterAbortCount = (await supabaseService.listSessions({ userId: testUser.id, hasCases: false })).sessions.length;
        assert.equal(afterAbortCount, startCount + 1, 'Aborted request must persist 0 extra rows');
    });
});
