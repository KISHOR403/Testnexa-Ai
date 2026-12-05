# Test Coverage Matrix & Known-Issue Regression

## 1. Test Area Coverage Summary

| Area | Total | Pass | Fail | Blocked | Not Run | Executed Pass Rate | Bugs Found |
|---|---:|---:|---:|---:|---:|---:|---|
| AUTH | 15 | 9 | 1 | 2 | 3 | 90.0% | BUG-018 |
| WS | 16 | 4 | 8 | 0 | 4 | 33.3% | BUG-005, BUG-012, BUG-013, BUG-015, BUG-028, BUG-030 |
| SUITE | 14 | 3 | 3 | 0 | 8 | 50.0% | BUG-009, BUG-032, BUG-034 |
| CASE | 13 | 3 | 2 | 1 | 7 | 60.0% | BUG-007, BUG-022, BUG-028 |
| APPR | 12 | 3 | 2 | 1 | 6 | 60.0% | BUG-007, BUG-022 |
| REQ | 12 | 2 | 3 | 0 | 7 | 40.0% | BUG-010, BUG-029 |
| TRACE | 12 | 3 | 1 | 0 | 8 | 75.0% | BUG-032 |
| INTEL | 12 | 7 | 2 | 0 | 3 | 77.8% | BUG-009 |
| RISK | 12 | 4 | 1 | 0 | 7 | 80.0% | BUG-021 |
| REC | 12 | 5 | 0 | 0 | 7 | 100.0% | - |
| COPILOT | 14 | 2 | 2 | 0 | 10 | 50.0% | BUG-014, BUG-030 |
| CICD | 12 | 1 | 1 | 2 | 8 | 50.0% | BUG-016 |
| RUNS | 12 | 9 | 1 | 0 | 2 | 90.0% | BUG-011 |
| SET | 14 | 7 | 3 | 0 | 4 | 70.0% | BUG-004, BUG-025, BUG-028 |
| HELP | 13 | 4 | 6 | 0 | 3 | 40.0% | BUG-019, BUG-020, BUG-024, BUG-027, BUG-033 |
| SHELL | 14 | 5 | 3 | 0 | 6 | 62.5% | BUG-023, BUG-025, BUG-026 |
| A11Y | 13 | 0 | 7 | 0 | 6 | 0.0% | BUG-017, BUG-018, BUG-025 |
| RESP | 14 | 6 | 6 | 0 | 2 | 50.0% | BUG-023, BUG-030, BUG-031, BUG-032 |
| SEC | 15 | 9 | 5 | 0 | 1 | 64.3% | BUG-002, BUG-003, BUG-007, BUG-008, BUG-010, BUG-013, BUG-016 |
| PRIV | 12 | 6 | 5 | 0 | 1 | 54.5% | BUG-001, BUG-004, BUG-005, BUG-006, BUG-035 |
| PERF | 12 | 5 | 0 | 0 | 7 | 100.0% | - |
| **TOTAL** | **275** | **97** | **62** | **6** | **110** | **61.0%** | **35 unique bugs** |

## 2. Pages x Test Areas Coverage Matrix

| Page / Route | Functional | Negative/Boundary | Security/Privacy | A11Y (axe) | Responsive |
|---|---|---|---|---|---|
| `/` (Marketing) | Executed | - | Theme/Header checked | Fail (contrast, label) | Pass (12 viewports) |
| `/login` & `/signup` | Pass | Pass | Pass (open redirect/SQLi) | Fail (Tab order `BUG-018`) | Pass (12 viewports, 200% zoom) |
| `/app/workspace` | Fail (`BUG-012,013,015`) | Fail (`BUG-012,013`) | Fail (`BUG-005,006`) | Fail (`aria-required-children`) | Fail (`BUG-030` 320/1280 overlap) |
| `/app/test-suites` | Fail (`BUG-034`) | - | Pass (isolation) | Fail (`label-content-name`) | Pass (12 viewports, 200% zoom) |
| `/app/test-suites/:id` | Fail (`BUG-009`) | - | Pass (isolation) | Fail (`select-name` critical) | Fail (`BUG-032` Status clipped) |
| `/app/test-cases` | Fail (`BUG-022`) | - | Fail (`BUG-007` API 403) | Fail (`color-contrast` 10 nodes) | Fail (`BUG-031` 390px clip/10.88px) |
| `/app/traceability` | Pass | - | Pass (isolation) | Fail (`scrollable-region`) | Fail (`BUG-032` mid-word wrap) |
| `/app/intelligence` | Fail (`BUG-009`) | Pass (empty user) | Pass (isolation) | Fail (`aria-required-children`) | Pass (12 viewports) |
| `/app/risks` | Fail (`BUG-021`) | Pass (empty user) | Pass (isolation) | Fail (`aria-required-parent`, `nested`) | Not separately run at 390px |
| `/app/recommendations` | Pass (`TC-REC-001`) | - | Pass (isolation) | Fail (`label-content-name`) | Not separately run at 390px |
| `/app/runs` & `/app/test-runs/new` | Fail (`BUG-011` GET 200) | Pass | Pass | Fail (`color-contrast`) | Pass |
| `/app/cicd` | Pass | Fail (`BUG-016` webhook 400) | Blocked (no app secret) | Fail (`label-content-name`) | Not separately run at 390px |
| `/app/settings/:section` | Pass (modal & tabs) | Fail (`BUG-028` vocab) | Fail (`BUG-004` delete JWT) | Fail (`BUG-025` blue focus ring) | Not separately run at 390px |
| `/help` & `/help/:cat/:slug` | Fail (`BUG-019,020,024`) | Pass (XSS search) | Pass | Fail (`aria-allowed-attr`, contrast) | Pass (12 viewports) |

