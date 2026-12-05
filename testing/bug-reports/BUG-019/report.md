# BUG-019: GET /api/v1/status database health check fails with TypeError and always reports 'degraded'

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: HELP | **Page URL**: `http://localhost:5000/api/v1/status`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-007

## Preconditions
Backend running with healthy Supabase connection (`/ready` returns `READY`)

## Steps to Reproduce
1. Send `GET http://localhost:5000/api/v1/status`
2. Inspect `status` and `components`

## Expected Result
Reports `status: 'operational'` when API, Supabase DB, and AI provider are healthy.

## Actual Result
Returns `status: 'degraded'` with component `database: { status: 'degraded', message: "Cannot read properties of undefined (reading 'from')" }`.

## Evidence
- `BUG-019/exploratory-deep.json`

## Suspected Cause
`backend/src/services/status.service.js` invokes `.from(...)` on an undefined `supabase` client property instead of `supabaseService.client`.

## Suggested Fix
Fix the Supabase client reference in `status.service.js` to use `supabaseService.client.from('users')` (or `supabaseService.checkHealth()`).
