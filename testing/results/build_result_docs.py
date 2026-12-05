import csv
from pathlib import Path

ROOT = Path(r"D:\Project\Testnexa AI\testing")
rows = list(csv.DictReader((ROOT / "test-cases" / "test-cases.csv").open("r", encoding="utf-8")))

# 1. Build run-2026-12-06.md
run_lines = [
    "# Test Execution Log — 2026-12-06",
    "",
    "## Environment",
    "- **Commit SHA**: `081885c1cd42e54057794a6bd978d16b8313e795`",
    "- **OS**: Windows 11 (`Microsoft Windows NT 10.0.26300.0`)",
    "- **Node / npm**: `v22.19.0` / `10.9.3`",
    "- **Browsers Executed**: Google Chrome `158.0.8127.108`, Microsoft Edge `158.0.4370.61`, Playwright Chromium `1.62.1`",
    "- **Browsers Not Executed**: Firefox (`firefox-1497` protocol mismatch with Playwright `1.62.1`), Safari macOS/iOS & Chrome Android (unavailable on Windows 11 host)",
    "",
    "## Phase 1: Static & Automated Baseline Summary",
    "| Check | Result | Notes / Artifact |",
    "|---|---|---|",
    "| Frontend `npm run lint` | **Fail** (Exit 1) | 2,919 problems (2,867 errors, 52 warnings); 0 errors in `frontend/`, failures from scanning `backend/`, `main.js`, `scripts/` (`testing/results/frontend-lint.txt`) |",
    "| Frontend `npm run test:unit` | **Pass** | 72/72 tests passed across 21 suites (`testing/results/frontend-unit.txt`) |",
    "| Frontend `npm run build` | **Pass** | Built in 8.36s; 13 prerendered Help HTML articles verified in `dist/help/` (`testing/results/frontend-build.txt`) |",
    "| Backend `npm test` (23 files) | **Partial (16 Pass / 7 Fail)** | 16 suites passed; 7 execution-legacy suites failed (`playwright-configuration-modal`, `real-playwright-execution`, `test-run-creation`, `manual-execution`, `execution-intelligence-reporting`, `rerun-execution`, `execution-feature-availability`) (`testing/results/backend-test-summary.md`) |",
    "| `npm audit` (Frontend & Backend) | **Findings** | Frontend: 1 critical, 16 high, 4 mod, 1 low; Backend: 3 critical, 9 high, 7 mod (`testing/results/hygiene-audit-summary.txt`) |",
    "| Repo Hygiene & Theme Scan | **Findings** | Tracked debug files (`db_output.json`, `debug-hist.json`, etc.), 5,045 lines w/ non-B&W colors, `Save draft` / `Not saved yet` / `localStorage` draft writes (`testing/results/hygiene-audit-summary.txt`) |",
    "| Security Headers & CORS | **Fail** | Arbitrary `Origin` reflected with `Access-Control-Allow-Credentials: true` on local & Render; missing `Content-Security-Policy`; `X-Powered-By: Express` exposed |",
    "| Lighthouse (6 pages x Mobile/Desktop) | **Completed** | Mobile Perf 32–68 (dev server), A11y 89–100, BP 100, SEO 66–100 (`testing/results/lighthouse/summary.md`) |",
    "",
    "## Case-by-Case Execution Log",
    "",
    "| Case ID | Area | Status | Bug ID | Notes / Actual Result |",
    "|---|---|---|---|---|",
]

for r in rows:
    notes = (r["Actual result"] or "").replace("\n", " ").replace("|", "/")
    bug = r["Bug ID"] or "-"
    run_lines.append(f"| {r['ID']} | {r['Area']} | **{r['Status']}** | {bug} | {notes} |")

(ROOT / "results" / "run-2026-12-06.md").write_text("\n".join(run_lines), encoding="utf-8")

# 2. Build coverage-matrix.md (Area x Status + Page x Area + Phase 4 Regression of 17 Known Issues)
areas = list(dict.fromkeys(r["Area"] for r in rows))
cov_lines = [
    "# Test Coverage Matrix & Known-Issue Regression",
    "",
    "## 1. Test Area Coverage Summary",
    "",
    "| Area | Total | Pass | Fail | Blocked | Not Run | Executed Pass Rate | Bugs Found |",
    "|---|---:|---:|---:|---:|---:|---:|---|",
]
tot_all = len(rows)
p_tot = f_tot = b_tot = n_tot = 0
for area in areas:
    ar = [r for r in rows if r["Area"] == area]
    p = sum(1 for r in ar if r["Status"] == "Pass")
    f = sum(1 for r in ar if r["Status"] == "Fail")
    b = sum(1 for r in ar if r["Status"] == "Blocked")
    n = sum(1 for r in ar if r["Status"] == "Not run")
    p_tot += p; f_tot += f; b_tot += b; n_tot += n
    rate = f"{round((p / (p + f)) * 100, 1)}%" if (p + f) > 0 else "N/A"
    bugs = sorted({bid.strip() for r in ar if r["Bug ID"] for bid in r["Bug ID"].split(",") if bid.strip()})
    cov_lines.append(f"| {area} | {len(ar)} | {p} | {f} | {b} | {n} | {rate} | {', '.join(bugs) or '-'} |")

