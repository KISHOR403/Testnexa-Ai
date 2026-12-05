# BUG-001: Tracked debug dumps, user/record IDs, and ad-hoc scripts committed in git repository

- **Severity**: S3 Minor | **Priority**: P1 | **Status**: New | **Type**: Privacy
- **Area**: PRIV | **Page URL**: `Repository root & backend/`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Git / Windows 11
- **Regression of**: Known Issue #17
- **Related test case IDs**: TC-PRIV-010

## Preconditions
Repository cloned at HEAD

## Steps to Reproduce
1. Run `git ls-files` at repo root
2. Inspect tracked files in root and `backend/`

## Expected Result
No debug dumps, raw AI responses, user/record IDs, ad-hoc test scripts, or rendered report artifacts are tracked in git.

## Actual Result
Git tracks `backend/db_output.json` (UTF-16), `backend/debug-hist.json` (contains user/record IDs), `backend/final_absolute_verification.json`, `backend/last_ai_raw.txt`, `backend/brute-force-v2.js`, `backend/test-*.ps1`, `backend/test-*.js`, `ag.html`, `fetch_test.html`, `main.js`, `styles.css`, and root `Testnexa_AI_Final_Report*` PDFs/SVGs.

## Evidence
- `BUG-001/hygiene-tracked-files.txt`

## Suspected Cause
Root `.gitignore` does not exclude `db_output.json`, `debug-*.json`, `last_ai_raw.txt`, `*.ps1`, or report artifacts committed prior to cleanup.

## Suggested Fix
Remove all debug dumps, ad-hoc `.ps1`/`.js` test scripts, and generated report PDFs/SVGs from git tracking (`git rm`), add matching patterns to `.gitignore`, and rewrite git history with `git filter-repo` if any tracked dump ever contained real user credentials or PII.
