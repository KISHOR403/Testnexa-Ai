# BUG-017: Critical and serious axe-core accessibility violations across 14 public and application routes

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Accessibility
- **Area**: A11Y | **Page URL**: `http://localhost:5173/ (and /help, /app/workspace, /app/test-suites/:id, /app/test-cases, /app/risks, /app/intelligence, /app/runs)`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 | 390x844 & 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-A11Y-001, TC-A11Y-002, TC-A11Y-003, TC-A11Y-009, TC-A11Y-010

## Preconditions
Run `@axe-core/playwright` across public and app routes

## Steps to Reproduce
1. Run `npx playwright test --project=a11y` inside `testing/automation`

## Expected Result
Zero critical or serious axe-core violations across all pages at 390px and 1440px.

## Actual Result
Detected critical/serious violations: `aria-allowed-attr` (`/help`), `select-name` (`/app/test-suites/:id`), `aria-required-parent` & `nested-interactive` (`/app/risks`), `aria-required-children` (`/app/workspace`, `/app/intelligence`), `color-contrast` (`/`, `/help`, `/app/test-cases`, `/app/runs`), `label-content-name-mismatch`, and `scrollable-region-focusable` (`/app/traceability` at 390px).

## Evidence
- `BUG-017/a11y-run.txt`

## Suspected Cause
Missing `<select aria-label>` on Suite Detail filters, invalid ARIA grid/list roles on Risks & Workspace, nested interactive elements in Risk matrix/cards, and secondary text opacity below 4.5:1.

## Suggested Fix
Add accessible names to all `<select>` elements, fix ARIA parent/child/nested-interactive semantics in RisksPage and WorkspacePage, and raise secondary text contrast to >= 0.72 white on `#000000`.
