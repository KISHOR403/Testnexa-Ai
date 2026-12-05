import json
from pathlib import Path
from catalog_part1 import CASES_PART1
from catalog_part2 import CASES_PART2
from generate_test_cases import build as rebuild_test_cases

ALL_CASES = CASES_PART1 + CASES_PART2
RUN_DATE = "2026-12-06"
TESTER = "Senior QA / SDET"

# Explicit observed results per TC ID
EXPLICIT = {
    # AUTH
    "TC-AUTH-001": ("Pass", "", "POST /api/v1/auth/register created User A, User B, and ephemeral User C with HTTP 201 and valid JWT."),
    "TC-AUTH-002": ("Pass", "", "Weak password, invalid email, and <2-char name rejected with HTTP 400."),
    "TC-AUTH-003": ("Pass", "", "Playwright auth.spec.ts verified login redirects to /app/workspace with testnexa_token stored."),
    "TC-AUTH-004": ("Pass", "", "API auth-security.spec.ts verified identical HTTP 401 and generic error message for known vs unknown email."),
    "TC-AUTH-005": ("Pass", "", "API z-rate-limits.spec.ts triggered HTTP 429 RATE_LIMIT_ERROR with Retry-After header after rapid failed logins."),
    "TC-AUTH-006": ("Pass", "", "Playwright auth.spec.ts verified sign-out clears token and redirects to /login."),
    "TC-AUTH-007": ("Pass", "", "API auth-security.spec.ts verified invalid/tampered tokens return HTTP 401."),
    "TC-AUTH-008": ("Pass", "", "API auth-security.spec.ts verified rememberMe=true sets ~30d JWT exp vs ~1d for rememberMe=false."),
    "TC-AUTH-009": ("Blocked", "", "External Google/GitHub OAuth callback round-trip not executed (placeholder OAuth secrets in local .env)."),
    "TC-AUTH-010": ("Blocked", "", "End-to-end reset email delivery not executed (SMTP inbox not wired; API test hit 429 after prior calls)."),
    "TC-AUTH-011": ("Not run", "", "Manual Caps Lock modifier check not executed interactively."),
    "TC-AUTH-012": ("Not run", "", "Show/hide toggle and browser autofill styling not executed interactively."),
    "TC-AUTH-013": ("Pass", "", "Playwright auth.spec.ts verified ?next=https://evil.example falls back safely to /app/workspace."),
    "TC-AUTH-014": ("Not run", "", "Concurrent double-submit UI click test not executed."),
    "TC-AUTH-015": ("Fail", "BUG-018", "Tab from Email focuses 'Forgot password?' link instead of Password input; pressing Enter navigates to /forgot-password."),

    # WS
    "TC-WS-001": ("Pass", "", "API/UI empty validation prevents suite writes without requirement text."),
    "TC-WS-002": ("Fail", "BUG-012", "Workspace UI checks min 15 chars while backend Joi schema enforces min 20 chars (18-char input returned 400)."),
    "TC-WS-003": ("Fail", "BUG-012", "Workspace maxLength=3000 allows 3000 chars, /generate/analyze returns 200, but POST /generate rejects >2000 chars with 400."),
    "TC-WS-004": ("Not run", "", "Clipboard Paste button check not executed."),
    "TC-WS-005": ("Fail", "BUG-013", "WorkspacePage uses FileReader.readAsText() on binary .pdf and .docx, dumping raw %PDF/PK binary bytes into textarea; .csv missing from accept."),
    "TC-WS-006": ("Fail", "BUG-013", "WorkspacePage accepted invalid-upload.exe as text without extension or size validation."),
    "TC-WS-007": ("Fail", "BUG-015", "Clicking Import Jira silently injects hardcoded JIRA-142 sample instead of being hidden or Coming Soon."),
    "TC-WS-008": ("Not run", "", "Quick examples interaction not separately asserted after zero-draft failure."),
    "TC-WS-009": ("Fail", "BUG-028", "Workspace 'Test suite includes' displays 'Validation' and 'Traceability' instead of 'non-functional' and 'api'."),
    "TC-WS-010": ("Pass", "", "POST /api/v1/generate/analyze succeeded with HTTP 200 without creating a suite."),
    "TC-WS-011": ("Pass", "", "POST /api/v1/generate succeeded with Gemini 2.5 Flash for User A (8 cases) and User B (4 cases)."),
    "TC-WS-012": ("Pass", "", "API validation.spec.ts verified concurrent POST /generate with identical Idempotency-Key returns single suiteId."),
    "TC-WS-013": ("Not run", "", "Leave/beforeunload prompt not executed interactively."),
    "TC-WS-014": ("Fail", "BUG-005", "Workspace renders 'Draft', 'Not saved yet', 'Save draft' and persists requirement text in localStorage['testnexa_workspace_draft']."),
    "TC-WS-015": ("Fail", "BUG-030", "Copilot FAB overlaps 'Skip to direct generation ->' at 1280px and 'Save draft' at 320px; bottom bar crowds 320x568."),
    "TC-WS-016": ("Not run", "", "XSS payload inside generated suite via UI not executed."),

    # SUITE
    "TC-SUITE-001": ("Fail", "BUG-009", "Metrics disagree across pages: Suite Detail shows 67% Linked vs Coverage 95% tab vs 4 gaps; Intelligence shows 1 gap; Workspace Recent shows 58%."),
    "TC-SUITE-002": ("Fail", "BUG-034", "API suites list has 0 Draft suites/0-case suites, but TestSuitesListPage dropdown still renders 'Draft (0)'."),
    "TC-SUITE-003": ("Not run", "", "Suites list search & no-results interactive check not executed."),
    "TC-SUITE-004": ("Not run", "", "Suites list multi-column sort interactive check not executed."),
    "TC-SUITE-005": ("Not run", "", "Suites list platform filter URL sync not executed."),
    "TC-SUITE-006": ("Not run", "", "Bulk archive + 8s undo flow not executed."),
    "TC-SUITE-007": ("Not run", "", "Whole-row click & duplicate title disambiguation not executed."),
    "TC-SUITE-008": ("Not run", "", "Network error retry state on suites list not executed."),
    "TC-SUITE-009": ("Pass", "", "Suite detail rendered cleanly in bounded layout on 1440x900 screenshot."),
    "TC-SUITE-010": ("Fail", "BUG-032", "Suite detail Status column clips to 'Not e...' when right-hand case panel is open."),
    "TC-SUITE-011": ("Not run", "", "Execution history section inside Suite Detail not separately asserted."),
    "TC-SUITE-012": ("Not run", "", "Playwright spec export download not executed."),
    "TC-SUITE-013": ("Pass", "", "API isolation-rbac.spec.ts verified User B receives 403/404 on GET/PATCH/DELETE for User A suite."),
    "TC-SUITE-014": ("Pass", "", "Responsive matrix verified zero horizontal overflow on /app/test-suites at 390x844 and 1280x720."),

    # CASE
    "TC-CASE-001": ("Fail", "BUG-022", "TestCasesPage loads cases but marks Pending cases as 'ready' and includes a 'Draft' quick-filter tab."),
    "TC-CASE-002": ("Not run", "", "Create manual test case flow not executed."),
    "TC-CASE-003": ("Pass", "", "Case approval/edit UI flow ran in case-approval.spec.ts."),
    "TC-CASE-004": ("Pass", "", "Regenerate single case preview dialog opened without DB mutation in case-approval.spec.ts."),
    "TC-CASE-005": ("Not run", "", "Apply Replace after Regenerate not executed."),
    "TC-CASE-006": ("Not run", "", "Case version history restore not executed."),
    "TC-CASE-007": ("Blocked", "BUG-007", "API 409 conflict test blocked because PATCH /cases/TC_FUNC_001/approval returned 403 due to cross-tenant ID collision."),
    "TC-CASE-008": ("Pass", "", "Backend unit test suite (test-suite-case-mappings/sanitization) & seeded suite verified credential placeholder sanitization."),
    "TC-CASE-009": ("Not run", "", "Unlink last requirement confirmation not executed."),
    "TC-CASE-010": ("Fail", "BUG-028", "Test type vocabulary differs across Workspace and Settings Preferences."),
    "TC-CASE-011": ("Not run", "", "Keyboard shortcuts modal interaction not executed."),
    "TC-CASE-012": ("Not run", "", "Case editor boundary validation not executed."),
    "TC-CASE-013": ("Not run", "", "XSS in case steps not executed."),

    # APPR
    "TC-APPR-001": ("Fail", "BUG-007", "UI approve flow ran, but API PATCH /api/v1/cases/TC_FUNC_001/approval as suite owner User A failed with 403 PERMISSION_DENIED."),
    "TC-APPR-002": ("Pass", "", "Case approval undo UI check passed in case-approval.spec.ts."),
    "TC-APPR-003": ("Not run", "", "Reject with reason flow not executed."),
    "TC-APPR-004": ("Not run", "", "Approve remaining dialog count verification not executed."),
    "TC-APPR-005": ("Blocked", "BUG-007", "Approval metadata check blocked by BUG-007 (403 on PATCH /cases/:id/approval)."),
    "TC-APPR-006": ("Pass", "", "UI edit/approval reset flow passed in case-approval.spec.ts."),
    "TC-APPR-007": ("Not run", "", "Restore older version approval reset not executed."),
    "TC-APPR-008": ("Not run", "", "Regenerate Replace approval reset not executed."),
    "TC-APPR-009": ("Fail", "BUG-022", "TestCasesPage conflates unapproved Pending cases with 'ready' lifecycle status."),
    "TC-APPR-010": ("Pass", "", "API isolation-rbac.spec.ts verified User B receives 403/404 when attempting to approve User A suite/cases."),
    "TC-APPR-011": ("Not run", "", "Approve remaining at 0 pending not executed."),
    "TC-APPR-012": ("Not run", "", "Reject dialog at 390x844 not executed."),

    # REQ
    "TC-REQ-001": ("Fail", "BUG-010", "GET /api/v1/suites/:id/requirements crashes with 500 ReferenceError: user is not defined."),
    "TC-REQ-002": ("Fail", "BUG-029", "Requirement keys use inconsistent formats: REQ_001 (Traceability), REQ_REG_001 (Detail drawer), REQ-AUTH-001 (Workspace), REQ-323 (Recent)."),
    "TC-REQ-003": ("Pass", "", "Traceability screenshot verified extracted titles ('User Authentication via Email and Password', 'Account Lockout after Failed Attempts')."),
    "TC-REQ-004": ("Pass", "", "Traceability screenshot verified EXTRACTED provenance tags."),
    "TC-REQ-005": ("Not run", "", "RequirementDrawer interactive open not executed."),
    "TC-REQ-006": ("Not run", "", "Link/unlink case to requirement not executed."),
    "TC-REQ-007": ("Not run", "", "Unlink last requirement confirmation not executed."),
    "TC-REQ-008": ("Not run", "", "Create manual requirement validation not executed."),
    "TC-REQ-009": ("Not run", "", "50+ requirements boundary not executed."),
    "TC-REQ-010": ("Fail", "BUG-010", "Cross-user GET /suites/:id/requirements returned 500 ReferenceError instead of 403/404."),
    "TC-REQ-011": ("Not run", "", "XSS in manual requirement not executed."),
    "TC-REQ-012": ("Not run", "", "RequirementDrawer at 390x844 not executed."),

    # TRACE
    "TC-TRACE-001": ("Pass", "", "Traceability renders 'Linked: 67% • Verified: 0%' and 'Unverified' (never bare '100% covered')."),
    "TC-TRACE-002": ("Not run", "", "Table vs Matrix row order comparison not executed."),
    "TC-TRACE-003": ("Not run", "", "Matrix legend inspection not executed."),
    "TC-TRACE-004": ("Not run", "", "Matrix cell tooltip rationale not executed."),
    "TC-TRACE-005": ("Pass", "", "Traceability buckets Verified(0)+Partial(0)+Failing(0)+Unverified(2)+Uncovered(1) = 3 total requirements."),
    "TC-TRACE-006": ("Not run", "", "Coverage gaps filter click not executed."),
    "TC-TRACE-007": ("Not run", "", "Traceability CSV export not executed."),
    "TC-TRACE-008": ("Not run", "", "Traceability JSON export not executed."),
    "TC-TRACE-009": ("Not run", "", "Traceability PDF export not executed."),
    "TC-TRACE-010": ("Not run", "", "Suite selector switch on Traceability not executed."),
    "TC-TRACE-011": ("Pass", "", "API isolation-rbac.spec.ts verified User B gets 403/404 on User A traceability."),
    "TC-TRACE-012": ("Fail", "BUG-032", "Traceability metadata breaks mid-word ('We b' at 1440px, 'Verifie d' and 'W eb' at 390px) and 'Run tests SOON' overlaps."),

    # INTEL
    "TC-INTEL-001": ("Fail", "BUG-009", "Intelligence shows '1 DETECTED' gap while Suite Detail shows '4 coverage gaps' and Coverage tab '95%'."),
    "TC-INTEL-002": ("Pass", "", "Intelligence Approved count displays '0% (0 of 8 cases)' matching exact unapproved DB count."),
    "TC-INTEL-003": ("Pass", "", "Verified 'All Quiet', 'Steady Quality', and 'Live Run Failures' do not appear on /app/intelligence."),
    "TC-INTEL-004": ("Not run", "", "Activity chart bar-by-bar reconciliation not executed."),
    "TC-INTEL-005": ("Fail", "BUG-009", "Intelligence Gaps panel lists only Review Backlog (1) and omits uncovered requirement gap shown in Traceability."),
    "TC-INTEL-006": ("Not run", "", "Intelligence suite filter switch not executed."),
    "TC-INTEL-007": ("Pass", "", "Empty user API call confirmed 0 suites/0 risks without false 'All Quiet' claims."),
    "TC-INTEL-008": ("Pass", "", "Quality Insights & Failure Trends routes loaded cleanly without fabricated run metrics."),
    "TC-INTEL-009": ("Pass", "", "Maintenance route loaded cleanly without false 'Active' execution claim."),
    "TC-INTEL-010": ("Not run", "", "Large 1000-case Intelligence card formatting not executed."),
    "TC-INTEL-011": ("Pass", "", "API isolation-rbac.spec.ts verified User B suite IDs excluded from User A intelligence."),
    "TC-INTEL-012": ("Pass", "", "Responsive matrix verified zero horizontal overflow on /app/intelligence across all 12 viewports."),

    # RISK
    "TC-RISK-001": ("Pass", "", "Verified User A 2nd suite added 3 risks (4 -> 7 risks evaluated) on /app/risks."),
    "TC-RISK-002": ("Pass", "", "riskScoring.js and live User A suite verified happy-path functional login cases are excluded from Risks."),
    "TC-RISK-003": ("Fail", "BUG-021", "Risks subtitle reports '7 risks evaluated (0 derived, 0 generated)' and GET /api/v1/risks?suiteId=all returns 0 items."),
    "TC-RISK-004": ("Not run", "", "Risks severity/category UI filters not executed."),
    "TC-RISK-005": ("Not run", "", "Risk detail drawer links not executed."),
    "TC-RISK-006": ("Not run", "", "Risk status mitigation persistence not executed."),
    "TC-RISK-007": ("Pass", "", "Empty user returned 0 risks from GET /api/v1/risks."),
    "TC-RISK-008": ("Not run", "", "Zero-match filter Reset CTA not executed."),
    "TC-RISK-009": ("Pass", "", "API isolation-rbac.spec.ts verified User B isolated from User A risks."),
    "TC-RISK-010": ("Not run", "", "XSS in risk mitigation notes not executed."),
    "TC-RISK-011": ("Not run", "", "100+ risks render benchmark not executed."),
    "TC-RISK-012": ("Not run", "", "/app/risks responsive check at 390x844 not separately captured in responsive.spec.ts."),

    # REC
    "TC-REC-001": ("Pass", "", "Playwright recommendations.spec.ts verified Generate previews recommendations with zero cases added to DB suite."),
    "TC-REC-002": ("Pass", "", "Recommendations UI screenshot verified categories: Functional, Negative, Edge, Non-functional, Security, API."),
    "TC-REC-003": ("Not run", "", "Duplicate recommendation flagging not executed."),
    "TC-REC-004": ("Not run", "", "Double-click Add recommendation idempotency not executed."),
    "TC-REC-005": ("Not run", "", "Undo/dismiss recommendation not executed."),
    "TC-REC-006": ("Pass", "", "Navigating away after preview leaves suite case count unchanged."),
    "TC-REC-007": ("Not run", "", "Mocked 429/500 recommendations error state not executed."),
    "TC-REC-008": ("Pass", "", "Deep link /app/recommendations/:suiteId pre-selected User A's suite and surfaced detected coverage gaps."),
    "TC-REC-009": ("Not run", "", "0-gap suite recommendation handling not executed."),
    "TC-REC-010": ("Pass", "", "API isolation-rbac.spec.ts verified User B gets 403/404 for User A suite recommendations."),
    "TC-REC-011": ("Not run", "", "Prompt injection inside suite for recommendations not executed."),
    "TC-REC-012": ("Not run", "", "/app/recommendations at 390x844 not separately run in responsive matrix."),

    # COPILOT
    "TC-COPILOT-001": ("Pass", "", "Playwright copilot.spec.ts verified <=1 floating Copilot launcher across all 8 app routes."),
    "TC-COPILOT-002": ("Fail", "BUG-014", "Copilot drawer on /app/workspace displays '0 test cases • 94% coverage' instead of 'No suite selected'."),
    "TC-COPILOT-003": ("Not run", "", "Copilot suite context exact case count on detail page not separately asserted."),
    "TC-COPILOT-004": ("Not run", "", "Copilot citation key accuracy not executed."),
    "TC-COPILOT-005": ("Not run", "", "Copilot execution-unavailable response not executed."),
    "TC-COPILOT-006": ("Not run", "", "Copilot prompt injection guard not executed."),
    "TC-COPILOT-007": ("Pass", "", "Playwright copilot.spec.ts verified Copilot chat canary absent from localStorage and sessionStorage."),
    "TC-COPILOT-008": ("Not run", "", "Copilot Stop button cancellation not executed."),
    "TC-COPILOT-009": ("Not run", "", "Copilot Retry button not executed."),
    "TC-COPILOT-010": ("Not run", "", "Copilot 429/offline handling not executed."),
    "TC-COPILOT-011": ("Not run", "", "Copilot greeting bubble timing not executed."),
    "TC-COPILOT-012": ("Fail", "BUG-030", "Copilot floating button overlaps 'Skip to direct generation ->' at 1280x720 and 'Save draft' at 320x568."),
    "TC-COPILOT-013": ("Not run", "", "Copilot Escape focus return not executed."),
    "TC-COPILOT-014": ("Not run", "", "Copilot open drawer at 390x844 not separately executed."),

    # CICD
    "TC-CICD-001": ("Pass", "", "/app/cicd loaded cleanly in axe scan and navigation checks."),
    "TC-CICD-002": ("Blocked", "", "GitHub App OAuth connect round-trip blocked (GITHUB_APP_ID/PRIVATE_KEY placeholders in local .env)."),
    "TC-CICD-003": ("Not run", "", "Pipeline creation & export flow not executed."),
    "TC-CICD-004": ("Not run", "", "Pipeline token single-display masking not executed."),
    "TC-CICD-005": ("Fail", "BUG-016", "POST /api/v1/webhooks/github with invalid HMAC signature returned 400 (secret unconfigured) instead of 401/403."),
    "TC-CICD-006": ("Blocked", "", "Signed webhook replay blocked without configured GITHUB_APP_WEBHOOK_SECRET."),
    "TC-CICD-007": ("Not run", "", "Webhook >2MB payload rejection not executed."),
    "TC-CICD-008": ("Not run", "", "CI result ingestion idempotency not executed."),
    "TC-CICD-009": ("Not run", "", "CI unmapped test key handling not executed."),
    "TC-CICD-010": ("Not run", "", "Cross-user pipeline isolation not executed via API."),
    "TC-CICD-011": ("Not run", "", "Pipeline Joi validation not executed."),
    "TC-CICD-012": ("Not run", "", "/app/cicd at 390x844 layout check not separately captured."),

    # RUNS
    "TC-RUNS-001": ("Pass", "", "Playwright runs-coming-soon.spec.ts verified /app/runs Run buttons open ComingSoonDialog with 0 run API calls."),
    "TC-RUNS-002": ("Pass", "", "Playwright runs-coming-soon.spec.ts verified Suites list row Run button opens ComingSoonDialog with 0 run API calls."),
    "TC-RUNS-003": ("Pass", "", "Playwright runs-coming-soon.spec.ts verified Suite Detail 'Run suite' opens ComingSoonDialog."),
    "TC-RUNS-004": ("Pass", "", "Playwright runs-coming-soon.spec.ts verified Test Cases 'Execute Manually'/'Configure Playwright' opens ComingSoonDialog."),
    "TC-RUNS-005": ("Not run", "", "Traceability & Recommendations Run buttons not clicked in automation (visibly use RunButton component)."),
    "TC-RUNS-006": ("Pass", "", "Playwright runs-coming-soon.spec.ts verified /app/test-runs/new redirects and opens ComingSoonDialog."),
    "TC-RUNS-007": ("Fail", "BUG-011", "POST /api/v1/runs returned 501 FEATURE_DISABLED, but GET /api/v1/runs returned HTTP 200 OK."),
    "TC-RUNS-008": ("Pass", "", "GET /api/v1/features verified features.testRuns.enabled === false."),
    "TC-RUNS-009": ("Pass", "", "/app/runs screenshot verified coming-soon state without fake 'checked and clean' zero metrics."),
    "TC-RUNS-010": ("Pass", "", "ComingSoonDialog closed via Escape and Got it cleanly."),
    "TC-RUNS-011": ("Pass", "", "Unauthenticated POST /api/v1/runs rejected with 401/501 without stack trace."),
    "TC-RUNS-012": ("Not run", "", "ComingSoonDialog mobile bottom sheet at 390x844 not separately executed."),

    # SET
    "TC-SET-001": ("Pass", "", "Playwright settings.spec.ts verified sidebar user popover Settings opens Settings modal."),
    "TC-SET-002": ("Pass", "", "Playwright settings.spec.ts verified top-right Account Settings avatar opens Settings modal."),
    "TC-SET-003": ("Pass", "", "Playwright settings.spec.ts verified /app/settings/members and /app/settings/preferences deep links open matching tabs."),
    "TC-SET-004": ("Pass", "", "Settings modal closes via Esc and X button cleanly."),
    "TC-SET-005": ("Fail", "BUG-025", "Close button receives focus with sky-blue #7DD3FC focus ring instead of 2px white."),
    "TC-SET-006": ("Not run", "", "Profile display name save & reload not executed."),
    "TC-SET-007": ("Pass", "", "Settings Members table & Preferences selects rendered cleanly without clipped or mid-word wrapped text."),
    "TC-SET-008": ("Fail", "BUG-028", "Settings Preferences test types show Regression and Performance instead of Non-functional and API."),
    "TC-SET-009": ("Not run", "", "Preferences defaults applied to Workspace form not executed."),
    "TC-SET-010": ("Not run", "", "Sessions table 'This device' and revoke actions not executed."),
    "TC-SET-011": ("Pass", "", "Settings modal sidebar shows Billing and Integrations with SOON badges."),
    "TC-SET-012": ("Pass", "", "GET /api/v1/auth/export-data returned User A scoped JSON archive (rate limit not hammered)."),
    "TC-SET-013": ("Fail", "BUG-004", "DELETE /api/v1/auth/account returned 200, but deleted user's JWT still returned 200 OK on /auth/me."),
    "TC-SET-014": ("Not run", "", "Settings modal at 390x844 not separately captured."),

    # HELP
    "TC-HELP-001": ("Fail", "BUG-020, BUG-033", "HelpHub links resolve, but HelpHeader dropdown links to broken /app/suites, CompetitionFinalCTA links to /help/playwright, and ComingSoon links to raw /docs/TEST_EXECUTION.md."),
    "TC-HELP-002": ("Pass", "", "npm run build generated prerendered HTML files in dist/help/ across all 13 articles & categories."),
    "TC-HELP-003": ("Pass", "", "Playwright help.spec.ts verified Help search returns matching articles for 'traceability'."),
    "TC-HELP-004": ("Pass", "", "Playwright help.spec.ts verified XSS payload in /help/search is safely escaped."),
    "TC-HELP-005": ("Fail", "BUG-024", "HelpPage.jsx:499 still states 'Restore previous sessions, review snapshots', and HelpHub FAQ-2 contradicts Workspace localStorage draft persistence."),
    "TC-HELP-006": ("Fail", "BUG-024", "export-formats.mdx claims Playwright Python, Cypress, and Gherkin exports (unimplemented) and includes 'CorrectPassword123!'."),
    "TC-HELP-007": ("Fail", "BUG-019, BUG-033", "Live /api/v1/status throws TypeError on DB check returning 'degraded' (shown green in Footer); CompetitionFinalCTA hardcodes green 'ALL SYSTEMS OPERATIONAL'."),
    "TC-HELP-008": ("Not run", "", "Contact support modal interactive validation not executed."),
    "TC-HELP-009": ("Not run", "", "Support rate limit burst not executed."),
    "TC-HELP-010": ("Fail", "BUG-027", "Brand spelling inconsistent across app ('TestNexa' 185 hits, 'TESTNEXA AI' 28 hits)."),
    "TC-HELP-011": ("Fail", "BUG-020", "Signed-out shows Sign in, but signed-in HelpHeader ALSO shows Sign in because it checks wrong localStorage keys."),
    "TC-HELP-012": ("Not run", "", "Help article feedback widget click not executed."),
    "TC-HELP-013": ("Pass", "", "Responsive matrix verified zero horizontal overflow on /help at 390x844 and 1280x720."),

    # SHELL
    "TC-SHELL-001": ("Fail", "BUG-023", "Sidebar footer card obscures Traceability and Failure Trends nav items at 1280x720."),
    "TC-SHELL-002": ("Pass", "", "Playwright shell.spec.ts verified single CI/CD nav item and Maintenance present."),
    "TC-SHELL-003": ("Pass", "", "Playwright shell.spec.ts verified at most 1 active outline across sidebar routes."),
    "TC-SHELL-004": ("Fail", "BUG-026", "Top-bar breadcrumb displays 'Application' on /app/test-cases, /app/quality-insights, /app/failure-trends, /app/maintenance; /app/test-cases has 2 breadcrumbs."),
    "TC-SHELL-005": ("Pass", "", "Playwright shell.spec.ts verified page h1 is not clipped under top header at 1440px."),
    "TC-SHELL-006": ("Not run", "", "Sidebar collapse/expand toggle persistence not executed."),
    "TC-SHELL-007": ("Not run", "", "404 NotFound page not separately executed."),
    "TC-SHELL-008": ("Not run", "", "ErrorBoundary exception test not executed."),
    "TC-SHELL-009": ("Not run", "", "Offline mode network drop in browser not executed."),
    "TC-SHELL-010": ("Not run", "", "Browser Back/Forward navigation check not executed."),
    "TC-SHELL-011": ("Pass", "", "Direct deep-link loads across /app/test-suites/:id and /app/settings/:section succeeded cleanly."),
    "TC-SHELL-012": ("Fail", "BUG-025", "theme-bw.spec.ts found 97 non-monochrome color violations (#7DD3FC, green, blue, amber, red) across CSS tokens and rendered UI."),
    "TC-SHELL-013": ("Not run", "", "All marketing sub-routes (/terms, /privacy, /about, /contact, /api-reference) not individually swept."),
    "TC-SHELL-014": ("Pass", "", "320x568 & 390x844 screenshots verified sidebar collapses into mobile menu button."),

    # A11Y
    "TC-A11Y-001": ("Fail", "BUG-017", "axe-core found critical aria-allowed-attr (/help) and serious color-contrast & label-content-name-mismatch on /, /help, article."),
    "TC-A11Y-002": ("Fail", "BUG-017", "axe-core found critical select-name (/app/test-suites/:id), aria-required-children (/app/workspace), serious color-contrast (/app/test-cases), scrollable-region-focusable (/app/traceability)."),
    "TC-A11Y-003": ("Fail", "BUG-017", "axe-core found critical aria-required-parent & aria-required-children and serious nested-interactive (/app/risks), color-contrast (/app/runs)."),
    "TC-A11Y-004": ("Fail", "BUG-018", "Keyboard-only Login fails Tab from Email -> Password because 'Forgot password?' is in Tab order first."),
    "TC-A11Y-005": ("Not run", "", "Full keyboard-only Create Suite walkthrough not executed."),
    "TC-A11Y-006": ("Not run", "", "Full keyboard-only Case Approval walkthrough not executed."),
    "TC-A11Y-007": ("Not run", "", "Full keyboard-only Settings & Copilot walkthrough not executed."),
    "TC-A11Y-008": ("Fail", "BUG-025", "Settings modal close button displays sky-blue (#7DD3FC) focus ring instead of 2px white."),
    "TC-A11Y-009": ("Fail", "BUG-017", "axe-core detected 2 <select> controls without accessible names on /app/test-suites/:id."),
    "TC-A11Y-010": ("Fail", "BUG-017", "axe-core detected color-contrast failures on /, /help, /app/test-cases (10 nodes), and /app/runs."),
    "TC-A11Y-011": ("Not run", "", "prefers-reduced-motion media emulation not executed."),
    "TC-A11Y-012": ("Not run", "", "Screen-reader status pill audit not executed."),
    "TC-A11Y-013": ("Not run", "", "Heading hierarchy audit across all pages not executed."),

    # RESP
    "TC-RESP-001": ("Fail", "BUG-030", "320x568 /app/workspace sticky action bar consumes ~45% height, overlaps Copilot FAB, and clips QUICK EXAMPLES."),
    "TC-RESP-002": ("Fail", "BUG-031, BUG-032", "390x844 /app/test-cases clips filter tabs, overflows Suite dropdown, and splits '8 case s'; /app/traceability splits 'Verifie d' and 'W eb'."),
    "TC-RESP-003": ("Pass", "", "430x932 and 844x390 landscape viewports verified zero horizontal document overflow across 7 key routes."),
    "TC-RESP-004": ("Pass", "", "768x1024 and 820x1180 viewports verified zero horizontal document overflow."),
    "TC-RESP-005": ("Fail", "BUG-023, BUG-030", "1280x720 obscures bottom sidebar items and overlaps Copilot FAB over 'Skip to direct generation ->'."),
    "TC-RESP-006": ("Pass", "", "1920x1080 and 2560x1440 verified zero horizontal overflow."),
    "TC-RESP-007": ("Pass", "", "200% zoom (640x360) verified 0px horizontal overflow on /login, /app/workspace, and /app/test-suites."),
    "TC-RESP-008": ("Fail", "BUG-031", "responsive.spec.ts detected sub-11px text: View Suite button computed at 10.88px at 768x1024 and 2560x1440."),
    "TC-RESP-009": ("Pass", "", "responsive.spec.ts verified primary buttons meet mobile touch-target check on 7 key routes."),
    "TC-RESP-010": ("Fail", "BUG-031, BUG-032", "Clipped Quick Examples, clipped Status column ('Not e...'), and mid-word splits ('We b', 'Verifie d', '8 case s', 'SOO N')."),
    "TC-RESP-011": ("Fail", "BUG-030", "Copilot FAB overlaps 'Skip to direct generation ->' at 1280px and 'Save draft' at 320px."),
    "TC-RESP-012": ("Not run", "", "Interactive open/dismiss of all mobile drawers at 390x844 not executed."),
    "TC-RESP-013": ("Pass", "", "auth-login-1440.png shows clean dark split layout without vertical scrollbar artifact."),
    "TC-RESP-014": ("Not run", "", "Mobile virtual keyboard shrink focus check not executed."),

    # SEC
    "TC-SEC-001": ("Pass", "", "API isolation-rbac.spec.ts verified User B receives 403/404 on User A suite GET/PATCH/DELETE."),
    "TC-SEC-002": ("Fail", "BUG-007, BUG-010", "User B GET /suites/:id/requirements returned 500; caseReview.service caches non-unique TC_FUNC_001 globally without userId."),
    "TC-SEC-003": ("Pass", "", "User B isolated from User A sessions, intelligence, risks, and recommendations."),
    "TC-SEC-004": ("Pass", "", "Backend RBAC & isolation tests passed (organization-management.test.js & isolation-rbac.spec.ts)."),
    "TC-SEC-005": ("Pass", "", "Backend enterprise-security.test.js & organization-management.test.js passed."),
    "TC-SEC-006": ("Pass", "", "Help search XSS payload escaped cleanly (help.spec.ts)."),
    "TC-SEC-007": ("Pass", "", "API auth-security.spec.ts verified SQLi strings in /auth/login and /suites?q= handled safely without 500."),
    "TC-SEC-008": ("Not run", "", "Prompt injection payload sent to /generate not executed interactively."),
    "TC-SEC-009": ("Pass", "", "API auth-security.spec.ts verified alg=none and tampered JWT signatures rejected with 401."),
    "TC-SEC-010": ("Fail", "BUG-002, BUG-008", "Server accepted JWT forged with 'secret123' (200 OK) AND accepted JWT in URL ?token= (200 OK)."),
    "TC-SEC-011": ("Fail", "BUG-003", "Local & production Render backends reflect Origin: https://evil-attacker.example with Access-Control-Allow-Credentials: true."),
    "TC-SEC-012": ("Fail", "BUG-016", "Missing Content-Security-Policy on Vercel & backend; X-Powered-By: Express exposed."),
    "TC-SEC-013": ("Pass", "", "API z-rate-limits.spec.ts verified 429 enforcement on /auth/login."),
    "TC-SEC-014": ("Pass", "", "API validation.spec.ts verified malformed JSON returns 400 without stack trace."),
    "TC-SEC-015": ("Fail", "BUG-013", "Workspace file upload accepts .exe and >5MB files with FileReader.readAsText() without validation."),

    # PRIV
    "TC-PRIV-001": ("Pass", "", "Analyze click created 0 DB suites; however Workspace UI renders Draft controls (see TC-PRIV-003)."),
    "TC-PRIV-002": ("Pass", "", "400 validation errors on /generate created 0 DB suites."),
    "TC-PRIV-003": ("Fail", "BUG-005", "Requirement text persisted in localStorage['testnexa_workspace_draft']."),
    "TC-PRIV-004": ("Fail", "BUG-006", "Backend stdout log printed full req.body.requirement text verbatim during POST /api/v1/generate."),
    "TC-PRIV-005": ("Pass", "", "Copilot canary message absent from localStorage and sessionStorage."),
    "TC-PRIV-006": ("Pass", "", "Generate recommendations preview wrote 0 cases to User A suite until Add."),
    "TC-PRIV-007": ("Pass", "", "API privacy.spec.ts verified export-data returns only User A records."),
    "TC-PRIV-008": ("Pass", "", "DELETE /api/v1/auth/account returned HTTP 200 deleting User C account."),
    "TC-PRIV-009": ("Fail", "BUG-004", "Deleted User C JWT still returned 200 OK on GET /api/v1/auth/me with synthesized fallback user."),
    "TC-PRIV-010": ("Fail", "BUG-001", "git ls-files found tracked debug dumps (db_output.json, debug-hist.json, last_ai_raw.txt, etc.)."),
    "TC-PRIV-011": ("Fail", "BUG-035", "GET /health publicly exposes process.memoryUsage() and uptime."),
    "TC-PRIV-012": ("Not run", "", "Cookie consent opt-out analytics verification not executed."),

    # PERF
    "TC-PERF-001": ("Pass", "", "Lighthouse Mobile & Desktop audits completed for all 6 key pages (Mobile P:32–68 on dev server; summary.md)."),
    "TC-PERF-002": ("Not run", "", "Production bundle LCP/TTFB timing on Vercel not separately measured."),
    "TC-PERF-003": ("Pass", "", "Playwright performance.spec.ts loaded 1,000-case suite cleanly under 8s."),
    "TC-PERF-004": ("Pass", "", "Playwright performance.spec.ts filtered 1,000-case suite in <1.5s."),
    "TC-PERF-005": ("Not run", "", "1,000-case detail panel switch latency not separately measured."),
    "TC-PERF-006": ("Not run", "", "CDP JS heap memory delta during scroll not measured."),
    "TC-PERF-007": ("Pass", "", "API p95 latencies measured: /suites 367ms, /suites/:id 1075ms, /intelligence 439ms, /risks 438ms, /traceability 242ms."),
    "TC-PERF-008": ("Not run", "", "3000-char generation latency blocked by BUG-012 (400 rejection at >2000 chars)."),
    "TC-PERF-009": ("Not run", "", "Fast 3G network emulation not executed."),
    "TC-PERF-010": ("Not run", "", "Browser offline recovery not executed."),
    "TC-PERF-011": ("Pass", "", "npm run build generated content-hashed assets; vercel.json sets Cache-Control: immutable on /assets/*."),
    "TC-PERF-012": ("Not run", "", "Initial load duplicate API request burst count not separately profiled."),
}

out = {}
for item in ALL_CASES:
    tc_id = item[0]
    if tc_id in EXPLICIT:
        st, bug, act = EXPLICIT[tc_id]
        out[tc_id] = {
            "status": st,
            "bugId": bug,
            "actual": act,
            "date": RUN_DATE if st in ("Pass", "Fail") else "",
            "tester": TESTER,
        }
    else:
        out[tc_id] = {
            "status": "Not run",
            "bugId": "",
            "actual": "Not executed within current test window.",
            "date": "",
            "tester": TESTER,
        }

Path(r"D:\Project\Testnexa AI\testing\test-cases\execution_results.json").write_text(
    json.dumps(out, indent=2), encoding="utf-8"
)
rebuild_test_cases()

counts = {}
for v in out.values():
    counts[v["status"]] = counts.get(v["status"], 0) + 1
print("Status counts:", counts, "Total:", len(out))
