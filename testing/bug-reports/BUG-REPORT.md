# Testnexa AI — Defect Report (QA / SDET End-to-End Audit)

- **Commit SHA**: `081885c1cd42e54057794a6bd978d16b8313e795`
- **Reported Date**: `2026-12-06`
- **Total Bugs Logged**: **35**

## Summary by Severity

| Severity | Count | Description |
|---|---:|---|
| **S1 Blocker** | 9 | Data loss, security/privacy breach, crash, or wrong numbers shown as fact |
| **S2 Major** | 14 | Core flow broken, false product claim, critical/serious a11y failure |
| **S3 Minor** | 12 | Visual defects, theme violations, clipped text, inconsistent labels |
| **S4 Trivial** | 0 | Typos, polish |

## Summary by Area

| Area | Bugs | IDs |
|---|---:|---|
| A11Y | 1 | BUG-017 |
| APPR | 1 | BUG-007 |
| AUTH | 1 | BUG-018 |
| CASE | 1 | BUG-022 |
| COPILOT | 1 | BUG-014 |
| HELP | 4 | BUG-019, BUG-020, BUG-024, BUG-033 |
| PRIV | 3 | BUG-004, BUG-006, BUG-001 |
| REQ | 2 | BUG-010, BUG-029 |
| RESP | 3 | BUG-030, BUG-031, BUG-032 |
| RISK | 1 | BUG-021 |
| RUNS | 1 | BUG-011 |
| SEC | 5 | BUG-002, BUG-003, BUG-008, BUG-016, BUG-035 |
| SHELL | 4 | BUG-023, BUG-025, BUG-026, BUG-027 |
| SUITE | 2 | BUG-009, BUG-034 |
| WS | 5 | BUG-005, BUG-012, BUG-013, BUG-015, BUG-028 |

## All Bugs Overview (Sorted S1 -> S3)

