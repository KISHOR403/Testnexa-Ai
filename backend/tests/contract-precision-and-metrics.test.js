const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

let activeCallAIHandler = null;
const aiService = require('../src/services/ai.service');
aiService.callAI = async (prompt, options) => {
    if (options?.signal?.aborted) {
        const err = new Error('Operation aborted');
        err.name = 'AbortError';
        err.statusCode = 499;
        throw err;
    }
    if (!activeCallAIHandler) {
        throw new Error('Test did not set activeCallAIHandler');
    }
    return activeCallAIHandler(prompt, options);
};

const supabaseService = require('../src/services/supabaseData.service');
const generateController = require('../src/controllers/generate.controller');
const caseReviewController = require('../src/controllers/caseReview.controller');
const traceabilityService = require('../src/services/traceability.service');
const intelligenceService = require('../src/services/intelligence.service');
const riskService = require('../src/services/risk.service');
const qualityMetricsService = require('../src/services/qualityMetrics.service');
const usageMeteringService = require('../src/services/usageMetering.service');
const pipelineExportService = require('../src/services/integrations/pipelineExport.service');
const riskScoring = require('../src/services/riskScoring');
const contract = require('../src/services/generationContract.service');

const createMockRes = () => ({
    statusCode: 200,
    headers: {},
    data: null,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.data = payload; return this; },
    send(payload) { this.data = payload; return this; }
});

