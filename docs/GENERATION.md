# Testnexa AI — Generation Contract & Architecture

This document specifies the end-to-end generation contract implemented across the Testnexa AI backend (`backend/`) and frontend (`frontend/`).

## 1. Zero-Draft Lifecycle & Single-Transaction Persistence

The wizard flow is **Requirement → Analyze → Generate → Review**:

1. **Requirement / Analyze (`POST /api/v1/ai/analyze`)**:
   - Strictly read-only. Inserts **0 database rows** into `workspace_sessions`, `requirements`, `test_cases`, `requirement_tests`, or `test_history`.
2. **Generate (`POST /api/v1/ai/generate-suite`)**:
   - Validates input with Joi (`validation.service.js`: `requirement` 15–4000 chars) and checks `Idempotency-Key` (header or body).
   - If the same user sends the same `Idempotency-Key` and a committed suite already exists for that key, returns the existing suite without creating duplicates.
   - Runs generation, contract enforcement, coverage repair, and depth repair in memory.
   - If **zero valid test cases** survive contract filtering, returns **HTTP `422`** (`NO_VALID_CASES`) and persists **nothing**.
   - On success, `supabaseDataService.createGeneratedSuiteAtomic(...)` creates the `workspace_sessions` row (`status = 'active'`), `requirements`, `test_cases` (`approval_status = 'pending'`), `requirement_tests` links, and `test_history` row in **one PostgreSQL transaction** via `create_generated_suite_atomic` RPC (with full compensating rollback if running in disk/in-memory mode or RPC fallback).
3. **No Draft Suites**:
   - `'draft'` status on `workspace_sessions` is blocked at both API validation (`session.controller.js`) and database schema level (`backend/migrations/012_generation_contract_and_timestamps.sql` `CHECK (status IN ('active', 'archived'))`).
   - There is no "Save & finalize" suite write; cases generated into Review are already persisted as `'pending'` awaiting human review.

## 2. Timestamps

- `created_at` and `updated_at` default to `timezone('utc'::text, now())` in PostgreSQL.
- Client and seed payloads do not supply `created_at` or `updated_at` to database inserts.
- `updated_at` is maintained by database triggers (`trg_workspace_sessions_timestamps` and `trg_entity_content_updated_at`) so `updated_at` only advances on actual content changes (and never regresses or gets hardcoded to placeholder dates in the UI).

## 3. Requirement Provenance, Keys & Acceptance Criteria

Implemented in `backend/src/services/generationContract.service.js`:

- **Canonical Requirement Keys**: Every requirement uses a single unified format: `REQ_<SUITE>_<NNN>` (e.g. `REQ_USERREG_001`, `REQ_USERREG_002`). Legacy variants (`REQ_001`, `REQ-001`, `REQ_REG_001`) are normalized deterministically.
- **Provenance (`source`)**:
  - `'extracted'`: Explicitly stated in the user's `requirement`, `acceptanceCriteria`, or `additionalContext`. Must carry `source_quote` grounded in the user's text (`verifySourceQuoteInInput`).
  - `'inferred'`: Domain or compliance implications proposed during Analysis (e.g. GDPR consent when not explicitly requested). Returned separately in `analysis.inferredProposals[]`, excluded from persistence and generation by default, and persisted/covered **only** if explicitly selected by the client in `acceptedInferredIds[]`.
  - `'manual'`: User-created requirements added post-generation (`POST /api/v1/requirements`).
- **Acceptance Criteria**: `parseAcceptanceCriteriaList()` splits `acceptanceCriteria` lines/numbered clauses and persists **each criterion** as an `'extracted'` requirement (`source_quote = criterion`, `isAcceptanceCriterion = true`) in the same `REQ_<SUITE>_<NNN>` sequence.

## 4. Selected Test Types

Canonical enum (`backend/config/depth.js`):

```
['functional', 'negative', 'edge', 'non_functional', 'security', 'api']
```

- Cross-cutting UI labels from legacy configs are normalized cleanly:
  - `'validation'` → mapped to `'negative'`
  - `'traceability'` → removed from the type enum (traceability is enforced globally via `requirement_tests`, not as a separate case type)
- `filterCasesBySelectedTypes()` drops any case whose canonical type is not in the user's selected set and reports `droppedCases` / `droppedByType` in `generationReport`.

## 5. Coverage Depth Contract (`backend/config/depth.js`)

Single configuration module exported via `GET /api/v1/config/depth` and consumed by Analyze, Orchestrator, Repair, and Workspace UI:

| Tier | Range (`minCases`–`maxCases`) | Target | Est. Runtime | Default Types |
| :--- | :--- | :--- | :--- | :--- |
| `Essential` (`basic`) | `6–8` | `7` | `~15s run` | `functional`, `negative` |
| `Standard` (`medium`) | `18–24` | `21` | `~45s run` | `functional`, `negative`, `edge` |
| `Comprehensive` (`detailed`) | `40–55` | `45` | `~2m run` | All 6 canonical types |

If the produced count after contract filtering is below `minCases`, the orchestrator runs targeted repair passes (capped at `maxRepairPasses = 2` total repair passes: coverage gap pass + depth minimum pass) and returns `depthReport` (`requestedMin`, `requestedMax`, `requestedTarget`, `produced`, `withinRange`, `reason`, `passesUsed`).

## 6. Coverage Guard & Honest Reporting