| ID | Sev | Prio | Area | Type | Title |
|---|---|---|---|---|---|
| [BUG-002](#bug-002) | S1 | P0 | SEC | Security | Backend JWT verification and signing fall back to hardcoded 'secret123' when JWT_SECRET is unset |
| [BUG-003](#bug-003) | S1 | P0 | SEC | Security | CORS middleware reflects any arbitrary untrusted Origin with Access-Control-Allow-Credentials: true |
| [BUG-004](#bug-004) | S1 | P0 | PRIV | Privacy | Deleted user JWT still returns HTTP 200 OK via synthetic fallback user in auth middleware |
| [BUG-005](#bug-005) | S1 | P0 | WS | Privacy | Workspace stores requirement text in localStorage drafts and displays Draft / Save draft / Not saved yet |
| [BUG-006](#bug-006) | S1 | P0 | PRIV | Privacy | Backend logs full POST /api/v1/generate request body including plaintext requirement text |
| [BUG-007](#bug-007) | S1 | P0 | APPR | Security | Cross-tenant case ID collision in caseReview.service causes owner 403 on PATCH /cases/:id/approval and cross-suite leakage |
| [BUG-008](#bug-008) | S1 | P0 | SEC | Security | Protected API middleware accepts JWT in URL query parameter (?token=) |
| [BUG-009](#bug-009) | S1 | P0 | SUITE | Data | Coverage and gap metrics disagree across Suite Detail, Intelligence, Traceability, and Workspace for the same suite |
| [BUG-010](#bug-010) | S1 | P0 | REQ | Functional | GET /api/v1/suites/:id/requirements throws 500 ReferenceError: user is not defined |
| [BUG-011](#bug-011) | S2 | P0 | RUNS | Functional | GET /api/v1/runs returns HTTP 200 instead of 501 FEATURE_DISABLED when FEATURE_TEST_RUNS=false |
| [BUG-012](#bug-012) | S2 | P1 | WS | Functional | Requirement min/max length validation mismatches between Workspace UI (15–3000) and backend Joi schema (20–2000) |
| [BUG-013](#bug-013) | S2 | P1 | WS | Functional | Workspace file upload reads binary PDF/DOCX/EXE files with FileReader.readAsText() without type or size checks |
| [BUG-014](#bug-014) | S2 | P1 | COPILOT | Content | QA Copilot context card displays '0 test cases • 94% coverage' on Create Suite page when no suite is selected |
| [BUG-015](#bug-015) | S2 | P1 | WS | Functional | 'Import Jira' button on Workspace is enabled and inserts hardcoded fake JIRA-142 text instead of being hidden or Coming Soon |
| [BUG-016](#bug-016) | S2 | P1 | SEC | Security | Missing Content-Security-Policy header on frontend and backend, and Express exposes X-Powered-By |
| [BUG-017](#bug-017) | S2 | P1 | A11Y | Accessibility | Critical and serious axe-core accessibility violations across 14 public and application routes |
| [BUG-018](#bug-018) | S2 | P1 | AUTH | Accessibility | Login keyboard Tab order jumps from Email input to 'Forgot password?' link instead of Password input |
| [BUG-019](#bug-019) | S2 | P1 | HELP | Functional | GET /api/v1/status database health check fails with TypeError and always reports 'degraded' |
| [BUG-020](#bug-020) | S2 | P1 | HELP | Functional | HelpHeader reads wrong localStorage keys ('user'/'auth_user'), shows Sign in while logged in, and links to broken /app/suites |
| [BUG-021](#bug-021) | S2 | P1 | RISK | Data | Risks summary reports 'N risks evaluated (0 derived, 0 generated)' and GET /api/v1/risks?suiteId=all returns empty |
| [BUG-022](#bug-022) | S2 | P1 | CASE | Functional | TestCasesPage displays Pending cases as 'ready' and still exposes a 'Draft' quick-filter tab |
| [BUG-023](#bug-023) | S2 | P1 | SHELL | UI | Sidebar footer user card obscures 'Traceability' and 'Failure Trends' nav items at 1280x720 |
| [BUG-024](#bug-024) | S2 | P1 | HELP | Content | Help documentation claims unsupported export formats (Playwright Python, Cypress, Gherkin) and contains realistic password sample |
| [BUG-001](#bug-001) | S3 | P1 | PRIV | Privacy | Tracked debug dumps, user/record IDs, and ad-hoc scripts committed in git repository |
| [BUG-025](#bug-025) | S3 | P1 | SHELL | UI | 97+ non-monochrome colors (sky-blue #7DD3FC, green #34D399, amber, red, blue) violate strict black-and-white theme |
| [BUG-026](#bug-026) | S3 | P1 | SHELL | UI | Top-bar breadcrumb displays forbidden 'Application' label and Test Cases page renders duplicate breadcrumbs |
| [BUG-027](#bug-027) | S3 | P2 | SHELL | Content | Inconsistent brand spelling ('TestNexa' and 'TESTNEXA AI') across sidebar, cookie banner, and UI copy |
| [BUG-028](#bug-028) | S3 | P2 | WS | Data | Test type vocabulary differs across Workspace ('Validation', 'Traceability') and Settings ('Regression', 'Performance') |
| [BUG-029](#bug-029) | S3 | P2 | REQ | Data | Requirement key format inconsistent across pages (REQ_001 vs REQ_REG_001 vs REQ-AUTH-001 vs REQ-323) |
| [BUG-030](#bug-030) | S3 | P2 | RESP | Responsive | Copilot FAB overlaps Workspace bottom action bar at 1280x720 and 320x568; sticky bar crowds 320px screen & clips Quick Examples |
| [BUG-031](#bug-031) | S3 | P2 | RESP | Responsive | TestCasesPage at 390x844 clips filter tabs, overflows Suite dropdown, wraps '8 case s' mid-word, and renders 10.88px text |
| [BUG-032](#bug-032) | S3 | P2 | RESP | Responsive | Suite detail clips Status column ('Not e...'); Traceability wraps metadata mid-word ('We b', 'Verifie d') and overlaps 'Run tests SOON' |
| [BUG-033](#bug-033) | S3 | P2 | HELP | UI | Marketing CTA footer hardcodes green 'ALL SYSTEMS OPERATIONAL' & dead /help/playwright link; ComingSoon doc link opens raw markdown |
| [BUG-034](#bug-034) | S3 | P2 | SUITE | Functional | TestSuitesListPage retains 'Draft (0)' filter option, and 'npm run lint' fails with 2,867 errors |
| [BUG-035](#bug-035) | S3 | P2 | SEC | Security | npm audit reports 3 critical / 9 high backend and 1 critical / 16 high frontend vulnerabilities; /health exposes memory stats |

---

## Detailed Bug Reports

<a id="bug-002"></a>
### BUG-002: Backend JWT verification and signing fall back to hardcoded 'secret123' when JWT_SECRET is unset

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: `SEC` | **Page URL**: `http://localhost:5000/api/v1/auth/me` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Node v22.19.0
- **Preconditions**: `JWT_SECRET` omitted in `backend/.env` (present in `.env.example` only)
- **Steps to reproduce**:
  1. Sign an HS256 JWT with payload `{ id: '<UserA_id>' }` using secret `'secret123'`
  2. Send `GET /api/v1/auth/me` with `Authorization: Bearer <forged_token>`
- **Expected**: Server fails startup or rejects forged JWTs signed with `'secret123'` with HTTP 401 Unauthorized.
- **Actual**: Server returned HTTP 200 OK and authenticated the caller as User A (`TC-SEC-010` failed).
- **Evidence**: `BUG-002/api-run.txt` ([folder](./BUG-002/report.md))
- **Suspected cause**: `backend/src/controllers/auth.controller.js:56` and `backend/src/middleware/auth.middleware.js:15` use `process.env.JWT_SECRET || 'secret123'`.
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-010
- **Suggested fix**: Remove the `'secret123'` fallback completely across `auth.controller.js`, `auth.middleware.js`, and `verifyEmail`, and require a strong `JWT_SECRET` (>=32 bytes) at server startup in `server.js`.

<a id="bug-003"></a>
### BUG-003: CORS middleware reflects any arbitrary untrusted Origin with Access-Control-Allow-Credentials: true

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: `SEC` | **Page URL**: `http://localhost:5000/api/v1/features & https://testnexa-ai-1.onrender.com/api/v1/features` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Local & Production Render
- **Preconditions**: Backend running locally and on Render
- **Steps to reproduce**:
  1. Send `GET /api/v1/features` with header `Origin: https://evil-attacker.example`
  2. Inspect `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials` response headers
- **Expected**: Untrusted origins are rejected or omitted from `Access-Control-Allow-Origin`.
- **Actual**: Both local backend and live production (`testnexa-ai-1.onrender.com`) returned `Access-Control-Allow-Origin: https://evil-attacker.example` and `Access-Control-Allow-Credentials: true`.
- **Evidence**: `BUG-003/api-run.txt` ([folder](./BUG-003/report.md))
- **Suspected cause**: `backend/src/server.js:70` executes `return callback(null, true)` as the final fallback in the CORS `origin` validator.
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-011
- **Suggested fix**: Replace line 70 in `backend/src/server.js` with `return callback(new Error('Not allowed by CORS'), false)` so only configured `FRONTEND_URL` and explicit allow-listed development origins are permitted.

<a id="bug-004"></a>
### BUG-004: Deleted user JWT still returns HTTP 200 OK via synthetic fallback user in auth middleware

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: `PRIV` | **Page URL**: `http://localhost:5000/api/v1/auth/me` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Ephemeral user registered and permanently deleted via `DELETE /api/v1/auth/account`
- **Steps to reproduce**:
  1. Register ephemeral user and capture JWT
  2. Call `DELETE /api/v1/auth/account` with `confirmationText: 'DELETE'` (returns 200)
  3. Call `GET /api/v1/auth/me` with the deleted user's JWT
- **Expected**: Returns HTTP 401 Unauthorized because the user record no longer exists.
- **Actual**: Returned HTTP 200 OK with a synthesized user `{ id: '<deleted_id>', email: '<deleted_id>@testnexa.ai' }`.
- **Evidence**: `BUG-004/exploratory-deep.json` ([folder](./BUG-004/report.md))
- **Suspected cause**: `backend/src/middleware/auth.middleware.js:80-101` synthesizes a fallback user object whenever `findUserById` returns null and `decoded.id` is truthy.
- **Regression of**: N/A
- **Related test case IDs**: TC-PRIV-008, TC-PRIV-009, TC-SET-013
- **Suggested fix**: Remove the synthetic fallback user block in `auth.middleware.js` lines 80-101 and fail closed with HTTP 401 whenever the user row does not exist in Supabase (and require valid non-revoked session records when `sessionId` is present).

<a id="bug-005"></a>
### BUG-005: Workspace stores requirement text in localStorage drafts and displays Draft / Save draft / Not saved yet

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: `WS` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in as User A on `/app/workspace`
- **Steps to reproduce**:
  1. Open `/app/workspace`
  2. Inspect header, top-right status pill, and bottom action bar
  3. Type requirement text and wait 2 seconds
  4. Inspect `localStorage` for `testnexa_workspace_draft`
- **Expected**: No drafts, no autosave, no 'Save draft' button, no 'Not saved yet' indicator, no 'Draft' tag, and zero requirement text written to browser storage before suite generation.
- **Actual**: Header displays `Draft` and `Not saved yet` (changing to `Saved just now`), bottom bar displays `Save draft`, and `localStorage['testnexa_workspace_draft']` stores the full typed requirement text.
- **Evidence**: `BUG-005/copilot-workspace-1440.png` ([folder](./BUG-005/report.md))
- **Suspected cause**: `frontend/pages/app/WorkspacePage.jsx:143,151,386-445,875,888,1806` implements debounced and manual `localStorage` draft saving.
- **Regression of**: Zero-draft product design rule
- **Related test case IDs**: TC-WS-014, TC-PRIV-001, TC-PRIV-003
- **Suggested fix**: Remove all `testnexa_workspace_draft` localStorage reads/writes, autosave effects, the `Draft` badge, `Not saved yet` pill, and `Save draft` button from `WorkspacePage.jsx`.

<a id="bug-006"></a>
### BUG-006: Backend logs full POST /api/v1/generate request body including plaintext requirement text

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: `PRIV` | **Page URL**: `http://localhost:5000/api/v1/generate` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Backend running
- **Steps to reproduce**:
  1. Send authenticated `POST /api/v1/generate` with requirement text
  2. Inspect backend stdout logs
- **Expected**: Requirement text and full request bodies are never printed to application logs.
- **Actual**: Backend stdout logged `[INFO] ... Received test generation request { body: { requirement: 'Shopping Cart Checkout: ...', appType: 'web', ... } }` verbatim.
- **Evidence**: `BUG-006/backend-log-excerpt.txt` ([folder](./BUG-006/report.md))
- **Suspected cause**: `backend/src/controllers/generate.controller.js:69-72` passes `body: req.body` directly to `logger.info`.
- **Regression of**: Zero-retention / Privacy rule
- **Related test case IDs**: TC-PRIV-004
- **Suggested fix**: Log only non-sensitive metadata (`appType`, `detailLevel`, `testFocus`, `requirementLength: req.body.requirement?.length`) in `generate.controller.js` and add a redaction filter in `backend/src/utils/logger.js`.

<a id="bug-007"></a>
### BUG-007: Cross-tenant case ID collision in caseReview.service causes owner 403 on PATCH /cases/:id/approval and cross-suite leakage

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: `APPR` | **Page URL**: `http://localhost:5000/api/v1/cases/:id/approval` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Multiple users/suites exist containing non-unique case key `TC_FUNC_001`
- **Steps to reproduce**:
  1. Fetch User A's cases via `GET /api/v1/cases?suiteId=<UserA_suiteId>` (returns `id: 'TC_FUNC_001'`)
  2. Call `PATCH /api/v1/cases/TC_FUNC_001/approval` with `{ action: 'approve', version: 1 }` as User A
- **Expected**: User A (suite owner) approves their case with HTTP 200.
- **Actual**: Server returned `403 PERMISSION_DENIED: Viewers do not have permission to approve, reject, or reset test cases.` because `getCaseWithDetails` scanned `listSessions({ status: 'all' })` without `userId`, matched an earlier user's suite having `TC_FUNC_001`, cached it globally in `inMemoryTestCases`, and `resolveSuiteAccess` fell back to `user.role = 'user'` instead of 404.
- **Evidence**: `BUG-007/api-run.txt` ([folder](./BUG-007/report.md))
- **Suspected cause**: `backend/src/services/caseReview.service.js:102-108,132,167` queries sessions without `userId`, caches cases by non-unique key `TC_FUNC_001`, and falls back to `user.role` for non-members.
- **Regression of**: N/A
- **Related test case IDs**: TC-APPR-001, TC-APPR-005, TC-CASE-007, TC-SEC-002
- **Suggested fix**: Scope `getCaseWithDetails` by `userId` and optional `suiteId`, key in-memory maps by `${suiteId}:${caseId}` (or UUID), and remove the `else if (user.role)` fallback in `resolveSuiteAccess` so non-members always receive 404.

<a id="bug-008"></a>
### BUG-008: Protected API middleware accepts JWT in URL query parameter (?token=)

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: `SEC` | **Page URL**: `http://localhost:5000/api/v1/auth/me?token=...` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Valid JWT for User A
- **Steps to reproduce**:
  1. Send `GET /api/v1/auth/me?token=<UserA_JWT>` with no `Authorization` header
- **Expected**: Rejected with HTTP 401 Unauthorized; JWTs must never be accepted in URL query strings.
- **Actual**: Returned HTTP 200 OK with User A's profile (`TC-SEC-010` failed).
- **Evidence**: `BUG-008/api-run.txt` ([folder](./BUG-008/report.md))
- **Suspected cause**: `backend/src/middleware/auth.middleware.js:9-11` reads `req.query.token` on all protected endpoints.
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-010
- **Suggested fix**: Remove `req.query.token` parsing from `protect` and `optionalProtect` in `auth.middleware.js`; authenticate exclusively via `Authorization: Bearer` header or HttpOnly cookies.

<a id="bug-009"></a>
### BUG-009: Coverage and gap metrics disagree across Suite Detail, Intelligence, Traceability, and Workspace for the same suite

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Data
- **Area**: `SUITE` | **Page URL**: `http://localhost:5173/app/test-suites/0a104725-e84c-4a54-9cf8-231e8d096323` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: User A seeded suite `0a104725-e84c-4a54-9cf8-231e8d096323` (8 cases, 3 requirements, 2 linked)
- **Steps to reproduce**:
  1. Open `/app/test-suites/0a104725-e84c-4a54-9cf8-231e8d096323`
  2. Compare KPI card (`67% LINKED`), Insights banner (`4 coverage gaps`), and tab (`Coverage 95%`)
  3. Compare with `/app/intelligence` (`1 DETECTED` gap) and `/app/workspace` Recent Work card (`58% coverage`)
- **Expected**: All pages display identical linked %, coverage %, and gap counts derived from one canonical source of truth.
- **Actual**: Suite Detail shows `67% LINKED` alongside `Coverage 95%` tab and `4 coverage gaps`; Workspace Recent Work shows `58% coverage`; Intelligence shows `1 DETECTED` gap; Traceability shows `1 uncovered` + `2 unverified`.
- **Evidence**: `BUG-009/suite-detail-1440.png` ([folder](./BUG-009/report.md))
- **Suspected cause**: Suite Detail tab uses legacy `quality.coverageConfidence` (`95%`) and Workspace Recent Work uses `58%`, while Intelligence/Traceability compute `qualityMetricsService` `linkedPct` (`67%`) and divergent gap counters.
- **Regression of**: Known Issue #2
- **Related test case IDs**: TC-SUITE-001, TC-INTEL-001, TC-TRACE-001
- **Suggested fix**: Remove `coverageConfidence` and legacy percentages from Suite Detail tabs and Workspace Recent Work cards; bind every page to `qualityMetricsService` `linkedPct`, `verifiedPct`, and canonical gap list.

<a id="bug-010"></a>
### BUG-010: GET /api/v1/suites/:id/requirements throws 500 ReferenceError: user is not defined

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Functional
- **Area**: `REQ` | **Page URL**: `http://localhost:5000/api/v1/suites/:id/requirements` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Authenticated user requesting suite requirements
- **Steps to reproduce**:
  1. Send authenticated `GET /api/v1/suites/<suiteId>/requirements`
- **Expected**: Returns 200 with suite requirements (or 403/404 for another user's suite).
- **Actual**: Endpoint crashes with HTTP 500 `ReferenceError: user is not defined`.
- **Evidence**: `BUG-010/api-run.txt` ([folder](./BUG-010/report.md))
- **Suspected cause**: `backend/src/services/caseReview.service.js:1286-1288` declares parameter `userId` but passes undefined variable `user` into `this.resolveSuiteAccess(suiteId, user)`.
- **Regression of**: N/A
- **Related test case IDs**: TC-REQ-001, TC-REQ-010, TC-SEC-002
- **Suggested fix**: Pass `userId` (or full `req.user` from controller) into `this.resolveSuiteAccess(suiteId, userId)` at `caseReview.service.js:1288`.

<a id="bug-011"></a>
### BUG-011: GET /api/v1/runs returns HTTP 200 instead of 501 FEATURE_DISABLED when FEATURE_TEST_RUNS=false

- **Severity**: S2 Major | **Priority**: P0 | **Status**: New | **Type**: Functional
- **Area**: `RUNS` | **Page URL**: `http://localhost:5000/api/v1/runs` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: `FEATURE_TEST_RUNS` is `false` (default)
- **Steps to reproduce**:
  1. Send authenticated `GET /api/v1/runs`
- **Expected**: All run API routes return HTTP 501 `FEATURE_DISABLED` while the execution feature flag is off.
- **Actual**: `POST /api/v1/runs` returns 501 `FEATURE_DISABLED`, but `GET /api/v1/runs` returns HTTP 200 OK.
- **Evidence**: `BUG-011/api-run.txt` ([folder](./BUG-011/report.md))
- **Suspected cause**: `backend/src/routes/execution.routes.js` applies the feature-flag guard only to write/trigger routes and omits `GET /runs`.
- **Regression of**: N/A
- **Related test case IDs**: TC-RUNS-007
- **Suggested fix**: Apply the `requireExecutionFeature` 501 middleware at the top of `execution.routes.js` (or on all `/api/v1/runs` routes) whenever `FEATURE_TEST_RUNS !== 'true'`.

<a id="bug-012"></a>
### BUG-012: Requirement min/max length validation mismatches between Workspace UI (15–3000) and backend Joi schema (20–2000)

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `WS` | **Page URL**: `http://localhost:5173/app/workspace & http://localhost:5000/api/v1/generate` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in on `/app/workspace`
- **Steps to reproduce**:
  1. Submit a 3000-char requirement (allowed by `maxLength=3000` UI counter) to `POST /api/v1/generate`
  2. Submit an 18-char requirement (accepted by UI `<15` check) to `POST /api/v1/generate`
- **Expected**: Both frontend and backend consistently enforce the same 3000-char maximum and minimum threshold.
- **Actual**: `POST /api/v1/generate` rejects 3000 chars with `400: Requirement is too long. Please keep it under 2000 characters` and rejects 18 chars with `minimum 20 characters` while UI says 15.
- **Evidence**: `BUG-012/exploratory-deep.json` ([folder](./BUG-012/report.md))
- **Suspected cause**: `backend/src/services/validation.service.js:7-8` sets `.min(20).max(2000)` while `frontend/pages/app/WorkspacePage.jsx:179,544,1521` uses `min=15` and `maxLength=3000`.
- **Regression of**: N/A
- **Related test case IDs**: TC-WS-002, TC-WS-003
- **Suggested fix**: Update `generateRequestSchema` in `validation.service.js` to `.min(20).max(3000)` and align `WorkspacePage.jsx` minimum check and helper copy to 20 characters.

<a id="bug-013"></a>
### BUG-013: Workspace file upload reads binary PDF/DOCX/EXE files with FileReader.readAsText() without type or size checks

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `WS` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in on `/app/workspace`
- **Steps to reproduce**:
  1. Upload `sample-requirements.pdf` via Upload file
  2. Upload `sample-requirements.docx`
  3. Upload `invalid-upload.exe`
- **Expected**: Valid `.pdf`/`.docx`/`.txt`/`.csv` files extract clean text; disallowed extensions (`.exe`) and oversized files (>5MB) are rejected with an error.
- **Actual**: PDF dumps raw `%PDF-1.4\n1 0 obj...` binary text, DOCX dumps raw `PK` ZIP binary, `.exe` is accepted and dumped into the textarea, and `.csv` is omitted from `accept`.
- **Evidence**: `BUG-013/exploratory-deep.json` ([folder](./BUG-013/report.md))
- **Suspected cause**: `frontend/pages/app/WorkspacePage.jsx:511-528` unconditionally calls `reader.readAsText(file)` with no MIME/extension or byte-size validation and no PDF/DOCX parser.
- **Regression of**: N/A
- **Related test case IDs**: TC-WS-005, TC-WS-006, TC-SEC-015
- **Suggested fix**: Validate file extension and size (<=5MB) before reading, add `.csv` to `accept`, and parse `.pdf` / `.docx` via a backend extraction endpoint or `pdfjs-dist` / `mammoth` instead of `readAsText`.

<a id="bug-014"></a>
### BUG-014: QA Copilot context card displays '0 test cases • 94% coverage' on Create Suite page when no suite is selected

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Content
- **Area**: `COPILOT` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in on `/app/workspace` with no active suite
- **Steps to reproduce**:
  1. Navigate to `/app/workspace`
  2. Click floating QA Copilot launcher
  3. Inspect Context card
- **Expected**: Context card shows 'No suite selected' with zero metrics and never displays coverage when there are 0 cases.
- **Actual**: Context card displays `Test Suite` and `0 test cases • 94% coverage`.
- **Evidence**: `BUG-014/copilot-workspace-1440.png` ([folder](./BUG-014/report.md))
- **Suspected cause**: `frontend/components/copilot/QaCopilotDrawer.jsx:115-117` falls back to hardcoded `94` (`return suite?.quality?.coverageConfidence || suite?.coverageConfidence || 94`) and renders the suite header even when `!suite`.
- **Regression of**: Known Issue #6
- **Related test case IDs**: TC-COPILOT-002
- **Suggested fix**: When `!suite` or `totalTestsCount === 0`, render 'No suite selected' with no numbers and remove the `|| 94` fallback in `QaCopilotDrawer.jsx`.

<a id="bug-015"></a>
### BUG-015: 'Import Jira' button on Workspace is enabled and inserts hardcoded fake JIRA-142 text instead of being hidden or Coming Soon

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `WS` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in on `/app/workspace`
- **Steps to reproduce**:
  1. Open `/app/workspace`
  2. Click `Import Jira` button above the requirement textarea
- **Expected**: Since Jira import is not built, the button must be hidden or open a Coming Soon dialog.
- **Actual**: Clicking `Import Jira` silently populates hardcoded `JIRA-142: Password Recovery Rate Limiting & Auth Audit` sample text.
- **Evidence**: `BUG-015/exploratory-deep.json` ([folder](./BUG-015/report.md))
- **Suspected cause**: `frontend/pages/app/WorkspacePage.jsx:531-540,1471-1480` binds `handleJiraImport` to a hardcoded template string.
- **Regression of**: Product design rule
- **Related test case IDs**: TC-WS-007
- **Suggested fix**: Hide the `Import Jira` button or route it through `ComingSoonContext.open('jiraImport')` until a real Jira integration is implemented.

<a id="bug-016"></a>
### BUG-016: Missing Content-Security-Policy header on frontend and backend, and Express exposes X-Powered-By

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Security
- **Area**: `SEC` | **Page URL**: `http://localhost:5000/api/v1/features & https://testnexa-ai.vercel.app` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Local & Vercel/Render Production
- **Preconditions**: Servers running
- **Steps to reproduce**:
  1. Inspect HTTP response headers on `https://testnexa-ai.vercel.app`, `https://testnexa-ai-1.onrender.com/api/v1/features`, and `http://localhost:5000/api/v1/features`
- **Expected**: Strict `Content-Security-Policy` present; `X-Powered-By` disabled.
- **Actual**: No `Content-Security-Policy` header on Vercel frontend or Render/local backend; backend responses expose `X-Powered-By: Express`.
- **Evidence**: `BUG-016/api-run.txt` ([folder](./BUG-016/report.md))
- **Suspected cause**: `vercel.json` omits `Content-Security-Policy` and `backend/src/server.js` neither disables `x-powered-by` nor sets a CSP header.
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-012
- **Suggested fix**: Call `app.disable('x-powered-by')` in `backend/src/server.js`, add a restrictive `Content-Security-Policy` in `vercel.json` and backend middleware.

<a id="bug-017"></a>
### BUG-017: Critical and serious axe-core accessibility violations across 14 public and application routes

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Accessibility
- **Area**: `A11Y` | **Page URL**: `http://localhost:5173/ (and /help, /app/workspace, /app/test-suites/:id, /app/test-cases, /app/risks, /app/intelligence, /app/runs)` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | 390x844 & 1440x900
- **Preconditions**: Run `@axe-core/playwright` across public and app routes
- **Steps to reproduce**:
  1. Run `npx playwright test --project=a11y` inside `testing/automation`
- **Expected**: Zero critical or serious axe-core violations across all pages at 390px and 1440px.
- **Actual**: Detected critical/serious violations: `aria-allowed-attr` (`/help`), `select-name` (`/app/test-suites/:id`), `aria-required-parent` & `nested-interactive` (`/app/risks`), `aria-required-children` (`/app/workspace`, `/app/intelligence`), `color-contrast` (`/`, `/help`, `/app/test-cases`, `/app/runs`), `label-content-name-mismatch`, and `scrollable-region-focusable` (`/app/traceability` at 390px).
- **Evidence**: `BUG-017/a11y-run.txt` ([folder](./BUG-017/report.md))
- **Suspected cause**: Missing `<select aria-label>` on Suite Detail filters, invalid ARIA grid/list roles on Risks & Workspace, nested interactive elements in Risk matrix/cards, and secondary text opacity below 4.5:1.
- **Regression of**: N/A
- **Related test case IDs**: TC-A11Y-001, TC-A11Y-002, TC-A11Y-003, TC-A11Y-009, TC-A11Y-010
- **Suggested fix**: Add accessible names to all `<select>` elements, fix ARIA parent/child/nested-interactive semantics in RisksPage and WorkspacePage, and raise secondary text contrast to >= 0.72 white on `#000000`.

<a id="bug-018"></a>
### BUG-018: Login keyboard Tab order jumps from Email input to 'Forgot password?' link instead of Password input

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Accessibility
- **Area**: `AUTH` | **Page URL**: `http://localhost:5173/login` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed out on `/login`
- **Steps to reproduce**:
  1. Focus Email input and type email
  2. Press `Tab` once
  3. Type password and press `Enter`
- **Expected**: `Tab` from Email focuses Password input, and `Enter` submits the login form.
- **Actual**: `Tab` focuses the `'Forgot password?'` link positioned before Password in DOM order, causing `Enter` to navigate to `/forgot-password` (`TC-AUTH-015` failed).
- **Evidence**: `BUG-018/auth-login-1440.png` ([folder](./BUG-018/report.md))
- **Suspected cause**: `frontend/pages/LoginPage.jsx` places the `<Link to='/forgot-password'>` element in the label row before the password `<input>` in DOM order.
- **Regression of**: N/A
- **Related test case IDs**: TC-AUTH-015, TC-A11Y-004
- **Suggested fix**: Move `'Forgot password?'` after the password `<input>` in DOM order (using CSS flex/grid ordering if needed visually) so keyboard Tab flows Email -> Password -> Submit.

<a id="bug-019"></a>
### BUG-019: GET /api/v1/status database health check fails with TypeError and always reports 'degraded'

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `HELP` | **Page URL**: `http://localhost:5000/api/v1/status` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Backend running with healthy Supabase connection (`/ready` returns `READY`)
- **Steps to reproduce**:
  1. Send `GET http://localhost:5000/api/v1/status`
  2. Inspect `status` and `components`
- **Expected**: Reports `status: 'operational'` when API, Supabase DB, and AI provider are healthy.
- **Actual**: Returns `status: 'degraded'` with component `database: { status: 'degraded', message: "Cannot read properties of undefined (reading 'from')" }`.
- **Evidence**: `BUG-019/exploratory-deep.json` ([folder](./BUG-019/report.md))
- **Suspected cause**: `backend/src/services/status.service.js` invokes `.from(...)` on an undefined `supabase` client property instead of `supabaseService.client`.
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-007
- **Suggested fix**: Fix the Supabase client reference in `status.service.js` to use `supabaseService.client.from('users')` (or `supabaseService.checkHealth()`).

<a id="bug-020"></a>
### BUG-020: HelpHeader reads wrong localStorage keys ('user'/'auth_user'), shows Sign in while logged in, and links to broken /app/suites

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `HELP` | **Page URL**: `http://localhost:5173/help` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in as User A (`testnexa_token` and `testnexa_user` set in `localStorage`)
- **Steps to reproduce**:
  1. Sign in as User A
  2. Navigate to `/help`
  3. Inspect top-right header CTAs
- **Expected**: Help header recognizes authenticated user, displays user menu linking to `/app/test-suites`, and signs out cleanly.
- **Actual**: Header displays `Sign in` / `Get started` as if signed out; `HelpHeader.jsx` also points to non-existent `/app/suites` and fails to clear `testnexa_token`/`testnexa_user` on sign out.
- **Evidence**: `BUG-020/exploratory-deep.json` ([folder](./BUG-020/report.md))
- **Suspected cause**: `frontend/components/help/HelpHeader.jsx:14,20-22,92` reads `'user'` / `'auth_user'` instead of `'testnexa_user'` and links to `/app/suites`.
- **Regression of**: N/A
- **Related test case IDs**: TC-HELP-001, TC-HELP-011
- **Suggested fix**: Consume `useAuth()` in `HelpHeader.jsx` (or read `testnexa_user`) and change `/app/suites` link to `/app/test-suites`.

<a id="bug-021"></a>
### BUG-021: Risks summary reports 'N risks evaluated (0 derived, 0 generated)' and GET /api/v1/risks?suiteId=all returns empty

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Data
- **Area**: `RISK` | **Page URL**: `http://localhost:5173/app/risks & http://localhost:5000/api/v1/risks?suiteId=all` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: User A has 2 suites generating 7 derived risks
- **Steps to reproduce**:
  1. Open `/app/risks` as User A
  2. Inspect the subtitle pill below 'Risks'
  3. Call `GET /api/v1/risks?suiteId=all` directly
- **Expected**: Subtitle provenance counts sum to Total Risks (`7 derived, 0 generated`), and `?suiteId=all` returns all user risks.
- **Actual**: UI displays `7 risks evaluated (0 derived, 0 generated)`, and `GET /api/v1/risks?suiteId=all` returns `data: []` when `suiteId=all` is passed literally.
- **Evidence**: `BUG-021/risks-1440.png` ([folder](./BUG-021/report.md))
- **Suspected cause**: `RisksPage.jsx` expects `summary.derivedCount` / `summary.generatedCount` fields that differ from backend payload keys, and `risk.controller.js` treats `'all'` as a literal `suite_id` unless omitted.
- **Regression of**: Known Issue #3
- **Related test case IDs**: TC-RISK-001, TC-RISK-003, TC-RISK-004
- **Suggested fix**: Normalize `suiteId === 'all'` to `null` in `risk.controller.js` and align provenance field names (`bySource.derived` / `derivedCount`) between `risk.service.js` and `RisksPage.jsx`.

<a id="bug-022"></a>
### BUG-022: TestCasesPage displays Pending cases as 'ready' and still exposes a 'Draft' quick-filter tab

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: `CASE` | **Page URL**: `http://localhost:5173/app/test-cases` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: User A has 8 unapproved (`Pending`) test cases in seeded suite
- **Steps to reproduce**:
  1. Open `/app/test-cases`
  2. Inspect the quick-filter tabs (`All Active`, `Draft`, `Ready`, `Needs Review`, `Archived`)
  3. Inspect the status pill on `TC_FUNC_001` (which is `Pending` on Suite Detail)
- **Expected**: No 'Draft' status tab exists, and unapproved cases reflect Pending / Needs Review status consistently.
- **Actual**: `Draft` tab is rendered and `TC_FUNC_001` displays `ready` instead of `Pending`/`Needs Review`.
- **Evidence**: `BUG-022/case-workspace-1440.png` ([folder](./BUG-022/report.md))
- **Suspected cause**: `frontend/pages/app/TestCasesPage.jsx:33,66-84` includes `['draft', 'Draft']` in `QUICK_FILTERS` and `getLifecycle()` defaults unapproved cases without `status: 'pending'` to `'ready'`.
- **Regression of**: Known Issue #1 / Approval separation rule
- **Related test case IDs**: TC-CASE-001, TC-APPR-009, TC-SUITE-002
- **Suggested fix**: Remove the `Draft` filter tab from `TestCasesPage.jsx` and map `approval_status === 'pending'` directly rather than defaulting to `ready`.

<a id="bug-023"></a>
### BUG-023: Sidebar footer user card obscures 'Traceability' and 'Failure Trends' nav items at 1280x720

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: `SHELL` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c | Chromium 1.62.1 | Windows 11 | 1280x720
- **Preconditions**: Signed in at `1280x720` viewport
- **Steps to reproduce**:
  1. Set viewport to `1280x720`
  2. Open `/app/workspace`
  3. Inspect bottom sidebar items with `document.elementFromPoint`
- **Expected**: All sidebar navigation items are reachable and never hidden behind the fixed user footer card.
- **Actual**: `Traceability` and `Failure Trends` are obscured underneath `.app-sidebar__footer` / `.app-sidebar__user-role` (`TC-SHELL-001` failed), and `Recommendations`/`Maintenance`/`SYSTEM` sit below the fold.
- **Evidence**: `BUG-023/resp-workspace-1280x720.png` ([folder](./BUG-023/report.md))
- **Suspected cause**: `frontend/styles/app/AppSidebar.css` overlaps the scrollable nav container with the sticky/absolute `.app-sidebar__footer` without bottom padding or proper flex scroll containment.
- **Regression of**: Known Issue #12
- **Related test case IDs**: TC-SHELL-001
- **Suggested fix**: Make `.app-sidebar` a `height: 100vh; display: flex; flex-direction: column;` container with `flex: 1; min-height: 0; overflow-y: auto` on `.app-sidebar__nav` and non-overlapping `flex-shrink: 0` on `.app-sidebar__footer`.

<a id="bug-024"></a>
### BUG-024: Help documentation claims unsupported export formats (Playwright Python, Cypress, Gherkin) and contains realistic password sample

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Content
- **Area**: `HELP` | **Page URL**: `http://localhost:5173/help/export/export-formats` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Navigate to `/help` and `/help/export/export-formats`
- **Steps to reproduce**:
  1. Open `/help/export/export-formats`
  2. Compare listed export formats against actual app export options (Playwright JS `.spec.js`, CSV, JSON, PDF)
  3. Inspect code snippet line 29 and `HelpPage.jsx:499`
- **Expected**: Help articles describe only real supported features and formats, and use placeholder credentials.
- **Actual**: `export-formats.mdx` documents Playwright Python, Cypress, and Gherkin `.feature` exports (none implemented) and uses `'CorrectPassword123!'`; `HelpPage.jsx:499` still mentions `'Restore previous sessions, review snapshots'`; `create-your-first-test-suite.mdx` lists `Hybrid` platform and `Exhaustive` depth.
- **Evidence**: `BUG-024/help-hub-1440.png` ([folder](./BUG-024/report.md))
- **Suspected cause**: Help MDX files and legacy `HelpPage.jsx` were not updated to match implemented export and workspace behavior.
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-005, TC-HELP-006
- **Suggested fix**: Update `export-formats.mdx`, `HelpHubPage.jsx` FAQ-5, `create-your-first-test-suite.mdx`, and `HelpPage.jsx` to document only actual export formats (Playwright JS, CSV, JSON, PDF), actual platform/depth names, and placeholder `<valid_password>`.

<a id="bug-001"></a>
### BUG-001: Tracked debug dumps, user/record IDs, and ad-hoc scripts committed in git repository

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: Privacy
- **Area**: `PRIV` | **Page URL**: `Repository root & backend/` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Git / Windows 11
- **Preconditions**: Repository cloned at HEAD
- **Steps to reproduce**:
  1. Run `git ls-files` at repo root
  2. Inspect tracked files in root and `backend/`
- **Expected**: No debug dumps, raw AI responses, user/record IDs, ad-hoc test scripts, or rendered report artifacts are tracked in git.
- **Actual**: Git tracks `backend/db_output.json` (UTF-16), `backend/debug-hist.json` (contains user/record IDs), `backend/final_absolute_verification.json`, `backend/last_ai_raw.txt`, `backend/brute-force-v2.js`, `backend/test-*.ps1`, `backend/test-*.js`, `ag.html`, `fetch_test.html`, `main.js`, `styles.css`, and root `Testnexa_AI_Final_Report*` PDFs/SVGs.
- **Evidence**: `BUG-001/hygiene-tracked-files.txt` ([folder](./BUG-001/report.md))
- **Suspected cause**: Root `.gitignore` does not exclude `db_output.json`, `debug-*.json`, `last_ai_raw.txt`, `*.ps1`, or report artifacts committed prior to cleanup.
- **Regression of**: Known Issue #17
- **Related test case IDs**: TC-PRIV-010
- **Suggested fix**: Remove all debug dumps, ad-hoc `.ps1`/`.js` test scripts, and generated report PDFs/SVGs from git tracking (`git rm`), add matching patterns to `.gitignore`, and rewrite git history with `git filter-repo` if any tracked dump ever contained real user credentials or PII.

<a id="bug-025"></a>
### BUG-025: 97+ non-monochrome colors (sky-blue #7DD3FC, green #34D399, amber, red, blue) violate strict black-and-white theme

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: `SHELL` | **Page URL**: `http://localhost:5173/ (and /login, /help, /app/test-cases, /app/settings)` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Open public or app pages
- **Steps to reproduce**:
  1. Run `theme-bw.spec.ts` or inspect `frontend/styles/theme-tokens.css` and screenshots (`resp-home-320x568.png`, `settings-members-1440.png`, `case-workspace-1440.png`, `help-hub-1440.png`)
- **Expected**: Strict black-and-white monochrome palette throughout; zero green, blue, amber, red, yellow, cyan, or purple.
- **Actual**: `theme-tokens.css` defines `--accent: #7DD3FC` (ice blue), `--ok: #34D399` (green), `--warn: #FBBF24` (amber), `--fail: #F87171` (red). Rendered UI shows blue focus ring on Settings close button, blue border on `Configure Playwright`, blue cookie icon, sky-blue logo SVG & workspace badge, green active row and `+ Create Test Case` in `/app/test-cases`, and green `Some systems degraded` in Footer.
- **Evidence**: `BUG-025/settings-members-1440.png` ([folder](./BUG-025/report.md))
- **Suspected cause**: `frontend/styles/theme-tokens.css:20-48`, `index.css`, `TestNexaLogo.jsx`, `AppSidebar.jsx:452`, `BrandIntro.jsx:121`, `SettingsModal.css`, and `TestCases.css` retain color tokens.
- **Regression of**: Known Issue #13
- **Related test case IDs**: TC-SHELL-012, TC-A11Y-008
- **Suggested fix**: Set `--accent: #FFFFFF`, `--ok`, `--warn`, `--fail` to grayscale values in `theme-tokens.css` and `index.css`, and replace all non-grayscale hex/RGB values in `TestNexaLogo.jsx`, `AppSidebar.jsx`, `TestCases.css`, `HelpPage.css`, and `SettingsModal.css` with white/grayscale tokens.

<a id="bug-026"></a>
### BUG-026: Top-bar breadcrumb displays forbidden 'Application' label and Test Cases page renders duplicate breadcrumbs

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: `SHELL` | **Page URL**: `http://localhost:5173/app/test-cases (and /app/quality-insights, /app/failure-trends, /app/maintenance)` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in as User A
- **Steps to reproduce**:
  1. Visit `/app/test-cases`, `/app/quality-insights`, `/app/failure-trends`, `/app/maintenance`
  2. Inspect top header breadcrumb and page body
- **Expected**: Exactly one breadcrumb per page with an accurate section name; 'Application' must never appear.
- **Actual**: Top header displays `'Application'` on all 4 routes, and `/app/test-cases` renders a second breadcrumb (`Quality / Test Suites / All Test Cases`) directly beneath it.
- **Evidence**: `BUG-026/case-workspace-1440.png` ([folder](./BUG-026/report.md))
- **Suspected cause**: `frontend/components/app/AppHeader.jsx:79` falls back to `{ section: 'Application', ... }` for routes missing from `getBreadcrumb()`, and `TestCasesPage.jsx` renders an inline breadcrumb.
- **Regression of**: Known Issue #14
- **Related test case IDs**: TC-SHELL-004
- **Suggested fix**: Add route mappings in `AppHeader.jsx` for `/app/test-cases`, `/app/quality-insights`, `/app/failure-trends`, and `/app/maintenance` (removing the `'Application'` fallback) and remove the duplicate inline breadcrumb from `TestCasesPage.jsx`.

<a id="bug-027"></a>
### BUG-027: Inconsistent brand spelling ('TestNexa' and 'TESTNEXA AI') across sidebar, cookie banner, and UI copy

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Content
- **Area**: `SHELL` | **Page URL**: `http://localhost:5173/ & http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Any page
- **Steps to reproduce**:
  1. Open `/` cookie banner and `/app/workspace` sidebar
  2. Search frontend source for `'TestNexa'` and `'TESTNEXA AI'`
- **Expected**: One consistent brand spelling `'Testnexa'` everywhere.
- **Actual**: Sidebar brand displays `TESTNEXA AI` (`AppSidebar.jsx:140`), cookie banner displays `TestNexa` (`CookieConsentBanner.jsx:118`), and 185 `'TestNexa'` + 28 `'TESTNEXA AI'` occurrences exist across `frontend/`.
- **Evidence**: `BUG-027/hygiene-audit-summary.txt` ([folder](./BUG-027/report.md))
- **Suspected cause**: Mixed casing left in `AppSidebar.jsx`, `CookieConsentBanner.jsx`, `CompetitionFinalCTA.jsx`, `Hero.jsx`, and `index.html`.
- **Regression of**: Brand rule
- **Related test case IDs**: TC-HELP-010
- **Suggested fix**: Standardize all visible brand copy and `<title>` metadata to `Testnexa`.

<a id="bug-028"></a>
### BUG-028: Test type vocabulary differs across Workspace ('Validation', 'Traceability') and Settings ('Regression', 'Performance')

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Data
- **Area**: `WS` | **Page URL**: `http://localhost:5173/app/workspace & http://localhost:5173/app/settings/preferences` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in
- **Steps to reproduce**:
  1. Open `/app/workspace` -> Test suite includes chips
  2. Open Settings -> Preferences -> Default test types grid
- **Expected**: One shared test-type vocabulary everywhere: `functional`, `negative`, `edge`, `non-functional`, `security`, `api`.
- **Actual**: Workspace displays `Functional, Negative, Edge cases, Validation, Security vectors, Traceability`; Settings Preferences displays `Functional, Negative, Edge cases, Security, Regression, Performance`.
- **Evidence**: `BUG-028/settings-preferences-1440.png` ([folder](./BUG-028/report.md))
- **Suspected cause**: Hardcoded option arrays in `WorkspacePage.jsx` and `SettingsModal.jsx` diverge from `CANONICAL_TEST_TYPES`.
- **Regression of**: Vocabulary design rule
- **Related test case IDs**: TC-WS-009, TC-SET-008, TC-CASE-010
- **Suggested fix**: Create one shared `TEST_TYPE_OPTIONS` constant (`functional`, `negative`, `edge`, `non-functional`, `security`, `api`) and consume it across Workspace, Settings, Cases, and Recommendations.

<a id="bug-029"></a>
### BUG-029: Requirement key format inconsistent across pages (REQ_001 vs REQ_REG_001 vs REQ-AUTH-001 vs REQ-323)

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Data
- **Area**: `REQ` | **Page URL**: `http://localhost:5173/app/traceability & /app/test-suites/:id & /app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: User A seeded suite
- **Steps to reproduce**:
  1. Inspect requirement key placeholder on `/app/workspace` (`REQ-AUTH-001`)
  2. Inspect Recent Work card on `/app/workspace` (`REQ-323`)
  3. Inspect Case drawer on `/app/test-suites/:id` (`REQ_REG_001`) vs `/app/traceability` (`REQ_001`)
- **Expected**: One consistent key format `REQ_<SUITE>_<NNN>` everywhere.
- **Actual**: Four distinct key formats appear across the UI (`REQ_001`, `REQ_REG_001`, `REQ-AUTH-001`, `REQ-323`).
- **Evidence**: `BUG-029/traceability-1440.png` ([folder](./BUG-029/report.md))
- **Suspected cause**: Requirement extraction, UI placeholders, and Recent Work summary cards format keys independently.
- **Regression of**: Known Issue #16
- **Related test case IDs**: TC-REQ-002
- **Suggested fix**: Standardize key normalization in `qualityMetrics.service.js` and UI placeholders/cards to emit `REQ_<SUITE>_<NNN>`.

<a id="bug-030"></a>
### BUG-030: Copilot FAB overlaps Workspace bottom action bar at 1280x720 and 320x568; sticky bar crowds 320px screen & clips Quick Examples

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: `RESP` | **Page URL**: `http://localhost:5173/app/workspace` | **Frequency**: Always
- **Environment**: Commit 081885c | Chromium 1.62.1 | 1280x720 & 320x568
- **Preconditions**: Signed in on `/app/workspace`
- **Steps to reproduce**:
  1. Open `/app/workspace` at `1280x720` and `320x568`
  2. Inspect bottom-right corner and Quick Examples chips
- **Expected**: Floating Copilot button never overlaps primary form controls; Quick Examples chips do not clip; sticky action bar leaves ample reading space on small phones.
- **Actual**: Copilot launcher/close button overlaps `Skip to direct generation ->` at 1280px/1440px and `Save draft` at 320px; stacked sticky action bar consumes ~45% of 320x568 height; Quick Examples chips clip mid-text (`Password Rese...`, `User Registration & Email Verifi`).
- **Evidence**: `BUG-030/resp-workspace-1280x720.png` ([folder](./BUG-030/report.md))
- **Suspected cause**: Fixed bottom-right Copilot FAB lacks right margin offset for `.app-workspace-action-bar`, and `.app-workspace-examples` lacks flex-wrap.
- **Regression of**: Known Issue #8
- **Related test case IDs**: TC-COPILOT-012, TC-WS-015, TC-RESP-001, TC-RESP-011
- **Suggested fix**: Add right padding on `.app-workspace-action-bar` (or relocate Copilot trigger to header/docked bar), wrap Quick Examples chips cleanly, and un-stick or compact the action bar below 480px.

<a id="bug-031"></a>
### BUG-031: TestCasesPage at 390x844 clips filter tabs, overflows Suite dropdown, wraps '8 case s' mid-word, and renders 10.88px text

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: `RESP` | **Page URL**: `http://localhost:5173/app/test-cases` | **Frequency**: Always
- **Environment**: Commit 081885c | Chromium 1.62.1 | 390x844, 768x1024, 2560x1440
- **Preconditions**: Signed in on `/app/test-cases`
- **Steps to reproduce**:
  1. Open `/app/test-cases` at `390x844`
  2. Inspect filter tabs, `Suite:` combobox, `8 cases` badge, and `View Suite` button font size
- **Expected**: No clipped tabs, no overflowing dropdowns, no mid-word splits, and all button/body text >= 12px.
- **Actual**: `Needs Review` tab is clipped under `Group by Suite`, `All Test Cases (8)` dropdown extends past right card edge, `8 cases` splits as `8 / case / s`, and `View Suite` computes to `10.88px`.
- **Evidence**: `BUG-031/resp-test-cases-390x844.png` ([folder](./BUG-031/report.md))
- **Suspected cause**: `frontend/styles/app/TestCases.css` uses tight fixed widths without responsive wrapping and sets `0.68rem` (`10.88px`) on `.tc-view-suite-btn`.
- **Regression of**: N/A
- **Related test case IDs**: TC-RESP-002, TC-RESP-008, TC-RESP-010
- **Suggested fix**: Stack tabs and view-mode toggle below 640px, set `min-width: 0; max-width: 100%` on the suite selector, use `white-space: nowrap` on case count badges, and raise minimum font size to `0.75rem` (12px).

<a id="bug-032"></a>
### BUG-032: Suite detail clips Status column ('Not e...'); Traceability wraps metadata mid-word ('We b', 'Verifie d') and overlaps 'Run tests SOON'

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: `RESP` | **Page URL**: `http://localhost:5173/app/test-suites/:id & /app/traceability` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 & 390x844
- **Preconditions**: Signed in with suite open
- **Steps to reproduce**:
  1. Open `/app/test-suites/<id>` with right case panel open -> inspect Status column
  2. Open `/app/traceability` at 1440px and 390px -> inspect metadata row and `Run tests` button
- **Expected**: Status column unclipped; metadata tokens stay intact on one line/chip; `SOON` tag sits cleanly beside button label.
- **Actual**: Suite detail Status column clips to `Not e...`; Traceability metadata breaks `Web` into `We b` (1440px) / `W eb` (390px) and `Verified` into `Verifie d`; `SOON` tag overlaps `Run tests` text; `Configure Playwright` wraps `SOO / N`.
- **Evidence**: `BUG-032/traceability-1440.png` ([folder](./BUG-032/report.md))
- **Suspected cause**: Missing `white-space: nowrap` / flex-wrap on metadata pills and `.cs-tag-soon` inside narrow buttons; Suite Detail table container lacks horizontal scroll/flex shrink.
- **Regression of**: N/A
- **Related test case IDs**: TC-SUITE-010, TC-TRACE-012, TC-RESP-010
- **Suggested fix**: Add `white-space: nowrap` to platform/metric meta chips and `.cs-tag-soon`, widen or horizontally scroll the Suite Detail table when the case drawer is open, and flex-align `RunButton` labels.

<a id="bug-033"></a>
### BUG-033: Marketing CTA footer hardcodes green 'ALL SYSTEMS OPERATIONAL' & dead /help/playwright link; ComingSoon doc link opens raw markdown

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: UI
- **Area**: `HELP` | **Page URL**: `http://localhost:5173/ & ComingSoonDialog` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Load `/` or click any Run button
- **Steps to reproduce**:
  1. Scroll to bottom CTA footer on `/` -> inspect status pill and `Playwright Runner` link (`/help/playwright`)
  2. Click any Run button -> click `View documentation` (`/docs/TEST_EXECUTION.md`)
- **Expected**: Status indicator queries `/api/v1/status` in B&W and all documentation links resolve to rendered Help articles.
- **Actual**: `CompetitionFinalCTA.jsx` hardcodes a green dot + `'ALL SYSTEMS OPERATIONAL'` and links to `/help/playwright` (not a valid article); `ComingSoonDialog` links to `/docs/TEST_EXECUTION.md` which renders raw unstyled markdown.
- **Evidence**: `BUG-033/exploratory-deep.json` ([folder](./BUG-033/report.md))
- **Suspected cause**: `frontend/components/CompetitionFinalCTA.jsx:86-112` and `frontend/components/common/ComingSoonDialog.jsx:154` use hardcoded paths/markup.
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-001, TC-HELP-007
- **Suggested fix**: Point both links to `/help/execution/test-execution` and reuse the live `/api/v1/status` hook (in B&W) inside `CompetitionFinalCTA.jsx`.

<a id="bug-034"></a>
### BUG-034: TestSuitesListPage retains 'Draft (0)' filter option, and 'npm run lint' fails with 2,867 errors

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Functional
- **Area**: `SUITE` | **Page URL**: `http://localhost:5173/app/test-suites & Repo root` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Signed in on `/app/test-suites`; run `npm run lint`
- **Steps to reproduce**:
  1. Open status filter dropdown on `/app/test-suites`
  2. Run `npm run lint` at repo root
- **Expected**: No 'Draft' status option exists anywhere; `npm run lint` exits 0.
- **Actual**: `TestSuitesListPage.jsx:708` includes `<option value="draft">Draft (0)</option>`; `npm run lint` exits 1 with 2,867 errors (scanning `backend/`, `main.js`, `scripts/` with browser ESM rules).
- **Evidence**: `BUG-034/frontend-lint-tail.txt` ([folder](./BUG-034/report.md))
- **Suspected cause**: `TestSuitesListPage.jsx:708` was missed during Draft removal; `eslint.config.js:8` ignores only `['dist']` instead of ignoring `backend`, `main.js`, `scripts`, `tests`.
- **Regression of**: Known Issue #1
- **Related test case IDs**: TC-SUITE-002
- **Suggested fix**: Remove the `draft` option from `TestSuitesListPage.jsx` and scope `eslint.config.js` to `frontend/**/*.{js,jsx}` (or add proper ignores).

<a id="bug-035"></a>
### BUG-035: npm audit reports 3 critical / 9 high backend and 1 critical / 16 high frontend vulnerabilities; /health exposes memory stats

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Security
- **Area**: `SEC` | **Page URL**: `http://localhost:5000/health & package.json` | **Frequency**: Always
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Preconditions**: Dependencies installed; backend running
- **Steps to reproduce**:
  1. Run `npm audit --json` at root and in `backend/`
  2. Fetch `GET /health`
- **Expected**: Zero critical/high known vulnerabilities in production deps; `/health` returns minimal `{ status: 'OK' }`.
- **Actual**: Frontend has 1 critical (`cross-spawn`) + 16 high (`axios`, `react-router`, `vite`, `rollup`, `postcss`, etc.); Backend has 3 critical (`cross-spawn`, `protobufjs`, `proxy-addr`) + 9 high (`axios`, `body-parser`, `joi`, `nodemailer`, `ws`, etc.); `/health` exposes `process.memoryUsage()` and `uptime`.
- **Evidence**: `BUG-035/hygiene-audit-summary.txt` ([folder](./BUG-035/report.md))
- **Suspected cause**: Outdated package lockfiles and `backend/src/server.js:157-164` returning `process.memoryUsage()`.
- **Regression of**: N/A
- **Related test case IDs**: TC-PRIV-011
- **Suggested fix**: Upgrade vulnerable packages (`npm audit fix` / major bumps for `react-router-dom`, `axios`, `vite`, `nodemailer`, `joi`) and strip `memory` from unauthenticated `/health` responses.
