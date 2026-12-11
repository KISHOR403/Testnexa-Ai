import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const DEPTH_CONFIG_PAYLOAD = {
    success: true,
    data: {
        tiers: [
            {
                id: 'Essential',
                key: 'essential',
                detailLevel: 'basic',
                label: 'Essential',
                description: 'Core happy-path and critical validation scenarios',
                minCases: 6,
                maxCases: 8,
                targetCases: 7,
                estimatedCases: 7,
                estCountLabel: '~6–8 tests',
                estTimeLabel: '~15s run',
                defaultCategories: ['functional', 'negative'],
                isRecommended: false
            },
            {
                id: 'Standard',
                key: 'standard',
                detailLevel: 'medium',
                label: 'Standard',
                description: 'Functional, negative, and edge case coverage',
                minCases: 18,
                maxCases: 24,
                targetCases: 21,
                estimatedCases: 21,
                estCountLabel: '~18–24 tests',
                estTimeLabel: '~45s run',
                defaultCategories: ['functional', 'negative', 'edge'],
                isRecommended: true
            },
            {
                id: 'Comprehensive',
                key: 'comprehensive',
                detailLevel: 'detailed',
                label: 'Comprehensive',
                description: 'Deep functional, edge, security vectors, and boundary stress',
                minCases: 40,
                maxCases: 55,
                targetCases: 45,
                estimatedCases: 45,
                estCountLabel: '~40–55 tests',
                estTimeLabel: '~2m run',
                defaultCategories: ['functional', 'negative', 'edge', 'non_functional', 'security', 'api'],
                isRecommended: false
            }
        ],
        canonicalTypes: ['functional', 'negative', 'edge', 'non_functional', 'security', 'api']
    }
};

function makeSuiteFixture(initialApproval = 'pending') {
    const reqs = [
        {
            id: 'REQ_REG_001',
            key: 'REQ_REG_001',
            title: 'Email and password validation',
            description: 'System validates email format and password complexity.',
            source: 'extracted',
            source_quote: 'validates email format and password complexity',
            priority: 'High'
        },
        {
            id: 'REQ_REG_002',
            key: 'REQ_REG_002',
            title: 'Verification link expires after 24h',
            description: 'Verification link is valid for 24 hours.',
            source: 'extracted',
            source_quote: 'Verification link valid for 24h',
            priority: 'High',
            isAcceptanceCriterion: true
        }
    ];

    const cases = [
        {
            id: 'TC_FUNC_001',
            title: 'Register user with valid credentials and verify redirect',
            type: 'Functional',
            canonicalType: 'functional',
            priority: 'High',
            severity: 'Major',
            approval_status: initialApproval,
            version: 1,
            requirementId: 'REQ_REG_001',
            requirement_ids: ['REQ_REG_001'],
            rationale: 'Verifies primary happy-path registration and onboarding redirect.',
            steps: [{ action: 'Enter email and password', data: '<unique_test_user_email>', expected: 'Verification email triggered' }],
            expectedResult: 'Account created as pending verification.'
        },
        {
            id: 'TC_NEG_001',
            title: 'Reject duplicate email registration',
            type: 'Negative',
            canonicalType: 'negative',
            priority: 'High',
            severity: 'Critical',
            approval_status: initialApproval,
            version: 1,
            requirementId: 'REQ_REG_001',
            requirement_ids: ['REQ_REG_001'],
            rationale: 'Prevents duplicate accounts and confusing auth state.',
            steps: [{ action: 'Submit already registered email', data: '<existing_user_email>', expected: 'Friendly duplicate error shown' }],
            expectedResult: 'Duplicate email rejected.'
        },
        {
            id: 'TC_EDGE_001',
            title: 'Reject expired 24-hour verification token',
            type: 'Edge Case',
            canonicalType: 'edge',
            priority: 'Medium',
            severity: 'Major',
            approval_status: initialApproval,
            version: 1,
            requirementId: 'REQ_REG_002',
            requirement_ids: ['REQ_REG_002'],
            rationale: 'Confirms 24h token TTL boundary enforcement.',
            steps: [{ action: 'Open expired verification link', data: '<expired_verification_token>', expected: 'Link rejected with resend option' }],
            expectedResult: 'Expired link rejected.'
        },
        {
            id: 'TC_NF_001',
            title: 'Registration response threshold check',
            type: 'Non-Functional',
            canonicalType: 'non_functional',
            priority: 'Medium',
            severity: 'Minor',
            approval_status: initialApproval,
            version: 1,
            requirementId: 'REQ_REG_001',
            requirement_ids: ['REQ_REG_001'],
            assumptionIds: ['ASM_001'],
            rationale: 'Catches response degradation breaking REQ_REG_001 registration availability.',
            steps: [{ action: 'Measure registration POST latency', data: '<valid_email>', expected: 'Registration completes without timeout.' }],
            expectedResult: 'Registration completes without timeout.'
        },
        {
            id: 'TC_API_001',
            title: 'POST /auth/register returns 409 on existing email',
            type: 'API',
            canonicalType: 'api',
            priority: 'Low',
            severity: 'Minor',
            approval_status: 'rejected',
            rejected_reason: 'Covered by functional negative scenario',
            version: 1,
            requirementId: 'REQ_REG_002',
            requirement_ids: ['REQ_REG_002'],
            rationale: 'Validates HTTP API contract status and JSON error code.',
            steps: [{ action: 'POST duplicate payload to /auth/register', data: '<existing_user_email>', expected: 'HTTP 409 JSON error' }],
            expectedResult: 'HTTP 409 returned.'
        }
    ];

    return { reqs, cases };
}

