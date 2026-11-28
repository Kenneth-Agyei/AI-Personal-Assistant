# MASTER_CONTEXT — AI Personal Assistant (Kenny AI)

## Purpose
Canonical high-level context for coding agents working on the AI Personal Assistant project.

## Product
A secure, local-first, modular, proactive Personal AI Operating System ("Kenny AI") that understands personal context, manages memory, coordinates productivity and calendar workflows, executes policy-gated tools, and maintains an auditable record of actions.

## Approved Architecture (19 Oct 2026 & 28 Nov 2026 Reassessment)
- **Topology:** Next.js (App Router) modular monolith (`src/app`, `src/core`, `src/modules`, `src/db`, `src/components`, `src/lib`).
- **Storage:** Local-first SQLite (`data/assistant.db`) in WAL mode with Drizzle ORM and versioned migrations (`drizzle-kit`), plus verified local backups.
- **AI Layer:** Vercel AI SDK (`ai` + provider packages) behind a small internal provider abstraction. Hosted providers first; optional local inference later.
- **Security Backbone:** Server-side session auth, Zod-typed tool contracts, centralized Tool Gateway (`Permit` / `Confirm` / `Block`), Tier-2 single-use session-bound approvals (canonical-argument SHA-256 hash, 5-minute TTL), explicit hosted-provider prompt-egress disclosure, and persistent audit logging.

## Current Status
**PHASE 0 COMPLETE (In Verification) — Reorganized & Cleaned Baseline.**
- Pre-reorg Aider repository snapshot preserved on branch `archive/aider-baseline-2026-11-28` and tag `pre-reorg-aider-2026-11-28`.
- Stray LLM-generated paths and legacy broken Express/Postgres stubs removed from working branch `reorg/local-first-foundation`.
- Documentation reorganized into `docs/00-context`, `01-product`, `02-architecture`, `03-modules`, `04-design`, and `archive`.
- Clean Next.js + TypeScript + Drizzle/SQLite + Vitest foundation scaffolded.

## Source of Truth
1. Security and permission policies (`docs/02-architecture/SECURITY_ARCHITECTURE.md`, `PERMISSIONS.md`, `DEVELOPMENT_RULES.md`).
2. Product & architecture specs (`docs/01-product/`, `docs/02-architecture/`, `docs/03-modules/`).
3. UI/UX & wireframe specs (`docs/04-design/` + Canva deck `DAHVWYZzX-Q`).
4. Actual source code and passing tests (`src/`, `tests/`).

## Non-Negotiable Rules
1. Inspect existing code before editing.
2. Preserve working functionality and run verification before claiming completion.
3. Follow the approved local-first modular monolith stack; never silently reintroduce Postgres/Redis/microservices.
4. Use typed interfaces and Zod schemas for all API and tool boundaries.
5. Only bounded, deterministic local reads may auto-execute; consequential/external actions require Tier-2 confirmation.
6. Never allow model output to bypass server-side authorization or policy enforcement.
7. Disclose hosted AI provider prompt egress explicitly.
8. Never expose secrets in code, logs, or client bundles.
9. Keep documentation synchronized with verified code.

## Completed Phases
- **Phase 0 (Restructuring & Foundation):** Preservation snapshot, stray file cleanup, doc reorganization, Next.js + Drizzle/SQLite + Vitest scaffold.

## Next Phase
- **Phase 1 — Local-First Database, Auth & Security Backbone:** SQLite WAL + backup/restore, Drizzle core tables (`users`, `sessions`, `approvals`, `audit_events`), auth endpoints/UI, and Tier-2 approval engine.
