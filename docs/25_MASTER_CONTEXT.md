# MASTER_CONTEXT — AI Personal Assistant

## Purpose
This file is the canonical high-level context for AI coding agents working on the project.

## Product
A secure, modular, proactive AI Personal Assistant with memory, tools, agents, productivity, communication, research, learning, developer, automation, voice and multi-device capabilities.

## Architecture
Modular monolith first, with clear boundaries. Central orchestrator, AI gateway, memory, tool gateway, policy engine, automation engine, notifications, integrations, audit and verification.

## Current Status
SPRINT 1 COMPLETE — Foundation established. Error handling middleware, shared error/logging types, database connection/migration foundation, environment validation fix, expanded tests, and API integration completed.

## Source of Truth
The numbered documents in /docs are the detailed specifications. Existing source code is authoritative for implementation state.

## Non-Negotiable Rules
1. Inspect existing code before editing.
2. Preserve working functionality.
3. Never replace architecture merely for convenience.
4. Use typed interfaces and schemas.
5. All tool actions go through authorization/policy.
6. Consequential actions require confirmation when policy says so.
7. Verify actions before claiming success.
8. Never expose secrets.
9. Update this context after meaningful architecture/state changes.
10. Run tests and fix failures before declaring a sprint complete.
11. Do not create disconnected duplicate packages.
12. Keep documentation synchronized with implementation.

## Current Sprint
Sprint 1 — Foundation. **COMPLETE.**

## Completed
- Sprint 0 completed (docs, monorepo, TypeScript, lint/format, CI, health endpoint, env validation).
- Sprint 1: error-handling middleware (`apps/api/src/middleware/errorHandler.ts`), shared error/logging types (`packages/shared/src/index.ts`), database connection/migration foundation (`packages/db/src/index.ts`), environment validation fix (`scripts/validate-env.ts`), expanded tests (`tests/src/index.test.ts`), API integration (`apps/api/src/index.ts`).

## Next
Sprint 2 — Authentication, authorization, core API endpoints, and database migrations.
