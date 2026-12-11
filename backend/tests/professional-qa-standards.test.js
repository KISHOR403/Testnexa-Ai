const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const supabaseService = require('../src/services/supabaseData.service');
const contract = require('../src/services/generationContract.service');
const caseReviewService = require('../src/services/caseReview.service');
const caseReviewController = require('../src/controllers/caseReview.controller');
const executionController = require('../src/controllers/execution.controller');
const executionReportService = require('../src/services/runner/executionReport.service');
const traceabilityService = require('../src/services/traceability.service');

const createMockRes = () => {
    const res = {
        statusCode: 200,
        data: null,
        headers: {},
        setHeader(name, val) {
            this.headers[name] = val;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.data = payload;
            return this;
        },
        send(payload) {
            this.data = payload;
            return this;
        }
    };
    return res;
};

describe('Professional QA Standards — 6-Element Structure, Validation, Manual CRUD & Execution', () => {
    const ownerUser = { id: 'usr_qa_owner_1', _id: 'usr_qa_owner_1', role: 'owner' };
    const alienUser = { id: 'usr_qa_alien_2', _id: 'usr_qa_alien_2', role: 'owner' };

    let ownerSuiteId = null;
    let ownerWorkspaceId = null;
    let alienSuiteId = null;
    let alienReqKey = 'REQ_ALIEN_001';
    let ownerReqKey = 'REQ_LOGIN_001';
    let createdCaseId = 'TC_LOGIN_MAN_001';

    before(async () => {
        supabaseService.sessionsTableAvailable = false;
        supabaseService.executionTablesAvailable = false;

        const ws = await supabaseService.getUserPrimaryWorkspace(ownerUser.id, 'Owner QA Workspace');
        ownerWorkspaceId = ws.id;

        // Owner suite with 1 requirement + 1 legacy case
        const legacyCase = {
            id: 'TC_LOGIN_LEGACY_001',
            title: 'Legacy login smoke test without extended fields',
            type: 'Functional',
            priority: 'High',
            severity: 'Major',
            preconditions: ['User exists in database'],
            steps: ['Open login page', 'Submit valid credentials'],
            expectedResult: 'User lands on dashboard.',
            requirementId: ownerReqKey,
            requirement_ids: [ownerReqKey]
        };
        const ownerSession = await supabaseService.createGeneratedSuiteAtomic({
            userId: ownerUser.id,
            workspaceId: ownerWorkspaceId,
            title: 'Authentication QA Suite',
            requirement: 'User logs in with valid email and password. Incorrect password displays invalid credentials error.',
            context: 'web',
            depth: 'Essential',
            requirements: [
                {
                    key: ownerReqKey,
                    title: 'Valid & invalid password authentication',
                    description: 'Reject incorrect passwords cleanly',
                    source: 'extracted',
                    source_quote: 'Incorrect password displays invalid credentials error',
                    priority: 'High'
                }
            ],
            cases: [legacyCase],
            links: [{ requirementKey: ownerReqKey, caseId: legacyCase.id, rationale: 'Legacy requirement link' }],
            suiteData: {
                feature: 'Authentication',
                requirements: [
                    { id: ownerReqKey, key: ownerReqKey, title: 'Valid & invalid password authentication', source: 'extracted' }
                ],
                functional: [legacyCase]
            }
        });
        ownerSuiteId = ownerSession.id;

        // Alien workspace suite & requirement (to verify tenant isolation)
        const alienWorkspaceId = 'ws_qa_alien_2';
        const alienCase = {
            id: 'TC_ALIEN_001',
            title: 'Alien private test case',
            type: 'Functional',
            priority: 'High',
            severity: 'Major',
            preconditions: ['Alien user logged out'],
            steps: [{ action: 'Open alien portal', expected: 'Portal displayed', data: '<valid_input>' }],
            expectedResult: 'Portal opens.',
            requirementId: alienReqKey,
            requirement_ids: [alienReqKey]
        };
        const alienSession = await supabaseService.createGeneratedSuiteAtomic({
            userId: alienUser.id,
            workspaceId: alienWorkspaceId,
            title: 'Alien Workspace Suite',
            requirement: 'Private alien workspace feature',
            context: 'web',
            depth: 'Essential',
            requirements: [
                {
                    key: alienReqKey,
                    title: 'Alien protected rule',
                    description: 'Must remain isolated',
                    source: 'extracted',
                    source_quote: 'Private alien workspace feature',
                    priority: 'High'
                }
            ],
            cases: [alienCase],
            links: [{ requirementKey: alienReqKey, caseId: alienCase.id, rationale: 'Alien link' }],
            suiteData: {
                feature: 'Alien',
                requirements: [{ id: alienReqKey, key: alienReqKey, title: 'Alien protected rule', source: 'extracted' }],
                functional: [alienCase]
            }
        });
        alienSuiteId = alienSession.id;
    });

    it('1 & 2. Complete 6-element AI case passes validation; incomplete AI case flags Needs Review without fabricating missing values', () => {
        const completeCase = contract.enforceTestCaseContract({
            id: 'TC_FUNC_004',
            title: 'Verify login fails when an incorrect password is entered',
            description: 'Negative authentication check verifying invalid password rejection',
            type: 'Functional',
            testingMethod: 'manual',
            priority: 'High',
            severity: 'Major',
            preconditions: ['User has an existing registered account', 'User is currently logged out'],
            testData: [
                { name: 'Registered Email', value: '<valid_email>', dataType: 'string', classification: 'valid' },
                { name: 'Incorrect Password', value: '<invalid_password>', dataType: 'string', classification: 'invalid' }
            ],
            steps: [
                { stepNumber: 1, action: 'Open the login page', expectedResult: 'Login page form is displayed', testDataReference: '<ui_action>' },
                { stepNumber: 2, action: 'Enter registered email and incorrect password', expectedResult: 'Both fields accept inputs masked for password', testDataReference: '<invalid_password>' },
                { stepNumber: 3, action: 'Click Sign In', expectedResult: 'Invalid credentials error appears and user stays logged out', testDataReference: '<valid_email>' }
            ],
            expectedResult: 'The application displays Invalid credentials error, does not issue a session token, and keeps the user on the login page.',
            requirementId: ownerReqKey,
            rationale: 'Catches authentication accepting wrong password under REQ_LOGIN_001.'
        }, {
            suiteSlug: 'LOGIN',
            index: 1,
            activeRequirements: [{ key: ownerReqKey, title: 'Valid & invalid password authentication', description: 'Reject incorrect password' }]
        });

        assert.equal(completeCase.completenessStatus, 'Complete');
        assert.deepEqual(completeCase.missingFields, []);
        assert.equal(completeCase.steps[0].stepNumber, 1);
        assert.equal(completeCase.steps[1].testDataReference, '<invalid_password>');
        assert.equal(completeCase.testDataStructured.length >= 2, true);
        assert.equal(completeCase.requirementReferences[0].traceabilityStatus, 'Linked');

        // Incomplete case: vague precondition, empty expectedResult, missing test data on form input, no requirement available
        const incompleteCase = contract.enforceTestCaseContract({
            id: 'TC_NEG_099',
            title: 'Submit login form with empty input fields',
            type: 'Negative',
            preconditions: ['Application should be working'],
            steps: [{ action: 'Enter email and submit form', expectedResult: '' }],
            expectedResult: '',
            testData: ''
        }, {
            suiteSlug: 'LOGIN',
            index: 2,
            activeRequirements: [],
            allowUnlinked: true
        });

        assert.equal(incompleteCase.completenessStatus, 'Needs Review');
        assert.equal(incompleteCase.preconditions.length, 0, 'Vague precondition must be stripped rather than accepted');
        assert.equal(incompleteCase.expectedResult, '', 'Must never fabricate expectedResult when AI omitted it');
        assert.equal(incompleteCase.requirementId, 'Unlinked', 'Must explicitly mark Unlinked when no requirement exists');
        assert.ok(incompleteCase.missingFields.includes('missing_preconditions'));
        assert.ok(incompleteCase.missingFields.includes('missing_expected_result'));
        assert.ok(incompleteCase.missingFields.includes('missing_step_expected'));
        assert.ok(incompleteCase.missingFields.includes('unlinked_requirement'));
        assert.ok(incompleteCase.completenessIndicators.includes('Needs Review'));
        assert.ok(incompleteCase.completenessIndicators.includes('Missing Preconditions'));
        assert.ok(incompleteCase.completenessIndicators.includes('Unlinked Requirement'));
    });

    it('3, 4 & 5. Manual creation persists 6 elements, enforces ID uniqueness (409), and edit preserves ID without duplicates', async () => {
        // Create manual case
        const createReq = {
            params: { id: ownerSuiteId },
            body: {
                testCaseId: createdCaseId,
                title: 'Verify account lockout triggers after repeated invalid attempts',
                description: 'Security threshold test for repeated invalid logins',
                type: 'Negative',
                testingMethod: 'manual',
                priority: 'Medium-High',
                severity: 'Major',
                preconditions: ['Account exists in active state', 'User is logged out'],
                steps: [
                    { stepNumber: 1, action: 'Open sign-in screen', expectedResult: 'Sign-in screen renders cleanly', testDataReference: '<ui_action>' },
                    { stepNumber: 2, action: 'Submit wrong password <invalid_password>', expectedResult: 'Error banner rejects login attempt', testDataReference: '<invalid_password>' }
                ],
                testDataStructured: [
                    { name: 'Invalid Password', value: '<invalid_password>', dataType: 'string', classification: 'invalid' }
                ],
                expectedResult: 'Invalid attempt counter increments and authentication fails safely.',
                requirement_ids: [ownerReqKey],
                rationale: 'Catches missing rejection of invalid password under REQ_LOGIN_001.'
            },
            user: ownerUser
        };
        const createRes = createMockRes();
        await caseReviewController.createCase(createReq, createRes);

        assert.equal(createRes.statusCode, 201, `Expected 201, got ${createRes.statusCode}: ${JSON.stringify(createRes.data)}`);
        assert.equal(createRes.data.data.id, createdCaseId);
        assert.equal(createRes.data.data.completenessStatus, 'Complete');
        assert.equal(createRes.data.data.testingMethod, 'manual');

        // Verify duplicate ID rejected with 409 DUPLICATE_CASE_ID
        const dupRes = createMockRes();
        await caseReviewController.createCase(createReq, dupRes);
        assert.equal(dupRes.statusCode, 409);
        assert.equal(dupRes.data.code, 'DUPLICATE_CASE_ID');

        // Edit saved test case (reorder step + add precondition), confirm ID preserved & no duplicate created
        const editRes = createMockRes();
        await caseReviewController.editCase({
            params: { id: createdCaseId },
            headers: { 'if-match': '1' },
            body: {
                version: 1,
                title: 'Verify account lockout triggers after repeated invalid login attempts',
                description: 'Updated description persisted cleanly',
                type: 'Negative',
                testingMethod: 'manual',
                priority: 'High',
                severity: 'Major',
                preconditions: ['Account exists in active state', 'User is logged out', 'Session cookies cleared'],
                steps: [
                    { stepNumber: 1, action: 'Open sign-in screen and verify clean form', expectedResult: 'Clean form is visible', testDataReference: '<ui_action>' },
                    { stepNumber: 2, action: 'Submit wrong password <invalid_password>', expectedResult: 'Invalid credentials error appears', testDataReference: '<invalid_password>' }
                ],
                testDataStructured: [
                    { name: 'Email', value: '<valid_email>', dataType: 'string', classification: 'valid' },
                    { name: 'Wrong Password', value: '<invalid_password>', dataType: 'string', classification: 'invalid' }
                ],
                expectedResult: 'Authentication fails safely with explicit error feedback.',
                requirement_ids: [ownerReqKey]
            },
            user: ownerUser
        }, editRes);

        assert.equal(editRes.statusCode, 200);
        assert.equal(editRes.data.data.id, createdCaseId);
        assert.equal(editRes.data.data.version, 2);

        // Fetch suite review (simulates page refresh) and confirm persistence + zero duplicates + legacy case accessible
        const review = await caseReviewService.getSuiteReview(ownerSuiteId, ownerUser);
        const matchingIds = review.data.cases.filter(c => c.id === createdCaseId);
        assert.equal(matchingIds.length, 1, 'Editing must never duplicate test cases');
        assert.equal(matchingIds[0].description, 'Updated description persisted cleanly');
        assert.equal(matchingIds[0].version, 2);

        const legacyCase = review.data.cases.find(c => c.id === 'TC_LOGIN_LEGACY_001');
        assert.ok(legacyCase, 'Older pre-migration legacy test case must remain accessible');
        assert.ok(Array.isArray(legacyCase.steps));
    });

    it('6 & 12. Cross-workspace requirement reference and alien workspace case access are blocked', async () => {
        const crossReqRes = createMockRes();
        await caseReviewController.createCase({
            params: { id: ownerSuiteId },
            body: {
                testCaseId: 'TC_CROSS_WS_001',
                title: 'Attempt linking foreign workspace requirement',
                type: 'Functional',
                priority: 'Medium',
                severity: 'Major',
                preconditions: ['User authenticated'],
                steps: [{ action: 'Perform check', expectedResult: 'Rejected' }],
                expectedResult: 'Forbidden error returned.',
                requirement_ids: [alienReqKey]
            },
            user: ownerUser
        }, crossReqRes);

        assert.equal(crossReqRes.statusCode, 403);
        assert.equal(crossReqRes.data.code, 'CROSS_WORKSPACE_REFERENCE');

        // Alien user cannot access owner suite review or create case in owner suite
        await assert.rejects(
            () => caseReviewService.getSuiteReview(ownerSuiteId, alienUser),
            err => err.statusCode === 404 || err.statusCode === 403
        );
        const alienCreateRes = createMockRes();
        await caseReviewController.createCase({
            params: { id: ownerSuiteId },
            body: {
                title: 'Alien unauthorized insert attempt',
                type: 'Functional',
                priority: 'Low',
                severity: 'Minor',
                steps: [{ action: 'Click', expectedResult: 'None' }],
                expectedResult: 'Blocked.'
            },
            user: alienUser
        }, alienCreateRes);
        assert.ok([403, 404].includes(alienCreateRes.statusCode));
    });

    it('9, 10, 11 & 8. Manual execution enforces incomplete step/actual checks, keeps Expected vs Actual separate, and updates report counts accurately', async () => {
        // Before any execution: traceability shows linkedCases >= 1, executedCases === 0, verified === 0
        const traceBefore = await traceabilityService.getTraceabilitySummary(ownerSuiteId, ownerUser.id);
        assert.ok(traceBefore.linkedCases >= 2);
        assert.equal(traceBefore.executedCases, 0);
        assert.equal(traceBefore.verified, 0);
        assert.ok(traceBefore.unexecutedCases >= 2);

        // Create a manual test run
        const run = await supabaseService.createTestRun({
            workspaceId: ownerWorkspaceId,
            suiteId: ownerSuiteId,
            name: 'Manual Verification Run',
            executionType: 'manual',
            createdBy: ownerUser.id,
            selectedCaseIds: [createdCaseId, 'TC_LOGIN_LEGACY_001']
        });
        const runCases = await supabaseService.getRunCases(run.id);
        const targetRunCase = runCases.find(rc => rc.testCaseId === createdCaseId);
        assert.ok(targetRunCase);
        assert.equal(targetRunCase.status, 'not_run');
        assert.equal(targetRunCase.actualResult, '');
        assert.ok(targetRunCase.caseSnapshot.expectedResult, 'Expected result stored in snapshot');

        // Incomplete execution (pending step) CANNOT be marked passed
        const incompleteExecRes = createMockRes();
        await executionController.recordExecution({
            params: { id: run.id, caseId: targetRunCase.id },
            user: ownerUser,
            body: {
                status: 'passed',
                actualResult: 'Checked first step only',
                executorType: 'manual',
                stepOutcomes: { 0: 'passed', 1: 'pending' }
            }
        }, incompleteExecRes);
        assert.equal(incompleteExecRes.statusCode, 400);
        assert.equal(incompleteExecRes.data.code, 'INCOMPLETE_STEPS', `Got payload: ${JSON.stringify(incompleteExecRes.data)}`);

        // Empty actualResult CANNOT be marked passed on manual execution
        const emptyActualRes = createMockRes();
        await executionController.recordExecution({
            params: { id: run.id, caseId: targetRunCase.id },
            user: ownerUser,
            body: {
                status: 'passed',
                actualResult: '   ',
                executorType: 'manual',
                stepOutcomes: { 0: 'passed', 1: 'passed' }
            }
        }, emptyActualRes);
        assert.equal(emptyActualRes.statusCode, 400);
        assert.equal(emptyActualRes.data.code, 'MISSING_ACTUAL_RESULT');

        // Valid complete execution with real tester observation succeeds & keeps actual != expected distinct
        const observedText = 'Observed HTTP 401 and inline invalid credentials banner on build #42.';
        const validExecRes = createMockRes();
        await executionController.recordExecution({
            params: { id: run.id, caseId: targetRunCase.id },
            user: ownerUser,
            body: {
                status: 'passed',
                actualResult: observedText,
                executorType: 'manual',
                stepOutcomes: { 0: 'passed', 1: 'passed' }
            }
        }, validExecRes);
        assert.equal(validExecRes.statusCode, 200);

        const report = await executionReportService.generateRunReport(run.id, ownerWorkspaceId);
        assert.equal(report.summary.total, 2);
        assert.equal(report.summary.linkedCases, 2);
        assert.equal(report.summary.executedCases, 1);
        assert.equal(report.summary.passedCases, 1);
        assert.equal(report.summary.failedCases, 0);
        assert.equal(report.summary.unexecutedCases, 1);

        const reportedCase = report.cases.find(c => c.testCaseId === createdCaseId);
        assert.equal(reportedCase.actualResult, observedText);
        assert.notEqual(reportedCase.actualResult, reportedCase.expectedResult);

        // Traceability reflects exactly 1 executed & 1 unexecuted (NOT falsely 100% verified!)
        const traceAfter = await traceabilityService.getTraceabilitySummary(ownerSuiteId, ownerUser.id);
        assert.equal(traceAfter.executedCases, 1);
        assert.equal(traceAfter.passedCases, 1);
        assert.equal(traceAfter.unexecutedCases, 1);
    });
});
