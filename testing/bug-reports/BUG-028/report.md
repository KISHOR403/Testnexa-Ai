# BUG-028: Test type vocabulary differs across Workspace ('Validation', 'Traceability') and Settings ('Regression', 'Performance')

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Data
- **Area**: WS | **Page URL**: `http://localhost:5173/app/workspace & http://localhost:5173/app/settings/preferences`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Vocabulary design rule
- **Related test case IDs**: TC-WS-009, TC-SET-008, TC-CASE-010

## Preconditions
Signed in

## Steps to Reproduce
1. Open `/app/workspace` -> Test suite includes chips
2. Open Settings -> Preferences -> Default test types grid

## Expected Result
One shared test-type vocabulary everywhere: `functional`, `negative`, `edge`, `non-functional`, `security`, `api`.

## Actual Result
Workspace displays `Functional, Negative, Edge cases, Validation, Security vectors, Traceability`; Settings Preferences displays `Functional, Negative, Edge cases, Security, Regression, Performance`.

## Evidence
- `BUG-028/settings-preferences-1440.png`

## Suspected Cause
Hardcoded option arrays in `WorkspacePage.jsx` and `SettingsModal.jsx` diverge from `CANONICAL_TEST_TYPES`.

## Suggested Fix
Create one shared `TEST_TYPE_OPTIONS` constant (`functional`, `negative`, `edge`, `non-functional`, `security`, `api`) and consume it across Workspace, Settings, Cases, and Recommendations.
