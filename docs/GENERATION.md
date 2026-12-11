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
- **Atomic Decomposition & Specificity Gate**: Compound requirements split into **3 to 8 atomic requirements** (`splitRequirementClauses()`). During `POST /api/v1/generate/analyze`, `evaluateInputSpecificity()` scores testable clauses (`needsClarification: true` when `< 2` testable statements or specificity score `< 0.45`) and returns up to `5` `clarifyingQuestions`.
- **Assumptions Gating & Threshold Grounding**: Analysis returns structured `assumptions[]` (`{ id, text, reason, affectsRequirements }`). Generation uses only confirmed user inputs + explicitly sent `acceptedAssumptionIds[]`. Cases record `assumptionIds[]`. Any numeric threshold (latency, clicks, sizes, counts) or SKU (`P014`, `SKU-123`) not found in user text or accepted assumptions is stripped and flagged `"threshold not specified"` (`validateAndCleanThresholdsAndSpecifics()`).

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

## 7. Deterministic Priority & Severity Rules (`backend/src/services/riskScoring.js`)

Implemented in `derivePriorityAndSeverity(tc, linkedReqs)` inside `backend/src/services/riskScoring.js` (single shared source of truth):

| Rule Category | Match Signal | Priority | Severity |
| :--- | :--- | :--- | :--- |
| **Responsiveness & Cosmetic Polish** | Viewport/layout responsiveness, font, color, spacing, alignment, tooltip, typo | `Low` | `Trivial` (cosmetic/typo) or `Minor` |
| **Security & Data Loss** | `security` type or SQL injection, XSS, CSRF, bypass, unauthorized, privilege, data loss, corruption, leak, rate limit | `High` | `Critical` (exploitation/corruption/bypass/token) or `Major` |
| **Auth / Payment & Core Happy Path** | Core `functional` happy paths, auth/login/password/token/verification, checkout/payment | `High` | `Critical` (auth/payment security blocks) or `Major` |
| **Boundary, Negative & API Contract** | `edge`, `negative`, or `api` contract validation cases (unless critical auth/payment) | `Medium-High` | `Minor` (`edge`) or `Major` (`negative` / `api`) |
| **Other Non-Functional** | Performance/load/reliability scenarios unrelated to responsiveness | `Medium` | `Major` (crash/timeout/outage) or `Minor` |

This guarantees realistic priority/severity differentiation across `High`, `Medium-High`, `Medium`, and `Low` rather than collapsing suites to uniform `Medium`, and matches the `High priority` summary strip metric directly.

## 8. Expected Result, Rationale & Placeholder Validators

- **Single Observable Expected Outcome (`validateExpectedOutcome`)**: Rejects hedging and alternative outcomes in both `expectedResult` and `steps[].expected` (`"or"`, `"(if enabled)"`, `"or similar"`, `"approximately"`, `"etc."`) and triggers an AI rewrite pass (`buildQualityRewritePrompt`) before deterministic cleanup (`repairHedgedOutcome`).
- **Placeholder-only Test Data (`steps[].data` & `testData`)**:
  - `hasRealisticCredentials()` flags realistic emails, passwords, JWTs, PANs, API keys, and invented product SKUs (`P014`, `SKU-123`, `PROD-001`).
  - `sanitizePlaceholderString()` replaces realistic values with standardized placeholders such as `<product_with_options>`, `<product_out_of_stock>`, `<valid_email>`, `<valid_password>`, `<unique_test_user_email>`, `<expired_verification_token>`, and `<jwt_token>`.
- **Failure-Mode Rationale (`test_cases.rationale`, `validateRationale`)**:
  - Rejects empty or boilerplate rationales (`"Verifies REQ_... specification."` or key-only repetition). Every case stores a rationale (`<= 300` chars) naming both the requirement clause and the failure it catches.

## 10. Export Endpoint & Counts

- `GET /api/v1/suites/:id/export?approved=only|include_pending` returns `exportedCount`, `skippedCount`, `totalCount`, and Playwright `specCode` (defaulting to `approved=only`, always excluding `rejected` cases).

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

## 11. Professional QA 6-Element Structure & Completeness Validation

Every newly generated or manually authored test case supports and validates the six mandatory elements:
1. **ID & Title (`Overview`)**: `id`/`key`, descriptive `title`, `description`, `category`, `priority`, `testingMethod` (`manual` | `automated` | `api`).
2. **Preconditions**: concrete starting requirements (`VAGUE_PRECONDITION_REGEX` strips vague fillers like `"Application should be working"`).
3. **Test Steps**: ordered atomic `steps[]` containing `{ stepNumber, action, expectedResult, testDataReference }`.
4. **Test Data**: structured `testDataStructured[]` (`{ name, value, dataType, classification }`) normalized alongside placeholder sanitization (`normalizeStructuredTestData`).
5. **Expected Result**: measurable overall expected outcome (`VAGUE_EXPECTED_RESULT_REGEX` detects non-actionable fillers like `"It should work"`).
6. **Requirement Traceability**: `requirementReferences[]` (`{ requirementId, requirementTitle, sourceDocumentId, sourceLocation, traceabilityStatus: 'Linked' | 'Unlinked' }`); omits invented IDs by explicitly marking missing links as `'Unlinked'`.

### Non-Fabrication Completeness Gate (`validateGeneratedCaseCompleteness`)
- Incomplete AI outputs are never backfilled with invented preconditions, invented expected text, or fabricated requirement links.
- Cases missing required elements are persisted with `completenessStatus: 'Needs Review'`, populated `missingFields[]`, and UI indicators (`Needs Review`, `Missing Preconditions`, `Missing Test Data`, `Unlinked Requirement`, or `Complete`).
- Manual case creation (`POST /api/v1/cases`, `POST /api/v1/suites/:id/cases`) enforces workspace-scoped `DUPLICATE_CASE_ID` (`409`) uniqueness and cross-workspace requirement link rejection (`403 CROSS_WORKSPACE_REFERENCE`).

