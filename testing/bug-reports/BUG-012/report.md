# BUG-012: Requirement min/max length validation mismatches between Workspace UI (15–3000) and backend Joi schema (20–2000)

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: WS | **Page URL**: `http://localhost:5173/app/workspace & http://localhost:5000/api/v1/generate`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-WS-002, TC-WS-003

## Preconditions
Signed in on `/app/workspace`

## Steps to Reproduce
1. Submit a 3000-char requirement (allowed by `maxLength=3000` UI counter) to `POST /api/v1/generate`
2. Submit an 18-char requirement (accepted by UI `<15` check) to `POST /api/v1/generate`

## Expected Result
Both frontend and backend consistently enforce the same 3000-char maximum and minimum threshold.

## Actual Result
`POST /api/v1/generate` rejects 3000 chars with `400: Requirement is too long. Please keep it under 2000 characters` and rejects 18 chars with `minimum 20 characters` while UI says 15.

## Evidence
- `BUG-012/exploratory-deep.json`

## Suspected Cause
`backend/src/services/validation.service.js:7-8` sets `.min(20).max(2000)` while `frontend/pages/app/WorkspacePage.jsx:179,544,1521` uses `min=15` and `maxLength=3000`.

## Suggested Fix
Update `generateRequestSchema` in `validation.service.js` to `.min(20).max(3000)` and align `WorkspacePage.jsx` minimum check and helper copy to 20 characters.
