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
**MVP PHASES 0–6 COMPLETE — Local-First Core, Security Firewall, Memory, Productivity, Calendar & UI Verified.**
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
- **Phase 5:** Finalized MVP design tokens (`docs/04-design/DESIGN_SYSTEM.md`), responsive desktop + 375px mobile `AppShell`, and screens (`/login`, `/register`, `/`, `/assistant`, `/tasks`, `/calendar`, `/memory`, `/approvals`, `/settings`).
- **Phase 6:** Unit & SQLite integration suite passing (7 test files, 24 tests), ESLint/TypeScript strict checks clean, and production `next build` verified.

## Known Scope Boundaries (Deferred to Phase 7+)
- Vector embeddings / semantic similarity search (`sqlite-vec`), knowledge graph edges, external OAuth sync (Google Calendar, Gmail, WhatsApp), voice interface, file intelligence, learning/developer/finance modules, missions/automations, and native mobile client.
