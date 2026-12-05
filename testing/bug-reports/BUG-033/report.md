# BUG-033: Marketing CTA footer hardcodes green 'ALL SYSTEMS OPERATIONAL' & dead /help/playwright link; ComingSoon doc link opens raw markdown

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: UI
- **Area**: HELP | **Page URL**: `http://localhost:5173/ & ComingSoonDialog`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: Known Issue #15
- **Related test case IDs**: TC-HELP-001, TC-HELP-007

## Preconditions
Load `/` or click any Run button

## Steps to Reproduce
1. Scroll to bottom CTA footer on `/` -> inspect status pill and `Playwright Runner` link (`/help/playwright`)
2. Click any Run button -> click `View documentation` (`/docs/TEST_EXECUTION.md`)

## Expected Result
Status indicator queries `/api/v1/status` in B&W and all documentation links resolve to rendered Help articles.

## Actual Result
`CompetitionFinalCTA.jsx` hardcodes a green dot + `'ALL SYSTEMS OPERATIONAL'` and links to `/help/playwright` (not a valid article); `ComingSoonDialog` links to `/docs/TEST_EXECUTION.md` which renders raw unstyled markdown.

## Evidence
- `BUG-033/exploratory-deep.json`

## Suspected Cause
`frontend/components/CompetitionFinalCTA.jsx:86-112` and `frontend/components/common/ComingSoonDialog.jsx:154` use hardcoded paths/markup.

## Suggested Fix
Point both links to `/help/execution/test-execution` and reuse the live `/api/v1/status` hook (in B&W) inside `CompetitionFinalCTA.jsx`.