## 3. Phase 4 Regression of 17 Known Issues

| # | Earlier Known Issue | Current Status | Evidence / Bug ID |
|---:|---|---|---|
| 1 | Draft suites still created (Draft, 0 cases, 0 of 0 approved) | **Partially fixed** | Zero DB Draft/0-case suites created, but `WorkspacePage` still shows `Draft`/`Save draft`/`Not saved yet` & stores localStorage draft (`BUG-005`), `TestSuitesListPage` has `Draft (0)` option (`BUG-034`), `TestCasesPage` has `Draft` tab (`BUG-022`). |
| 2 | Counts disagree between pages | **Still present** | Suite Detail shows `67% LINKED` vs `Coverage 95%` tab vs `4 coverage gaps`; Intelligence shows `1 DETECTED` gap; Workspace Recent shows `58% coverage` (`BUG-009`). |
| 3 | Functional happy-path case in Risks; Risks from only one suite | **Fixed (with minor API/UI bug)** | Happy-path functional cases excluded from Risks (`riskScoring.js`); 2nd suite added 3 risks (4 -> 7), though subtitle says `(0 derived, 0 generated)` and `?suiteId=all` API returns `[]` (`BUG-021`). |
| 4 | Preconditions containing realistic credentials (`SecurePass123!`) | **Mostly fixed (1 doc leak)** | `sanitizeCredentialPlaceholders` sanitizes generated cases, but `content/help/export/export-formats.mdx:29` still has `'CorrectPassword123!'` (`BUG-024`). |
| 5 | Intelligence claiming 'All Quiet' / 'Steady Quality (0%)' / 'Test maintenance: Active' | **Fixed** | Zero hits in source and DOM for `'All Quiet'`, `'Steady Quality'`, `'Live Run Failures'`. |
| 6 | QA Copilot context '0 test cases, 94% coverage' on Create page | **Still present** | Observed `'0 test cases • 94% coverage'` on `/app/workspace` (`BUG-014`, `copilot-workspace-1440.png`). |
| 7 | Settings click does nothing; Settings modal text clipped | **Fixed** | Both sidebar popover & header avatar open Settings modal; Members & Preferences render unclipped (`settings-members-1440.png`). |
| 8 | Sticky stepper & action bar overlapping cards / gap | **Partially fixed** | Stepper no longer collides with header at 1280/1440, but Copilot FAB overlaps `Skip to direct generation ->` at 1280px and `Save draft` at 320px; bottom bar crowds 320x568 (`BUG-030`). |
| 9 | Login page visible scrollbar line between columns | **Fixed** | Clean split without internal scrollbars (`auth-login-1440.png`), though Tab order hits `Forgot password?` before Password (`BUG-018`). |
| 10 | Unstyled sections on suite detail / Execution history raw HTML | **Fixed (status clipping remains)** | Header/stats/buttons styled, though Status column clips (`Not e...`) when right case panel is open (`BUG-032`). |
| 11 | Middle list pane stretching page to ~2500px | **Fixed** | Bounded panes verified on Suite Detail & Test Cases (`suite-detail-1440.png`). |
| 12 | Sidebar nav clipped; duplicate CI/CD; user card overlap | **Still present (overlap)** | Single CI/CD item now, but `Traceability` & `Failure Trends` are obscured underneath `.app-sidebar__footer` at `1280x720` (`BUG-023`). |
| 13 | Colors outside B&W theme | **Still present** | 97+ rendered color violations (`#7DD3FC`, green, amber, red, blue) across `theme-tokens.css`, logo SVG, Settings focus ring, TestCases, Cookie banner, Footer (`BUG-025`). |
| 14 | Two floating chat buttons; two breadcrumbs; 'Application' label; clipped title | **Partially fixed** | 1 Copilot FAB per page and unclipped h1 at 1440px, but `'Application'` top-bar label + 2nd breadcrumb remain on `/app/test-cases` (`BUG-026`). |
| 15 | Help Center removed features, hardcoded status, wrong export list | **Still present** | `export-formats.mdx` & FAQ-5 list unimplemented formats; `HelpPage.jsx:499` mentions restore/snapshots; `/api/v1/status` fails DB check; CTA footer hardcodes green `'ALL SYSTEMS OPERATIONAL'` (`BUG-019, BUG-024, BUG-033`). |
| 16 | Requirement titles restate test names; unsorted chips; REQ-001 vs REQ_REG_001 | **Partially fixed** | Extracted requirement titles are meaningful, but key formats still diverge (`REQ_001` vs `REQ_REG_001` vs `REQ-AUTH-001` vs `REQ-323`) (`BUG-029`). |
| 17 | Tracked debug files (`db_output.json`, `debug-hist.json`, etc.) in git | **Still present** | All tracked debug dumps, ad-hoc scripts, and report PDFs/SVGs remain tracked in git (`BUG-001`). |