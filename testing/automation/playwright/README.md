# Testnexa AI — Playwright E2E, API & Accessibility Automation

## Structure
- `testing/automation/playwright/`: E2E smoke & regression specs (`auth`, `workspace`, `consistency`, `case-approval`, `runs-coming-soon`, `settings`, `copilot`, `recommendations`, `help`, `shell`, `theme-bw`, `responsive`, `performance`)
- `testing/automation/api/`: Backend API security, isolation, feature-flag, validation, privacy, and latency specs (`auth-security`, `isolation-rbac`, `feature-flags`, `validation`, `case-approval`, `cicd-security`, `privacy`, `performance`, `z-rate-limits`)
- `testing/automation/a11y/`: `@axe-core/playwright` scans across public and app routes at `390x844` and `1440x900` (`axe.spec.ts`)
- `testing/automation/helpers/auth.ts`: Shared test user fixtures (`USER_A`, `USER_B`) and session injection helper

## Prerequisites
1. Backend running at `http://localhost:5000` (`cd backend && npm start`)
2. Frontend running at `http://localhost:5173` (`npm run dev` at repo root)
3. Seeded test users `qa.user.a.testnexa@example.com` and `qa.user.b.testnexa@example.com` (see `testing/test-data/test-users.md`)
4. Automation dependencies installed once in `testing/automation/`:
   ```powershell
   cd testing/automation
   npm install
   ```

## Run Commands (from `testing/automation/`)
- **Run entire automation suite (E2E + API + A11y)**:
  ```powershell
  npm test
  ```
- **Run E2E suite only**:
  ```powershell
  npm run test:e2e
  ```
- **Run API suite only**:
  ```powershell
  npm run test:api
  ```
- **Run Accessibility (axe-core) suite only**:
  ```powershell
  npm run test:a11y
  ```
- **Run a single spec**:
  ```powershell
  npx playwright test --project=e2e playwright/workspace.spec.ts
  ```

> **Note**: `api/z-rate-limits.spec.ts` triggers the 15-minute IP rate limit (`429`) on `POST /api/v1/auth/login` by design and runs alphabetically last in the `api` project. Restart the backend process if you need to reset the in-memory IP rate-limit bucket immediately afterward.
