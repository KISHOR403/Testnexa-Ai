# BUG-021: Risks summary reports 'N risks evaluated (0 derived, 0 generated)' and GET /api/v1/risks?suiteId=all returns empty

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Data
- **Area**: RISK | **Page URL**: `http://localhost:5173/app/risks & http://localhost:5000/api/v1/risks?suiteId=all`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #3
- **Related test case IDs**: TC-RISK-001, TC-RISK-003, TC-RISK-004

## Preconditions
User A has 2 suites generating 7 derived risks

## Steps to Reproduce
1. Open `/app/risks` as User A
2. Inspect the subtitle pill below 'Risks'
3. Call `GET /api/v1/risks?suiteId=all` directly

## Expected Result
Subtitle provenance counts sum to Total Risks (`7 derived, 0 generated`), and `?suiteId=all` returns all user risks.

## Actual Result
UI displays `7 risks evaluated (0 derived, 0 generated)`, and `GET /api/v1/risks?suiteId=all` returns `data: []` when `suiteId=all` is passed literally.

## Evidence
- `BUG-021/risks-1440.png`

## Suspected Cause
`RisksPage.jsx` expects `summary.derivedCount` / `summary.generatedCount` fields that differ from backend payload keys, and `risk.controller.js` treats `'all'` as a literal `suite_id` unless omitted.

## Suggested Fix
Normalize `suiteId === 'all'` to `null` in `risk.controller.js` and align provenance field names (`bySource.derived` / `derivedCount`) between `risk.service.js` and `RisksPage.jsx`.