function buildReviewPayload(suiteId, reqs, cases, uncovered = []) {
    const approved = cases.filter(c => c.approval_status === 'approved').length;
    const rejected = cases.filter(c => c.approval_status === 'rejected').length;
    const pending = cases.length - approved - rejected;
    const groupedByRequirement = reqs.map(r => {
        const matched = cases.filter(c => (c.requirement_ids || [c.requirementId]).includes(r.key));
        return {
            requirement: r,
            linkedCount: matched.length,
            approvedCount: matched.filter(c => c.approval_status === 'approved').length,
            cases: matched
        };
    });
    const metrics = {
        total: cases.length,
        totalCount: cases.length,
        pending,
        pendingCount: pending,
        approved,
        approvedCount: approved,
        rejected,
        rejectedCount: rejected,
        linked: reqs.length - uncovered.length,
        linkedCount: reqs.length - uncovered.length,
        linkedRequirements: reqs.length - uncovered.length,
        uncovered: uncovered.length,
        uncoveredCount: uncovered.length,
        linkedPct: reqs.length > 0 ? Math.round(((reqs.length - uncovered.length) / reqs.length) * 100) : 0,
        verifiedPct: 0,
        highPriority: cases.filter(c => String(c.priority).toLowerCase() === 'high').length,
        byPriority: {
            high: cases.filter(c => String(c.priority).toLowerCase() === 'high').length,
            medium: cases.filter(c => String(c.priority).toLowerCase() === 'medium').length,
            low: cases.filter(c => String(c.priority).toLowerCase() === 'low').length,
            unset: 0
        }
    };

    return {
        success: true,
        data: {
            suite: {
                id: suiteId,
                title: 'User Registration Flow',
                status: approved === cases.length ? 'Approved' : 'Pending review',
                context: 'web',
                depth: 'Standard',
                suiteSlug: 'REG',
                createdAt: '2026-12-11T12:00:00Z',
                updatedAt: '2026-12-11T12:00:00Z',
                assumptions: [
                    { id: 'ASM_001', text: 'Registration endpoint must handle sustained concurrent submissions cleanly.', reason: 'Threshold not explicitly specified in input.' }
                ]
            },
            cases,
            requirements: reqs,
            groupedByRequirement,
            unlinkedCases: [],
            coverageReport: {
                totalRequirements: reqs.length,
                linkedRequirements: reqs.length - uncovered.length,
                uncoveredCount: uncovered.length,
                linkedPct: metrics.linkedPct,
                uncovered
            },
            metrics
        }
    };
}

