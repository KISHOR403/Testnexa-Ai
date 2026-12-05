# BUG-035: npm audit reports 3 critical / 9 high backend and 1 critical / 16 high frontend vulnerabilities; /health exposes memory stats

- **Severity**: S3 Minor | **Priority**: P2 | **Status**: New | **Type**: Security
- **Area**: SEC | **Page URL**: `http://localhost:5000/health & package.json`
- **Frequency**: Always | **Reported date**: 2026-12-06
- **Environment**: Commit 081885c1cd42e54057794a6bd978d16b8313e795 | Chrome 158.0.8127.108 / Playwright Chromium 1.62.1 | Windows 11 (NT 10.0.26300.0) | 1440x900
- **Regression of**: N/A
- **Related test case IDs**: TC-PRIV-011

## Preconditions
Dependencies installed; backend running

## Steps to Reproduce
1. Run `npm audit --json` at root and in `backend/`
2. Fetch `GET /health`

## Expected Result
Zero critical/high known vulnerabilities in production deps; `/health` returns minimal `{ status: 'OK' }`.

## Actual Result
Frontend has 1 critical (`cross-spawn`) + 16 high (`axios`, `react-router`, `vite`, `rollup`, `postcss`, etc.); Backend has 3 critical (`cross-spawn`, `protobufjs`, `proxy-addr`) + 9 high (`axios`, `body-parser`, `joi`, `nodemailer`, `ws`, etc.); `/health` exposes `process.memoryUsage()` and `uptime`.

## Evidence
- `BUG-035/hygiene-audit-summary.txt`

## Suspected Cause
Outdated package lockfiles and `backend/src/server.js:157-164` returning `process.memoryUsage()`.

## Suggested Fix
Upgrade vulnerable packages (`npm audit fix` / major bumps for `react-router-dom`, `axios`, `vite`, `nodemailer`, `joi`) and strip `memory` from unauthenticated `/health` responses.
