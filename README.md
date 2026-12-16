<p align="center">
  <a href="https://github.com/KISHOR403/Testnexa-Ai">
    <img src="https://raw.githubusercontent.com/KISHOR403/Testnexa-Ai/main/public/branding/testnexa-logo.png" alt="TestNexa AI Logo" width="110" height="110" style="border-radius: 20px; box-shadow: 0 8px 32px rgba(0, 212, 170, 0.25);" />
  </a>
</p>

<h1 align="center">TestNexa AI</h1>

<p align="center">
  <b>Enterprise-Grade AI Test Generation, QA Intelligence, Risk &amp; Traceability Platform</b><br/>
  <i>Deconstruct software requirements into structured, review-ready, 4-tier test suites with versioned case approval, stateless QA Copilot, and CI/CD integration.</i>
</p>

<p align="center">
  <a href="https://github.com/KISHOR403/Testnexa-Ai/stargazers"><img src="https://img.shields.io/github/stars/KISHOR403/Testnexa-Ai?style=for-the-badge&logo=starship&color=00D4AA&labelColor=101112" alt="GitHub Stars" /></a>
  <a href="https://github.com/KISHOR403/Testnexa-Ai/network/members"><img src="https://img.shields.io/github/forks/KISHOR403/Testnexa-Ai?style=for-the-badge&logo=git&color=3B82F6&labelColor=101112" alt="GitHub Forks" /></a>
  <a href="https://github.com/KISHOR403/Testnexa-Ai/issues"><img src="https://img.shields.io/github/issues/KISHOR403/Testnexa-Ai?style=for-the-badge&logo=github&color=A855F7&labelColor=101112" alt="GitHub Issues" /></a>
  <a href="https://github.com/KISHOR403/Testnexa-Ai/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-ISC-22C55E?style=for-the-badge&labelColor=101112" alt="License ISC" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19.2" />
  <img src="https://img.shields.io/badge/Vite-7.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 7.2" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/Express-4.18-000000?style=flat-square&logo=express&logoColor=white" alt="Express 4.18" />
  <img src="https://img.shields.io/badge/Database-Supabase%20PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase PostgreSQL" />
  <img src="https://img.shields.io/badge/AI%20Core-OpenAI%20%7C%20Google%20Gemini-4285F4?style=flat-square&logo=google&logoColor=white" alt="AI Core" />
  <img src="https://img.shields.io/badge/Playwright-1.62-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright 1.62" />
</p>

<p align="center">
  <a href="#-quick-start-in-3-minutes"><b>🚀 Quick Start</b></a> •
  <a href="#-live-workbench-preview"><b>🖥️ Visual Preview</b></a> •
  <a href="#-key-capabilities"><b>✨ Features</b></a> •
  <a href="#-system-architecture"><b>🏗️ Architecture</b></a> •
  <a href="#-api-documentation"><b>📡 API Docs</b></a> •
  <a href="#-security--data-privacy"><b>🛡️ Security</b></a>
</p>

---

## 📸 Live Workbench Preview

<p align="center">
  <img src="https://raw.githubusercontent.com/KISHOR403/Testnexa-Ai/main/public/screenshots/product-canvas.png" alt="TestNexa AI Production Workbench" width="100%" style="border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.12); box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);" />
  <br/>
  <em>Figure 1.0: TestNexa AI Production Workbench — 4-tier test suite generation, ambiguity signals, and bidirectional traceability.</em>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/KISHOR403/Testnexa-Ai/main/public/screenshots/transformation-preview.png" alt="Requirement Deconstruction & Security Intelligence" width="100%" style="border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.12); box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);" />
  <br/>
  <em>Figure 1.1: Requirement Intelligence &amp; Risk Engine — automated spec deconstruction, vulnerability detection, and acceptance criteria extraction.</em>
</p>

---

## 💡 The Problem & The Solution

In high-velocity engineering teams, **ambiguous product requirements are a leading source of missed edge cases and production regressions**. PRDs, Jira tickets, and API specs rarely spell out boundary limits, authorization bypasses, or failure recovery paths. Writing and maintaining full test matrices manually slows down releases and leaves blind spots.

