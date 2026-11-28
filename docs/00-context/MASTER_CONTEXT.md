# MASTER_CONTEXT — AI Personal Assistant (Kenny AI)

## Purpose
Canonical high-level context for coding agents working on the AI Personal Assistant project.

## Product
A secure, local-first, modular, proactive Personal AI Operating System ("Kenny AI") that understands personal context, manages memory, coordinates productivity and calendar workflows, executes policy-gated tools, and maintains an auditable record of actions.

## Approved Architecture (19 Oct 2026 & 28 Nov 2026 Reassessment)
- **Topology:** Next.js 16 (App Router) modular monolith (`src/app`, `src/core`, `src/modules`, `src/db`, `src/components`, `src/lib`).
- **Storage:** Local-first SQLite (`data/assistant.db`) in WAL mode with Drizzle ORM (`drizzle-orm/better-sqlite3`), versioned SQL migrations (`drizzle/`), SQLite FTS5 (`memories_fts`), and verified online backups (`npm run db:backup`).
- **AI Layer:** Vercel AI SDK (`ai@7`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/react`) behind `src/core/ai/gateway.ts`.
- **Security Backbone:** Server-side `HttpOnly` SHA-256-hashed sessions, `scrypt` password hashing, AES-256-GCM credential helper (`src/core/security/encryption.ts`), Zod input validation, centralized Tool Gateway (`Permit / Confirm / Block`), Tier-2 single-use session-bound approvals (canonical-argument SHA-256 hash, 5-minute TTL), explicit hosted-provider prompt-egress consent, and immutable audit logging (`audit_events`).

## Current Status
**PHASES 0–7.3+ COMPLETE — Full Personal AI Operating System Foundation Implemented & Verified Locally.**
- **Backup snapshot:** Pre-reorg Aider state preserved on branch `archive/aider-baseline-2026-11-28` and tag `pre-reorg-aider-2026-11-28`.
- **Active branch:** `reorg/local-first-foundation` (`main` untouched at `3931b81`).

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
- **Phase 7.3+ (Personal OS Completion):** People/Contacts, upcoming birthday detection & non-sending Email/WhatsApp drafts (`/people`), Outcome Missions & Milestones (`/missions`), Trigger-to-Audit Automation Engine with dry-run simulation & Tier-2 approvals (`/automations`), Bounded Specialist Agent Directory & Dispatcher (`/agents`), Learning Study Plans & Spaced-Repetition Flashcards (`/learning`), Bounded Read-Only Developer Repository Workspace (`/developer`), Local Finance Ledger, Budgets, Bills & Savings Goals (`/finance`), Proactive Daily Briefing & Workload Insights (`/api/briefing` on `/`), and Browser Push-to-Talk STT + Read-Aloud TTS Voice controls on `/assistant` (`drizzle/0003_strong_archangel.sql`, 34 tables total).

## Next (Optional Future Enhancements)
- Optional local vector embeddings (`sqlite-vec`) / local Ollama inference provider.
- Live third-party transport connectors (Gmail send / WhatsApp Cloud API) gated by explicit Tier-2 per-message approval.
- Cross-device encrypted sync or dedicated React Native / mobile client.
