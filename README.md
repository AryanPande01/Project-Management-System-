<div align="center">

# 🚀 DevHub — Developer Project Operations Platform

**One command center for all your software projects.**

Connect GitHub, track development, monitor deployed services, detect incidents, manage issues, and use AI to understand your projects — all in one polished dashboard.

## 🚀 Live Demo

**Frontend:** [View Live Application]([https://your-vercel-deployment.vercel.app](https://project-management-system-gamma-six.vercel.app))

**Backend:** [Backend API]([https://your-backend-name.onrender.com](https://project-management-system-devhub.onrender.com))

[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5-2D3748)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38B2AC)](https://tailwindcss.com/)

</div>

---

> ### 👉 Just want to deploy it? See **[QUICKSTART.md](QUICKSTART.md)**
> Create a free Postgres at [neon.tech](https://neon.tech), set `DATABASE_URL` +
> a strong `JWT_SECRET`, deploy to Vercel, run `npm run db:seed` once, and sign in
> with the sample account **`demo@devhub.dev` / `demodemo`** to check it.

---

## 📖 Table of Contents

1. [Project Overview](#-project-overview)
2. [Live Demo](#-live-demo)
3. [Features](#-features)
4. [Architecture](#-architecture)
5. [Tech Stack](#-tech-stack)
6. [Database Schema](#-database-schema)
7. [API Documentation](#-api-documentation)
8. [Authentication Flow](#-authentication-flow)
9. [GitHub Integration](#-github-integration)
10. [Webhook Architecture](#-webhook-architecture)
11. [Monitoring Architecture](#-monitoring-architecture)
12. [AI Architecture](#-ai-architecture)
13. [Local Setup](#-local-setup)
14. [Deployment](#-deployment)
15. [Environment Variables](#-environment-variables)
16. [Testing](#-testing)
17. [Security](#-security)
18. [Project Structure](#-project-structure)
19. [Future Improvements](#-future-improvements)

---

## 🎯 Project Overview

**DevHub is not a Trello/Jira clone.** It is a *developer operations control center* that aggregates everything a developer needs to understand and operate their software projects:

> "I have multiple software projects. I want one dashboard where I can understand what each project is doing, what changed recently, whether it is online, what needs to be fixed, and what I should work on next."

Instead of switching between GitHub, deployment dashboards, uptime monitors, issue trackers, and notes, DevHub unifies them. For every project you see the code activity, deployment health, open work, incidents, and AI-generated insight in one place.

The project was built to demonstrate strong full-stack software engineering: **backend API design, relational database modeling, GitHub API + webhook integration, background jobs, service health monitoring, incident detection, real-time-ish updates, AI/LLM tool-calling, authentication/authorization, and production deployment.**

### What makes it resume-worthy

- **Real GitHub integration** — OAuth + PAT, commit/PR sync, webhook-driven updates.
- **Real service health monitoring** — background jobs actually probe your URLs, measure latency, and track uptime.
- **Automatic incident detection** — threshold-based state machine opens and resolves incidents, with a full timeline.
- **Context-aware AI** — a tool-calling assistant that answers from *your real project data* **or anything else**, and gracefully degrades to a rule-based engine when no LLM key is present.
- **Realistic seeded data** — a `db:seed` script populates a full sample workspace so the site looks alive on day one.
- **Production engineering** — consistent API envelope, input validation, error sanitization, SSRF-guarded probes, rate-limited auth, webhook signature verification, secrets encrypted at rest, secure httpOnly-cookie sessions.

---

## 🌐 Live Demo

- **Live URL:** _add your Vercel URL here after deploying_
- **Sample login (to check the site):** email `demo@devhub.dev` · password `demodemo` (created by `npm run db:seed`). This is an intentional shared demo login; its sample workspace is disposable (re-seed anytime).
- The sample workspace contains realistic projects, each with commits, issues, features, roadmaps, services with 24h of health-check history, deployments, incidents (including one active outage), notifications, and a working AI assistant.

---

## ✨ Features

| Area | What it does |
|------|--------------|
| **Dashboard** | Headline stat cards (projects, healthy services, active incidents, open issues, commits, uptime), recent activity, recent commits, project health, upcoming features. |
| **Projects** | Full CRUD. Each project has a rich detail page with multiple tabs. Status lifecycle: Planning → Development → Deployed → Maintenance → Archived. |
| **Features** | Kanban-style feature board grouped by status (Planned / In Progress / Completed / Cancelled) with priorities. |
| **Issues** | Typed issues (Bug/Feature/Improvement/Task/Security) with priority, status, assignee, labels, filtering, and optional one-click sync to GitHub. |
| **Roadmap** | Milestone timeline showing completed, current, and future phases. |
| **GitHub** | Connect via OAuth or Personal Access Token. Sync repo metadata, commits, and pull requests. **One-click "Import from GitHub"** turns selected repos into projects (linked + synced, de-duplicated, full tech-stack detected). **"Sync all"** refreshes every repo on demand (free-tier-safe: no background polling). Commit messages like `fixes #12` **auto-resolve** the matching issue. |
| **Services & Monitoring** | Register deployed services (or **one-click "Monitor"** a project's URL). Background health checks measure status + latency and classify Healthy / Degraded / Down, with automatic incidents. |
| **Live status** | Every project with a frontend/backend URL is probed (reusing the monitoring engine) and shown as **Live / Slow / Down** with a **platform badge** (Vercel/Render/…), refreshed by the cron or on demand. |
| **Incidents** | Auto-created on repeated failures, auto-resolved on recovery, with a timeline and AI root-cause analysis. |
| **Deployments** | Deployment history via manual entry or API/webhook, plus a **live-status board** of all deployed projects with a "deployed only" filter and on-demand checks. |
| **Notifications** | In-app center + header dropdown (polling), categorized, with mark-as-read. |
| **Analytics** | Commit velocity, deployment success rate, uptime, downtime, per-project rollups — with charts. |
| **AI Assistant** | Project-scoped and cross-project. Answers from your real data **or any general question**. Weekly report generation. Incident analysis. Rule-based fallback. |
| **Search** | Global search across projects, features, issues, commits, PRs, and incidents. |
| **Settings** | Account, monitoring thresholds, notification preferences, appearance (light/dark/system), GitHub, AI. |
| **Sample data** | A `db:seed` script populates realistic projects + a login account so the deployed site is presentable immediately. |

---

## 🏗 Architecture

DevHub is a **modular monolith** built on Next.js — a single deployable unit where the App Router serves both the UI and the REST API (route handlers). This was a deliberate choice for deployment reliability.

```
┌─────────────────────────────────────────────────────────────────┐
│                          BROWSER (Client)                        │
│   React 18 · TanStack Query (polling) · Tailwind · shadcn-style  │
└───────────────┬─────────────────────────────────────────────────┘
                │  fetch() → /api/*  (consistent {success,data} envelope)
                ▼
┌─────────────────────────────────────────────────────────────────┐
│                 NEXT.JS APP (Vercel, single deploy)              │
│                                                                  │
│  Edge Middleware ── session guard (jose JWT verify)              │
│                                                                  │
│  Route Handlers (/src/app/api/**)   ── thin controllers          │
│        │                                                         │
│        ▼                                                         │
│  Service Layer (/src/lib/modules, /github, /ai)  ── business     │
│        │           logic: monitoring, incidents, sync, AI tools  │
│        ▼                                                         │
│  Prisma ORM ──────────────────────────────────────────┐         │
└───────────────────────────────────────────────────────┼─────────┘
                                                         ▼
                                        ┌────────────────────────────┐
                                        │   PostgreSQL (Neon)         │
                                        └────────────────────────────┘

   External triggers:
   • GitHub Webhooks  → /api/webhooks/github  (HMAC verified)
   • Cron (GH Actions / cron-job.org / Vercel Cron) → /api/cron/health-checks
   • GitHub REST API  ← Octokit (server-side only)
   • Gemini/OpenAI    ← AI provider (optional)
```

---

## 🛠 Tech Stack

**Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, shadcn-style Radix UI components, TanStack Query, Recharts, lucide-react, next-themes, sonner.

**Backend:** Next.js Route Handlers (REST), Zod validation, modular service layer.

**Database:** PostgreSQL + Prisma ORM (typed enums, indexed hot paths).

**Auth:** Stateless JWT sessions (`jose`) in httpOnly cookies, bcrypt password hashing (`bcryptjs`).

**Integrations:** GitHub REST API (`@octokit/rest`), GitHub Webhooks (`@octokit/webhooks-methods`), Google Gemini / OpenAI (provider-agnostic).

**Background jobs:** Secured cron endpoint driven by GitHub Actions / cron-job.org / Vercel Cron.

**Deployment:** Vercel (app) + Neon (PostgreSQL).

---

## 🗄 Database Schema

A relational model covering the full domain. Key relationships:

```
User ─┬─ UserSettings (1:1)
      ├─ GithubConnection (1:1, token stored encrypted, server-side)
      ├─ Project ─┬─ Repository (1:1) ─┬─ Commit (1:N)
      │           │                    └─ PullRequest (1:N)
      │           ├─ Feature (1:N) ── Milestone (N:1)
      │           ├─ Issue (1:N)   ── Milestone (N:1)
      │           ├─ Milestone (1:N)
      │           ├─ Service (1:N) ─┬─ HealthCheck (1:N)
      │           │                 └─ Incident (1:N) ── IncidentEvent (1:N)
      │           ├─ Deployment (1:N)
      │           └─ ActivityEvent (1:N)
      ├─ Notification (1:N)
      └─ AiConversation (1:N) ── AiMessage (1:N)
```

Every domain row is scoped by `userId` (multi-tenant ready). The source of truth is **[prisma/schema.prisma](prisma/schema.prisma)**.

---

## 📡 API Documentation

REST endpoints under `/api`, all returning a consistent envelope:

```jsonc
// success
{ "success": true, "data": { /* ... */ } }
// failure
{ "success": false, "message": "Project not found" }
```

| Group | Endpoints |
|-------|-----------|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` |
| Projects | `GET/POST /api/projects` · `GET/PATCH/DELETE /api/projects/:id` |
| Sub-resources | `.../features` · `.../issues` · `.../milestones` · `.../activity` · `.../github` · `.../github/sync` · `.../analytics` · `.../ai` |
| GitHub | `GET /api/github/status` · `GET /api/github/repos` · `POST /api/github/connect-pat` · `GET /api/github/oauth/start` · `GET /api/github/oauth/callback` · `POST /api/github/disconnect` |
| Services | `GET/POST /api/services` · `GET/PATCH/DELETE /api/services/:id` · `POST /api/services/:id/check` · `GET /api/services/:id/uptime` |
| Incidents | `GET /api/incidents` · `GET/PATCH /api/incidents/:id` · `POST /api/incidents/:id/analyze` |
| Deployments | `GET/POST /api/deployments` |
| Notifications | `GET /api/notifications` · `POST /api/notifications/:id/read` · `POST /api/notifications/read-all` |
| AI | `POST /api/ai` · `POST /api/ai/weekly-report` |
| Other | `GET /api/dashboard` · `GET /api/analytics` · `GET /api/search` · `GET/PATCH /api/settings` · `GET /api/health` |
| Machine | `GET/POST /api/cron/health-checks` (Bearer secret) · `POST /api/webhooks/github` (HMAC verified) |

---

## 🔐 Authentication Flow

```
Register/Login → bcrypt verify → sign JWT (jose, HS256)
              → set httpOnly cookie `devhub_session` (7d)
Protected page → Edge middleware verifies JWT (no DB) → allow / redirect /login
Protected API  → requireUser() reads cookie, verifies, loads User from DB
Logout        → clear cookie
```

GitHub OAuth (optional): `Connect → /api/github/oauth/start → GitHub authorize → /callback → exchange code → store token server-side (encrypted)`. **Tokens never reach the browser.**

---

## 🐙 GitHub Integration

- **Connect:** OAuth App *or* Personal Access Token (both supported; PAT works instantly with no OAuth app).
- **Sync:** on connect and on demand, DevHub fetches repo metadata, the latest commits, and pull requests via Octokit and **caches** them in Postgres (respecting rate limits).
- **Issues:** DevHub issues can be pushed to GitHub (one-way create); duplicates are prevented by tracking `githubIssueNumber`.
- **Webhooks:** push / pull_request / issues / release / deployment events update the cache and emit notifications — **only after HMAC signature verification.**

---

## 🔔 Webhook Architecture

```
GitHub event → POST /api/webhooks/github
   → read raw body + x-hub-signature-256
   → verify HMAC against GITHUB_WEBHOOK_SECRET   (reject if invalid → 401)
   → find linked Repository/Project
   → switch(event): update DB (commits/PRs/issues/deploys)
   → log ActivityEvent + create Notification
```

Payloads are **never trusted without verification** (fail-closed if no secret configured).

---

## 📊 Monitoring Architecture

```
Cron (every ~5 min) → POST /api/cron/health-checks  (Authorization: Bearer CRON_SECRET)
   → load enabled services
   → for each: HTTP probe (SSRF-guarded, timeout + latency)
        → record HealthCheck row (time series)
        → classify: 2xx/3xx fast=HEALTHY · slow=DEGRADED · else=DOWN
        → update run counters (consecutive failures/successes)
        → thresholds:
             failures ≥ failureThreshold  → open Incident (+ notification)
             successes ≥ recoveryThreshold → resolve Incident (+ notification)
```

Uptime (24h/7d/30d) is computed from the `HealthCheck` time series. Health checks **never** run from the browser — always server-side, and the probe rejects private/internal addresses to prevent SSRF.

---

## 🤖 AI Architecture

The assistant is an **agentic, streaming, context-aware** bot that is **safe by design** — ask it about your projects *or anything at all*:

1. **Agentic tool-calling** (`src/lib/ai/agent.ts`): the model is given the data tools as Gemini *function declarations* and decides which to call. It can `list_projects`, drill into any one on demand, and chain tools before answering.
2. **Controlled tools** (`src/lib/ai/tools.ts`): `get_project`, `get_recent_commits`, `get_open_issues`, `get_features`, `get_deployments`, `get_service_status`, `get_incidents`, `get_roadmap`, `get_incident_context`, `get_cross_project_overview`, plus `list_projects` / `resolveProjectId`. Each is **read-only** and scoped by `userId` — the model picks *which* tool, never *whose* data, and there are **no mutation tools**.
3. **Streaming + memory** (`src/lib/ai/sse.ts`): answers stream token-by-token over Server-Sent Events; recent turns are replayed as chat history, so follow-ups have context.
4. **Orchestrator** (`src/lib/ai/assistant.ts`): routes to the agent (Gemini), a single-shot call (OpenAI), or the rule-based engine. It answers project questions from tools **and general-knowledge questions from its own knowledge**, under a guardrail prompt that separates **Known / Inference / Suggestion** and forbids inventing project data.
5. **Provider-agnostic + resilient** (`src/lib/ai/provider.ts`): Gemini (default) or OpenAI, with automatic model-id fallback (`GEMINI_FALLBACK_MODELS`).
6. **Graceful degradation** (`src/lib/ai/rule-based.ts`): if no LLM key is set, a deterministic engine answers project questions from the same context — so the assistant **always works**. The UI shows an **AI** vs **Rule-based** badge, and a "Limited mode" pill when `GEMINI_API_KEY` is missing.
7. **Incident analysis**: correlates an incident with recent commits/deploys/health history to propose a *possible* cause and investigation steps.

> **To let the assistant answer anything, set `GEMINI_API_KEY`.** Without it, it runs in the limited rule-based mode (project data only). A free key: <https://aistudio.google.com/app/apikey>.

---

## 💻 Local Setup

**Prerequisites:** Node 18.18+, a PostgreSQL database (free at [neon.tech](https://neon.tech)), and — to enable the full AI assistant — a free [Google Gemini API key](https://aistudio.google.com/app/apikey).

```bash
npm install
cp .env.example .env          # set DATABASE_URL + a strong JWT_SECRET + GEMINI_API_KEY
npm run db:push               # create the tables  (or: npx prisma migrate deploy)
npm run db:seed               # add sample data + the login account
npm run dev                   # http://localhost:3000
```

Then **Sign in** with the sample account **`demo@devhub.dev` / `demodemo`**, or click **Create account** to make your own.

**Generate a JWT secret:**
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

> **AI note:** Without `GEMINI_API_KEY` the assistant runs in a limited rule-based mode (a yellow "Limited mode" pill shows in the chat header). Add the key and **restart** `npm run dev` — answers then stream in live with an "AI" badge. Env vars are only read at startup.

Full walkthrough (deploy + check): **[QUICKSTART.md](QUICKSTART.md)**.

---

## 🚀 Deployment

**Summary (Vercel + Neon):**
1. Create a Neon Postgres database → copy the connection string (include `?sslmode=require`).
2. Push this repo to GitHub and import it into Vercel.
3. Set env vars: `DATABASE_URL`, a **strong** `JWT_SECRET` (32+ chars — required in production or the app refuses to start), `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, and optionally `GEMINI_API_KEY` / GitHub keys.
4. Deploy. The build runs `prisma generate && next build` automatically.
5. Seed once: run `npm run db:seed` locally against the production `DATABASE_URL` (or run `npx prisma migrate deploy` for a fresh DB).
6. Add a scheduled trigger (the included GitHub Actions workflow, Vercel Cron, or cron-job.org) hitting `/api/cron/health-checks` with `Authorization: Bearer <CRON_SECRET>`. Vercel Cron sends this header automatically when `CRON_SECRET` is set.

---

## 🔑 Environment Variables

See **[.env.example](.env.example)** for the fully-documented list. Minimum to run: `DATABASE_URL` + `JWT_SECRET`. Everything else is optional and feature-flagged (`src/lib/env.ts`). **The frontend never receives secrets** — only `NEXT_PUBLIC_*` values are exposed, and your real `.env` is gitignored.

| Variable | Required? | Notes |
|----------|-----------|-------|
| `DATABASE_URL` | **Yes** | Postgres connection string (Neon/Supabase/local). Include `?sslmode=require`. |
| `JWT_SECRET` | **Yes** | 32+ char random string. Enforced in production — the app won't boot with a weak/missing value. |
| `NEXT_PUBLIC_APP_URL` | Recommended | App base URL (OAuth redirects, absolute links). |
| `GEMINI_API_KEY` | For AI | Unlocks the full "ask anything" assistant. Without it, limited rule-based mode. |
| `CRON_SECRET` | For cron | Required to call the cron endpoint. Unset → the endpoint is locked (401). |
| `TOKEN_ENCRYPTION_KEY` | Optional | Encrypts stored GitHub tokens at rest; falls back to `JWT_SECRET`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Optional | GitHub OAuth. PAT connect works without these. |
| `GITHUB_WEBHOOK_SECRET` | Optional | Verifies GitHub webhooks. |

---

## 🧪 Testing

Vitest unit tests cover the pure business logic that is easiest to get wrong: health classification, incident thresholds, uptime math, GitHub URL parsing, and the AI rule-based engine.

```bash
npm test
```

---

## 🔒 Security

- **Auth:** bcrypt password hashing · stateless JWT in httpOnly/SameSite cookies · strong `JWT_SECRET` enforced in production.
- **Authorization:** every query scoped by `userId` (no cross-tenant access); nested resources re-scoped.
- **Brute-force protection:** IP rate limiting on login and registration.
- **SSRF protection:** the health-check probe resolves hostnames and rejects loopback/link-local/private/reserved addresses, and re-checks every redirect.
- **Secrets at rest:** stored GitHub tokens are encrypted (AES-256-GCM).
- **Input & output:** Zod validation on all inputs · sanitized error responses (no stack traces to clients) · HTML-escaped AI/markdown rendering.
- **Machine endpoints:** webhook HMAC verification (fail-closed) · cron endpoint requires a Bearer secret (a forged `x-vercel-cron` header is not trusted).
- **Headers:** security headers set in `next.config.mjs`.
- **Demo:** the seeded `demo@devhub.dev` account is a shared public login for exploring; its workspace is disposable and can be re-seeded.

---

## 📁 Project Structure

```
src/
├── app/
│   ├── (auth)/            # login, register
│   ├── dashboard/         # authenticated app (dashboard, projects, github, …)
│   ├── api/               # REST route handlers (the backend)
│   ├── page.tsx           # public landing page
│   ├── error.tsx          # route error boundary
│   └── layout.tsx         # root layout + providers
├── components/
│   ├── ui/                # shadcn-style primitives (button, card, dialog, …)
│   ├── layout/            # top nav, search, notifications, user menu
│   ├── projects/tabs/     # the project-detail tabs
│   ├── charts/            # Recharts wrappers
│   └── ai/                # AI chat component
├── lib/
│   ├── auth/              # password, jwt, session
│   ├── modules/           # monitoring, incidents (live), uptime, projects, notifications, activity
│   ├── github/            # octokit client, oauth, sync
│   ├── ai/                # agent (tool-calling), provider, tools, rule-based, assistant orchestrator, sse (streaming)
│   ├── security/          # ssrf guard, rate limiter, token encryption
│   └── prisma.ts · env.ts · api-response.ts · api-client.ts · validations.ts · constants.ts · utils.ts
├── middleware.ts          # edge route guard
prisma/
├── schema.prisma          # data model (source of truth)
├── migrations/            # SQL migrations
└── seed.ts                # demo data
```

---

## 🔮 Future Improvements

- WebSocket/SSE push for truly instant incident updates (currently near-real-time via polling).
- Multi-user teams & role-based access (schema is already multi-tenant ready).
- Redis + BullMQ worker for higher-frequency monitoring at scale.
- Slack/Discord/email notification channels.
- GitHub App (instead of OAuth App) for finer-grained repo permissions.
- Vector store for richer AI retrieval across long project histories.

---

<div align="center">

**Built as a flagship full-stack engineering portfolio project.**

</div>