| Metric / Capability | Traditional Manual QA | Generic LLM Chatbots | ⚡ **TestNexa AI** |
|:---|:---:|:---:|:---:|
| **Test Matrix Authoring** | Hours per feature | Inconsistent prompts | **Single-transaction SSE generation** |
| **ISTQB 4-Tier Stratification** | Manual categorization | Unstructured prose | **Validated 4-tier JSON schema** |
| **Ambiguity & Assumption Flagging** | Easily overlooked | None | **Pre-gen analyzer + targeted Q&A** |
| **Review & Version Control** | Spreadsheets / docs | None | **Case approval, version history & restore** |
| **QA Copilot & Recommendations** | Manual gap audit | Unscoped chat | **Zero-retention context-grounded SSE Copilot** |
| **Traceability, Risks & Intelligence** | Manual tagging | None | **Canonical REQ-to-TC matrix, risk matrix & trends** |
| **Automation & CI/CD** | Manual wiring | Copy-paste snippets | **Playwright export + GitHub App pipelines** |

---

## 🌟 Key Capabilities

### 1. 🎯 4-Tier ISTQB Test Generation & Precision Contract
Every generation run (`POST /api/v1/ai/generate-suite` / `POST /api/v1/generate`) supports JSON or SSE streaming with idempotency guards, depth configuration (`GET /api/v1/config/depth`), and normalized schema validation across four tiers:
- **Functional (`TC_FUNC_*`):** Core user workflows, business rules, authorization invariants, and happy paths.
- **Negative (`TC_NEG_*`):** Malformed payloads, unauthorized state bypasses, validation failures, and security barriers.
- **Edge Cases (`TC_EDGE_*`):** Boundary values, concurrency races, timeouts, empty states, and resource limits.
- **API Test Checklist (`TC_API_*`):** HTTP methods, status codes, request/response headers, schema contracts, and query filters.

### 2. 🔍 Pre-Generation Requirement Analysis & Case Review Workflow
- **Ambiguity & Specificity Analyzer (`POST /api/v1/generate/analyze`):** Surfaces vague qualifiers, missing error paths, and explicit assumptions before suite generation.
- **Versioned Case Editing & Approval (`/app/test-suites/:id`, `/app/test-cases`):** Create, edit, and patch individual cases with full version history, version restore, approval status tracking (`approve-remaining`), and single-case regeneration preview/apply.
- **Multi-Format Export:** Export approved (or approved + pending) suites to **Playwright** (`.spec.js`), **JSON**, **CSV**, **Markdown**, **Cypress**, and **Gherkin** formats.

### 3. 🤖 Zero-Retention Streaming QA Copilot
- **Authoritative Server-Side Context (`GET /api/v1/copilot/context`):** Builds a grounded context snapshot from the active workspace suite, test case, requirement, or page.
- **Stateless SSE Streaming (`POST /api/v1/copilot/chat`):** Streams real-time gap analyses, edge-case suggestions, and step improvements with zero-retention privacy (`COPILOT_ZERO_RETENTION=true`) and tiered rate limiting (30/hour, 150/day, 1 concurrent stream per user).

### 4. 📊 Coverage, Risks, Traceability & QA Intelligence
- **Traceability Matrix (`/app/traceability`):** Bidirectional requirement-to-test-case coverage tracking, gap identification, and report export (`/api/v1/traceability/*`).
- **Risk Evaluation Matrix (`/app/risks`):** Impact vs. probability scoring, risk-to-test linkage, execution failure correlation, and export (`/api/v1/risks/*`).
- **Coverage & Quality Insights (`/app/coverage`, `/app/quality-insights`):** Tier distribution, module coverage, and quality health metrics.
- **Smart Recommendations (`/app/recommendations`):** Actionable test improvement and gap suggestions with convert-to-drafts, bulk add/dismiss, and undo support (`/api/v1/recommendations/*`).
- **Execution Intelligence, Failure Trends & Maintenance (`/app/intelligence`, `/app/failure-trends`, `/app/maintenance`):** Error fingerprinting, failure classifications, and flaky/maintenance signals.

