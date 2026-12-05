# BUG-016: Missing Content-Security-Policy header on frontend and backend, and Express exposes X-Powered-By

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Security
- **Area**: SEC | **Page URL**: `http://localhost:5000/api/v1/features & https://testnexa-ai.vercel.app`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | Local & Vercel/Render Production
- **Regression of**: N/A
- **Related test case IDs**: TC-SEC-012

## Preconditions
Servers running

## Steps to Reproduce
1. Inspect HTTP response headers on `https://testnexa-ai.vercel.app`, `https://testnexa-ai-1.onrender.com/api/v1/features`, and `http://localhost:5000/api/v1/features`

## Expected Result
Strict `Content-Security-Policy` present; `X-Powered-By` disabled.

## Actual Result
No `Content-Security-Policy` header on Vercel frontend or Render/local backend; backend responses expose `X-Powered-By: Express`.

## Evidence
- `BUG-016/api-run.txt`

## Suspected Cause
`vercel.json` omits `Content-Security-Policy` and `backend/src/server.js` neither disables `x-powered-by` nor sets a CSP header.

## Suggested Fix
Call `app.disable('x-powered-by')` in `backend/src/server.js`, add a restrictive `Content-Security-Policy` in `vercel.json` and backend middleware.