async function runAccessibilityAndLayoutChecks(page, viewportWidth) {
    return page.evaluate((vw) => {
        const issues = [];

        // 1. Horizontal overflow check (no horizontal page scrollbar)
        if (document.documentElement.scrollWidth > window.innerWidth + 2) {
            issues.push(`Horizontal overflow at ${vw}px: scrollWidth=${document.documentElement.scrollWidth} innerWidth=${window.innerWidth}`);
        }

        // 2. Duplicate IDs (WCAG 4.1.1 serious check)
        const idCounts = new Map();
        document.querySelectorAll('[id]').forEach(el => {
            const id = el.getAttribute('id');
            idCounts.set(id, (idCounts.get(id) || 0) + 1);
        });
        for (const [id, count] of idCounts.entries()) {
            if (count > 1) issues.push(`Duplicate DOM id "${id}" (${count}x)`);
        }

        // 3. Heading & title clipping check under sticky header
        const h1 = document.querySelector('h1.app-workspace-header__title, h1.tsd-title');
        const topHeader = document.querySelector('.app-header');
        if (h1 && topHeader) {
            const h1Rect = h1.getBoundingClientRect();
            const hdrRect = topHeader.getBoundingClientRect();
            if (h1Rect.height > 0 && h1Rect.top < hdrRect.bottom - 2) {
                issues.push(`Page h1 clipped behind header at ${vw}px: h1.top=${h1Rect.top} < header.bottom=${hdrRect.bottom}`);
            }
        }

        // 4. Button & interactive name check (WCAG 4.1.2 serious check)
        document.querySelectorAll('button, a[href], input:not([type="hidden"]), textarea').forEach(el => {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return;
            const label = (
                el.getAttribute('aria-label') ||
                el.getAttribute('aria-labelledby') ||
                el.getAttribute('title') ||
                el.textContent ||
                ''
            ).trim();
            if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.id) {
                const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                if (lbl && lbl.textContent.trim()) return;
            }
            if (!label && !el.closest('label')) {
                issues.push(`Interactive <${el.tagName.toLowerCase()}> missing accessible name (class="${el.className}")`);
            }
        });

        // 5. Forbidden strings guard ("Draft", "Saved 1m ago", "Save draft", "Save & finalize", "History", "Unreviewed")
        const bodyText = document.body.innerText || '';
        const forbiddenStrings = ['Saved 1m ago', 'Save draft', 'Save & finalize', 'Unreviewed'];
        forbiddenStrings.forEach(s => {
            if (bodyText.includes(s)) {
                issues.push(`Forbidden UI string found: "${s}"`);
            }
        });
        // Check sidebar specifically for standalone Draft badge or History nav link
        const sidebarText = document.querySelector('.app-sidebar')?.innerText || '';
        if (/\bHistory\b/i.test(sidebarText)) {
            issues.push('Forbidden sidebar link "History" found');
        }
        const draftTags = document.querySelectorAll('.app-workspace-status-tag.draft');
        if (draftTags.length > 0) {
            issues.push('Forbidden .draft header badge rendered');
        }

        // 6. Strict Black-and-White Color Guard (no green/blue/amber/red/yellow/cyan inside workspace/review)
        const mainArea = document.querySelector('.app-workspace-container, .test-suite-detail-page');
        if (mainArea) {
            const nodes = [mainArea, ...mainArea.querySelectorAll('*')].slice(0, 400);
            for (const node of nodes) {
                const cs = window.getComputedStyle(node);
                if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                for (const prop of [cs.color, cs.backgroundColor, cs.borderTopColor]) {
                    const m = prop && prop.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
                    if (!m) continue;
                    const r = Number(m[1]);
                    const g = Number(m[2]);
                    const b = Number(m[3]);
                    // Non-monochrome if RGB channels diverge meaningfully (> 14)
                    const spread = Math.max(r, g, b) - Math.min(r, g, b);
                    if (spread > 14) {
                        issues.push(`Non-monochrome color detected on <${node.tagName.toLowerCase()} class="${node.className}">: ${prop}`);
                        break;
                    }
                }
            }
        }

        // 7. Single floating chat button invariant
        const fabs = document.querySelectorAll('.tn-copilot-floating-trigger');
        if (fabs.length > 1) {
            issues.push(`Expected 1 floating chat button, found ${fabs.length}`);
        }

        return issues;
    }, viewportWidth);
}

