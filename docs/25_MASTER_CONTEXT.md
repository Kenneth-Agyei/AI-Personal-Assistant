# MASTER_CONTEXT — AI Personal Assistant

## Purpose
This file is the canonical high-level context for AI coding agents working on the project.

## Product
A secure, modular, proactive AI Personal Assistant with memory, tools, agents, productivity, communication, research, learning, developer, automation, voice and multi-device capabilities.

## Architecture
Modular monolith first, with clear boundaries. Central orchestrator, AI gateway, memory, tool gateway, policy engine, automation engine, notifications, integrations, audit and verification.

## Current Status
SPRINT 0 COMPLETE — Repository foundation established. Monorepo structure initialized with TypeScript, linting, formatting, test infrastructure, environment validation, CI, and health-check endpoint.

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
Sprint 0 — Documentation and repository foundation. **COMPLETE.**

## Completed
- Documentation package generated.
- Monorepo structure created: apps/api, apps/web, apps/mobile, packages/shared, packages/ai, packages/auth, packages/db, packages/memory, packages/tools, packages/notifications, packages/security, packages/ui.
- TypeScript strict mode configured with project references.
- ESLint + Prettier configured.
- Jest test infrastructure with coverage thresholds (0% at scaffold, to be raised as features are implemented).
- Environment validation script created.
- .env.example created with all required variable names (no real credentials).
- Health-check endpoint: GET /health on apps/api.
- CI/CD workflow created (typecheck, lint, format, test, env-validate).
- README and developer setup instructions created.

## Next
Sprint 1 — Implement core API server, authentication, and database layer.
