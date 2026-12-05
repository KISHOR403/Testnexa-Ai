# BUG-018: Login keyboard Tab order jumps from Email input to 'Forgot password?' link instead of Password input

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Accessibility
- **Area**: AUTH | **Page URL**: `http://localhost:5173/login`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-AUTH-015, TC-A11Y-004

## Preconditions
Signed out on `/login`

## Steps to Reproduce
1. Focus Email input and type email
2. Press `Tab` once
3. Type password and press `Enter`

## Expected Result
`Tab` from Email focuses Password input, and `Enter` submits the login form.

## Actual Result
`Tab` focuses the `'Forgot password?'` link positioned before Password in DOM order, causing `Enter` to navigate to `/forgot-password` (`TC-AUTH-015` failed).

## Evidence
- `BUG-018/auth-login-1440.png`

## Suspected Cause
`frontend/pages/LoginPage.jsx` places the `<Link to='/forgot-password'>` element in the label row before the password `<input>` in DOM order.

## Suggested Fix
Move `'Forgot password?'` after the password `<input>` in DOM order (using CSS flex/grid ordering if needed visually) so keyboard Tab flows Email -> Password -> Submit.
