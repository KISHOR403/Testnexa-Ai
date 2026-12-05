# BUG-029: Requirement key format inconsistent across pages (REQ_001 vs REQ_REG_001 vs REQ-AUTH-001 vs REQ-323)

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Data
- **Area**: REQ | **Page URL**: `http://localhost:5173/app/traceability & /app/test-suites/:id & /app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #16
- **Related test case IDs**: TC-REQ-002

## Preconditions
User A seeded suite

## Steps to Reproduce
1. Inspect requirement key placeholder on `/app/workspace` (`REQ-AUTH-001`)
2. Inspect Recent Work card on `/app/workspace` (`REQ-323`)
3. Inspect Case drawer on `/app/test-suites/:id` (`REQ_REG_001`) vs `/app/traceability` (`REQ_001`)

## Expected Result
One consistent key format `REQ_<SUITE>_<NNN>` everywhere.

## Actual Result
Four distinct key formats appear across the UI (`REQ_001`, `REQ_REG_001`, `REQ-AUTH-001`, `REQ-323`).

## Evidence
- `BUG-029/traceability-1440.png`

## Suspected Cause
Requirement extraction, UI placeholders, and Recent Work summary cards format keys independently.

## Suggested Fix
Standardize key normalization in `qualityMetrics.service.js` and UI placeholders/cards to emit `REQ_<SUITE>_<NNN>`.