### 5. ⚙️ Test Execution Engine & GitHub App CI/CD
- **Manual & Automated Execution (`/app/runs`, `/api/v1/runs/*`):** Configurable via the `FEATURE_TEST_RUNS` / `VITE_FEATURE_TEST_RUNS` feature flags (defaults to `false`, returning `501 FEATURE_DISABLED` / gated UI when disabled). Supports run creation, manual case execution, run comparison/reruns, artifacts, defect logging, and AI failure root-cause analysis when enabled.
- **GitHub App CI/CD Integration (`/app/integrations`, `/api/v1/integrations/cicd/*`):** Connect GitHub repositories via GitHub App installation, manage pipelines, rotate ingestion tokens, handle webhooks (`/api/v1/webhooks/*`), and ingest CI test results (controlled via `FEATURE_CI_GITHUB`).

### 6. 🏢 Multi-Tenant Organizations, Help Center & Platform Security
- **Organizations & RBAC (`/app/organization`, `/invitations/:token`):** Multi-workspace management, role-based permissions (`owner`, `admin`, member roles), team invitations, usage limits/quotas, and audit logs (`/api/v1/organizations/*`, `/api/v1/audit/*`).
- **Authentication & Active Session Control:** Email/password (`bcryptjs`), Google & GitHub OAuth 2.0 (`passport.js`), password reset flows, active device session listing, and remote session revocation (`/api/v1/auth/sessions/*`).
- **Enterprise Security Policies (`/api/v1/security/*`):** Organization SSO configurations, MFA credentials, API keys, IP allowlists, and security event logging.
- **MDX Help Center (`/help`):** Searchable documentation hub built from `content/help/**/*.mdx` with build-time search indexing and prerendering.

---

## 🏗️ System Architecture

### End-to-End Architectural Flow

```mermaid
flowchart TB
    subgraph Client["Frontend Client (React 19 + Vite 7 SPA)"]
        direction TB
        AppRouter["React Router v7 (/, /login, /help, /app/*, /admin/*)"]
        Contexts["AuthContext, SettingsContext & ComingSoonContext"]
        Workbench["Workspace, Suite Detail & Case Review Editor"]
        CopilotUI["Stateless Streaming QA Copilot Drawer"]
        AnalyticsUI["Coverage, Risks, Traceability, Intelligence & Recommendations"]
        CiRunsUI["CI/CD Integrations, Test Runs & Organization Console"]
        ApiClient["Axios & Fetch Streaming Client (Bearer JWT)"]

        AppRouter --> Contexts
        Contexts --> Workbench
        Workbench --> CopilotUI
        Workbench --> AnalyticsUI
        Workbench --> CiRunsUI
        Workbench --> ApiClient
        CopilotUI --> ApiClient
    end

    subgraph Gateway["Backend API Gateway (Express 4 / Node.js)"]
        direction TB
        SecurityMW["Security Headers (nosniff, DENY frame, HSTS, Permissions-Policy)"]
        CorsMW["CORS Origin Validator + Raw Body Verification"]
        RateLimitMW["Sliding-Window Rate Limiters (Auth, Gen, Copilot, Support)"]
        AuthGuard["JWT & Org RBAC Guards (protect / optionalProtect / requireOrgRole)"]
        FlagMW["Feature Flag Middleware (FEATURE_TEST_RUNS, FEATURE_CI_GITHUB)"]

        SecurityMW --> CorsMW
        CorsMW --> RateLimitMW
        RateLimitMW --> AuthGuard
        AuthGuard --> FlagMW
    end

    subgraph Controllers["Express Domain Controllers"]
        direction TB
        GenCtrl["Generation & Analysis (/api/v1/ai/generate-suite, /generate)"]
        SuiteCtrl["Suites, Cases & Approvals (/api/v1/suites, /cases, /approvals)"]
        CopilotCtrl["Copilot Streaming (/api/v1/copilot/context, /chat)"]
        AnalyticsCtrl["Risks, Traceability, Intelligence & Recommendations"]
        ExecCicdCtrl["Runs & CI/CD (/api/v1/runs, /integrations/cicd, /pipelines)"]
        OrgAuthCtrl["Auth, Sessions, Organizations & Security (/api/v1/auth, /organizations)"]
    end

    subgraph Engine["AI Intelligence & Orchestration"]
        direction TB
        PromptOrchestrator["Orchestrator, Ambiguity, Domain & Precision Contract"]
        AIService["OpenAI / Google Gemini Dual Provider + Retries"]
        PlaywrightRunner["Playwright Execution & Spec Export Engine"]
    end

    subgraph Storage["Persistence Layer (Supabase PostgreSQL)"]
        direction TB
        CoreTables[("users, auth_sessions, workspace_sessions, test_history")]
        CollabTables[("workspaces, workspace_members, suite_shares, organization_*")]
        ExecTables[("test_runs, test_run_cases, test_executions, execution_artifacts")]
        GovTables[("audit_events, usage_events, plan_quotas, security_events")]
    end

    ApiClient -->|"HTTPS REST & SSE"| SecurityMW
    FlagMW --> Controllers
    GenCtrl --> PromptOrchestrator
    CopilotCtrl --> PromptOrchestrator
    PromptOrchestrator --> AIService
    ExecCicdCtrl --> PlaywrightRunner
    Controllers --> Storage

    style Client fill:#080909,stroke:#00D4AA,stroke-width:2px,color:#fff
    style Gateway fill:#101112,stroke:#3b82f6,stroke-width:2px,color:#fff
    style Controllers fill:#161819,stroke:#a855f7,stroke-width:1px,color:#fff
    style Engine fill:#101112,stroke:#f59e0b,stroke-width:2px,color:#fff
    style Storage fill:#080909,stroke:#22c55e,stroke-width:2px,color:#fff
```