`evaluateCoverageAndDepth()` checks every persisted requirement and acceptance criterion for at least one linked test case in the generated suite:

1. If any requirement or acceptance criterion has `0` linked cases, the orchestrator executes **1 targeted coverage repair pass** asking the AI specifically for the missing scenarios.
2. After repair, any requirement/criterion that still lacks a linked test case is recorded explicitly in `coverageReport.uncovered[]`.
3. `linkedPct` is calculated strictly as `(linkedRequirementsCount / totalRequirementsCount) * 100` (and `0%` when `requirementsCount === 0`). The system never reports `100% linked` when uncovered criteria or requirements remain.

## 7. Deterministic Priority & Severity Rules

Implemented in `derivePriorityAndSeverity(tc, linkedReqs)` (`generationContract.service.js`):

| Rule Category | Match Signal | Priority | Severity |
| :--- | :--- | :--- | :--- |
| **Cosmetic / UI Polish** | Cosmetic, font, color, spacing, alignment, tooltip, typo, visual polish | `Low` | `Trivial` (typo/color/spacing/icon) or `Minor` |
| **Security & Data Loss** | `security` type or SQL injection, XSS, CSRF, bypass, unauthorized, privilege, data loss, corruption, leak, rate limit | `High` | `Critical` (exploitation/corruption/bypass/token) or `Major` |
| **Auth & Access Gate / Payment** | Auth, login, password, token, verification, unverified block, duplicate email, expired link, lockout, MFA, checkout | `High` | `Critical` (non-functional blocking/security gates) or `Major` |
| **Low-risk Boundary Edge Cases** | Edge cases involving whitespace trimming, case-insensitivity, unicode/emoji, max-length/255, rapid double-click (not tied to High req) | `Low` | `Minor` |
| **General Boundary / Edge Cases** | Remaining `edge` cases | `Medium` (`High` if auth gate + High req) | `Minor` |
| **Negative / API Cases** | `negative` or `api` cases | `High` (if auth/High req) else `Medium` | `Major` |
| **Non-Functional Cases** | `non_functional` cases | `Medium` | `Major` (crash/timeout/outage) or `Minor` |
| **Functional Cases** | Core `functional` scenarios | `High` (if linked to High req) else `Medium` | `Major` |

This ensures realistic priority/severity differentiation across High/Medium/Low and Critical/Major/Minor/Trivial rather than collapsing every case to Medium/Major.

## 8. Test Data Placeholder Validator & Rationale

- **Placeholder-only Test Data (`steps[].data` & `testData`)**:
  - `hasRealisticCredentials()` flags realistic emails (`@gmail.com`, `@example.com`, `@test.com`, etc.), realistic passwords (`SecurePass123!`, `Password123`, `Admin@123`, etc.), JWT tokens (`eyJ...`), PANs, and API keys (`sk-...`, `AIza...`).
  - `sanitizePlaceholderString()` replaces any detected realistic literals with bracketed placeholders such as `<valid_email>`, `<valid_password>`, `<unique_test_user_email>`, `<expired_verification_token>`, `<jwt_token>`.
  - `normalizeAndValidateSteps()` ensures every step carries `{ action, expected, data }` with concrete placeholder `data` where inputs/values apply, and validates `validationSummary` on the suite.
- **Rationale (`test_cases.rationale`)**:
  - Every persisted test case stores a non-empty `rationale` (`<= 300` characters) explaining why the case exists and linking the `REQ_<SUITE>_<NNN>` IDs it verifies.

## 9. SSE Streaming, Abort, Timeout & Rate Limiting

When `Accept: text/event-stream` or `stream: true` is sent to `POST /api/v1/ai/generate-suite`:

- Emits ordered SSE stage events with UTC `timestamp` and `counts`:
  1. `analyzing`
  2. `scenarios`
  3. `edge_cases`
  4. `mapping`
  5. `repair`
  6. `saving`
  7. `done` (final suite + `coverageReport` + `depthReport` + `metrics`) or `error`
- **Cancellation & Timeout**: Client disconnect triggers `AbortController.abort()`, propagating the `AbortSignal` into `ai.service.js` to cancel in-flight Gemini/OpenAI requests. Requests enforce a **90-second** generation timeout.
- **Rate Limiting & Privacy Logging**: Protected by `generationRateLimiter` (20 requests per 15 minutes per user). Server logs record only request/suite IDs and integer counts — never raw requirement text, acceptance criteria, or AI outputs.

## 10. Single Review Data Source

`GET /api/v1/suites/:id/review` (also aliased at `/api/v1/test-suites/:id/review` and `/api/v1/sessions/:id/review`) returns:

- `cases`: all suite test cases across all selected types, including `approval_status`, `version`, `rationale`, `steps`, and `requirement_ids`
- `requirements` & `groupedByRequirement` & `unlinkedCases`
- `coverageReport`: `totalRequirementsCount`, `linkedRequirementsCount`, `uncoveredCount`, `uncovered[]`, `linkedPct`
- `metrics`: canonical counts from `qualityMetrics.service.js` (`docs/METRICS.md`): `totalCount`, `pendingCount`, `approvedCount`, `rejectedCount`, `linkedCount`, `uncoveredCount`, `linkedPct`, `verifiedPct`, `byType`, `byPriority`

Both the wizard **Review** stage (`WorkspacePage.jsx`) and the **Suite Detail** page (`TestSuiteDetailPage.jsx`) consume this single endpoint.
