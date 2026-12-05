# BUG-026: Top-bar breadcrumb displays forbidden 'Application' label and Test Cases page renders duplicate breadcrumbs

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: SHELL | **Page URL**: `http://localhost:5173/app/test-cases (and /app/quality-insights, /app/failure-trends, /app/maintenance)`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #14
- **Related test case IDs**: TC-SHELL-004

## Preconditions
Signed in as User A

## Steps to Reproduce
1. Visit `/app/test-cases`, `/app/quality-insights`, `/app/failure-trends`, `/app/maintenance`
2. Inspect top header breadcrumb and page body

## Expected Result
Exactly one breadcrumb per page with an accurate section name; 'Application' must never appear.

## Actual Result
Top header displays `'Application'` on all 4 routes, and `/app/test-cases` renders a second breadcrumb (`Quality / Test Suites / All Test Cases`) directly beneath it.

## Evidence
- `BUG-026/case-workspace-1440.png`

## Suspected Cause
`frontend/components/app/AppHeader.jsx:79` falls back to `{ section: 'Application', ... }` for routes missing from `getBreadcrumb()`, and `TestCasesPage.jsx` renders an inline breadcrumb.

## Suggested Fix
Add route mappings in `AppHeader.jsx` for `/app/test-cases`, `/app/quality-insights`, `/app/failure-trends`, and `/app/maintenance` (removing the `'Application'` fallback) and remove the duplicate inline breadcrumb from `TestCasesPage.jsx`.
