# BUG-020: HelpHeader reads wrong localStorage keys ('user'/'auth_user'), shows Sign in while logged in, and links to broken /app/suites

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: HELP | **Page URL**: `http://localhost:5173/help`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-HELP-001, TC-HELP-011

## Preconditions
Signed in as User A (`testnexa_token` and `testnexa_user` set in `localStorage`)

## Steps to Reproduce
1. Sign in as User A
2. Navigate to `/help`
3. Inspect top-right header CTAs

## Expected Result
Help header recognizes authenticated user, displays user menu linking to `/app/test-suites`, and signs out cleanly.

## Actual Result
Header displays `Sign in` / `Get started` as if signed out; `HelpHeader.jsx` also points to non-existent `/app/suites` and fails to clear `testnexa_token`/`testnexa_user` on sign out.

## Evidence
- `BUG-020/exploratory-deep.json`

## Suspected Cause
`frontend/components/help/HelpHeader.jsx:14,20-22,92` reads `'user'` / `'auth_user'` instead of `'testnexa_user'` and links to `/app/suites`.

## Suggested Fix
Consume `useAuth()` in `HelpHeader.jsx` (or read `testnexa_user`) and change `/app/suites` link to `/app/test-suites`.
