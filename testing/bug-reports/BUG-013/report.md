# BUG-013: Workspace file upload reads binary PDF/DOCX/EXE files with FileReader.readAsText() without type or size checks

- **Severity**: S2 Major | **Priority**: P1 | **Status**: New | **Type**: Functional
- **Area**: WS | **Page URL**: `http://localhost:5173/app/workspace`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-WS-005, TC-WS-006, TC-SEC-015

## Preconditions
Signed in on `/app/workspace`

## Steps to Reproduce
1. Upload `sample-requirements.pdf` via Upload file
2. Upload `sample-requirements.docx`
3. Upload `invalid-upload.exe`

## Expected Result
Valid `.pdf`/`.docx`/`.txt`/`.csv` files extract clean text; disallowed extensions (`.exe`) and oversized files (>5MB) are rejected with an error.

## Actual Result
PDF dumps raw `%PDF-1.4\n1 0 obj...` binary text, DOCX dumps raw `PK` ZIP binary, `.exe` is accepted and dumped into the textarea, and `.csv` is omitted from `accept`.

## Evidence
- `BUG-013/exploratory-deep.json`

## Suspected Cause
`frontend/pages/app/WorkspacePage.jsx:511-528` unconditionally calls `reader.readAsText(file)` with no MIME/extension or byte-size validation and no PDF/DOCX parser.

## Suggested Fix
Validate file extension and size (<=5MB) before reading, add `.csv` to `accept`, and parse `.pdf` / `.docx` via a backend extraction endpoint or `pdfjs-dist` / `mammoth` instead of `readAsText`.
