# Testnexa AI — Master Test Plan

## 1. Document Control & Environment Baseline
- **Application Under Test (AUT)**: Testnexa AI (Requirements → Reviewed Test Suites)
- **Repository**: `github.com/KISHOR403/Testnexa-Ai`
- **Commit SHA Tested**: `081885c1cd42e54057794a6bd978d16b8313e795` (`081885c fix(docker): copy scripts and content directories for frontend build step`)
- **Frontend Stack**: React 19.2.0, Vite 7.2.4 / 7.3.1, React Router v7.12.0 (`http://localhost:5173`, deployed `https://testnexa-ai.vercel.app`)
- **Backend Stack**: Node.js `v22.19.0`, Express 4.18.2, Supabase PostgreSQL, Gemini (`gemini-2.5-flash`) with OpenAI fallback (`http://localhost:5000/api/v1`, deployed `https://testnexa-ai-1.onrender.com/api/v1`)
- **OS & Browsers**: Windows 11 (`Microsoft Windows NT 10.0.26300.0`), Google Chrome `158.0.8127.108`, Microsoft Edge `158.0.4370.61`, Playwright Chromium (`1.62.1`), Playwright Firefox & WebKit (availability documented in run log)
- **Test Date**: 2026-12-05

## 2. Scope
### In Scope
1. **Static & Build Verification**: ESLint, frontend unit tests, production Vite build + Help prerender, backend unit/integration suite, `npm audit`, repo hygiene & theme token audit, security headers & CORS, Lighthouse (mobile & desktop).
2. **Functional & End-to-End Areas (21 Areas)**:
   - `AUTH` (Sign up, login, wrong-password enumeration, rate limit, logout, session expiry, Remember me, OAuth, password reset, caps lock, show/hide, autofill, open redirect, double-submit, keyboard)
   - `WS` (Create test suite wizard, 3000-char limit, paste, file upload, Jira import coming-soon/hidden, quick examples, depth/types, Analyze & Generate success/error/timeout/zero cases/double-click, cancel, dirty leave/refresh, zero-draft guarantee, sticky stepper/action bar)
   - `SUITE` (List & detail, single-source counts, zero-case/Draft ban, search, sort, filters, bulk select, archive+undo, row click, empty/loading/error states, duplicate disambiguation, bounded scroll panes)
   - `CASE` & `APPR` (Approve, undo, reject w/ reason, approve remaining, user+version audit, edit resets approval w/ warning, regenerate diff preview before Replace, preserve case key, version history & restore, 409 conflict, viewer RBAC, credential warning, last req link confirm, shortcuts)
   - `REQ` & `TRACE` (Sorted chips, `REQ_<SUITE>_<NNN>` format, drawer, source tag, linked vs verified wording, matrix legend & tooltips, row order parity, CSV/JSON/PDF export, exclusive status buckets)
   - `INTEL` & `RISK` (Metric parity with suite/traceability/coverage, `approval_status = approved`, happy-path functional excluded from risks, multi-suite risks, no execution-based widgets or false "All Quiet", gap rules, activity chart parity, filters, empty workspace)
   - `REC` (Preview before Add, shared vocabulary, duplicate flagging, idempotent Add, undo, cancel, rate-limit/error, gap deep links)
   - `COPILOT` (Single launcher per route, "No suite selected" state, existing-key citations, execution "not available" answer, prompt injection immunity, zero storage, Stop/Retry/rate limit/offline, once-per-session greeting, no overlap at 1280/1440)
   - `CICD` & `RUNS` (All run buttons open Coming Soon dialog with zero API calls, 501 `FEATURE_DISABLED` when flag off, GitHub connect state validation, webhook signature/replay/oversize, token shown once, ingestion idempotency)
   - `SET` (Profile popover & Settings nav open modal, `/app/settings/:section` deep links, Esc/backdrop/X close, focus trap/return, unclipped sections, active sessions list/revoke, preferences defaults, Billing/Integrations Coming Soon, export/delete account)
   - `HELP` (Zero dead links, search title/keyword/highlight, no-results, accurate feature docs, export list accuracy, live `/api/v1/status` reflection, support form validation & rate limit, brand spelling, signed-out Sign in)
   - `SHELL` (Reachable sidebar nav, active outline accuracy, single breadcrumb without "Application", unclipped titles, collapse/expand, 404/error, offline, back/forward, deep-link reload)
