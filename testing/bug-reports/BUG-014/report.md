# BUG-014: QA Copilot context card displays '0 test cases • 94% coverage' on Create Suite page when no suite is selected

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Content
- **Area**: COPILOT | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #6
- **Related test case IDs**: TC-COPILOT-002

## Preconditions
Signed in on `/app/workspace` with no active suite

## Steps to Reproduce
1. Navigate to `/app/workspace`
2. Click floating QA Copilot launcher
3. Inspect Context card

## Expected Result
Context card shows 'No suite selected' with zero metrics and never displays coverage when there are 0 cases.

## Actual Result
Context card displays `Test Suite` and `0 test cases • 94% coverage`.

## Evidence
- `BUG-014/copilot-workspace-1440.png`

## Suspected Cause
`frontend/components/copilot/QaCopilotDrawer.jsx:115-117` falls back to hardcoded `94` (`return suite?.quality?.coverageConfidence || suite?.coverageConfidence || 94`) and renders the suite header even when `!suite`.

## Suggested Fix
When `!suite` or `totalTestsCount === 0`, render 'No suite selected' with no numbers and remove the `|| 94` fallback in `QaCopilotDrawer.jsx`.
