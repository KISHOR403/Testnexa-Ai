# BUG-015: 'Import Jira' button on Workspace is enabled and inserts hardcoded fake JIRA-142 text instead of being hidden or Coming Soon

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: WS | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Product design rule
- **Related test case IDs**: TC-WS-007

## Preconditions
Signed in on `/app/workspace`

## Steps to Reproduce
1. Open `/app/workspace`
2. Click `Import Jira` button above the requirement textarea

## Expected Result
Since Jira import is not built, the button must be hidden or open a Coming Soon dialog.

## Actual Result
Clicking `Import Jira` silently populates hardcoded `JIRA-142: Password Recovery Rate Limiting & Auth Audit` sample text.

## Evidence
- `BUG-015/exploratory-deep.json`

## Suspected Cause
`frontend/pages/app/WorkspacePage.jsx:531-540,1471-1480` binds `handleJiraImport` to a hardcoded template string.

## Suggested Fix
Hide the `Import Jira` button or route it through `ComingSoonContext.open('jiraImport')` until a real Jira integration is implemented.
