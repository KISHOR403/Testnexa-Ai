# BUG-008: Protected API middleware accepts JWT in URL query parameter (?token=)

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: SEC | **Page URL**: `http://localhost:5000/api/v1/auth/me?token=...`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-010

## Preconditions
Valid JWT for User A

## Steps to Reproduce
1. Send `GET /api/v1/auth/me?token=<UserA_JWT>` with no `Authorization` header

## Expected Result
Rejected with HTTP 401 Unauthorized; JWTs must never be accepted in URL query strings.

## Actual Result
Returned HTTP 200 OK with User A's profile (`TC-SEC-010` failed).

## Evidence
- `BUG-008/api-run.txt`

## Suspected Cause
`backend/src/middleware/auth.middleware.js:9-11` reads `req.query.token` on all protected endpoints.

## Suggested Fix
Remove `req.query.token` parsing from `protect` and `optionalProtect` in `auth.middleware.js`; authenticate exclusively via `Authorization: Bearer` header or HttpOnly cookies.
