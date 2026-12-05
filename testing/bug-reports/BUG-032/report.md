# BUG-032: Suite detail clips Status column ('Not e...'); Traceability wraps metadata mid-word ('We b', 'Verifie d') and overlaps 'Run tests SOON'

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Responsive
- **Area**: RESP | **Page URL**: `http://localhost:5173/app/test-suites/:id & /app/traceability`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900 & 390x844
- **Regression of**: N/A
- **Related test case IDs**: TC-SUITE-010, TC-TRACE-012, TC-RESP-010

## Preconditions
Signed in with suite open

## Steps to Reproduce
1. Open `/app/test-suites/<id>` with right case panel open -> inspect Status column
2. Open `/app/traceability` at 1440px and 390px -> inspect metadata row and `Run tests` button

## Expected Result
Status column unclipped; metadata tokens stay intact on one line/chip; `SOON` tag sits cleanly beside button label.

## Actual Result
Suite detail Status column clips to `Not e...`; Traceability metadata breaks `Web` into `We b` (1440px) / `W eb` (390px) and `Verified` into `Verifie d`; `SOON` tag overlaps `Run tests` text; `Configure Playwright` wraps `SOO / N`.

## Evidence
- `BUG-032/traceability-1440.png`

## Suspected Cause
Missing `white-space: nowrap` / flex-wrap on metadata pills and `.cs-tag-soon` inside narrow buttons; Suite Detail table container lacks horizontal scroll/flex shrink.

## Suggested Fix
Add `white-space: nowrap` to platform/metric meta chips and `.cs-tag-soon`, widen or horizontally scroll the Suite Detail table when the case drawer is open, and flex-align `RunButton` labels.
