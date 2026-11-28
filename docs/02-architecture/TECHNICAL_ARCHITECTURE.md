# Technical Architecture

## Approved Local-First Baseline (19 Oct 2026 / 28 Nov 2026)
- **Language:** TypeScript end-to-end (`strict: true`).
- **Application Framework:** Next.js (App Router) serving both the responsive web UI and server-side API route handlers as a **modular monolith**.
- **Database:** Local SQLite (`data/assistant.db`) running in **WAL mode** (`PRAGMA journal_mode = WAL;`), managed with **Drizzle ORM** and `drizzle-kit` migrations.
- **AI Gateway:** **Vercel AI SDK** (`ai` + provider adapters) behind a thin internal abstraction (`generate`, `stream`, `embed`, policy/egress hooks). Hosted providers first; optional local inference (e.g., Ollama) later.
- **Validation & Contracts:** Zod schemas shared across API inputs, tool definitions, and canonical-argument hashing.
- **Testing & Quality:** TypeScript strict mode, ESLint, Prettier, Vitest (unit + SQLite-backed integration tests), CI verification, and environment validation.

## Repository Structure
- `src/app/` — Next.js App Router pages and `/api/*` route handlers
- `src/components/` — Design-system UI primitives and feature views
- `src/core/` — Cross-cutting core (`ai/`, `security/`, `tools/`, `orchestrator/`)
- `src/modules/` — Domain modules (`memory/`, `productivity/`, `calendar/`, future OS modules)
- `src/db/` — Drizzle schema, SQLite connection (WAL), migrations, backup/restore utilities
- `src/lib/` — Shared `Result`/`AppError` types, logger, validation helpers
- `data/` — Local persistent runtime storage (`assistant.db`, `backups/`, gitignored)
- `docs/` — Product, architecture, module, and design specifications
- `tests/` — Unit and integration test suites

## Earlier Proposals (Not Active)
A separate Express API (`apps/api`), standalone mobile app (`apps/mobile`), PostgreSQL, Redis, S3 object storage, and distributed microservices were evaluated earlier and **deferred** unless future multi-device or scale requirements explicitly justify them.
