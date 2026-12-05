# BUG-009: Coverage and gap metrics disagree across Suite Detail, Intelligence, Traceability, and Workspace for the same suite

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Data
- **Area**: SUITE | **Page URL**: `http://localhost:5173/app/test-suites/0a104725-e84c-4a54-9cf8-231e8d096323`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #2
- **Related test case IDs**: TC-SUITE-001, TC-INTEL-001, TC-TRACE-001

## Preconditions
User A seeded suite `0a104725-e84c-4a54-9cf8-231e8d096323` (8 cases, 3 requirements, 2 linked)

## Steps to Reproduce
1. Open `/app/test-suites/0a104725-e84c-4a54-9cf8-231e8d096323`
2. Compare KPI card (`67% LINKED`), Insights banner (`4 coverage gaps`), and tab (`Coverage 95%`)
3. Compare with `/app/intelligence` (`1 DETECTED` gap) and `/app/workspace` Recent Work card (`58% coverage`)

## Expected Result
All pages display identical linked %, coverage %, and gap counts derived from one canonical source of truth.

## Actual Result
Suite Detail shows `67% LINKED` alongside `Coverage 95%` tab and `4 coverage gaps`; Workspace Recent Work shows `58% coverage`; Intelligence shows `1 DETECTED` gap; Traceability shows `1 uncovered` + `2 unverified`.

## Evidence
- `BUG-009/suite-detail-1440.png`

## Suspected Cause
Suite Detail tab uses legacy `quality.coverageConfidence` (`95%`) and Workspace Recent Work uses `58%`, while Intelligence/Traceability compute `qualityMetricsService` `linkedPct` (`67%`) and divergent gap counters.

## Suggested Fix
Remove `coverageConfidence` and legacy percentages from Suite Detail tabs and Workspace Recent Work cards; bind every page to `qualityMetricsService` `linkedPct`, `verifiedPct`, and canonical gap list.
