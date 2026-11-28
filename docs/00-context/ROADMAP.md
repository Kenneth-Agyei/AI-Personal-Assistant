# Development Roadmap (Dependency-Driven)

This roadmap replaces the earlier 28-sprint Aider sequence with incremental, dependency-ordered phases aligned to the approved local-first Next.js + SQLite + Drizzle + Vercel AI SDK architecture.

- **Phase 0 — Preservation, Cleanup & Repo Restructuring:** Git snapshot (`archive/aider-baseline-2026-11-28`), remove stray files, reorganize `docs/`, scaffold Next.js + TypeScript + Drizzle/SQLite + Vitest + CI baseline.
- **Phase 1 — Local-First Database, Auth & Security Backbone:** Enforce SQLite WAL mode (`data/assistant.db`), build verified backup/restore, implement Drizzle schema (`users`, `sessions`, `approvals`, `audit_events`, `provider_consents`), server-side `HttpOnly` session auth, and the Tier-2 approval engine (session-bound, canonical-arg SHA-256 hash, 5-min TTL, atomic single-use).
- **Phase 2 — AI Gateway & Tool Firewall:** Wire Vercel AI SDK gateway (OpenAI, Anthropic, Google Gemini), model config persistence, explicit hosted-provider prompt-egress consent, Zod-typed tool contracts, and Tool Gateway (`Permit / Confirm / Block` + post-action verification + audit logging).
- **Phase 3 — Memory Core (MVP):** Memory schema + SQLite FTS5 search, bounded relevance retrieval, privacy levels, deduplication, conflict detection, user edit/correction/deletion, and bounded prompt injection into AI context.
- **Phase 4 — Productivity & Calendar Core (MVP):** Tasks, goals, habits, local calendar events, reminders, conflict detection, and policy-gated AI tools for read (auto) and write/delete (confirm or policy-governed).
- **Phase 5 — App Shell & MVP UI:** Finalize minimal design tokens in `docs/04-design/DESIGN_SYSTEM.md`, implement responsive desktop & 375px mobile shell aligned with Canva wireframes (`DAHVWYZzX-Q`), Command Center, AI Assistant (streaming + tool/approval cards + egress banner), Memory, Tasks/Calendar, and Settings (providers, privacy, export/delete).
- **Phase 6 — MVP Hardening & Verification:** E2E tests, prompt-injection and authorization test suite, backup/restore verification, accessibility audit, and full CI green gate.
- **Phase 7+ — Extended Personal OS Modules:** Files & Research -> Notifications & Email/WhatsApp/Birthdays -> Agents, Missions & Automations -> Learning, Developer, Finance, Voice, Optional Vector Search & Mobile/Sync.