exec_rate = f"{round((p_tot / (p_tot + f_tot)) * 100, 1)}%"
cov_lines.append(f"| **TOTAL** | **{tot_all}** | **{p_tot}** | **{f_tot}** | **{b_tot}** | **{n_tot}** | **{exec_rate}** | **35 unique bugs** |")

cov_lines += [
    "",
    "## 2. Pages x Test Areas Coverage Matrix",
    "",
    "| Page / Route | Functional | Negative/Boundary | Security/Privacy | A11Y (axe) | Responsive |",
    "|---|---|---|---|---|---|",
    "| `/` (Marketing) | Executed | - | Theme/Header checked | Fail (contrast, label) | Pass (12 viewports) |",
    "| `/login` & `/signup` | Pass | Pass | Pass (open redirect/SQLi) | Fail (Tab order `BUG-018`) | Pass (12 viewports, 200% zoom) |",
    "| `/app/workspace` | Fail (`BUG-012,013,015`) | Fail (`BUG-012,013`) | Fail (`BUG-005,006`) | Fail (`aria-required-children`) | Fail (`BUG-030` 320/1280 overlap) |",
    "| `/app/test-suites` | Fail (`BUG-034`) | - | Pass (isolation) | Fail (`label-content-name`) | Pass (12 viewports, 200% zoom) |",
    "| `/app/test-suites/:id` | Fail (`BUG-009`) | - | Pass (isolation) | Fail (`select-name` critical) | Fail (`BUG-032` Status clipped) |",
    "| `/app/test-cases` | Fail (`BUG-022`) | - | Fail (`BUG-007` API 403) | Fail (`color-contrast` 10 nodes) | Fail (`BUG-031` 390px clip/10.88px) |",
    "| `/app/traceability` | Pass | - | Pass (isolation) | Fail (`scrollable-region`) | Fail (`BUG-032` mid-word wrap) |",
    "| `/app/intelligence` | Fail (`BUG-009`) | Pass (empty user) | Pass (isolation) | Fail (`aria-required-children`) | Pass (12 viewports) |",
    "| `/app/risks` | Fail (`BUG-021`) | Pass (empty user) | Pass (isolation) | Fail (`aria-required-parent`, `nested`) | Not separately run at 390px |",
    "| `/app/recommendations` | Pass (`TC-REC-001`) | - | Pass (isolation) | Fail (`label-content-name`) | Not separately run at 390px |",
    "| `/app/runs` & `/app/test-runs/new` | Fail (`BUG-011` GET 200) | Pass | Pass | Fail (`color-contrast`) | Pass |",
    "| `/app/cicd` | Pass | Fail (`BUG-016` webhook 400) | Blocked (no app secret) | Fail (`label-content-name`) | Not separately run at 390px |",
    "| `/app/settings/:section` | Pass (modal & tabs) | Fail (`BUG-028` vocab) | Fail (`BUG-004` delete JWT) | Fail (`BUG-025` blue focus ring) | Not separately run at 390px |",
    "| `/help` & `/help/:cat/:slug` | Fail (`BUG-019,020,024`) | Pass (XSS search) | Pass | Fail (`aria-allowed-attr`, contrast) | Pass (12 viewports) |",
    "",
    "## 3. Phase 4 Regression of 17 Known Issues",
    "",
    "| # | Earlier Known Issue | Current Status | Evidence / Bug ID |",
    "|---:|---|---|---|",
    "| 1 | Draft suites still created (Draft, 0 cases, 0 of 0 approved) | **Partially fixed** | Zero DB Draft/0-case suites created, but `WorkspacePage` still shows `Draft`/`Save draft`/`Not saved yet` & stores localStorage draft (`BUG-005`), `TestSuitesListPage` has `Draft (0)` option (`BUG-034`), `TestCasesPage` has `Draft` tab (`BUG-022`). |",
    "| 2 | Counts disagree between pages | **Still present** | Suite Detail shows `67% LINKED` vs `Coverage 95%` tab vs `4 coverage gaps`; Intelligence shows `1 DETECTED` gap; Workspace Recent shows `58% coverage` (`BUG-009`). |",
    "| 3 | Functional happy-path case in Risks; Risks from only one suite | **Fixed (with minor API/UI bug)** | Happy-path functional cases excluded from Risks (`riskScoring.js`); 2nd suite added 3 risks (4 -> 7), though subtitle says `(0 derived, 0 generated)` and `?suiteId=all` API returns `[]` (`BUG-021`). |",
    "| 4 | Preconditions containing realistic credentials (`SecurePass123!`) | **Mostly fixed (1 doc leak)** | `sanitizeCredentialPlaceholders` sanitizes generated cases, but `content/help/export/export-formats.mdx:29` still has `'CorrectPassword123!'` (`BUG-024`). |",
    "| 5 | Intelligence claiming 'All Quiet' / 'Steady Quality (0%)' / 'Test maintenance: Active' | **Fixed** | Zero hits in source and DOM for `'All Quiet'`, `'Steady Quality'`, `'Live Run Failures'`. |",
    "| 6 | QA Copilot context '0 test cases, 94% coverage' on Create page | **Still present** | Observed `'0 test cases • 94% coverage'` on `/app/workspace` (`BUG-014`, `copilot-workspace-1440.png`). |",
    "| 7 | Settings click does nothing; Settings modal text clipped | **Fixed** | Both sidebar popover & header avatar open Settings modal; Members & Preferences render unclipped (`settings-members-1440.png`). |",
    "| 8 | Sticky stepper & action bar overlapping cards / gap | **Partially fixed** | Stepper no longer collides with header at 1280/1440, but Copilot FAB overlaps `Skip to direct generation ->` at 1280px and `Save draft` at 320px; bottom bar crowds 320x568 (`BUG-030`). |",
    "| 9 | Login page visible scrollbar line between columns | **Fixed** | Clean split without internal scrollbars (`auth-login-1440.png`), though Tab order hits `Forgot password?` before Password (`BUG-018`). |",
    "| 10 | Unstyled sections on suite detail / Execution history raw HTML | **Fixed (status clipping remains)** | Header/stats/buttons styled, though Status column clips (`Not e...`) when right case panel is open (`BUG-032`). |",
    "| 11 | Middle list pane stretching page to ~2500px | **Fixed** | Bounded panes verified on Suite Detail & Test Cases (`suite-detail-1440.png`). |",
    "| 12 | Sidebar nav clipped; duplicate CI/CD; user card overlap | **Still present (overlap)** | Single CI/CD item now, but `Traceability` & `Failure Trends` are obscured underneath `.app-sidebar__footer` at `1280x720` (`BUG-023`). |",
    "| 13 | Colors outside B&W theme | **Still present** | 97+ rendered color violations (`#7DD3FC`, green, amber, red, blue) across `theme-tokens.css`, logo SVG, Settings focus ring, TestCases, Cookie banner, Footer (`BUG-025`). |",
    "| 14 | Two floating chat buttons; two breadcrumbs; 'Application' label; clipped title | **Partially fixed** | 1 Copilot FAB per page and unclipped h1 at 1440px, but `'Application'` top-bar label + 2nd breadcrumb remain on `/app/test-cases` (`BUG-026`). |",
    "| 15 | Help Center removed features, hardcoded status, wrong export list | **Still present** | `export-formats.mdx` & FAQ-5 list unimplemented formats; `HelpPage.jsx:499` mentions restore/snapshots; `/api/v1/status` fails DB check; CTA footer hardcodes green `'ALL SYSTEMS OPERATIONAL'` (`BUG-019, BUG-024, BUG-033`). |",
    "| 16 | Requirement titles restate test names; unsorted chips; REQ-001 vs REQ_REG_001 | **Partially fixed** | Extracted requirement titles are meaningful, but key formats still diverge (`REQ_001` vs `REQ_REG_001` vs `REQ-AUTH-001` vs `REQ-323`) (`BUG-029`). |",
    "| 17 | Tracked debug files (`db_output.json`, `debug-hist.json`, etc.) in git | **Still present** | All tracked debug dumps, ad-hoc scripts, and report PDFs/SVGs remain tracked in git (`BUG-001`). |",
]

(ROOT / "results" / "coverage-matrix.md").write_text("\n".join(cov_lines), encoding="utf-8")
print("Wrote run-2026-12-06.md and coverage-matrix.md")
