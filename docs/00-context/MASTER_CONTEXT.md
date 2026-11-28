# MASTER_CONTEXT — AI Personal Assistant (Kenny AI)

## Purpose
Canonical high-level context for coding agents working on the AI Personal Assistant project.

## Product
A secure, local-first, modular, proactive Personal AI Operating System ("Kenny AI") that understands personal context, manages memory, coordinates productivity and calendar workflows, executes policy-gated tools, and maintains an auditable record of actions.

## Approved Architecture (19 Oct 2026 & 28 Nov 2026 Reassessment)
- **Topology:** Next.js 16 (App Router) modular monolith (`src/app`, `src/core`, `src/modules`, `src/db`, `src/components`, `src/lib`).
- **Storage:** Local-first SQLite (`data/assistant.db`) in WAL mode with Drizzle ORM (`drizzle-orm/better-sqlite3`), versioned SQL migrations (`drizzle/`), SQLite FTS5 (`memories_fts`, `document_chunks_fts`), pure-TS 128-dim hybrid semantic vectors (`semantic_vectors`), and verified online backups (`npm run db:backup`).
- **AI Layer:** Vercel AI SDK (`ai@7`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/react`, plus local/OpenAI-compatible `ollama` provider) behind `src/core/ai/gateway.ts`.
- **Security Backbone:** Server-side `HttpOnly` SHA-256-hashed sessions, `scrypt` password hashing, AES-256-GCM credential helper (`src/core/security/encryption.ts`), Zod input validation, centralized Tool Gateway (`Permit / Confirm / Block`), Tier-2 single-use session-bound approvals (canonical-argument SHA-256 hash, 5-minute TTL), explicit hosted-provider prompt-egress consent (local loopback Ollama exempt), and immutable audit logging (`audit_events`).

## Current Status
**PHASES 0–12 COMPLETE — Full Personal AI Operating System Built, Evaluated, and Verified End-to-End.**
- **Backup snapshot:** Pre-reorg Aider state preserved on branch `archive/aider-baseline-2026-11-28` and tag `pre-reorg-aider-2026-11-28`.
- **Active branch:** `main` (merged cleanly from `reorg/local-first-foundation`).

## Source of Truth
1. Security and permission policies (`docs/02-architecture/SECURITY_ARCHITECTURE.md`, `PERMISSIONS.md`, `docs/00-context/DEVELOPMENT_RULES.md`).
2. Product & architecture specs (`docs/01-product/`, `docs/02-architecture/`, `docs/03-modules/`).
3. UI/UX & wireframe specs (`docs/04-design/` + Canva deck `DAHVWYZzX-Q`).
4. Actual source code and passing tests (`src/`, `tests/`).

## Completed Phases
- **Phase 0:** Git preservation snapshot, stray file cleanup, `docs/` restructuring, Next.js + Drizzle/SQLite + Vitest foundation.
- **Phase 1:** SQLite WAL migrations (`0000`, `0001`), `scrypt` auth + `HttpOnly` sessions, AES-256-GCM encryption, canonical JSON SHA-256 hashing, Tier-2 approval engine, audit log, and prompt-egress consent endpoints.
- **Phase 2:** Vercel AI SDK gateway (`openai`, `anthropic`, `google`), model catalog/config, Tool Gateway (`Permit / Confirm / Block` + verification), bounded context orchestrator, and streaming `/api/assistant/chat`.
- **Phase 3:** Memory CRUD, SQLite FTS5 search (`memories_fts`), duplicate/conflict detection, user correction/deletion, and bounded non-sensitive context retrieval (`<= 5`).
- **Phase 4:** Tasks, Goals, Habits, Calendar Events (with overlap conflict detection), Reminders, and Privacy Export / Account Deletion.
- **Phase 5:** Finalized MVP design tokens (`docs/04-design/DESIGN_SYSTEM.md`), responsive desktop + 375px mobile `AppShell`, and core screens.
- **Phase 6:** Prompt-injection, export redaction, and HTTP auth boundary tests (`security-hardening.test.ts`), ESLint/TypeScript strict checks, and production build.
- **Phase 7.1–7.2:** File Intelligence (local upload, text chunking, SQLite FTS5 `document_chunks_fts`, `/files`), Research Workspace (`research_sessions`, `research_sources`, cited Markdown report compiler, `/research`), In-App Notifications (`/notifications`), and Google Calendar OAuth + AES-256-GCM token storage + event sync (`/calendar`).
- **Phase 7.3+ (Personal OS Completion):** People/Contacts, upcoming birthday detection & non-sending Email/WhatsApp drafts (`/people`), Outcome Missions & Milestones (`/missions`), Trigger-to-Audit Automation Engine with dry-run simulation & Tier-2 approvals (`/automations`), Bounded Specialist Agent Directory & Dispatcher (`/agents`), Learning Study Plans & Spaced-Repetition Flashcards (`/learning`), Bounded Read-Only Developer Repository Workspace (`/developer`), Local Finance Ledger, Budgets, Bills & Savings Goals (`/finance`), Proactive Daily Briefing & Workload Insights (`/api/briefing` on `/`), and Browser Push-to-Talk STT + Read-Aloud TTS Voice controls on `/assistant` (`drizzle/0003_strong_archangel.sql`, 34 tables).
- **Phases 8–12 (Scheduled Runner, Local Ollama, Vector Search, Gated Dispatch, PDF/Receipt OCR, Sync & E2E):** Scheduled & proactive trigger tick engine (`POST /api/automations/tick`, `src/core/scheduler/runner.ts`), local `ollama` provider in AI Gateway (zero remote egress on loopback), 128-dim hybrid semantic vector search (`semantic_vectors`, `drizzle/0004_shocking_scrambler.sql`, 35 tables), PDF `FlateDecode` stream extraction (`src/modules/files/pdf.ts`), Finance receipt parser (`parse_receipt`), Tier-2 gated Gmail/WhatsApp dispatch (`message_send_draft`, `POST /api/messages/drafts/[id]/send`), portable snapshot sync import (`POST /api/privacy/sync`), AI safety eval integration suite, and live production server E2E smoke test (`npm run test:e2e`).

## Project Milestone State
All planned roadmap phases (`Phase 0` through `Phase 12`) are implemented, verified with unit/integration tests, live server E2E smoke checks, and production build checks.
