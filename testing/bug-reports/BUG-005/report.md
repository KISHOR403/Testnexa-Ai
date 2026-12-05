# BUG-005: Workspace stores requirement text in localStorage drafts and displays Draft / Save draft / Not saved yet

- **Severity**: S1 Blocker | **Priority**: P0 | **Status**: New | **Type**: Privacy
- **Area**: WS | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Zero-draft product design rule
- **Related test case IDs**: TC-WS-014, TC-PRIV-001, TC-PRIV-003

## Preconditions
Signed in as User A on `/app/workspace`

## Steps to Reproduce
1. Open `/app/workspace`
2. Inspect header, top-right status pill, and bottom action bar
3. Type requirement text and wait 2 seconds
4. Inspect `localStorage` for `testnexa_workspace_draft`

## Expected Result
No drafts, no autosave, no 'Save draft' button, no 'Not saved yet' indicator, no 'Draft' tag, and zero requirement text written to browser storage before suite generation.

## Actual Result
Header displays `Draft` and `Not saved yet` (changing to `Saved just now`), bottom bar displays `Save draft`, and `localStorage['testnexa_workspace_draft']` stores the full typed requirement text.

## Evidence
- `BUG-005/copilot-workspace-1440.png`

## Suspected Cause
`frontend/pages/app/WorkspacePage.jsx:143,151,386-445,875,888,1806` implements debounced and manual `localStorage` draft saving.

## Suggested Fix
Remove all `testnexa_workspace_draft` localStorage reads/writes, autosave effects, the `Draft` badge, `Not saved yet` pill, and `Save draft` button from `WorkspacePage.jsx`.
