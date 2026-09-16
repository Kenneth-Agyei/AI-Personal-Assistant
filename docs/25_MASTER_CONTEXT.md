# MASTER_CONTEXT — AI Personal Assistant

## Purpose
This file is the canonical high-level context for AI coding agents working on the project.

## Product
A secure, modular, proactive AI Personal Assistant with memory, tools, agents, productivity, communication, research, learning, developer, automation, voice and multi-device capabilities.

## Architecture
Modular monolith first, with clear boundaries. Central orchestrator, AI gateway, memory, tool gateway, policy engine, automation engine, notifications, integrations, audit and verification.

## Current Status
SPRINT 3 COMPLETE — AI core implemented with provider-agnostic AI gateway, conversations, messages, streaming responses, model configuration and structured tool-call contracts.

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
Sprint 3 — AI Core. **COMPLETE.**

## Completed
- Sprint 0 completed (docs, monorepo, TypeScript, lint/format, CI, health endpoint, env validation).
- Sprint 1: error-handling middleware (`apps/api/src/middleware/errorHandler.ts`), shared error/logging types (`packages/shared/src/index.ts`), database connection/migration foundation (`packages/db/src/index.ts`), environment validation fix (`scripts/validate-env.ts`), expanded tests (`tests/src/index.test.ts`), API integration (`apps/api/src/index.ts`).
- Sprint 2: auth service (`packages/auth/src/index.ts`), auth middleware (`apps/api/src/middleware/auth.ts`), `/auth/register`, `/auth/login`, `/profile` GET/PATCH/PATCH password, user table in DB, auth tests (`tests/src/auth.test.ts`).
- Sprint 3: AI gateway (`packages/ai/src/index.ts`), `/assistant/chat` SSE streaming, `/conversations` CRUD, `/models` config, conversations/messages/model_config DB tables, AI and conversation tests (`tests/src/ai.test.ts`, `tests/src/conversations.test.ts`).
- Design documentation phase: created `docs/08-design/` with UI/UX architecture, information architecture, design system, wireframe specification, and Figma implementation guide.
- Design documentation verification pass completed: identified and fixed gaps in all five design documents including missing navigation areas (Reminders, People/Contacts, Projects, Goals, Habits), missing design system sections (Forms, Empty/Error/Success/Confirmation/Approval states, Progress Indicators, Charts, Voice Input), expanded wireframe specification with Foundation component screens, User Flows, and additional module detail, added accessibility and responsive details to Figma guide, and updated UI/UX architecture with privacy, notification, and verification sections.

## Next
Sprint 4 — Memory system, knowledge graph, and semantic retrieval.

## Next Sprint Prerequisites
- Confirm Sprint 4 scope (memory, knowledge graph, semantic retrieval)
- Database migration strategy finalized
- Redis setup for caching
- Integration tests with test database
- Figma wireframing/design handoff preparation
