# BUG-004: Deleted user JWT still returns HTTP 200 OK via synthetic fallback user in auth middleware

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: PRIV | **Page URL**: `http://localhost:5000/api/v1/auth/me`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-PRIV-008, TC-PRIV-009, TC-SET-013

## Preconditions
Ephemeral user registered and permanently deleted via `DELETE /api/v1/auth/account`

## Steps to Reproduce
1. Register ephemeral user and capture JWT
2. Call `DELETE /api/v1/auth/account` with `confirmationText: 'DELETE'` (returns 200)
3. Call `GET /api/v1/auth/me` with the deleted user's JWT

## Expected Result
Returns HTTP 401 Unauthorized because the user record no longer exists.

## Actual Result
Returned HTTP 200 OK with a synthesized user `{ id: '<deleted_id>', email: '<deleted_id>@testnexa.ai' }`.

## Evidence
- `BUG-004/exploratory-deep.json`

## Suspected Cause
`backend/src/middleware/auth.middleware.js:80-101` synthesizes a fallback user object whenever `findUserById` returns null and `decoded.id` is truthy.

## Suggested Fix
Remove the synthetic fallback user block in `auth.middleware.js` lines 80-101 and fail closed with HTTP 401 whenever the user row does not exist in Supabase (and require valid non-revoked session records when `sessionId` is present).
