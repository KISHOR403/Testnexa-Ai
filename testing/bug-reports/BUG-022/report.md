# BUG-022: TestCasesPage displays Pending cases as 'ready' and still exposes a 'Draft' quick-filter tab

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: CASE | **Page URL**: `http://localhost:5173/app/test-cases`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #1 / Approval separation rule
- **Related test case IDs**: TC-CASE-001, TC-APPR-009, TC-SUITE-002

## Preconditions
User A has 8 unapproved (`Pending`) test cases in seeded suite

## Steps to Reproduce
1. Open `/app/test-cases`
2. Inspect the quick-filter tabs (`All Active`, `Draft`, `Ready`, `Needs Review`, `Archived`)
3. Inspect the status pill on `TC_FUNC_001` (which is `Pending` on Suite Detail)

## Expected Result
No 'Draft' status tab exists, and unapproved cases reflect Pending / Needs Review status consistently.

## Actual Result
`Draft` tab is rendered and `TC_FUNC_001` displays `ready` instead of `Pending`/`Needs Review`.

## Evidence
- `BUG-022/case-workspace-1440.png`

## Suspected Cause
`frontend/pages/app/TestCasesPage.jsx:33,66-84` includes `['draft', 'Draft']` in `QUICK_FILTERS` and `getLifecycle()` defaults unapproved cases without `status: 'pending'` to `'ready'`.

## Suggested Fix
Remove the `Draft` filter tab from `TestCasesPage.jsx` and map `approval_status === 'pending'` directly rather than defaulting to `ready`.
