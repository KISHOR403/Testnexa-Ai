# BUG-030: Copilot FAB overlaps Workspace bottom action bar at 1280x720 and 320x568; sticky bar crowds 320px screen & clips Quick Examples

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: RESP | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c | Chromium 1.62.1 | 1280x720 & 320x568
- **Regression of**: Known Issue #8
- **Related test case IDs**: TC-COPILOT-012, TC-WS-015, TC-RESP-001, TC-RESP-011

## Preconditions
Signed in on `/app/workspace`

## Steps to Reproduce
1. Open `/app/workspace` at `1280x720` and `320x568`
2. Inspect bottom-right corner and Quick Examples chips

## Expected Result
Floating Copilot button never overlaps primary form controls; Quick Examples chips do not clip; sticky action bar leaves ample reading space on small phones.

## Actual Result
Copilot launcher/close button overlaps `Skip to direct generation ->` at 1280px/1440px and `Save draft` at 320px; stacked sticky action bar consumes ~45% of 320x568 height; Quick Examples chips clip mid-text (`Password Rese...`, `User Registration & Email Verifi`).

## Evidence
- `BUG-030/resp-workspace-1280x720.png`

## Suspected Cause
Fixed bottom-right Copilot FAB lacks right margin offset for `.app-workspace-action-bar`, and `.app-workspace-examples` lacks flex-wrap.

## Suggested Fix
Add right padding on `.app-workspace-action-bar` (or relocate Copilot trigger to header/docked bar), wrap Quick Examples chips cleanly, and un-stick or compact the action bar below 480px.