3. **Cross-Cutting Quality**:
   - `RESP`: 12 viewports (`320x568` through `2560x1440` + `844x390` landscape + 200% zoom)
   - `A11Y`: axe-core scans at 390 & 1440, keyboard navigation, 2px white focus rings, contrast, reduced motion, screen reader semantics
   - `SEC`: User A vs User B isolation, RBAC, Joi/type/size validation, XSS/SQLi/prompt injection, JWT & CORS, rate limits, open redirect, secrets/errors
   - `PRIV`: Zero drafts, zero requirement/chat storage in DB/logs/browser storage, account deletion cascade
   - `PERF`: 1,000-case suite rendering/filtering, API p95 latency, memory stability, 3000-char analysis, Fast 3G & offline

### Out of Scope
- Live destructive testing against production user accounts on `testnexa-ai.vercel.app` (only read-only header/CORS/public-page checks run on production; all auth/write/AI/isolation/rate-limit tests execute against local dev + test Supabase accounts).
- Real third-party OAuth round-trips with Google/GitHub production credentials (OAuth initiation, state generation, and error callbacks are tested).
- Automated Playwright test execution (`FEATURE_TEST_RUNS=false` by design).

## 3. Product Design Rules (Non-Negotiable Invariants)
1. **Strict B&W Theme**: Zero green, blue, amber, red, yellow, cyan, or purple anywhere.
2. **Zero Draft / Zero Pre-Generation Storage**: Nothing persisted in DB, logs, `localStorage`, `sessionStorage`, or `IndexedDB` until a suite generates successfully.
3. **Approval Integrity**: Human sign-off on exact version; any content change resets approval to Pending; separate from execution status.
4. **Execution Feature Flag Off**: Every Run button opens Coming Soon modal with no run endpoint call; backend run routes return `501 FEATURE_DISABLED`; no zero metrics imply "checked and clean".
5. **Single Source of Truth**: Approved, linked %, verified %, total cases, requirements, and gaps match across every page for a given suite.
6. **Consistent Naming & Taxonomy**: Brand spelled `Testnexa`; test types limited to `functional`, `negative`, `edge`, `non-functional`, `security`, `api`; requirement keys formatted `REQ_<SUITE>_<NNN>`.

## 4. Risks & Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Shared Supabase dev instance holds prior data | Metrics/lists might reflect older records | Seed dedicated User A & User B accounts and inspect exact user-scoped records |
| Gemini/OpenAI rate limits or latency during bulk tests | Flaky generation tests | Use controlled prompts, retry handling, and separate AI-dependent specs from deterministic UI/API specs |
| Cross-browser differences (Safari/iOS not native on Windows) | Cannot execute Safari natively on Windows 11 | Document Safari/macOS/iOS & Chrome Android as Not Run / Blocked by OS hardware; verify WebKit via Playwright if available |

## 5. Entry & Exit Criteria
- **Entry Criteria**: Local backend (`:5000`) and frontend (`:5173`) healthy, Supabase connected, User A & User B seeded with ≥1 suite each.
- **Exit Criteria**: All 21 areas (`≥250` test cases) executed or explicitly marked Blocked/N/A with rationale; every Fail linked to a reproducible `BUG-XXX` report with evidence; automation suite runnable via single command; `RELEASE-VERDICT.md` published.

## 6. Test Schedule (Executed 2026-12-05)
1. **Phase 0**: Environment setup, server startup, User A & User B seeding.
2. **Phase 1**: Static analysis, unit/backend tests, dependency audit, repo hygiene, headers/CORS, Lighthouse.
3. **Phase 2–4**: Manual & exploratory execution across all 21 areas, cross-cutting checks, and 17 known-issue regressions.
4. **Phase 5**: Playwright E2E + API + axe-core automation suite creation & execution.
5. **Phase 6**: Defect triage, CSV/XLSX/MD reporting, coverage matrix, and Go/No-Go Release Verdict.