---

## 🛠️ Technology Stack

| Layer | Technology | Version | Purpose |
|:---|:---|:---:|:---|
| **Frontend Framework** | **React** | `19.2.0` | Component architecture with Context API and lazy-loaded routes |
| **Bundler & Tooling** | **Vite** | `7.2.4` | Fast HMR, chunk splitting, and API dev proxy |
| **Routing** | **React Router DOM** | `7.12.0` | Public, Help, Auth, App, and Admin route layouts |
| **Virtualization & Motion** | **TanStack Virtual / Motion / GSAP** | `3.14` / `13.4` / `3.15` | Virtualized test tables and UI transitions |
| **Iconography** | **Lucide React** | `^0.562.0` | Consistent SVG icon library |
| **Backend Runtime** | **Node.js** | `>= 18.0.0` | Server-side CommonJS runtime |
| **REST & SSE Server** | **Express** | `4.18.2` | REST endpoints, SSE streaming, middleware, and health probes |
| **Database** | **Supabase PostgreSQL** | `^2.116.0` | Persistent multi-tenant relational storage |
| **AI Providers** | **OpenAI API & Google Gemini SDKs** | `@google/genai ^1.38.0` | Configurable `openai` / `gemini` providers with retry & fallback |
| **Browser Automation** | **Playwright** | `1.62.1` | Spec generation, automated test execution, and UI verification |
| **Authentication** | **Passport.js & JWT** | `0.7.0` / `9.0.3` | Email/password, Google & GitHub OAuth 2.0, and revocable sessions |
| **Validation** | **Joi** | `^17.7.0` | Request schema validation and payload constraints |
| **Testing** | **Node Native Test Runner** | `node --test` | Zero-dependency unit, contract, security, and integration tests |

---

## 🚀 Quick Start in 3 Minutes

