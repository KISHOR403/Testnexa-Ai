# BUG-031: TestCasesPage at 390x844 clips filter tabs, overflows Suite dropdown, wraps '8 case s' mid-word, and renders 10.88px text

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: RESP | **Page URL**: `http://localhost:5173/app/test-cases`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c | Chromium 1.62.1 | 390x844, 768x1024, 2560x1440
- **Regression of**: N/A
- **Related test case IDs**: TC-RESP-002, TC-RESP-008, TC-RESP-010

## Preconditions
Signed in on `/app/test-cases`

## Steps to Reproduce
1. Open `/app/test-cases` at `390x844`
2. Inspect filter tabs, `Suite:` combobox, `8 cases` badge, and `View Suite` button font size

## Expected Result
No clipped tabs, no overflowing dropdowns, no mid-word splits, and all button/body text >= 12px.

## Actual Result
`Needs Review` tab is clipped under `Group by Suite`, `All Test Cases (8)` dropdown extends past right card edge, `8 cases` splits as `8 / case / s`, and `View Suite` computes to `10.88px`.

## Evidence
- `BUG-031/resp-test-cases-390x844.png`

## Suspected Cause
`frontend/styles/app/TestCases.css` uses tight fixed widths without responsive wrapping and sets `0.68rem` (`10.88px`) on `.tc-view-suite-btn`.

## Suggested Fix
Stack tabs and view-mode toggle below 640px, set `min-width: 0; max-width: 100%` on the suite selector, use `white-space: nowrap` on case count badges, and raise minimum font size to `0.75rem` (12px).
