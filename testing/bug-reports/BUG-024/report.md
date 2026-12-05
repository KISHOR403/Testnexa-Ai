# BUG-024: Help documentation claims unsupported export formats (Playwright Python, Cypress, Gherkin) and contains realistic password sample

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Content
- **Area**: HELP | **Page URL**: `http://localhost:5173/help/export/export-formats`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-005, TC-HELP-006

## Preconditions
Navigate to `/help` and `/help/export/export-formats`

## Steps to Reproduce
1. Open `/help/export/export-formats`
2. Compare listed export formats against actual app export options (Playwright JS `.spec.js`, CSV, JSON, PDF)
3. Inspect code snippet line 29 and `HelpPage.jsx:499`

## Expected Result
Help articles describe only real supported features and formats, and use placeholder credentials.

## Actual Result
`export-formats.mdx` documents Playwright Python, Cypress, and Gherkin `.feature` exports (none implemented) and uses `'CorrectPassword123!'`; `HelpPage.jsx:499` still mentions `'Restore previous sessions, review snapshots'`; `create-your-first-test-suite.mdx` lists `Hybrid` platform and `Exhaustive` depth.

## Evidence
- `BUG-024/help-hub-1440.png`

## Suspected Cause
Help MDX files and legacy `HelpPage.jsx` were not updated to match implemented export and workspace behavior.

## Suggested Fix
Update `export-formats.mdx`, `HelpHubPage.jsx` FAQ-5, `create-your-first-test-suite.mdx`, and `HelpPage.jsx` to document only actual export formats (Playwright JS, CSV, JSON, PDF), actual platform/depth names, and placeholder `<valid_password>`.
