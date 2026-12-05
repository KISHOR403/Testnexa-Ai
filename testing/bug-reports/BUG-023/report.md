# BUG-023: Sidebar footer user card obscures 'Traceability' and 'Failure Trends' nav items at 1280x720

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: SHELL | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c | Chromium 1.62.1 | Windows 11 | 1280x720
- **Regression of**: Known Issue #12
- **Related test case IDs**: TC-SHELL-001

## Preconditions
Signed in at `1280x720` viewport

## Steps to Reproduce
1. Set viewport to `1280x720`
2. Open `/app/workspace`
3. Inspect bottom sidebar items with `document.elementFromPoint`

## Expected Result
All sidebar navigation items are reachable and never hidden behind the fixed user footer card.

## Actual Result
`Traceability` and `Failure Trends` are obscured underneath `.app-sidebar__footer` / `.app-sidebar__user-role` (`TC-SHELL-001` failed), and `Recommendations`/`Maintenance`/`SYSTEM` sit below the fold.

## Evidence
- `BUG-023/resp-workspace-1280x720.png`

## Suspected Cause
`frontend/styles/app/AppSidebar.css` overlaps the scrollable nav container with the sticky/absolute `.app-sidebar__footer` without bottom padding or proper flex scroll containment.

## Suggested Fix
Make `.app-sidebar` a `height: 100vh; display: flex; flex-direction: column;` container with `flex: 1; min-height: 0; overflow-y: auto` on `.app-sidebar__nav` and non-overlapping `flex-shrink: 0` on `.app-sidebar__footer`.
