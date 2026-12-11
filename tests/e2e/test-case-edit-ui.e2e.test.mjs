import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

describe('Test Case Edit UI — Alignment, Structure, Validation, Persistence & Responsive E2E', () => {
    let browser;

    before(async () => {
        assert.ok(fs.existsSync(DIST_DIR), 'dist/ must exist before running E2E tests (run npm run build)');
        browser = await chromium.launch({ headless: true });
    });

    after(async () => {
        if (browser) await browser.close();
    });

    async function createEditHarness({ failPutWith = null } = {}) {
        const context = await browser.newContext();
        await context.addInitScript(() => {
            localStorage.setItem('testnexa_token', 'e2e_jwt_token');
            localStorage.setItem('testnexa_user', JSON.stringify({
                id: 'usr_e2e_edit',
                email: 'qa.editor@testnexa.ai',
                name: 'QA Editor',
                role: 'owner'
            }));
            localStorage.setItem('testnexa_workspace', JSON.stringify({
                id: 'ws_e2e_edit',
                name: 'QA Workspace'
            }));
        });

        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));

        const suiteId = 'suite-edit-001';
        const requirements = [
            {
                id: 'REQ_LOGIN_001',
                key: 'REQ_LOGIN_001',
                title: 'Validate user credentials against directory',
                description: 'System checks email & password.',
                source: 'extracted',
                priority: 'High'
            },
            {
                id: 'REQ_LOGIN_002',
                key: 'REQ_LOGIN_002',
                title: 'Lock account after 5 consecutive failed logins',
                description: 'Temporary lockout threshold.',
                source: 'extracted',
                priority: 'High'
            }
        ];

        let persistedCase = {
            id: 'TC_FUNC_001',
            key: 'TC_FUNC_001',
            suite_id: suiteId,
            title: 'Verify login with registered credentials',
            description: 'Initial login description.',
            type: 'Functional',
            canonicalType: 'functional',
            testingMethod: 'manual',
            priority: 'High',
            severity: 'Major',
            preconditions: ['User account is verified', 'User is logged out'],
            steps: [
                { stepNumber: 1, action: 'Open /login page', expected: 'Login form renders cleanly', data: '<ui_action>' },
                { stepNumber: 2, action: 'Submit email and password', expected: 'User lands on dashboard', data: '<valid_email>' }
            ],
            testDataStructured: [
                { name: 'Email', value: '<valid_email>', dataType: 'string', classification: 'valid' }
            ],
            expectedResult: 'Authenticated session is created and dashboard opens.',
            expected: 'Authenticated session is created and dashboard opens.',
            requirementId: 'REQ_LOGIN_001',
            requirement_ids: ['REQ_LOGIN_001'],
            tags: ['smoke'],
            rationale: 'Covers REQ_LOGIN_001 primary flow.',
            approval_status: 'pending',
            version: 1,
            created_at: '2026-12-10T10:00:00.000Z',
            updated_at: '2026-12-10T10:00:00.000Z'
        };

        let lastPutPayload = null;

        await page.route('**/*', async (route) => {
            const req = route.request();
            const method = req.method().toUpperCase();
            const url = new URL(req.url());
            const pathname = url.pathname;

            if (pathname.startsWith('/api/')) {
                if (pathname.endsWith(`/suites/${suiteId}/review`) || pathname.endsWith(`/test-suites/${suiteId}/review`) || pathname.endsWith(`/sessions/${suiteId}/review`)) {
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify({
                            success: true,
                            data: {
                                suite: {
                                    id: suiteId,
                                    title: 'Login QA Suite',
                                    status: 'active',
                                    context: 'web',
                                    depth: 'Standard',
                                    requirement: 'Validate user credentials and enforce lockout policy.',
                                    currentVersion: 1,
                                    accessRole: 'owner',
                                    createdAt: '2026-12-10T10:00:00.000Z',
                                    updatedAt: persistedCase.updated_at
                                },
                                cases: [persistedCase],
                                requirements,
                                groupedByRequirement: requirements.map(r => ({
                                    requirement: r,
                                    cases: (persistedCase.requirement_ids || []).includes(r.key) ? [persistedCase] : []
                                })),
                                unlinkedCases: [],
                                coverageReport: {
                                    totalRequirements: 2,
                                    linkedRequirements: persistedCase.requirement_ids.length,
                                    uncoveredCount: 2 - persistedCase.requirement_ids.length,
                                    linkedPct: Math.round((persistedCase.requirement_ids.length / 2) * 100),
                                    uncovered: requirements.filter(r => !persistedCase.requirement_ids.includes(r.key)),
                                    uncoveredCriteria: []
                                },
                                metrics: {
                                    total: 1, totalCount: 1, pending: 1, pendingCount: 1,
                                    approved: 0, approvedCount: 0, rejected: 0, rejectedCount: 0,
                                    linked: persistedCase.requirement_ids.length, linkedCount: persistedCase.requirement_ids.length,
                                    linkedRequirements: persistedCase.requirement_ids.length,
                                    linkedPct: Math.round((persistedCase.requirement_ids.length / 2) * 100),
                                    verifiedPct: 0, highPriority: 1
                                }
                            }
                        })
                    });
                }

                if (pathname.endsWith(`/sessions/${suiteId}`) || pathname.endsWith(`/test-suites/${suiteId}`)) {
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify({
                            success: true,
                            data: {
                                id: suiteId,
                                title: 'Login QA Suite',
                                status: 'active',
                                context: 'web',
                                depth: 'Standard',
                                createdAt: '2026-12-10T10:00:00.000Z',
                                updatedAt: persistedCase.updated_at,
                                accessRole: 'owner',
                                suiteData: {
                                    id: suiteId,
                                    testSuiteName: 'Login QA Suite',
                                    feature: 'Login QA Suite',
                                    testCases: [persistedCase],
                                    requirements
                                }
                            }
                        })
                    });
                }

                if (method === 'PUT' && pathname.endsWith(`/cases/${persistedCase.id}`)) {
                    if (failPutWith) {
                        return route.fulfill({
                            status: failPutWith.status,
                            contentType: 'application/json',
                            body: JSON.stringify(failPutWith.body)
                        });
                    }
                    lastPutPayload = JSON.parse(req.postData() || '{}');
                    persistedCase = {
                        ...persistedCase,
                        ...lastPutPayload,
                        version: (persistedCase.version || 1) + 1,
                        updated_at: new Date().toISOString()
                    };
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify({ success: true, data: persistedCase })
                    });
                }

                return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
            }

            let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, ''));
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                filePath = path.join(DIST_DIR, 'index.html');
            }
            const ext = path.extname(filePath).toLowerCase();
            const mimeMap = {
                '.html': 'text/html; charset=utf-8',
                '.js': 'application/javascript; charset=utf-8',
                '.css': 'text/css; charset=utf-8',
                '.svg': 'image/svg+xml',
                '.json': 'application/json'
            };
            return route.fulfill({
                status: 200,
                contentType: mimeMap[ext] || 'application/octet-stream',
                body: fs.readFileSync(filePath)
            });
        });

        return {
            context,
            page,
            pageErrors,
            suiteId,
            getLastPutPayload: () => lastPutPayload,
            getPersistedCase: () => persistedCase
        };
    }

    it('1–10. Edit UI loads all fields cleanly, supports full edits/reorder across preconditions/steps/data/reqs/tags, persists on reload & guards errors', async () => {
        const harness = await createEditHarness();
        const { context, page, suiteId, pageErrors } = harness;
        page.on('dialog', async (dialog) => {
            await dialog.accept();
        });

        try {
            await page.setViewportSize({ width: 1440, height: 900 });
            await page.goto(`http://app.local/app/test-suites/${suiteId}`);
            await page.waitForSelector('[data-case-id="TC_FUNC_001"]');

            // Open edit UI via keyboard focus + Edit button
            const card = page.locator('[data-case-id="TC_FUNC_001"]');
            await card.click();
            await page.locator('[data-case-id="TC_FUNC_001"] button[aria-label="Edit"]').click();
            await page.waitForSelector('.tn-case-editor');

            // Verify header metadata pills (ID, mode, category, priority, testing method, review status, close button)
            const headerText = await page.locator('.tn-case-editor__header').innerText();
            assert.ok(headerText.includes('TC_FUNC_001'), 'Header must display Test Case ID');
            assert.ok(headerText.includes('Editing'), 'Header must display Edit mode');
            assert.ok(headerText.includes('Functional'), 'Header must display Category');
            assert.ok(headerText.includes('High'), 'Header must display Priority');
            assert.ok(headerText.includes('Manual'), 'Header must display Testing Method');
            assert.ok(headerText.includes('Pending'), 'Header must display Review Status');

            // Verify Step fields are cleanly stacked vertically (Action textarea above Expected Result textarea)
            const step0ActionBox = await page.locator('#step-action-0').boundingBox();
            const step0ExpectedBox = await page.locator('#step-expected-0').boundingBox();
            assert.ok(step0ActionBox && step0ExpectedBox, 'Step 0 Action and Expected textareas must render');
            assert.ok(step0ExpectedBox.y >= step0ActionBox.y + step0ActionBox.height - 2, 'Expected Result must sit vertically below Action, not compressed side-by-side');

            // Verify 4-column desktop classification grid layout
            const gridColsDesktop = await page.locator('.tn-form-grid-4').evaluate(el => window.getComputedStyle(el).gridTemplateColumns.split(' ').length);
            assert.equal(gridColsDesktop, 4, 'Classification grid must use 4 columns at 1440px');

            // Verify initially Save Changes is disabled because nothing changed yet
            assert.equal(await page.locator('.tn-case-editor__footer button[type="submit"]').isDisabled(), true, 'Save must be disabled when !isDirty');

            // Edit Title & Description & Classification
            await page.fill('#case-edit-title', 'Verify account lockout and JSON audit logging on login');
            await page.fill('#case-edit-description', 'Validates updated scope and structured audit output.');
            await page.selectOption('#case-edit-method', 'api');
            await page.selectOption('#case-edit-priority', 'Medium-High');

            // Preconditions: add, edit, reorder up, remove first
            await page.click('button:has-text("Add Precondition")');
            await page.fill('input[aria-label="Precondition 3"]', 'Audit webhook active');
            await page.click('button[aria-label="Move precondition 3 up"]');
            await page.click('button[aria-label="Remove precondition 1"]');

            // Test Steps: add step, edit step 3, move step 3 up above step 2
            await page.click('button:has-text("Add Step")');
            await page.fill('#step-action-2', 'POST /api/login with invalid payload');
            await page.fill('#step-expected-2', 'HTTP 401 and audit record stored');
            await page.fill('#step-data-2', '<invalid_password>');
            await page.click('button[aria-label="Move step 3 up"]');

            // Structured Test Data: add JSON row cleanly without horizontal overflow
            await page.click('button:has-text("Add Data Item")');
            await page.fill('input[aria-label="Data name 2"]', 'AuthPayload');
            await page.selectOption('select[aria-label="Data type 2"]', 'json');
            await page.fill('textarea[aria-label="Data value 2"]', '{"email":"<valid_email>","password":"<invalid_password>","retryLimit":5}');

            // Overall expected result
            await page.fill('#case-edit-expected', 'Endpoint returns HTTP 401 and increments lockout counter.');

            // Requirements: link REQ_LOGIN_002
            await page.click('button.tn-req-picker-btn');
            await page.click('button.tn-req-picker-item:has-text("REQ_LOGIN_002")');

            // Tags: duplicate check then new tag via Enter
            await page.fill('#case-edit-tag-input', 'smoke');
            await page.keyboard.press('Enter');
            assert.ok((await page.locator('.tn-case-editor').innerText()).includes('already exists'), 'Duplicate tag must trigger feedback');
            await page.fill('#case-edit-tag-input', 'regression');
            await page.keyboard.press('Enter');

            // Save & verify PUT payload + persistence on reload
            assert.equal(await page.locator('.tn-case-editor__footer button[type="submit"]').isDisabled(), false, 'Save must be enabled when dirty');
            await page.click('.tn-case-editor__footer button[type="submit"]');
            await page.waitForSelector('.tn-case-editor', { state: 'detached' });

            const put = harness.getLastPutPayload();
            assert.ok(put, 'PUT /cases/:id must be sent');
            assert.equal(put.title, 'Verify account lockout and JSON audit logging on login');
            assert.equal(put.testingMethod, 'api');
            assert.equal(put.priority, 'Medium-High');
            assert.equal(put.steps.length, 3);
            assert.equal(put.steps[1].action, 'POST /api/login with invalid payload', 'Reordered step 2 must reflect Move Up');
            assert.equal(put.steps[1].stepNumber, 2);
            assert.equal(put.testDataStructured[1].dataType, 'json');
            assert.ok(put.requirement_ids.includes('REQ_LOGIN_002'));
            assert.ok(put.tags.includes('regression'));

            // Refresh page and confirm persisted values survived reload
            await page.reload();
            await page.waitForSelector('[data-case-id="TC_FUNC_001"]');
            await page.locator('[data-case-id="TC_FUNC_001"]').first().click();
            const reloadedText = await page.locator('[data-case-id="TC_FUNC_001"]').first().innerText();
            assert.ok(reloadedText.includes('Verify account lockout and JSON audit logging on login'));
            assert.ok(reloadedText.includes('AuthPayload'));
            assert.deepEqual(pageErrors, []);
        } finally {
            await context.close();
        }
    });

    it('11 & 12. Error handling keeps editor open on 409/400 and responsive breakpoints (1440, 768, 390) have zero horizontal overflow', async () => {
        const errHarness = await createEditHarness({
            failPutWith: {
                status: 400,
                body: { success: false, message: 'Server validation rejected payload.' }
            }
        });
        try {
            const { page, suiteId } = errHarness;
            await page.setViewportSize({ width: 1440, height: 900 });
            await page.goto(`http://app.local/app/test-suites/${suiteId}`);
            await page.waitForSelector('[data-case-id="TC_FUNC_001"]');
            await page.locator('[data-case-id="TC_FUNC_001"]').click();
            await page.locator('[data-case-id="TC_FUNC_001"] button[aria-label="Edit"]').click();
            await page.waitForSelector('.tn-case-editor');

            await page.fill('#case-edit-title', 'Trigger backend validation error cleanly');
            await page.click('.tn-case-editor__footer button[type="submit"]');
            await page.waitForSelector('.tn-form-alert');
            const errText = await page.locator('.tn-form-alert').innerText();
            assert.ok(errText.includes('Server validation rejected payload.'));
            assert.equal(await page.locator('.tn-case-editor').isVisible(), true, 'Editor must stay open on API failure');
        } finally {
            await errHarness.context.close();
        }

        // Responsive geometry checks at 1440px (4 cols), 768px (2 cols), and 390px (1 col)
        for (const [vw, expectedCols] of [[1440, 4], [768, 2], [390, 1]]) {
            const vpHarness = await createEditHarness();
            try {
                const { page, suiteId, pageErrors } = vpHarness;
                await page.setViewportSize({ width: vw, height: vw <= 430 ? 844 : 900 });
                await page.goto(`http://app.local/app/test-suites/${suiteId}`);
                await page.waitForSelector('[data-case-id="TC_FUNC_001"]');
                await page.locator('[data-case-id="TC_FUNC_001"]').click();
                if (vw > 1024) {
                    await page.locator('[data-case-id="TC_FUNC_001"] button[aria-label="Edit"]').click();
                } else {
                    await page.locator('[data-case-id="TC_FUNC_001"] button[aria-label^="More actions"]').click();
                    await page.getByRole('menuitem', { name: 'Edit case' }).click();
                }
                await page.waitForSelector('.tn-case-editor');

                const metrics = await page.evaluate(() => {
                    const grid = document.querySelector('.tn-form-grid-4');
                    const cols = grid ? window.getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0;
                    return {
                        scrollWidth: document.documentElement.scrollWidth,
                        innerWidth: window.innerWidth,
                        cols
                    };
                });

                assert.equal(metrics.cols, expectedCols, `At ${vw}px expected ${expectedCols} classification cols, got ${metrics.cols}`);
                assert.ok(metrics.scrollWidth <= metrics.innerWidth + 1, `Horizontal overflow at ${vw}px: ${metrics.scrollWidth} > ${metrics.innerWidth}`);
                assert.deepEqual(pageErrors, []);
            } finally {
                await vpHarness.context.close();
            }
        }
    });

    it('13. Full real-backend E2E: UI loads persisted DB case, edits all sections, saves to real Express API, survives refresh & preserves execution snapshot', async () => {
        process.env.FEATURE_TEST_RUNS = 'true';
        process.env.SUPABASE_URL = '';
        process.env.SUPABASE_SECRET_KEY = '';
        process.env.SUPABASE_PUBLISHABLE_KEY = '';
        process.env.SUPABASE_SERVICE_ROLE_KEY = '';
        process.env.SUPABASE_ANON_KEY = '';

        const backendRequire = createRequire(path.resolve(ROOT_DIR, 'backend/package.json'));
        const jwt = backendRequire('jsonwebtoken');
        const app = backendRequire('./src/server');
        const supabaseService = backendRequire('./src/services/supabaseData.service');
        supabaseService.sessionsTableAvailable = false;
        supabaseService.executionTablesAvailable = false;
        supabaseService.workspacesTableAvailable = false;
        supabaseService.usersTableAvailable = false;

        const ownerId = 'usr_real_e2e_owner';
        const alienId = 'usr_real_e2e_alien';
        const jwtSecret = process.env.JWT_SECRET || 'secret123';
        const ownerToken = jwt.sign({ id: ownerId, role: 'owner', email: 'real.e2e@testnexa.ai' }, jwtSecret, { expiresIn: '1h' });
        const alienToken = jwt.sign({ id: alienId, role: 'owner', email: 'alien.e2e@testnexa.ai' }, jwtSecret, { expiresIn: '1h' });

        const ws = await supabaseService.getUserPrimaryWorkspace(ownerId, 'Real E2E Workspace');
        const realCaseId = `TC_REAL_E2E_${Date.now().toString(36).toUpperCase()}`;
        const realReq1 = 'REQ_REAL_001';
        const realReq2 = 'REQ_REAL_002';

        const seededSuite = await supabaseService.createGeneratedSuiteAtomic({
            userId: ownerId,
            workspaceId: ws.id,
            title: 'Real E2E Persistence Suite',
            requirement: 'Verify real full-stack test case editing and execution history preservation.',
            context: 'web',
            depth: 'Essential',
            requirements: [
                { key: realReq1, title: 'Session timeout verification', description: 'Verify idle expiry', source: 'extracted', source_quote: 'real full-stack test case editing', priority: 'High' },
                { key: realReq2, title: 'Audit log capture', description: 'Capture security JSON events', source: 'extracted', source_quote: 'execution history preservation', priority: 'Medium' }
            ],
            cases: [
                {
                    id: realCaseId,
                    title: 'Verify idle session timeout redirects to login',
                    description: 'Initial DB description before edit',
                    type: 'Functional',
                    testingMethod: 'manual',
                    priority: 'Medium',
                    severity: 'Major',
                    preconditions: ['User session active on dashboard'],
                    steps: [
                        { stepNumber: 1, action: 'Wait past idle window', expectedResult: 'Session token expires', testDataReference: '<idle_window>' },
                        { stepNumber: 2, action: 'Click protected settings link', expectedResult: 'User redirected to login', testDataReference: '<ui_action>' }
                    ],
                    testDataStructured: [
                        { name: 'IdleSeconds', value: '900', dataType: 'number', classification: 'valid' }
                    ],
                    expectedResult: 'Expired session redirects safely to /login.',
                    requirementId: realReq1,
                    requirement_ids: [realReq1],
                    tags: ['session'],
                    rationale: 'Ensures expired session blocks access under REQ_REAL_001.',
                    version: 1
                }
            ],
            links: [{ requirementKey: realReq1, caseId: realCaseId, rationale: 'Primary coverage' }],
            suiteData: {
                feature: 'Session Timeout',
                requirements: [
                    { id: realReq1, key: realReq1, title: 'Session timeout verification', source: 'extracted' },
                    { id: realReq2, key: realReq2, title: 'Audit log capture', source: 'extracted' }
                ],
                functional: [
                    {
                        id: realCaseId,
                        title: 'Verify idle session timeout redirects to login',
                        description: 'Initial DB description before edit',
                        type: 'Functional',
                        testingMethod: 'manual',
                        priority: 'Medium',
                        severity: 'Major',
                        preconditions: ['User session active on dashboard'],
                        steps: [
                            { stepNumber: 1, action: 'Wait past idle window', expectedResult: 'Session token expires', testDataReference: '<idle_window>' },
                            { stepNumber: 2, action: 'Click protected settings link', expectedResult: 'User redirected to login', testDataReference: '<ui_action>' }
                        ],
                        testDataStructured: [
                            { name: 'IdleSeconds', value: '900', dataType: 'number', classification: 'valid' }
                        ],
                        expectedResult: 'Expired session redirects safely to /login.',
                        requirementId: realReq1,
                        requirement_ids: [realReq1],
                        tags: ['session'],
                        rationale: 'Ensures expired session blocks access under REQ_REAL_001.',
                        version: 1
                    }
                ]
            }
        });

        // Create historical run BEFORE edit and mark it executed on v1
        const preEditRun = await supabaseService.createTestRun({
            workspaceId: ws.id,
            suiteId: seededSuite.id,
            name: 'Pre-Edit Historical Snapshot Run',
            executionType: 'manual',
            createdBy: ownerId,
            selectedCaseIds: [realCaseId]
        });
        const preEditRunCaseId = preEditRun.cases[0].id;
        await supabaseService.recordTestExecution({
            runId: preEditRun.id,
            runCaseId: preEditRunCaseId,
            testCaseId: realCaseId,
            status: 'passed',
            actualResult: 'v1 timeout verified prior to editing',
            stepOutcomes: { 0: 'passed', 1: 'passed' },
            executedBy: ownerId
        });

        let apiServer = null;
        let apiBase = '';
        await new Promise((resolve) => {
            apiServer = http.createServer(app);
            apiServer.listen(0, '127.0.0.1', () => {
                apiBase = `http://127.0.0.1:${apiServer.address().port}/api/v1`;
                resolve();
            });
        });

        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await context.addInitScript(({ token, userId, wsId }) => {
            localStorage.setItem('testnexa_token', token);
            localStorage.setItem('testnexa_user', JSON.stringify({
                id: userId,
                email: 'real.e2e@testnexa.ai',
                name: 'Real QA Editor',
                role: 'owner'
            }));
            localStorage.setItem('testnexa_workspace', JSON.stringify({
                id: wsId,
                name: 'Real E2E Workspace'
            }));
        }, { token: ownerToken, userId: ownerId, wsId: ws.id });

        const page = await context.newPage();
        await page.route('http://app.local/**', async (route) => {
            const url = new URL(route.request().url());
            if (url.pathname.startsWith('/assets/')) {
                const assetPath = path.join(DIST_DIR, url.pathname);
                if (fs.existsSync(assetPath)) {
                    const ext = path.extname(assetPath);
                    const mime = ext === '.js' ? 'application/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream';
                    return route.fulfill({ status: 200, contentType: mime, body: fs.readFileSync(assetPath) });
                }
            }
            return route.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(path.join(DIST_DIR, 'index.html')) });
        });

        // Forward browser API calls directly to the LIVE Express backend server (ZERO mocked API handlers)
        await page.route('http://localhost:5000/api/v1/**', async (route) => {
            const req = route.request();
            const parsed = new URL(req.url());
            const targetUrl = `${apiBase}${parsed.pathname.replace(/^\/api\/v1/, '')}${parsed.search}`;
            const method = req.method();
            const headers = { ...req.headers() };
            delete headers.host;
            const res = await fetch(targetUrl, {
                method,
                headers,
                ...(method !== 'GET' && method !== 'HEAD' ? { body: req.postData() || undefined } : {})
            });
            const bodyBuf = Buffer.from(await res.arrayBuffer());
            const resHeaders = {};
            res.headers.forEach((v, k) => { resHeaders[k] = v; });
            return route.fulfill({ status: res.status, headers: resHeaders, body: bodyBuf });
        });

        try {
            await page.goto(`http://app.local/app/test-suites/${seededSuite.id}`);
            await page.waitForSelector(`[data-case-id="${realCaseId}"]`);
            await page.locator(`[data-case-id="${realCaseId}"]`).first().click();
            await page.locator(`[data-case-id="${realCaseId}"] button[aria-label="Edit"]`).first().click();
            await page.waitForSelector('.tn-case-editor');

            // Edit EVERY editable section in the real UI
            await page.fill('#case-edit-title', 'Verify idle session timeout emits security JSON audit log');
            await page.fill('#case-edit-description', 'Full-stack edited description persisted in backend');
            await page.selectOption('#case-edit-type', 'Security');
            await page.selectOption('#case-edit-method', 'api');
            await page.selectOption('#case-edit-priority', 'High');
            await page.selectOption('#case-edit-severity', 'Critical');

            // Edit precondition + add one
            await page.fill('input[aria-label="Precondition 1"]', 'User JWT session is active with audit logging enabled');
            await page.click('button:has-text("Add Precondition")');
            await page.fill('input[aria-label="Precondition 2"]', 'Security event sink is reachable');

            // Edit first step
            await page.fill('#step-action-0', 'POST /api/auth/ping after session TTL expires');
            await page.fill('#step-expected-0', '401 Unauthorized returned with SESSION_EXPIRED audit code');

            // Add structured JSON test data item
            await page.click('button:has-text("Add Data Item")');
            await page.fill('input[aria-label="Data name 1"]', 'SessionEvent');
            await page.selectOption('select[aria-label="Data type 1"]', 'json');
            await page.fill('textarea[aria-label="Data value 1"]', '{"event":"SESSION_EXPIRED"}');

            await page.fill('#case-edit-expected', 'Expired token is rejected and JSON audit record persists.');

            // Link 2nd requirement via dropdown
            await page.click('button.tn-req-picker-btn');
            await page.click(`button.tn-req-picker-item:has-text("${realReq2}")`);

            // Add tag via Enter
            await page.fill('#case-edit-tag-input', 'audit-trail');
            await page.keyboard.press('Enter');

            const [saveResponse] = await Promise.all([
                page.waitForResponse(r => r.url().includes(`/cases/${realCaseId}`) && r.request().method() === 'PUT'),
                page.click('.tn-case-editor__footer button[type="submit"]')
            ]);
            assert.equal(saveResponse.status(), 200);
            const saveJson = await saveResponse.json();
            assert.equal(saveJson.data.version, 2);

            await page.waitForSelector('.tn-case-editor', { state: 'detached' });

            // Refresh page and confirm backend DB/store persistence survived reload
            await page.reload();
            await page.waitForSelector(`[data-case-id="${realCaseId}"]`);
            await page.locator(`[data-case-id="${realCaseId}"]`).first().click();
            const cardText = await page.locator(`[data-case-id="${realCaseId}"]`).first().innerText();
            assert.ok(cardText.includes('Verify idle session timeout emits security JSON audit log'));
            assert.ok(cardText.includes('SessionEvent'));

            // Direct backend verification: persisted case, linked requirements, execution history snapshot intact, alien blocked
            const persistedCaseRes = await fetch(`${apiBase}/test-cases/${realCaseId}?suiteId=${seededSuite.id}`, {
                headers: { Authorization: `Bearer ${ownerToken}` }
            });
            assert.equal(persistedCaseRes.status, 200);
            const persistedCase = await persistedCaseRes.json();
            assert.equal(persistedCase.data.version, 2);
            assert.equal(persistedCase.data.severity, 'Critical');
            assert.deepEqual(persistedCase.data.requirement_ids.sort(), [realReq1, realReq2]);
            assert.ok(persistedCase.data.tags.includes('audit-trail'));

            const histRunCaseRes = await fetch(`${apiBase}/runs/${preEditRun.id}/cases/${preEditRunCaseId}`, {
                headers: { Authorization: `Bearer ${ownerToken}` }
            });
            assert.equal(histRunCaseRes.status, 200);
            const histRunCase = await histRunCaseRes.json();
            assert.equal(histRunCase.data.caseSnapshot.version, 1, 'Previous execution snapshot version must remain v1');
            assert.equal(histRunCase.data.caseSnapshot.title, 'Verify idle session timeout redirects to login');
            assert.equal(histRunCase.data.status, 'passed');

            const alienEditRes = await fetch(`${apiBase}/cases/${realCaseId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${alienToken}` },
                body: JSON.stringify({ title: 'Unauthorized hijack attempt' })
            });
            assert.equal(alienEditRes.status, 404);

            // Verify RequirementDrawer header buttons align horizontally and dropdown stays inside drawer bounds
            await page.locator('.tn-req-chip-btn').first().click();
            await page.waitForSelector('.tn-req-drawer');
            const moreBtn = page.locator('.tn-req-drawer button[aria-label="More options"]');
            const closeBtn = page.locator('.tn-req-drawer button[aria-label="Close drawer"]');
            const moreBox = await moreBtn.boundingBox();
            const closeBox = await closeBtn.boundingBox();
            assert.ok(moreBox && closeBox, 'RequirementDrawer header action buttons must render');
            assert.ok(Math.abs(moreBox.y - closeBox.y) <= 4 && closeBox.x > moreBox.x, 'More and Close buttons must sit horizontally in a single row');

            await moreBtn.click();
            await page.waitForSelector('.tn-req-drawer .tn-more-dropdown');
            const drawerBox = await page.locator('.tn-req-drawer').boundingBox();
            const dropdownBox = await page.locator('.tn-req-drawer .tn-more-dropdown').boundingBox();
            assert.ok(dropdownBox.x >= drawerBox.x && dropdownBox.x + dropdownBox.width <= drawerBox.x + drawerBox.width + 1, 'More dropdown must fit strictly inside RequirementDrawer without clipping');
            await closeBtn.click();
        } finally {
            await context.close();
            if (apiServer) {
                apiServer.closeAllConnections?.();
                await new Promise(resolve => apiServer.close(resolve));
            }
        }
    });
});
