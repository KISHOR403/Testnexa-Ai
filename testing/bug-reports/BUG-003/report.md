# BUG-003: CORS middleware reflects any arbitrary untrusted Origin with Access-Control-Allow-Credentials: true

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Security
- **Area**: SEC | **Page URL**: `http://localhost:5000/api/v1/features & https://testnexa-ai-1.onrender.com/api/v1/features`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Local & Production Render
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-011

## Preconditions
Backend running locally and on Render

## Steps to Reproduce
1. Send `GET /api/v1/features` with header `Origin: https://evil-attacker.example`
2. Inspect `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials` response headers

## Expected Result
Untrusted origins are rejected or omitted from `Access-Control-Allow-Origin`.

## Actual Result
Both local backend and live production (`testnexa-ai-1.onrender.com`) returned `Access-Control-Allow-Origin: https://evil-attacker.example` and `Access-Control-Allow-Credentials: true`.

## Evidence
- `BUG-003/api-run.txt`

## Suspected Cause
`backend/src/server.js:70` executes `return callback(null, true)` as the final fallback in the CORS `origin` validator.

## Suggested Fix
Replace line 70 in `backend/src/server.js` with `return callback(new Error('Not allowed by CORS'), false)` so only configured `FRONTEND_URL` and explicit allow-listed development origins are permitted.
