# BUG-011: GET /api/v1/runs returns HTTP 200 instead of 501 FEATURE_DISABLED when FEATURE_TEST_RUNS=false

- **Severity**: S2 Major | **Priority**: P0 | **Status**: New | **Type**: Functional
- **Area**: RUNS | **Page URL**: `http://localhost:5000/api/v1/runs`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-RUNS-007

## Preconditions
`FEATURE_TEST_RUNS` is `false` (default)

## Steps to Reproduce
1. Send authenticated `GET /api/v1/runs`

## Expected Result
All run API routes return HTTP 501 `FEATURE_DISABLED` while the execution feature flag is off.

## Actual Result
`POST /api/v1/runs` returns 501 `FEATURE_DISABLED`, but `GET /api/v1/runs` returns HTTP 200 OK.

## Evidence
- `BUG-011/api-run.txt`

## Suspected Cause
`backend/src/routes/execution.routes.js` applies the feature-flag guard only to write/trigger routes and omits `GET /runs`.

## Suggested Fix
Apply the `requireExecutionFeature` 501 middleware at the top of `execution.routes.js` (or on all `/api/v1/runs` routes) whenever `FEATURE_TEST_RUNS !== 'true'`.