describe('STEP 2: Cross-Endpoint Metrics, Decomposition, Assumptions, Rationale, Hedged Outcomes & Risk Priority', () => {
    const testUser = {
        id: `test_user_step2_${Date.now()}`,
        _id: `test_user_step2_${Date.now()}`,
        name: 'Precision QA',
        email: 'precision@testnexa.ai'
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
            try { await supabaseService.deleteSession(sid, testUser.id); } catch (_) {}
        }
        activeCallAIHandler = null;
    });

    it('1. Cross-endpoint metrics equality for 1 requirement & 16 cases (Review, Traceability, Intelligence, Risks, Strip)', async () => {
        const types = [
            'Functional', 'Functional', 'Functional', 'Functional',
            'Negative', 'Negative', 'Negative', 'Negative',
            'Edge Case', 'Edge Case', 'Edge Case', 'Edge Case',
            'Security', 'API', 'Non-Functional', 'Non-Functional'
        ];
        const titles = [
            'Add available product to cart',
            'Add product after selecting required option',
            'Update cart badge on add click',
            'Persist cart state after refresh',
            'Reject add when stock is zero',
            'Reject add with missing required option',
            'Reject tampered negative quantity API call',
            'Reject expired session token on cart add',
            'Trim duplicate rapid add click',
            'Minimum quantity boundary 1 unit',
            'Maximum allowed character label alignment',
            'Empty cart transition to first item',
            'Prevent CSRF token bypass on cart add',
            'POST /cart/items contract returns 201 schema',
            'Responsive button alignment at mobile viewport',
            'Non-blocking toast accessibility announcement'
        ];

        const sixteenCases = titles.map((t, i) => ({
            id: `TC_CART_${String(i + 1).padStart(3, '0')}`,
            title: t,
            type: types[i],
            priority: 'Medium', // intentionally flat input priority -> deterministic derivation fixes it
            severity: types[i] === 'Security' ? 'Critical' : 'Major',
            requirementId: 'REQ_ADD_TO_CART_001',
            requirement_ids: ['REQ_ADD_TO_CART_001'],
            preconditions: ['User views product <product_with_options>'],
            steps: [{ action: `Execute ${t}`, data: '<product_with_options>', expected: 'Cart state reflects the single expected outcome.' }],
            expectedResult: 'Cart state matches the requested product addition.',
            rationale: `Catches ${t.toLowerCase()} failure violating REQ_ADD_TO_CART_001 add-to-cart rule.`,
            approval_status: i < 4 ? 'approved' : (i === 4 ? 'rejected' : 'pending')
        }));

        // Derive deterministic priorities directly via riskScoring
        const contractedCases = sixteenCases.map((tc, i) => ({
            ...contract.enforceTestCaseContract(tc, {
                suiteSlug: 'ADDTOCAR',
                index: i + 1,
                activeRequirements: [{ key: 'REQ_ADD_TO_CART_001', title: 'Add product to cart on click', description: 'Clicking add button adds product to cart', source: 'extracted', source_quote: 'add button' }]
            }),
            approval_status: tc.approval_status,
            is_approved: tc.approval_status === 'approved'
        }));

        // Verify priority distribution is NOT all Medium and highPriority > 0
        const uniquePriorities = new Set(contractedCases.map(c => c.priority));
        assert.ok(uniquePriorities.size >= 3, `Expected varied priorities (>=3), got: ${[...uniquePriorities].join(', ')}`);
        assert.ok(uniquePriorities.has('High'), 'Core happy path & security cases must be High priority');
        assert.ok(uniquePriorities.has('Medium-High'), 'Negative/Edge/API cases must be Medium-High');
        assert.ok(uniquePriorities.has('Low'), 'Responsiveness & cosmetic cases must be Low');

        const created = await supabaseService.createGeneratedSuiteAtomic({
            userId: testUser.id,
            title: 'Add to product button',
            requirement: 'Clicking add button adds selected product to cart',
            context: 'web',
            depth: 'Standard',
            suiteData: {
                feature: 'Add to product button',
                testSuiteName: 'Add to product button',
                requirements: [{ id: 'REQ_ADD_TO_CART_001', key: 'REQ_ADD_TO_CART_001', title: 'Add product to cart', description: 'Clicking add button adds product to cart', source: 'extracted', source_quote: 'add button' }],
                functional: contractedCases.filter(c => c.canonicalType === 'functional'),
                negative: contractedCases.filter(c => c.canonicalType === 'negative'),
                edge: contractedCases.filter(c => c.canonicalType === 'edge'),
                security: contractedCases.filter(c => c.canonicalType === 'security'),
                apiChecklist: contractedCases.filter(c => c.canonicalType === 'api'),
                nonFunctional: contractedCases.filter(c => c.canonicalType === 'non_functional'),
                summary: { total: 16 }
            },
            summary: { total: 16 },
            quality: {},
            generationId: `gen_eq_${Date.now()}`,
            idempotencyKey: `idem_eq_${Date.now()}`,
            requirements: [{ id: 'REQ_ADD_TO_CART_001', key: 'REQ_ADD_TO_CART_001', title: 'Add product to cart', description: 'Clicking add button adds product to cart', source: 'extracted', source_quote: 'add button', priority: 'High' }],
            cases: contractedCases,
            links: contractedCases.map(c => ({ requirementKey: 'REQ_ADD_TO_CART_001', caseId: c.id, rationale: c.rationale }))
        });
        const suiteId = created.id;
        createdSuiteIds.push(suiteId);

        const reviewRes = createMockRes();
        await caseReviewController.getSuiteReview({ user: testUser, params: { id: suiteId }, query: {} }, reviewRes);
        assert.equal(reviewRes.statusCode, 200);

        const sharedMetrics = await qualityMetricsService.getQualityMetrics({ suiteId, userId: testUser.id });
        const traceSummary = await traceabilityService.getTraceabilitySummary(suiteId, testUser.id);
        intelligenceService.invalidateIntelligenceCache(testUser.id, suiteId);
        const intelOverview = await intelligenceService.getIntelligenceOverview(suiteId, testUser.id);
        const riskSummary = await riskService.getSummary({ userId: testUser.id, suiteId });

        const revMetrics = reviewRes.data.data.metrics;
        const covReport = reviewRes.data.data.coverageReport;

        // Every endpoint MUST report identical counts for linkedRequirements, linkedPct, verifiedPct, highPriority, and approvals
        assert.equal(sharedMetrics.linkedRequirements, 1);
        assert.equal(sharedMetrics.linkedPct, 100);
        assert.equal(revMetrics.linkedRequirements, sharedMetrics.linkedRequirements);
        assert.equal(covReport.linkedRequirements, sharedMetrics.linkedRequirements);
        assert.equal(revMetrics.linkedPct, sharedMetrics.linkedPct);
        assert.equal(revMetrics.verifiedPct, sharedMetrics.verifiedPct);
        assert.equal(revMetrics.highPriority, sharedMetrics.highPriority);
        assert.ok(sharedMetrics.highPriority > 0, 'High priority strip count must be > 0');

        assert.equal(traceSummary.linkedRequirements, sharedMetrics.linkedRequirements);
        assert.equal(traceSummary.linkedPct, sharedMetrics.linkedPct);
        assert.equal(traceSummary.verifiedPct, sharedMetrics.verifiedPct);
        assert.equal(traceSummary.highPriority, sharedMetrics.highPriority);
        assert.equal(traceSummary.approvedCount, sharedMetrics.approvedCount);

        assert.equal(intelOverview.traceability.linkedRequirements, sharedMetrics.linkedRequirements);
        assert.equal(intelOverview.traceability.linkedPct, sharedMetrics.linkedPct);
        assert.equal(intelOverview.traceability.verifiedPct, sharedMetrics.verifiedPct);
        assert.equal(intelOverview.review.highPriority, sharedMetrics.highPriority);
        assert.equal(intelOverview.review.approved, sharedMetrics.approvedCount);

        assert.equal(riskSummary.linkedRequirements, sharedMetrics.linkedRequirements);
        assert.equal(riskSummary.linkedPct, sharedMetrics.linkedPct);
        assert.equal(riskSummary.verifiedPct, sharedMetrics.verifiedPct);
        assert.equal(riskSummary.highPriority, sharedMetrics.highPriority);
        assert.equal(riskSummary.approvedCount, sharedMetrics.approvedCount);
    });

    it('2. Vague input returns needsClarification: true with max 5 questions; compound input decomposes into 3-8 atomic requirements', async () => {
        activeCallAIHandler = async () => JSON.stringify({
            feature: 'Add Product Button',
            extracted_requirements: [],
            inferred_requirements: [],
            assumptions: ['Products require option selection if configured.']
        });

        const vagueRes = createMockRes();
        await generateController.analyzeRequirement({
            user: testUser,
            body: {
                requirement: 'add to button should work when product should click',
                appType: 'web',
                detailLevel: 'medium'
            }
        }, vagueRes);

        assert.equal(vagueRes.statusCode, 200);
        assert.equal(vagueRes.data.data.needsClarification, true);
        assert.ok(Array.isArray(vagueRes.data.data.clarifyingQuestions));
        assert.ok(vagueRes.data.data.clarifyingQuestions.length >= 1 && vagueRes.data.data.clarifyingQuestions.length <= 5);
        assert.ok(Array.isArray(vagueRes.data.data.assumptions) && vagueRes.data.data.assumptions.length >= 1);
        assert.ok(vagueRes.data.data.assumptions[0].id && vagueRes.data.data.assumptions[0].text && vagueRes.data.data.assumptions[0].reason);

        const compoundClauses = contract.splitRequirementClauses(
            'Users can open a product detail page and select mandatory size/color options; clicking Add to Cart adds the item and updates the cart badge. Out-of-stock products disable the button. Concurrent clicks are throttled safely.'
        );
        assert.ok(compoundClauses.length >= 3 && compoundClauses.length <= 8, `Expected 3-8 atomic clauses, got ${compoundClauses.length}`);
    });

    it('3. Expected result hedge validator rejects alternatives/hedges and repairs cleanly; rationale validator rejects generic sentences', () => {
        const hedgedFixtures = [
            'Button is disabled or displays error modal',
            'Item added (if enabled) cleanly',
            'Shows confirmation toast or similar',
            'Loads within approximately 500 ms',
            'Cart count increments, modal opens, etc.'
        ];
        for (const h of hedgedFixtures) {
            const check = contract.validateExpectedOutcome(h);
            assert.equal(check.valid, false, `Expected fixture to be rejected: "${h}"`);
            const repaired = contract.repairHedgedOutcome(h);
            assert.equal(contract.validateExpectedOutcome(repaired).valid, true, `Repaired outcome must pass: "${repaired}"`);
        }

        assert.equal(contract.validateRationale('Verifies REQ_ADD_TO_CART_001 specification.', ['REQ_ADD_TO_CART_001']).valid, false);
        assert.equal(contract.validateRationale('REQ_ADD_TO_CART_001', ['REQ_ADD_TO_CART_001']).valid, false);
        assert.equal(
            contract.validateRationale('Catches add-to-cart failing when a mandatory variant option is unselected.', ['REQ_ADD_TO_CART_001']).valid,
            true
        );
    });

    it('4. Unconfirmed numeric thresholds and invented SKUs are stripped/flagged; only acceptedAssumptionIds attach to cases', () => {
        const cleaned = contract.validateAndCleanThresholdsAndSpecifics(
            {
                id: 'TC_NF_001',
                title: 'Add item P014 within 500 ms at 375 px viewport with 5 clicks',
                preconditions: ['Product SKU-999 exists'],
                steps: [{ action: 'Click add 5 clicks within 2 seconds on P017', expected: 'Completes within 500 ms', data: 'P014' }],
                expectedResult: 'Renders within 500 ms cleanly',
                assumptionIds: ['ASM_001', 'ASM_UNACCEPTED']
            },
            'Clicking add button adds product to cart.',
            [{ id: 'ASM_001', text: 'Out-of-stock products reject additions.' }]
        );

        assert.equal(cleaned.thresholdNotSpecified, true);
        assert.ok(!cleaned.title.includes('500 ms') && !cleaned.title.includes('375 px') && !cleaned.title.includes('P014'));
        assert.ok(!cleaned.steps[0].action.includes('P017'));
        assert.ok(cleaned.expectedResult.includes('threshold not specified'));
        assert.deepEqual(cleaned.assumptionIds, ['ASM_001'], 'Unaccepted assumption IDs must be stripped');
        assert.equal(contract.hasRealisticCredentials(cleaned).violations.length, 0);
    });

    it('5. Export helper returns exact exportedCount and skippedCount for approved=only vs approved=include_pending', () => {
        const mockSession = {
            id: 'sess_exp_test',
            title: 'Cart Suite',
            suiteData: {
                functional: [
                    { id: 'TC_1', title: 'Approved test', approval_status: 'approved', is_approved: true },
                    { id: 'TC_2', title: 'Pending test A', approval_status: 'pending', is_approved: false },
                    { id: 'TC_3', title: 'Pending test B', approval_status: 'pending', is_approved: false },
                    { id: 'TC_4', title: 'Rejected test', approval_status: 'rejected', is_approved: false }
                ]
            }
        };

        const onlyApproved = pipelineExportService.generatePlaywrightSuiteCode(mockSession, { approved: 'only' });
        assert.equal(onlyApproved.exportedCount, 1);
        assert.equal(onlyApproved.skippedCount, 3);

        const includePending = pipelineExportService.generatePlaywrightSuiteCode(mockSession, { approved: 'include_pending' });
        assert.equal(includePending.exportedCount, 3);
        assert.equal(includePending.skippedCount, 1);
    });

    it('6. Deterministic priority in backend/services/riskScoring.js distributes High, Medium-High, and Low cleanly', () => {
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'Security', title: 'CSRF attack prevention' }).priority, 'High');
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'Functional', title: 'User adds item to cart' }).priority, 'High');
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'Negative', title: 'Error message on invalid quantity' }).priority, 'Medium-High');
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'Edge Case', title: 'Zero stock boundary' }).priority, 'Medium-High');
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'API', title: 'POST /cart contract returns 201' }).priority, 'Medium-High');
        assert.equal(riskScoring.derivePriorityAndSeverity({ type: 'Non-Functional', title: 'Mobile viewport layout responsiveness check' }).priority, 'Low');
    });
});
