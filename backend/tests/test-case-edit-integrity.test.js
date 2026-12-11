const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const http = require('node:http');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
process.env.FEATURE_TEST_RUNS = 'true';
// Run suite against deterministic local transaction store rather than timing out on remote DNS in offline test sandbox
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_PUBLISHABLE_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.SUPABASE_ANON_KEY = '';

const app = require('../src/server');
const supabaseService = require('../src/services/supabaseData.service');
const caseReviewService = require('../src/services/caseReview.service');

const JWT_SECRET = process.env.JWT_SECRET || 'secret123';

function signToken(user) {
    return jwt.sign({ id: user.id, role: user.role || 'owner', email: `${user.id}@testnexa.ai` }, JWT_SECRET, {
        expiresIn: '1h'
    });
}

async function apiJson(baseUrl, method, route, token, body = null, headers = {}) {
    const res = await fetch(`${baseUrl}${route}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...headers
        },
        ...(body !== null ? { body: JSON.stringify(body) } : {})
    });
    const text = await res.text();
    let json = {};
    try {
        json = JSON.parse(text);
    } catch (_) {
        json = { raw: text };
    }
    return { status: res.status, data: json };
}

describe('Test Case Edit Backend — API, Schema Validation, Concurrency, Rollback, Isolation & Execution Snapshots', () => {
    const ownerUser = { id: 'usr_edit_int_owner_1', _id: 'usr_edit_int_owner_1', name: 'Owner QA', role: 'owner' };
    const alienUser = { id: 'usr_edit_int_alien_2', _id: 'usr_edit_int_alien_2', name: 'Alien QA', role: 'owner' };
    const viewerUser = { id: 'usr_edit_int_viewer_3', _id: 'usr_edit_int_viewer_3', name: 'Viewer QA', role: 'viewer' };

    let server = null;
    let baseUrl = '';
    let ownerToken = '';
    let alienToken = '';
    let viewerToken = '';

    let ownerWorkspaceId = '';
    let alienWorkspaceId = '';
    let ownerSuiteId = '';
    let alienSuiteId = '';

    const case1Id = 'TC_EDIT_INT_001';
    const case2Id = 'TC_EDIT_INT_002';
    const sharedKeyId = 'TC_SHARED_KEY_001';
    const req1Key = 'REQ_INT_001';
    const req2Key = 'REQ_INT_002';
    const alienReqKey = 'REQ_ALIEN_INT_001';
    let initialCreatedAt = '';
    let run1Id = '';
    let run1CaseId = '';

    before(async () => {
        supabaseService.sessionsTableAvailable = false;
        supabaseService.executionTablesAvailable = false;
        supabaseService.workspacesTableAvailable = false;
        supabaseService.usersTableAvailable = false;

        const ownerWs = await supabaseService.getUserPrimaryWorkspace(ownerUser.id, 'Owner Integrity Workspace');
        const alienWs = await supabaseService.getUserPrimaryWorkspace(alienUser.id, 'Alien Integrity Workspace');
        ownerWorkspaceId = ownerWs.id;
        alienWorkspaceId = alienWs.id;

        // Add viewer membership to owner workspace (viewer must remain read-only!)
        await supabaseService.addWorkspaceMember?.(ownerWorkspaceId, viewerUser.id, 'viewer').catch(() => {});
        if (supabaseService.inMemoryWorkspaceMembers) {
            supabaseService.inMemoryWorkspaceMembers.set(`${ownerWorkspaceId}_${viewerUser.id}`, {
                workspace_id: ownerWorkspaceId,
                user_id: viewerUser.id,
                role: 'viewer'
            });
        }

        const c1 = {
            id: case1Id,
            title: 'Verify checkout discount calculation with promo code',
            description: 'Initial checkout discount verification',
            type: 'Functional',
            testingMethod: 'manual',
            priority: 'High',
            severity: 'Major',
            preconditions: ['User has an active cart with items'],
            steps: [
                { stepNumber: 1, action: 'Open checkout page', expected: 'Checkout summary displayed', data: '<cart_item>' },
                { stepNumber: 2, action: 'Apply promo code', expected: 'Discount applied cleanly', data: '<valid_promo>' }
            ],
            testDataStructured: [
                { name: 'Promo Code', value: '<valid_promo>', dataType: 'string', classification: 'valid' }
            ],
            expectedResult: 'Discount amount is deducted from checkout subtotal.',
            requirementId: req1Key,
            requirement_ids: [req1Key],
            tags: ['checkout', 'smoke'],
            rationale: 'Catches incorrect promo deduction under REQ_INT_001.',
            version: 1
        };
        const c2 = {
            id: case2Id,
            title: 'Verify expired promo code displays error message',
            description: 'Negative promo expiration check',
            type: 'Negative',
            testingMethod: 'manual',
            priority: 'Medium-High',
            severity: 'Major',
            preconditions: ['User is on checkout page'],
            steps: [{ stepNumber: 1, action: 'Submit expired promo', expected: 'Error message shown', data: '<expired_promo>' }],
            testDataStructured: [{ name: 'Expired Promo', value: '<expired_promo>', dataType: 'string', classification: 'invalid' }],
            expectedResult: 'Checkout rejects expired promo code.',
            requirementId: req1Key,
            requirement_ids: [req1Key],
            rationale: 'Catches expired promo bypass under REQ_INT_001.',
            version: 1
        };
        const sharedOwnerCase = {
            id: sharedKeyId,
            title: 'Owner scoped shared ID test case',
            description: 'Belongs strictly to owner workspace',
            type: 'Functional',
            testingMethod: 'manual',
            priority: 'Medium',
            severity: 'Minor',
            preconditions: ['Owner logged in'],
            steps: [{ stepNumber: 1, action: 'Trigger owner flow', expected: 'Owner result displayed' }],
            expectedResult: 'Owner flow succeeds.',
            requirementId: req1Key,
            requirement_ids: [req1Key],
            rationale: 'Verifies owner-scoped behavior under REQ_INT_001.',
            version: 1
        };

        const ownerSess = await supabaseService.createGeneratedSuiteAtomic({
            userId: ownerUser.id,
            workspaceId: ownerWorkspaceId,
            title: 'Checkout Integrity Suite',
            requirement: 'Users apply valid promo codes and reject expired promo codes.',
            context: 'web',
            depth: 'Essential',
            requirements: [
                { key: req1Key, title: 'Valid promo deduction', description: 'Deducts valid promo code', source: 'extracted', source_quote: 'Users apply valid promo codes', priority: 'High' },
                { key: req2Key, title: 'Audit trail logging', description: 'Logs promo redemption JSON event', source: 'extracted', source_quote: 'audit log', priority: 'Medium' }
            ],
            cases: [c1, c2, sharedOwnerCase],
            links: [
                { requirementKey: req1Key, caseId: case1Id, rationale: 'Covers REQ_INT_001' },
                { requirementKey: req1Key, caseId: case2Id, rationale: 'Covers REQ_INT_001' },
                { requirementKey: req1Key, caseId: sharedKeyId, rationale: 'Covers REQ_INT_001' }
            ],
            suiteData: {
                feature: 'Checkout Integrity',
                requirements: [
                    { id: req1Key, key: req1Key, title: 'Valid promo deduction', source: 'extracted' },
                    { id: req2Key, key: req2Key, title: 'Audit trail logging', source: 'extracted' }
                ],
                functional: [c1, sharedOwnerCase],
                negative: [c2]
            }
        });
        ownerSuiteId = ownerSess.id;
        const loadedC1 = await caseReviewService.getCaseWithDetails(case1Id, ownerUser.id, ownerSuiteId);
        initialCreatedAt = loadedC1.created_at;

        // Alien workspace also creates a suite containing the SAME key TC_SHARED_KEY_001 + foreign requirement
        const alienCase = {
            id: sharedKeyId,
            title: 'Alien workspace confidential test case',
            description: 'Must never mix with owner workspace case of same ID',
            type: 'Security',
            testingMethod: 'api',
            priority: 'High',
            severity: 'Critical',
            preconditions: ['Alien token present'],
            steps: [{ stepNumber: 1, action: 'Call alien endpoint', expected: '200 OK from alien backend' }],
            expectedResult: 'Alien response returned.',
            requirementId: alienReqKey,
            requirement_ids: [alienReqKey],
            rationale: 'Protects alien tenant endpoint.',
            version: 1
        };
        const alienSess = await supabaseService.createGeneratedSuiteAtomic({
            userId: alienUser.id,
            workspaceId: alienWorkspaceId,
            title: 'Alien Isolation Suite',
            requirement: 'Confidential alien tenant workflow',
            context: 'api',
            depth: 'Essential',
            requirements: [
                { key: alienReqKey, title: 'Alien confidential rule', description: 'Alien rule', source: 'extracted', source_quote: 'Confidential alien tenant workflow', priority: 'High' }
            ],
            cases: [alienCase],
            links: [{ requirementKey: alienReqKey, caseId: sharedKeyId, rationale: 'Alien link' }],
            suiteData: {
                feature: 'Alien',
                requirements: [{ id: alienReqKey, key: alienReqKey, title: 'Alien confidential rule', source: 'extracted' }],
                security: [alienCase]
            }
        });
        alienSuiteId = alienSess.id;

        // Start real Express HTTP server
        await new Promise((resolve) => {
            server = http.createServer(app);
            server.listen(0, '127.0.0.1', () => {
                const addr = server.address();
                baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
                resolve();
            });
        });

        ownerToken = signToken(ownerUser);
        alienToken = signToken(alienUser);
        viewerToken = signToken(viewerUser);
    });

    after(async () => {
        if (server) {
            server.closeAllConnections?.();
            await new Promise(resolve => server.close(resolve));
        }
    });

    it('1. Captures historical execution snapshot BEFORE edit, and preserves it intact after editing v1 -> v2', async () => {
        // Create run BEFORE editing case1Id (v1)
        const createRunRes = await apiJson(baseUrl, 'POST', '/runs', ownerToken, {
            workspaceId: ownerWorkspaceId,
            suiteId: ownerSuiteId,
            name: 'Pre-Edit Regression Run',
            executionType: 'manual',
            selectedCaseIds: [case1Id]
        });
        assert.equal(createRunRes.status, 201, JSON.stringify(createRunRes.data));
        run1Id = createRunRes.data.data.id;
        run1CaseId = createRunRes.data.data.cases[0].id;
        assert.equal(createRunRes.data.data.cases[0].caseSnapshot.version, 1);

        // Execute all steps cleanly so historical attempt records v1 definition + 'passed'
        const execRes = await apiJson(baseUrl, 'POST', `/runs/${run1Id}/cases/${run1CaseId}/execute`, ownerToken, {
            status: 'passed',
            actualResult: 'Original promo deduction verified on v1 checkout screen.',
            stepOutcomes: { 0: 'passed', 1: 'passed' },
            durationMs: 420
        });
        assert.equal(execRes.status, 200, JSON.stringify(execRes.data));
        assert.equal(execRes.data.data.execution.caseVersion, 1);
        assert.equal(execRes.data.data.execution.caseSnapshot.expectedResult, 'Discount amount is deducted from checkout subtotal.');
    });

    it('2. Valid full update (PUT /cases/:id) persists all 6 elements, links requirements, preserves created_at, and avoids duplicates', async () => {
        await new Promise(r => setTimeout(r, 15));

        const updatePayload = {
            version: 1,
            suiteId: ownerSuiteId,
            title: 'Verify checkout promo redemption & JSON audit event (v2)',
            description: 'Updated end-to-end promo + JSON audit verification',
            type: 'security',
            testingMethod: 'api',
            priority: 'high',
            severity: 'Critical',
            preconditions: [
                'User has active cart totaling $100',
                'Audit logging queue is healthy'
            ],
            steps: [
                { stepNumber: 1, action: 'Validate session and cart state', expectedResult: 'Cart state confirmed active', testDataReference: '<cart_item>' },
                { stepNumber: 2, action: 'POST /api/checkout/apply-promo with JSON payload', expectedResult: '200 OK with discounted subtotal and audit ID', testDataReference: '<audit_payload>' },
                { stepNumber: 3, action: 'Inspect audit record', expectedResult: 'JSON event matches discount delta', testDataReference: '<audit_payload>' }
            ],
            testDataStructured: [
                { name: 'Audit Payload', value: '{"code":"SAVE20","currency":"USD"}', dataType: 'json', classification: 'valid' },
                { name: 'Discount Cap', value: '20', dataType: 'number', classification: 'boundary' },
                { name: 'Stackable', value: 'false', dataType: 'boolean', classification: 'valid' }
            ],
            overallExpectedResult: 'Promo discount is applied and immutable JSON audit record is written.',
            requirement_ids: [req1Key, req2Key],
            tags: ['checkout', 'audit', 'security'],
            rationale: 'Prevents promo over-discounting and missing audit events under REQ_INT_001 & REQ_INT_002.'
        };

        const putRes = await apiJson(baseUrl, 'PUT', `/cases/${case1Id}`, ownerToken, updatePayload, {
            'If-Match': '"1"'
        });
        assert.equal(putRes.status, 200, JSON.stringify(putRes.data));
        assert.equal(putRes.data.versionCreated, true);
        assert.equal(putRes.data.data.version, 2);
        assert.equal(putRes.data.data.created_at, initialCreatedAt, 'created_at must never be overwritten on edit');
        assert.notEqual(putRes.data.data.updated_at, initialCreatedAt, 'updated_at must advance');
        assert.equal(putRes.data.data.type, 'Security');
        assert.equal(putRes.data.data.testingMethod, 'api');
        assert.equal(putRes.data.data.severity, 'Critical');
        assert.equal(putRes.data.data.steps.length, 3);
        assert.ok(putRes.data.data.testDataStructured.length >= 3);
        assert.ok(putRes.data.data.testDataStructured.some(d => d.name === 'Audit Payload' && d.dataType === 'json' && d.value === '{"code":"SAVE20","currency":"USD"}'));
        assert.ok(putRes.data.data.testDataStructured.some(d => d.name === 'Discount Cap' && d.dataType === 'number' && d.value === '20'));
        assert.ok(putRes.data.data.testDataStructured.some(d => d.name === 'Stackable' && d.dataType === 'boolean' && d.value === 'false'));
        assert.deepEqual(putRes.data.data.requirement_ids.sort(), [req1Key, req2Key]);

        // Confirm persistence from BOTH review endpoint and test-cases GET/:id endpoint
        const reviewRes = await apiJson(baseUrl, 'GET', `/suites/${ownerSuiteId}/review`, ownerToken);
        assert.equal(reviewRes.status, 200);
        const matchingCases = reviewRes.data.data.cases.filter(c => c.id === case1Id);
        assert.equal(matchingCases.length, 1, 'Category change & edit must NEVER create duplicate test case');
        assert.equal(matchingCases[0].description, 'Updated end-to-end promo + JSON audit verification');
        assert.equal(matchingCases[0].testDataStructured[0].dataType, 'json');
        assert.deepEqual(matchingCases[0].tags.sort(), ['audit', 'checkout', 'security']);

        const singleCaseRes = await apiJson(baseUrl, 'GET', `/test-cases/${case1Id}?suiteId=${ownerSuiteId}`, ownerToken);
        assert.equal(singleCaseRes.status, 200);
        assert.equal(singleCaseRes.data.data.version, 2);
        assert.equal(singleCaseRes.data.data.overallExpectedResult, 'Promo discount is applied and immutable JSON audit record is written.');
        assert.equal(singleCaseRes.data.data.steps[1].action, 'POST /api/checkout/apply-promo with JSON payload');

        // Confirm historical execution run BEFORE edit STILL retains v1 snapshot untouched!
        const runCaseAfter = await apiJson(baseUrl, 'GET', `/runs/${run1Id}/cases/${run1CaseId}`, ownerToken);
        assert.equal(runCaseAfter.status, 200);
        assert.equal(runCaseAfter.data.data.caseSnapshot.version, 1, 'Run snapshot version must remain frozen at 1');
        assert.equal(runCaseAfter.data.data.caseSnapshot.steps.length, 2, 'Run snapshot steps must remain original v1 2 steps');
        assert.equal(runCaseAfter.data.data.caseSnapshot.expectedResult, 'Discount amount is deducted from checkout subtotal.');
        assert.equal(runCaseAfter.data.data.status, 'passed');

        const histRes = await apiJson(baseUrl, 'GET', `/runs/cases/${case1Id}/history`, ownerToken);
        assert.equal(histRes.status, 200);
        const run1Hist = histRes.data.data.filter(e => e.runId === run1Id);
        assert.equal(run1Hist.length, 1);
        assert.equal(run1Hist[0].caseVersion, 1);
        assert.equal(run1Hist[0].caseSnapshot.title, 'Verify checkout discount calculation with promo code');
    });

    it('3. Partial update (PATCH /cases/:id) updates target fields while preserving all omitted sections', async () => {
        const patchRes = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            title: 'Verify checkout promo redemption & JSON audit event (PATCHED)',
            reviewStatus: 'pending'
        }, {
            'If-Match': '2'
        });
        assert.equal(patchRes.status, 200, JSON.stringify(patchRes.data));
        assert.equal(patchRes.data.data.version, 3);
        assert.equal(patchRes.data.data.description, 'Updated end-to-end promo + JSON audit verification');
        assert.equal(patchRes.data.data.severity, 'Critical');
        assert.equal(patchRes.data.data.preconditions.length, 2);
        assert.equal(patchRes.data.data.steps.length, 3);
        assert.ok(patchRes.data.data.testDataStructured.length >= 3);
        assert.ok(patchRes.data.data.testDataStructured.some(d => d.name === 'Audit Payload' && d.dataType === 'json'));
        assert.deepEqual(patchRes.data.data.tags.sort(), ['audit', 'checkout', 'security']);
        assert.deepEqual(patchRes.data.data.requirement_ids.sort(), [req1Key, req2Key]);

        // Tag-only + reviewStatus PATCH does not bump version
        const statusPatchRes = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            reviewStatus: 'approved',
            tags: ['checkout', 'audit', 'security', 'p0']
        }, {
            'If-Match': '3'
        });
        assert.equal(statusPatchRes.status, 200, JSON.stringify(statusPatchRes.data));
        assert.equal(statusPatchRes.data.data.version, 3);
        assert.equal(statusPatchRes.data.data.approval_status, 'approved');
        assert.ok(statusPatchRes.data.data.tags.includes('p0'));
    });

    it('4. Rejects missing required fields, duplicate stepNumbers, malformed JSON/number test data, and HTML with 400', async () => {
        // Missing steps on PUT
        const missingSteps = await apiJson(baseUrl, 'PUT', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            title: 'Valid title without steps',
            type: 'functional',
            priority: 'high'
        }, { 'If-Match': '3' });
        assert.equal(missingSteps.status, 400);
        assert.equal(missingSteps.data.code, 'VALIDATION_ERROR');

        // Duplicate stepNumber
        const dupStepNum = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            steps: [
                { stepNumber: 1, action: 'Step A', expectedResult: 'Result A' },
                { stepNumber: 1, action: 'Step B', expectedResult: 'Result B' }
            ]
        }, { 'If-Match': '3' });
        assert.equal(dupStepNum.status, 400);
        assert.match(dupStepNum.data.message, /duplicate stepNumber/i);

        // Malformed JSON test data (valid classification + broken JSON)
        const badJsonData = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            testDataStructured: [
                { name: 'Broken JSON', value: '{bad: json', dataType: 'json', classification: 'valid' }
            ]
        }, { 'If-Match': '3' });
        assert.equal(badJsonData.status, 400);
        assert.match(badJsonData.data.message, /valid JSON/i);

        // Malformed number test data
        const badNumData = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            testDataStructured: [
                { name: 'Timeout', value: 'not-a-number', dataType: 'number', classification: 'valid' }
            ]
        }, { 'If-Match': '3' });
        assert.equal(badNumData.status, 400);
        assert.match(badNumData.data.message, /valid number/i);

        // HTML injection in tags
        const htmlTag = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            tags: ['<script>alert(1)</script>']
        }, { 'If-Match': '3' });
        assert.equal(htmlTag.status, 400);
        assert.equal(htmlTag.data.code, 'HTML_NOT_ALLOWED');
    });

    it('5. Rejects duplicate testCaseId rename (409), invalid requirement reference (400), and cross-workspace requirement (403)', async () => {
        const dupRename = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            testCaseId: case2Id
        }, { 'If-Match': '3' });
        assert.equal(dupRename.status, 409);
        assert.equal(dupRename.data.code, 'DUPLICATE_CASE_ID');

        const missingReq = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            requirement_ids: ['REQ_NON_EXISTENT_999']
        }, { 'If-Match': '3' });
        assert.equal(missingReq.status, 400);
        assert.equal(missingReq.data.code, 'INVALID_REQUIREMENT_REFERENCE');

        const crossReq = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            requirement_ids: [alienReqKey]
        }, { 'If-Match': '3' });
        assert.equal(crossReq.status, 403);
        assert.equal(crossReq.data.code, 'CROSS_WORKSPACE_REFERENCE');
    });

    it('6. Rejects stale concurrent edits (409 CASE_CHANGED) without overwriting newer data', async () => {
        const staleRes = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
            suiteId: ownerSuiteId,
            title: 'Stale overwrite attempt'
        }, { 'If-Match': '1' });
        assert.equal(staleRes.status, 409);
        assert.equal(staleRes.data.code, 'CASE_CHANGED');
        assert.equal(staleRes.data.currentCase.version, 3);
        assert.equal(staleRes.data.conflict.currentVersion, 3);
        assert.equal(staleRes.data.conflict.expectedVersion, 1);

        const afterStale = await apiJson(baseUrl, 'GET', `/test-cases/${case1Id}?suiteId=${ownerSuiteId}`, ownerToken);
        assert.equal(afterStale.data.data.title, 'Verify checkout promo redemption & JSON audit event (PATCHED)');
    });

    it('7. Enforces workspace isolation & viewer permissions across edits, shared-ID cases, and historical executions', async () => {
        // Viewer cannot edit
        const viewerEdit = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, viewerToken, {
            suiteId: ownerSuiteId,
            title: 'Viewer unauthorized edit'
        }, { 'If-Match': '3' });
        assert.equal(viewerEdit.status, 403);
        assert.equal(viewerEdit.data.code, 'PERMISSION_DENIED');

        // Alien user cannot edit owner's case even without suiteId
        const alienEdit = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, alienToken, {
            title: 'Alien hijack edit'
        });
        assert.equal(alienEdit.status, 404);

        // Alien user cannot read owner's historical execution attempts
        const alienHist = await apiJson(baseUrl, 'GET', `/runs/cases/${case1Id}/history`, alienToken);
        assert.equal(alienHist.status, 403);
        assert.equal(alienHist.data.code, 'FORBIDDEN');

        // Shared case key TC_SHARED_KEY_001 resolves cleanly to caller's own workspace
        const ownerShared = await apiJson(baseUrl, 'GET', `/test-cases/${sharedKeyId}?suiteId=${ownerSuiteId}`, ownerToken);
        const alienShared = await apiJson(baseUrl, 'GET', `/test-cases/${sharedKeyId}?suiteId=${alienSuiteId}`, alienToken);
        assert.equal(ownerShared.status, 200);
        assert.equal(alienShared.status, 200);
        assert.equal(ownerShared.data.data.title, 'Owner scoped shared ID test case');
        assert.equal(alienShared.data.data.title, 'Alien workspace confidential test case');

        // Editing owner's sharedKeyId does NOT modify alien's sharedKeyId
        const ownerPatchShared = await apiJson(baseUrl, 'PATCH', `/cases/${sharedKeyId}`, ownerToken, {
            suiteId: ownerSuiteId,
            title: 'Owner updated shared ID test case cleanly'
        }, { 'If-Match': '1' });
        assert.equal(ownerPatchShared.status, 200);

        const alienSharedAfter = await apiJson(baseUrl, 'GET', `/test-cases/${sharedKeyId}?suiteId=${alienSuiteId}`, alienToken);
        assert.equal(alienSharedAfter.data.data.title, 'Alien workspace confidential test case');
        assert.equal(alienSharedAfter.data.data.version, 1);
    });

    it('8. Transaction rolls back ALL entity stores cleanly when persistence fails mid-edit', async () => {
        const beforeCase = await caseReviewService.getCaseWithDetails(case1Id, ownerUser.id, ownerSuiteId);
        const beforeVersionCount = supabaseService.inMemoryCaseVersions.size;
        const beforeLinksCount = Array.from(supabaseService.inMemoryRequirementTestCases.values())
            .filter(l => l.case_id === case1Id && l.suite_id === ownerSuiteId).length;

        const originalUpdateSession = supabaseService.updateSession.bind(supabaseService);
        supabaseService.updateSession = async () => {
            throw new Error('SIMULATED_TX_WRITE_FAILURE');
        };

        try {
            const failRes = await apiJson(baseUrl, 'PATCH', `/cases/${case1Id}`, ownerToken, {
                suiteId: ownerSuiteId,
                title: 'Should roll back on DB session persistence error',
                requirement_ids: [req2Key]
            }, { 'If-Match': String(beforeCase.version) });
            assert.equal(failRes.status, 500);
            assert.match(failRes.data.message, /SIMULATED_TX_WRITE_FAILURE/);
        } finally {
            supabaseService.updateSession = originalUpdateSession;
        }

        const afterCase = await caseReviewService.getCaseWithDetails(case1Id, ownerUser.id, ownerSuiteId);
        const afterVersionCount = supabaseService.inMemoryCaseVersions.size;
        const afterLinksCount = Array.from(supabaseService.inMemoryRequirementTestCases.values())
            .filter(l => l.case_id === case1Id && l.suite_id === ownerSuiteId).length;

        assert.equal(afterCase.version, beforeCase.version, 'Version must roll back on failure');
        assert.equal(afterCase.title, beforeCase.title, 'Title must roll back on failure');
        assert.deepEqual(afterCase.requirement_ids.sort(), beforeCase.requirement_ids.sort(), 'Requirement links must roll back on failure');
        assert.equal(afterVersionCount, beforeVersionCount, 'Snapshot count must roll back on failure');
        assert.equal(afterLinksCount, beforeLinksCount, 'Junction link count must roll back on failure');
    });
});
