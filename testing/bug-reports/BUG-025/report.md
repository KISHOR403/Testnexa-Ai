# BUG-025: 97+ non-monochrome colors (sky-blue #7DD3FC, green #34D399, amber, red, blue) violate strict black-and-white theme

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: UI
- **Area**: SHELL | **Page URL**: `http://localhost:5173/ (and /login, /help, /app/test-cases, /app/settings)`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #13
- **Related test case IDs**: TC-SHELL-012, TC-A11Y-008

## Preconditions
Open public or app pages

## Steps to Reproduce
1. Run `theme-bw.spec.ts` or inspect `frontend/styles/theme-tokens.css` and screenshots (`resp-home-320x568.png`, `settings-members-1440.png`, `case-workspace-1440.png`, `help-hub-1440.png`)

## Expected Result
Strict black-and-white monochrome palette throughout; zero green, blue, amber, red, yellow, cyan, or purple.

## Actual Result
`theme-tokens.css` defines `--accent: #7DD3FC` (ice blue), `--ok: #34D399` (green), `--warn: #FBBF24` (amber), `--fail: #F87171` (red). Rendered UI shows blue focus ring on Settings close button, blue border on `Configure Playwright`, blue cookie icon, sky-blue logo SVG & workspace badge, green active row and `+ Create Test Case` in `/app/test-cases`, and green `Some systems degraded` in Footer.

## Evidence
- `BUG-025/settings-members-1440.png`

## Suspected Cause
`frontend/styles/theme-tokens.css:20-48`, `index.css`, `TestNexaLogo.jsx`, `AppSidebar.jsx:452`, `BrandIntro.jsx:121`, `SettingsModal.css`, and `TestCases.css` retain color tokens.

## Suggested Fix
Set `--accent: #FFFFFF`, `--ok`, `--warn`, `--fail` to grayscale values in `theme-tokens.css` and `index.css`, and replace all non-grayscale hex/RGB values in `TestNexaLogo.jsx`, `AppSidebar.jsx`, `TestCases.css`, `HelpPage.css`, and `SettingsModal.css` with white/grayscale tokens.
