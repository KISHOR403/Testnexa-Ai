# Testnexa AI — QA & SDET Testing Suite

Comprehensive end-to-end QA, security, privacy, accessibility, responsive, and performance test suite for **Testnexa AI** (`github.com/KISHOR403/Testnexa-Ai`).

## Environment Tested
- **Commit SHA**: `081885c1cd42e54057794a6bd978d16b8313e795`
- **OS**: Windows 11 (`Microsoft Windows NT 10.0.26300.0`)
- **Node / npm**: `v22.19.0` / `10.9.3`
- **Browsers**: Google Chrome `158.0.8127.108`, Microsoft Edge `158.0.4370.61`, Playwright Chromium `1.62.1`
- **Local URLs**: Frontend `http://localhost:5173` | Backend `http://localhost:5000/api/v1`
- **Deployed URLs (read-only header/CORS checks)**: `https://testnexa-ai.vercel.app` | `https://testnexa-ai-1.onrender.com/api/v1`

## Folder Layout
- `testing/test-plan.md`: Master test plan, scope, risks, entry/exit criteria, schedule
- `testing/test-cases/`:
  - `test-cases.csv`: 275 test cases across 21 areas with execution results
  - `test-cases.xlsx`: Formatted workbook with `Summary` sheet + 21 per-area sheets
  - `test-cases.md`: Human-readable test catalog
- `testing/bug-reports/`:
  - `BUG-REPORT.md`: Severity/area summary + all 35 bug reports (S1 first)
  - `bugs.csv`: Tabular export of all 35 bugs
  - `BUG-001/` .. `BUG-035/`: Individual `report.md` + captured evidence artifacts
- `testing/automation/`: Playwright E2E, API, and `@axe-core/playwright` specs + `playwright.config.ts`
- `testing/test-data/`: Boundary inputs (`req-2000.txt`, `req-3000.txt`, `req-3001.txt`), upload samples (`.txt`, `.csv`, `.pdf`, `.docx`, `.exe`, `>5MB`), requirement samples, `test-users.md`
- `testing/results/`: Execution log (`run-2026-12-06.md`), `coverage-matrix.md`, `lighthouse/`, `screenshots/` (49 PNGs), static/lint/audit/backend logs
- `testing/RELEASE-VERDICT.md`: Go / No-Go release decision, open S1/S2 blockers, and prioritized fix order

## How to Run Everything
1. **Start Backend & Frontend** (in separate terminals from repo root):
   ```powershell
   cd backend; npm start
   ```
   ```powershell
   npm run dev
   ```
2. **Run Static & Unit Checks** (from repo root):
   ```powershell
   npm run lint
   npm run test:unit
   npm run build
   cd backend; npm test
   ```
3. **Run Playwright E2E, API, and Accessibility Automation** (one command from `testing/automation/`):
   ```powershell
   cd testing/automation
   npm install   # first time only
   npm test
   ```
4. **Regenerate Test Case Artifacts & Bug Reports** (optional after updating `execution_results.json` or `bugs_data.py`):
   ```powershell
   python testing/test-cases/populate_results.py
   python testing/bug-reports/build_bugs.py
   python testing/results/build_result_docs.py
   ```

## Results Summary (2026-12-06)
- **Test Cases**: 275 total across 21 areas — **97 Pass**, **62 Fail**, **6 Blocked**, **110 Not run** (61.0% executed pass rate across 159 executed cases)
- **Defects Logged**: **35** unique bugs — **9 S1 Blockers**, **14 S2 Majors**, **12 S3 Minors**, **0 S4 Trivial**
- **Release Verdict**: **NO-GO** (see [RELEASE-VERDICT.md](file:///d:/Project/Testnexa%20AI/testing/RELEASE-VERDICT.md))