describe('STEP 4: Wizard 4-Step Flow, Shared <CaseReview>, Zero-Storage & Multi-Viewport E2E', () => {
    let browser;

    before(async () => {
        assert.ok(fs.existsSync(DIST_DIR), 'dist/ must exist before running E2E tests (run npm run build)');
        browser = await chromium.launch({ headless: true });
    });

    after(async () => {
        if (browser) await browser.close();
    });

    async function createHarness({
        generateMode = 'success',
        inferredIncludedCheck = null,
        writeRequestsLog = []
    } = {}) {
        const context = await browser.newContext();
        await context.addInitScript(() => {
            localStorage.setItem('testnexa_token', 'e2e_jwt_token');
            localStorage.setItem('testnexa_user', JSON.stringify({
                id: 'usr_e2e_1',
                email: 'qa.e2e@testnexa.ai',
                name: 'QA Reviewer',
                role: 'owner'
            }));
            localStorage.setItem('testnexa_workspace', JSON.stringify({
                id: 'ws_e2e_1',
                name: 'Workspace'
            }));
        });

        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));
        const suiteId = 'suite-e2e-reg-001';
        const state = makeSuiteFixture('pending');
        let bulkApprovedIds = [];

        await page.route('**/*', async (route) => {
            const req = route.request();
            const method = req.method().toUpperCase();
            const url = new URL(req.url());
            const pathname = url.pathname;

            if (pathname.startsWith('/api/')) {
                if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
                    writeRequestsLog.push({ method, pathname, body: req.postData() || null });
                }

                if (pathname.endsWith('/config/depth')) {
                    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DEPTH_CONFIG_PAYLOAD) });
                }

                if (pathname.endsWith('/sessions') || pathname.endsWith('/test-suites')) {
                    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
                }

                if (pathname.endsWith('/ai/analyze') || pathname.endsWith('/generate/analyze')) {
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify({
                            success: true,
                            data: {
                                feature: 'User Registration Flow',
                                suiteSlug: 'REG',
                                extractedRequirements: state.reqs,
                                inferredProposals: [
                                    {
                                        id: 'INF_001',
                                        key: 'REQ_REG_INF_001',
                                        title: 'GDPR marketing consent checkbox',
                                        description: 'Track opt-in GDPR marketing consent.',
                                        source: 'inferred',
                                        sourceQuote: ''
                                    }
                                ],
                                questions: ['Should verification emails resend automatically on expiry?'],
                                ambiguities: ['Should verification emails resend automatically on expiry?'],
                                assumptions: ['SendGrid SMTP handles outbound verification mail.'],
                                missingInformation: ['SendGrid SMTP handles outbound verification mail.'],
                                ambiguityAnalysis: { level: 'Low' },
                                scopeSummary: { depthTier: 'Standard', estCountLabel: '~18–24 tests', estTimeLabel: '~45s run' }
                            }
                        })
                    });
                }

                if (pathname.endsWith('/ai/generate-suite') || pathname.endsWith('/generate')) {
                    const parsedBody = JSON.parse(req.postData() || '{}');
                    if (inferredIncludedCheck) inferredIncludedCheck(parsedBody);

                    if (generateMode === 'error') {
                        return route.fulfill({
                            status: 500,
                            contentType: 'application/json',
                            body: JSON.stringify({ success: false, message: 'Simulated upstream AI failure' })
                        });
                    }

                    if (generateMode === 'hang') {
                        // Delay cleanly so Cancel button can abort
                        await new Promise(r => setTimeout(r, 8000));
                        return route.fulfill({
                            status: 499,
                            contentType: 'application/json',
                            body: JSON.stringify({ success: false, message: 'Aborted' })
                        });
                    }

                    const payload = {
                        success: true,
                        suiteId,
                        sessionId: suiteId,
                        testSuiteId: suiteId,
                        data: {
                            suiteId,
                            sessionId: suiteId,
                            feature: 'User Registration Flow',
                            testSuiteName: 'User Registration Flow',
                            suiteSlug: 'REG',
                            requirements: state.reqs,
                            functional: state.cases.filter(c => c.canonicalType === 'functional'),
                            negative: state.cases.filter(c => c.canonicalType === 'negative'),
                            edge: state.cases.filter(c => c.canonicalType === 'edge'),
                            nonFunctional: state.cases.filter(c => c.canonicalType === 'non_functional'),
                            apiChecklist: state.cases.filter(c => c.canonicalType === 'api'),
                            security: [],
                            summary: { total: state.cases.length }
                        }
                    };

                    const events = [
                        { event: 'stage', data: { stage: 'analyzing', timestamp: new Date().toISOString(), counts: { requirements: 2 } } },
                        { event: 'stage', data: { stage: 'scenarios', timestamp: new Date().toISOString(), counts: { target: 5 } } },
                        { event: 'stage', data: { stage: 'edge_cases', timestamp: new Date().toISOString(), counts: { rawGenerated: 5 } } },
                        { event: 'stage', data: { stage: 'mapping', timestamp: new Date().toISOString(), counts: { linked: 2, uncovered: 0 } } },
                        { event: 'stage', data: { stage: 'repair', timestamp: new Date().toISOString(), counts: { added: 0 } } },
                        { event: 'stage', data: { stage: 'saving', timestamp: new Date().toISOString(), counts: { cases: 5 } } },
                        { event: 'done', data: { stage: 'done', timestamp: new Date().toISOString(), ...payload } }
                    ];
                    const sseBody = events.map(e => `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`).join('');
                    return route.fulfill({
                        status: 200,
                        headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
                        body: sseBody
                    });
                }

                if (pathname.endsWith(`/suites/${suiteId}/review`) || pathname.endsWith(`/test-suites/${suiteId}/review`)) {
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify(buildReviewPayload(suiteId, state.reqs, state.cases))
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
                                title: 'User Registration Flow',
                                status: 'active',
                                context: 'web',
                                depth: 'Standard',
                                createdAt: '2026-12-11T12:00:00Z',
                                updatedAt: '2026-12-11T12:00:00Z',
                                accessRole: 'owner',
                                suiteData: {
                                    id: suiteId,
                                    testSuiteName: 'User Registration Flow',
                                    feature: 'User Registration Flow',
                                    testCases: state.cases,
                                    requirements: state.reqs
                                }
                            }
                        })
                    });
                }

                const approveMatch = pathname.match(/\/cases\/([^/]+)\/approval$/);
                if (approveMatch && method === 'PATCH') {
                    const caseId = decodeURIComponent(approveMatch[1]);
                    const body = JSON.parse(req.postData() || '{}');
                    const tc = state.cases.find(c => c.id === caseId);
                    if (tc) {
                        if (body.action === 'approve') tc.approval_status = 'approved';
                        else if (body.action === 'reject') { tc.approval_status = 'rejected'; tc.rejected_reason = body.reason; }
                        else if (body.action === 'reset') tc.approval_status = 'pending';
                    }
                    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: tc }) });
                }

                if (pathname.endsWith(`/suites/${suiteId}/approve-remaining`) && method === 'POST') {
                    const body = JSON.parse(req.postData() || '{}');
                    bulkApprovedIds = body.caseIds || [];
                    state.cases.forEach(c => {
                        if (bulkApprovedIds.includes(c.id)) c.approval_status = 'approved';
                    });
                    return route.fulfill({
                        status: 200,
                        contentType: 'application/json',
                        body: JSON.stringify({ success: true, approvedCount: bulkApprovedIds.length })
                    });
                }

                if (pathname.endsWith('/approvals/undo') && method === 'POST') {
                    const body = JSON.parse(req.postData() || '{}');
                    const undoIds = body.caseIds || bulkApprovedIds;
                    state.cases.forEach(c => {
                        if (undoIds.includes(c.id)) c.approval_status = 'pending';
                    });
                    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
                }

                return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
            }

            if (pathname.startsWith('/assets/')) {
                const assetPath = path.join(DIST_DIR, pathname);
                if (fs.existsSync(assetPath)) {
                    const ct = assetPath.endsWith('.js') ? 'application/javascript' : assetPath.endsWith('.css') ? 'text/css' : 'application/octet-stream';
                    return route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(assetPath) });
                }
            }

            return route.fulfill({
                status: 200,
                contentType: 'text/html; charset=utf-8',
                body: fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8')
            });
        });

        return { context, page, suiteId, pageErrors };
    }

    it('1. Zero write requests or browser storage before generation succeeds; inferred excluded unless toggled on; auto-advances to Review; identical counts with Suite Detail', async () => {
        const writeLog = [];
        let capturedGeneratePayload = null;
        const { context, page, suiteId, pageErrors } = await createHarness({
            generateMode: 'success',
            writeRequestsLog: writeLog,
            inferredIncludedCheck: (body) => { capturedGeneratePayload = body; }
        });

        try {
            await page.setViewportSize({ width: 1440, height: 900 });
            await page.goto('http://app.local/app/workspace');
            await page.waitForSelector('h1.app-workspace-header__title');

            // Verify notice & absence of forbidden Draft/Save draft strings
            const notice = await page.locator('.app-workspace-notice-text').textContent();
            assert.ok(notice.includes('Nothing is stored until you generate.'));
            const stage1Issues = await runAccessibilityAndLayoutChecks(page, 1440);
            assert.deepEqual(stage1Issues, [], `Stage 1 issues: ${stage1Issues.join('; ')}`);

            // Fill title and requirement
            await page.fill('#req-title', 'User Registration Flow');
            await page.fill('#req-desc', 'New users can register with an email address and password. System validates email format and password complexity.');

            // Verify zero wizard keys in localStorage / sessionStorage / indexedDB
            const storageDump = await page.evaluate(async () => {
                const lsKeys = Object.keys(localStorage).filter(k => /draft|history|workspace_spec/i.test(k));
                const ssKeys = Object.keys(sessionStorage).filter(k => /draft|history|workspace_spec/i.test(k));
                const idbNames = typeof indexedDB?.databases === 'function' ? (await indexedDB.databases()).map(d => d.name) : [];
                return { lsKeys, ssKeys, idbNames };
            });
            assert.deepEqual(storageDump.lsKeys, []);
            assert.deepEqual(storageDump.ssKeys, []);
            assert.deepEqual(storageDump.idbNames, []);

            // Only Analyze is called — verify no generate/session persistence happened yet
            await page.click('#workspace-analyze-btn');
            await page.waitForSelector('.app-workspace-analysis-panel');

            const nonAnalyzeWrites = writeLog.filter(w => !w.pathname.endsWith('/analyze'));
            assert.equal(nonAnalyzeWrites.length, 0, 'No suite persistence request allowed before Proceed/Generate');

            // Verify Inferred item renders "not in your text" and is OFF by default
            const inferredSwitch = page.locator('input[role="switch"]');
            assert.equal(await inferredSwitch.isChecked(), false);
            const analysisText = await page.locator('.app-workspace-analysis-panel').innerText();
            assert.ok(analysisText.includes('not in your text'));
            assert.ok(analysisText.includes('~18–24 tests'), 'Analyze depth estimate must match ~18-24 tests');

            const stage2Issues = await runAccessibilityAndLayoutChecks(page, 1440);
            assert.deepEqual(stage2Issues, [], `Stage 2 issues: ${stage2Issues.join('; ')}`);

            // Proceed without toggling inferred -> acceptedInferredIds must be []
            await page.click('button:has-text("Proceed to generate suite")');

            // Auto-advances to Review and moves focus to Review heading
            await page.waitForSelector('.tn-case-review');
            const focusedClass = await page.evaluate(() => document.activeElement?.className || '');
            assert.ok(focusedClass.includes('tn-cr-heading'), 'Focus must move to Review heading on completion');

            assert.ok(capturedGeneratePayload, 'Generate endpoint was called');
            assert.deepEqual(capturedGeneratePayload.acceptedInferredIds, [], 'Inferred items excluded when toggle is OFF');

            // Verify Review counts & both Non-functional and API cases appear
            const wizardCounts = {
                total: await page.locator('[data-metric="total"] strong').textContent(),
                pending: await page.locator('[data-metric="pending"] strong').textContent(),
                approved: await page.locator('[data-metric="approved"] strong').textContent(),
                rejected: await page.locator('[data-metric="rejected"] strong').textContent()
            };
            assert.deepEqual(wizardCounts, { total: '5', pending: '4', approved: '0', rejected: '1' });

            const reviewText = await page.locator('.tn-case-review').innerText();
            assert.ok(reviewText.includes('Non-functional'), 'Non-functional filter/type must appear');
            assert.ok(reviewText.includes('API'), 'API filter/type must appear');

            // Keyboard compact-row expand ("Space"), verify 6-section hierarchy, side panel ("Enter"), and approval ("A")
            const negCard = page.locator('[data-case-id="TC_NEG_001"]');
            assert.equal(await negCard.getAttribute('data-expanded'), 'false', 'Rows must render compact by default');
            const negRowText = await negCard.locator('.tn-cr-compact-row').innerText();
            assert.ok(negRowText.includes('Manual'), 'Collapsed row must display testing method');
            assert.ok(negRowText.includes('Unexecuted'), 'Collapsed row must display execution outcome');
            await negCard.focus();
            await page.keyboard.press(' ');
            assert.equal(await negCard.getAttribute('data-expanded'), 'true', 'Space must toggle inline expansion');
            const expandedBodyText = await negCard.locator('.tn-cr-card__body').innerText();
            for (const heading of ['1. Test Case Overview', '2. Preconditions', '3. Test Steps', '4. Test Data', '5. Expected Result', '6. Requirement Traceability']) {
                assert.ok(expandedBodyText.includes(heading), `Expanded detail must render "${heading}"`);
            }
            await page.keyboard.press('Enter');
            await page.waitForSelector('.tn-cr-side-panel');
            await page.keyboard.press('Escape');

            // Verify Assumption tag & popover ("Remove this assumption")
            await page.click('[data-case-id="TC_NF_001"] button:has-text("Assumption")');
            await page.waitForSelector('.tn-cr-assumption-popover');
            const asmPopText = await page.locator('.tn-cr-assumption-popover').innerText();
            assert.ok(asmPopText.includes('Remove this assumption'), 'Assumption popover must expose Remove this assumption action');
            await page.click('.tn-cr-assumption-popover button:has-text("Close")');

            await negCard.focus();
            await page.keyboard.press('a');
            await page.waitForTimeout(100);
            const activeCaseAfterA = await page.evaluate(() => document.activeElement?.getAttribute('data-case-id'));
            assert.equal(activeCaseAfterA, 'TC_FUNC_001', 'Approving with A must advance focus to next pending case');

            // Bulk Approve pending (3 left after TC_NEG_001 approved, excluding 1 rejected) & Undo
            await page.click('button:has-text("Approve 3 pending")');
            await page.waitForSelector('[role="dialog"]');
            await page.locator('[role="dialog"] button:has-text("Approve 3 cases")').click();
            await page.waitForSelector('button:has-text("Undo")');
            const afterBulkApproved = await page.locator('[data-metric="approved"] strong').textContent();
            assert.equal(afterBulkApproved.trim(), '4');

            await page.click('button:has-text("Undo")');
            await page.waitForTimeout(100);
            const afterUndoApproved = await page.locator('[data-metric="approved"] strong').textContent();
            assert.equal(afterUndoApproved.trim(), '1');

            // Click "Open suite" -> verify Suite Detail Page renders identical <CaseReview> counts, strip labels, single bulk button & single chat button
            await page.click('button:has-text("Open suite")');
            await page.waitForSelector('.test-suite-detail-page .tn-case-review');
            assert.equal(await page.locator('button:has-text("Approve remaining")').count(), 0, 'Duplicate header Approve remaining button must not exist');
            const stripText = await page.locator('.tsd-stats-strip').textContent();
            assert.ok(stripText.includes('Linked requirements'), 'Strip must include Linked requirements');
            assert.ok(stripText.includes('Linked %'), 'Strip must include Linked %');
            assert.ok(stripText.includes('Verified % (needs test execution, soon)'), 'Strip must include Verified % label');
            assert.ok(stripText.includes('High priority'), 'Strip must include High priority');
            const detailCounts = {
                total: await page.locator('[data-metric="total"] strong').textContent(),
                pending: await page.locator('[data-metric="pending"] strong').textContent(),
                approved: await page.locator('[data-metric="approved"] strong').textContent(),
                rejected: await page.locator('[data-metric="rejected"] strong').textContent()
            };
            assert.deepEqual(detailCounts, { total: '5', pending: '3', approved: '1', rejected: '1' });
            const detailIssues = await runAccessibilityAndLayoutChecks(page, 1440);
            assert.deepEqual(detailIssues, [], `Suite Detail issues: ${detailIssues.join('; ')}`);

            // Direct URL reload of /app/test-suites/:id (no suiteSlug) must also render cleanly with 0 pageerrors
            await page.goto(`http://app.local/app/test-suites/${suiteId}`);
            await page.waitForSelector('.test-suite-detail-page .tn-case-review');
            assert.equal(await page.locator('.tn-error-boundary').count(), 0, 'ErrorBoundary must not render on Suite Detail');
            assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
        } finally {
            await context.close();
        }
    });

    it('2. Failure stays on Generate with preserved input and Retry; Cancel aborts request; toggled inferred IDs are sent', async () => {
        let capturedPayload = null;
        const { context: errCtx, page: errPage } = await createHarness({ generateMode: 'error' });
        try {
            await errPage.setViewportSize({ width: 1280, height: 800 });
            await errPage.goto('http://app.local/app/workspace');
            await errPage.fill('#req-desc', 'User authentication with password complexity and token expiry.');
            await errPage.click('button:has-text("Skip to direct generation")');

            await errPage.waitForSelector('.tn-ai-gen-error-card');
            const errText = await errPage.locator('.tn-ai-gen-error-card').innerText();
            assert.ok(errText.includes('Simulated upstream AI failure'));
            assert.ok(await errPage.locator('.tn-ai-gen-btn-retry').isVisible(), 'Retry button must be visible');

            // Back to specification preserves input text
            await errPage.click('.tn-ai-gen-btn-dismiss');
            const preserved = await errPage.locator('#req-desc').inputValue();
            assert.ok(preserved.includes('password complexity'));
        } finally {
            await errCtx.close();
        }

        // Cancel abort test + Inferred toggle test
        const { context: cancelCtx, page: cancelPage } = await createHarness({
            generateMode: 'hang',
            inferredIncludedCheck: (body) => { capturedPayload = body; }
        });
        try {
            await cancelPage.goto('http://app.local/app/workspace');
            await cancelPage.fill('#req-desc', 'User registration with email validation and 24 hour link.');
            await cancelPage.click('#workspace-analyze-btn');
            await cancelPage.waitForSelector('.app-workspace-analysis-panel');
            await cancelPage.locator('input[role="switch"]').check();
            await cancelPage.click('button:has-text("Proceed to generate suite")');

            await cancelPage.waitForSelector('.tn-ai-gen-btn-cancel');
            await cancelPage.click('.tn-ai-gen-btn-cancel');
            await cancelPage.waitForSelector('#req-desc');
            assert.deepEqual(capturedPayload?.acceptedInferredIds, ['INF_001'], 'Toggled inferred proposal must be sent');
        } finally {
            await cancelCtx.close();
        }
    });

    for (const vp of [320, 390, 768, 1024, 1440, 1920]) {
        it(`3. Responsive layout, zero horizontal overflow, monochrome theme, and DOM accessibility at ${vp}px`, async () => {
            const { context, page } = await createHarness({ generateMode: 'success' });
            try {
                await page.setViewportSize({ width: vp, height: vp <= 430 ? 844 : 900 });
                await page.goto('http://app.local/app/workspace');
                await page.waitForSelector('h1.app-workspace-header__title');
                const r1Issues = await runAccessibilityAndLayoutChecks(page, vp);
                assert.deepEqual(r1Issues, [], `Stage 1 (${vp}px) issues: ${r1Issues.join('; ')}`);

                await page.fill('#req-title', 'Registration Flow');
                await page.fill('#req-desc', 'Users register with email and password, duplicate email rejected.');
                await page.click('#workspace-analyze-btn');
                await page.waitForSelector('.app-workspace-analysis-panel');
                const r2Issues = await runAccessibilityAndLayoutChecks(page, vp);
                assert.deepEqual(r2Issues, [], `Stage 2 (${vp}px) issues: ${r2Issues.join('; ')}`);

                await page.click('button:has-text("Proceed to generate suite")');
                await page.waitForSelector('.tn-case-review');
                const r4Issues = await runAccessibilityAndLayoutChecks(page, vp);
                assert.deepEqual(r4Issues, [], `Stage 4 Review (${vp}px) issues: ${r4Issues.join('; ')}`);

                if (vp === 1440) {
                    // Verify 200% zoom equivalent (720px CSS viewport width) produces zero horizontal overflow
                    await page.setViewportSize({ width: 720, height: 450 });
                    const zoomIssues = await runAccessibilityAndLayoutChecks(page, 720);
                    assert.deepEqual(zoomIssues, [], `200% zoom issues: ${zoomIssues.join('; ')}`);
                }

                if (vp === 390) {
                    const mobileBarVisible = await page.locator('.tn-cr-mobile-bar').isVisible();
                    assert.equal(mobileBarVisible, true, 'Sticky mobile Approve/Reject/Next bar must appear at 390px');
                }
                if (vp <= 1024) {
                    const moreBtnVisible = await page.locator('.tn-cr-actions-more-wrap').first().isVisible();
                    assert.equal(moreBtnVisible, true, 'Collapsed "⋯" action trigger must be visible at <=1024px');
                }
            } finally {
                await context.close();
            }
        });
    }
});
