# BUG-034: TestSuitesListPage retains 'Draft (0)' filter option, and 'npm run lint' fails with 2,867 errors

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Functional
- **Area**: SUITE | **Page URL**: `http://localhost:5173/app/test-suites & Repo root`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #1
- **Related test case IDs**: TC-SUITE-002

## Preconditions
Signed in on `/app/test-suites`; run `npm run lint`

## Steps to Reproduce
1. Open status filter dropdown on `/app/test-suites`
2. Run `npm run lint` at repo root

## Expected Result
No 'Draft' status option exists anywhere; `npm run lint` exits 0.

## Actual Result
`TestSuitesListPage.jsx:708` includes `<option value="draft">Draft (0)</option>`; `npm run lint` exits 1 with 2,867 errors (scanning `backend/`, `main.js`, `scripts/` with browser ESM rules).

## Evidence
- `BUG-034/frontend-lint-tail.txt`

## Suspected Cause
`TestSuitesListPage.jsx:708` was missed during Draft removal; `eslint.config.js:8` ignores only `['dist']` instead of ignoring `backend`, `main.js`, `scripts`, `tests`.

## Suggested Fix
Remove the `draft` option from `TestSuitesListPage.jsx` and scope `eslint.config.js` to `frontend/**/*.{js,jsx}` (or add proper ignores).
