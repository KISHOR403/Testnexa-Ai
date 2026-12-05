# BUG-006: Backend logs full POST /api/v1/generate request body including plaintext requirement text

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: PRIV | **Page URL**: `http://localhost:5000/api/v1/generate`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Zero-retention / Privacy rule
- **Related test case IDs**: TC-PRIV-004

## Preconditions
Backend running

## Steps to Reproduce
1. Send authenticated `POST /api/v1/generate` with requirement text
2. Inspect backend stdout logs

## Expected Result
Requirement text and full request bodies are never printed to application logs.

## Actual Result
Backend stdout logged `[INFO] ... Received test generation request { body: { requirement: 'Shopping Cart Checkout: ...', appType: 'web', ... } }` verbatim.

## Evidence
- `BUG-006/backend-log-excerpt.txt`

## Suspected Cause
`backend/src/controllers/generate.controller.js:69-72` passes `body: req.body` directly to `logger.info`.

## Suggested Fix
Log only non-sensitive metadata (`appType`, `detailLevel`, `testFocus`, `requirementLength: req.body.requirement?.length`) in `generate.controller.js` and add a redaction filter in `backend/src/utils/logger.js`.
