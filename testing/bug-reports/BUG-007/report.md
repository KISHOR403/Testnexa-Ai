# BUG-007: Cross-tenant case ID collision in caseReview.service causes owner 403 on PATCH /cases/:id/approval and cross-suite leakage

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: APPR | **Page URL**: `http://localhost:5000/api/v1/cases/:id/approval`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-APPR-001, TC-APPR-005, TC-CASE-007, TC-SEC-002

## Preconditions
Multiple users/suites exist containing non-unique case key `TC_FUNC_001`

## Steps to Reproduce
1. Fetch User A's cases via `GET /api/v1/cases?suiteId=<UserA_suiteId>` (returns `id: 'TC_FUNC_001'`)
2. Call `PATCH /api/v1/cases/TC_FUNC_001/approval` with `{ action: 'approve', version: 1 }` as User A

## Expected Result
User A (suite owner) approves their case with HTTP 200.

## Actual Result
Server returned `403 PERMISSION_DENIED: Viewers do not have permission to approve, reject, or reset test cases.` because `getCaseWithDetails` scanned `listSessions({ status: 'all' })` without `userId`, matched an earlier user's suite having `TC_FUNC_001`, cached it globally in `inMemoryTestCases`, and `resolveSuiteAccess` fell back to `user.role = 'user'` instead of 404.

## Evidence
- `BUG-007/api-run.txt`

## Suspected Cause
`backend/src/services/caseReview.service.js:102-108,132,167` queries sessions without `userId`, caches cases by non-unique key `TC_FUNC_001`, and falls back to `user.role` for non-members.

## Suggested Fix
Scope `getCaseWithDetails` by `userId` and optional `suiteId`, key in-memory maps by `${suiteId}:${caseId}` (or UUID), and remove the `else if (user.role)` fallback in `resolveSuiteAccess` so non-members always receive 404.
