# BUG-027: Inconsistent brand spelling ('TestNexa' and 'TESTNEXA AI') across sidebar, cookie banner, and UI copy

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Content
- **Area**: SHELL | **Page URL**: `http://localhost:5173/ & http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Brand rule
- **Related test case IDs**: TC-HELP-010

## Preconditions
Any page

## Steps to Reproduce
1. Open `/` cookie banner and `/app/workspace` sidebar
2. Search frontend source for `'TestNexa'` and `'TESTNEXA AI'`

## Expected Result
One consistent brand spelling `'Testnexa'` everywhere.

## Actual Result
Sidebar brand displays `TESTNEXA AI` (`AppSidebar.jsx:140`), cookie banner displays `TestNexa` (`CookieConsentBanner.jsx:118`), and 185 `'TestNexa'` + 28 `'TESTNEXA AI'` occurrences exist across `frontend/`.

## Evidence
- `BUG-027/hygiene-audit-summary.txt`

## Suspected Cause
Mixed casing left in `AppSidebar.jsx`, `CookieConsentBanner.jsx`, `CompetitionFinalCTA.jsx`, `Hero.jsx`, and `index.html`.

## Suggested Fix
Standardize all visible brand copy and `<title>` metadata to `Testnexa`.
