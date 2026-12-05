# BUG-002: Backend JWT verification and signing fall back to hardcoded 'secret123' when JWT_SECRET is unset

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: SEC | **Page URL**: `http://localhost:5000/api/v1/auth/me`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Node v22.19.0
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-010

## Preconditions
`JWT_SECRET` omitted in `backend/.env` (present in `.env.example` only)

## Steps to Reproduce
1. Sign an HS256 JWT with payload `{ id: '<UserA_id>' }` using secret `'secret123'`
2. Send `GET /api/v1/auth/me` with `Authorization: Bearer <forged_token>`

## Expected Result
Server fails startup or rejects forged JWTs signed with `'secret123'` with HTTP 401 Unauthorized.

## Actual Result
Server returned HTTP 200 OK and authenticated the caller as User A (`TC-SEC-010` failed).

## Evidence
- `BUG-002/api-run.txt`

## Suspected Cause
`backend/src/controllers/auth.controller.js:56` and `backend/src/middleware/auth.middleware.js:15` use `process.env.JWT_SECRET || 'secret123'`.

## Suggested Fix
Remove the `'secret123'` fallback completely across `auth.controller.js`, `auth.middleware.js`, and `verifyEmail`, and require a strong `JWT_SECRET` (>=32 bytes) at server startup in `server.js`.