### Prerequisites
- **Node.js:** `v18.0.0` or higher (Docker builds use `node:20-alpine`)
- **npm:** `v9.0.0` or higher
- **Supabase Project:** PostgreSQL instance ([supabase.com](https://supabase.com))
- **AI API Key:** OpenAI API key and/or Google Gemini API key ([aistudio.google.com](https://aistudio.google.com))

### 1. Clone & Install

```bash
# Clone the repository
git clone https://github.com/KISHOR403/Testnexa-Ai.git
cd Testnexa-Ai

# Install root & frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 2. Configure Database
1. Open your [Supabase Dashboard](https://supabase.com/dashboard) and go to the **SQL Editor**.
2. Copy the contents of [`backend/supabase_schema.sql`](backend/supabase_schema.sql).
3. Paste and run the script to provision the required tables (`users`, `workspace_sessions`, `test_history`, `auth_sessions`, `workspaces`, `test_runs`, `audit_events`, etc.).

### 3. Setup Environment Variables

```bash
# Root / Frontend environment
cp .env.example .env

# Backend environment
cp backend/.env.example backend/.env
```

Key variables in `backend/.env` (see [`backend/.env.example`](backend/.env.example) for the complete list including OAuth, SMTP, GitHub App, and Copilot settings):

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

JWT_SECRET=your_jwt_secret_minimum_32_characters_here
SESSION_SECRET=your_session_secret_minimum_32_characters_here

# Supabase Credentials
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SECRET_KEY=your_supabase_service_role_secret_key_here
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_anon_key_here

# AI Provider Configuration (openai | gemini)
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-1.5-flash
# Or configure OPENAI_API_KEY and OPENAI_MODEL=gpt-4

# Feature Flags
FEATURE_TEST_RUNS=false
FEATURE_CI_GITHUB=true

# QA Copilot
COPILOT_MAX_HOURLY_MESSAGES=30
COPILOT_MAX_DAILY_MESSAGES=150
COPILOT_STREAM_TIMEOUT_MS=45000
COPILOT_ZERO_RETENTION=true
```

In root `.env` (for the Vite frontend):

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_FEATURE_TEST_RUNS=false
```

### 4. Run Both Servers

In Terminal 1 (Backend):
```bash
cd backend
npm run dev
# Backend runs at http://localhost:5000
```

In Terminal 2 (Frontend):
```bash
npm run dev
# Frontend runs at http://localhost:5173
```

Visit **`http://localhost:5173`** in your browser.

---

## 📡 API Documentation

### System Health & Feature Flags
| Method | Endpoint | Access | Description |
|:---:|:---|:---:|:---|
| `GET` | `/health` | Public | Liveness probe reporting process uptime and memory usage |
| `GET` | `/ready` | Public | Readiness probe confirming Supabase PostgreSQL connectivity |
| `GET` | `/api/v1/features` | Public | Returns active runtime feature flags (`ciGithub`, `testRuns`) |
| `GET` | `/api/v1/status` | Public | Platform health and subsystem status |

### Test Generation, Review & Copilot
| Method | Endpoint | Auth | Description |
|:---:|:---|:---:|:---|
| `GET` | `/api/v1/config/depth` | Public | Shared coverage depth and canonical test types configuration |
| `POST` | `/api/v1/generate/analyze` | Bearer JWT | Pre-generation requirement ambiguity & specificity analysis |
| `POST` | `/api/v1/ai/generate-suite` | Bearer JWT | Canonical single-transaction suite generation (JSON or SSE stream); aliases `/api/v1/generate`, `/api/v1/generations` |
| `POST` | `/api/v1/generate/regenerate-case` | Bearer JWT | Regenerates an individual test case |
| `GET` | `/api/v1/history` | Bearer JWT | Lists test generation history for the authenticated user |
| `GET` | `/api/v1/suites/:id/review` | Optional | Single source of truth for suite case review & approval state |
| `GET` | `/api/v1/suites/:id/export` | Optional | Exports suite as Playwright spec JSON or downloadable `.spec.js` (`?approved=only\|include_pending`) |
| `PATCH` | `/api/v1/cases/:id/approval` | Bearer JWT | Updates test case approval state; versioned edits via `PUT/PATCH /api/v1/cases/:id` |
| `GET` | `/api/v1/copilot/context` | Optional | Server-side authoritative context builder for Copilot |
| `POST` | `/api/v1/copilot/chat` | Optional | Stateless zero-retention SSE streaming QA Copilot chat |

### Analytics, Execution, CI/CD, Organizations & Auth
| Area | Base Route | Highlights |
|:---|:---|:---|
| **Authentication & Sessions** | `/api/v1/auth` | Register, login, Google/GitHub OAuth, logout, `/me`, `/sessions`, `/sessions/:sessionId/revoke`, `/sessions/revoke-others`, `/export-data` |
| **Workspace Sessions** | `/api/v1/sessions` & `/api/v1/suites` | Session CRUD, version history (`/versions`), and share link management (`/share`) |
| **Recommendations** | `/api/v1/recommendations` | Generate, accept, convert to drafts, bulk add/dismiss, undo |
| **Risks & Traceability** | `/api/v1/risks`, `/api/v1/traceability` | Risk summary/matrix/linkage/export; traceability matrix, gaps, requirements & export |
| **Intelligence & Insights** | `/api/v1/intelligence`, `/api/v1/quality-insights`, `/api/v1/maintenance` | Unified QA health, quality insights, and maintenance intelligence |
| **Test Runs (Feature Flagged)** | `/api/v1/runs` | Run CRUD, manual/Playwright execution, comparisons/reruns, trends, defects, artifacts, RCA |
| **CI/CD & GitHub App** | `/api/v1/integrations/cicd`, `/api/v1/pipelines`, `/api/v1/webhooks`, `/api/v1/ci` | GitHub App installation, repository sync, pipeline setup, webhook handling, CI result ingestion |
| **Organizations & Security** | `/api/v1/organizations`, `/api/v1/workspaces`, `/api/v1/security`, `/api/v1/audit` | Orgs, members, RBAC invitations, usage quotas, SSO/MFA/API key/IP allowlist policies, audit logs |
| **Support & Help** | `/api/v1/support`, `/api/v1/help` | Support ticket intake and Help Center feedback/search telemetry |

See [`docs/API.md`](docs/API.md) for deeper endpoint details.

---

## 🧪 Testing & Quality Assurance

Both frontend and backend use the Node.js native test runner (`node --test`), alongside ESLint and Vite build/prerender checks.

```bash
# Frontend unit tests (tests/unit/*.test.mjs)
npm run test:unit

# Frontend lint & full production build (includes help index build + prerender)
npm run lint
npm run build

# Backend test suites (runs 30+ contract, QA, execution, security & integration suites)
cd backend
npm test
```

Additional Playwright UI and responsive verification scripts are available in [`scripts/`](scripts) (e.g., `verify_auth_suite.mjs`, `verify_test_suites_suite.mjs`, `verify_responsive_matrix.mjs`, `verify_accessibility_perf.mjs`).

---

## 🛡️ Security & Data Privacy

- 🔒 **Zero Client-Side Secrets:** AI API keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`), Supabase service keys (`SUPABASE_SECRET_KEY`), GitHub App private keys, and JWT secrets remain strictly on the backend.
- 🛡️ **Defensive HTTP Headers:** Express enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (in production/HTTPS), and `Cache-Control: no-store` on `/api/` routes.
- ⏱️ **Multi-Tier Rate Limiting:** Sliding-window rate limiters protect Auth (login 10/15m, register 5/15m, password reset 5/15m), Generation (20/15m default), Copilot Chat (30/hr, 150/day, 1 concurrent stream), Support (5/hr), and Export endpoints.
- 🚪 **Open-Redirect & XSS Defense:** OAuth return URLs are strictly sanitized to internal relative paths, blocking `//`, `/\`, `javascript:`, and external origins.
- 🏢 **Multi-Tenant & Org Isolation:** Workspace, suite, and organization routes scope database queries by authenticated user ID and enforce organization RBAC (`owner`, `admin`, member permissions).
- 🛑 **Active Session Revocation & Zero-Retention Copilot:** Revoked auth sessions are rejected immediately, and Copilot chat runs statelessly with zero retention when `COPILOT_ZERO_RETENTION=true`.

---

## 📁 Repository Structure

```text
Testnexa AI/
├── .env.example                     # Frontend Vite environment template
├── .github/workflows/ci-cd.yaml     # GitHub Actions Docker build & push workflow
├── Dockerfile                       # Multi-stage frontend build (Node 20 -> Nginx)
├── render.yaml                      # Render backend deployment manifest (with Playwright Chromium)
├── package.json                     # Frontend dependencies, build, lint & unit test scripts
├── vite.config.js                   # Vite configuration (React, chunking, /api proxy)
├── content/help/                    # MDX Help Center articles organized by category
├── scripts/                         # Help index/prerender scripts & Playwright UI verification suites
├── public/                          # Static assets, branding, screenshots, sitemaps & robots.txt
├── frontend/                        # Frontend React 19 SPA
│   ├── App.jsx                      # Router & layout providers (Marketing, Auth, Help, App, Admin)
│   ├── components/                  # Reusable UI components (app shell, copilot, execution, org, loading)
│   ├── config/                      # Feature flag helpers (features.js, executionFeatures.js)
│   ├── context/                     # Global state (AuthContext, SettingsContext, ComingSoonContext, etc.)
│   ├── layouts/                     # MarketingLayout, AuthLayout, AppLayout, HelpLayout
│   ├── pages/                       # Public, Auth, Help, App (/app/*) & dynamic Admin pages
│   ├── services/                    # API clients (apiService, caseReviewService, cicdService, executionService, etc.)
│   └── utils/                       # Selectors, analytics & validation helpers
├── backend/                         # Backend Express REST & SSE API
│   ├── package.json                 # Backend dependencies & test script
│   ├── .env.example                 # Backend environment template
│   ├── supabase_schema.sql          # Full Supabase PostgreSQL schema
│   ├── src/
│   │   ├── server.js                # Express app setup, security headers, route mounting & probes
│   │   ├── config/                  # AI provider, Passport OAuth, depth & Supabase configs
│   │   ├── controllers/             # Domain controllers (generate, copilot, caseReview, execution, cicd, org, etc.)
│   │   ├── middleware/              # Auth, org RBAC, feature flags & rate limiters
│   │   ├── routes/                  # Express route modules mounted under /api/v1/*
│   │   ├── services/                # AI orchestration, precision contract, risk scoring, execution, CI/CD, Supabase
│   │   └── utils/                   # Loggers, errors & validation schemas
│   └── tests/                       # Backend automated test suites
├── tests/                           # Root frontend unit tests (tests/unit/*.test.mjs) & visual screenshots
├── docs/                            # Detailed architecture, API, database, security & feature docs
└── k8s/                             # Kubernetes manifests, Nginx config & Prometheus/Grafana monitoring
```

---

## 🗺️ Roadmap & Milestones

- [x] **4-Tier ISTQB Test Decomposition** (Functional, Negative, Edge, API Checklist)
- [x] **Pre-Generation Ambiguity Analysis & Clarification Workflow**
- [x] **Versioned Case Review, Editing, Restore & Approval System**
- [x] **Stateless Zero-Retention Streaming QA Copilot**
- [x] **Coverage, Risk Matrix, Traceability, Quality Insights & Smart Recommendations**
- [x] **Playwright, Cypress, Gherkin, JSON, CSV & Markdown Exports**
- [x] **GitHub App CI/CD Pipelines, Webhooks & Result Ingestion**
- [x] **Multi-Tenant Organizations, RBAC, SSO/MFA Policies, Audit Logs & Active Session Revocation**
- [x] **MDX Help Center with Build-Time Search Index & Prerendering**
- [ ] **Public Rollout of Live Test Execution Engine** (Currently feature-flagged via `FEATURE_TEST_RUNS`)
- [ ] **Bi-Directional Jira & Linear Issue Sync**
- [ ] **VS Code Extension & CLI Generation Tool**

---

## 🤝 Contributing

Contributions are welcome! To contribute:

1. **Fork** the repository and create your feature branch:
   ```bash
   git checkout -b feat/my-feature-name
   ```
2. **Commit** your changes using [Conventional Commits](https://www.conventionalcommits.org/) (`feat: ...`, `fix: ...`, `docs: ...`).
3. **Verify** lint, tests, and build locally:
   ```bash
   npm run lint
   npm run test:unit
   npm run build
   cd backend && npm test
   ```
4. **Push** to your branch and open a **Pull Request**.

---

## 📄 License & Acknowledgments

- **License:** Distributed under the **ISC License**. See [`LICENSE`](LICENSE) for details.
- **Acknowledgments:**
  - [Google DeepMind](https://deepmind.google/) & [OpenAI](https://openai.com/) for LLM inference capabilities.
  - [Supabase](https://supabase.com/) for PostgreSQL infrastructure.
  - [Playwright](https://playwright.dev/) for browser automation and verification.
  - [Lucide](https://lucide.dev/) for the icon library.
  - [ISTQB](https://www.istqb.org/) & [IEEE 829](https://standards.ieee.org/) for test documentation standards.

---

<p align="center">
  <b>Built for High-Velocity, Quality-First Software Teams.</b><br/>
  <a href="https://github.com/KISHOR403/Testnexa-Ai">⭐ Star TestNexa AI on GitHub</a>
</p>
