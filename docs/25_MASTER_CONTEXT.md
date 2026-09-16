# MASTER_CONTEXT — AI Personal Assistant

## Purpose
This file is the canonical high-level context for AI coding agents working on the project.

## Product
A secure, modular, proactive AI Personal Assistant with memory, tools, agents, productivity, communication, research, learning, developer, automation, voice and multi-device capabilities.

## Architecture
Modular monolith first, with clear boundaries. Central orchestrator, AI gateway, memory, tool gateway, policy engine, automation engine, notifications, integrations, audit and verification.

## Current Status
SPRINT 6 COMPLETE — Calendar system implemented with calendar connections, event CRUD, availability/conflict detection, reminders, database schema, service layer, API routes, and tests.

## Source of Truth
The numbered documents in /docs are the detailed specifications. Existing source code is authoritative for implementation state.

## Non-Negotiable Rules
1. Inspect existing code before editing.
2. Preserve working functionality.
3. Never replace architecture.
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
Sprint 6 — Calendar. **COMPLETE.**

## Completed
- Sprint 0 completed (docs, monorepo, TypeScript, lint/format, CI, health endpoint, env validation).
- Sprint 1: error-handling middleware, shared error/logging types, database connection/migration foundation, environment validation fix, expanded tests, API integration.
- Sprint 2: auth service, auth middleware, /auth/register, /auth/login, /profile GET/PATCH/PATCH password, user table in DB, auth tests.
- Sprint 3: AI gateway, /assistant/chat SSE streaming, /conversations CRUD, /models config, conversations/messages/model_config DB tables, AI and conversation tests.
- Design documentation phase: created docs/08-design/ with UI/UX architecture, information architecture, design system, wireframe specification, and Figma implementation guide.
- Design documentation verification pass completed.
- Sprint 4: Memory database schema, memory service, AI Gateway integration, memory API routes, memory UI, security/privacy protections, tests.
- Sprint 5: Productivity database schema (tasks, goals, habits with user ownership, priorities, deadlines, status, progress, frequency, streak), productivity service (CRUD for tasks/goals/habits), productivity API routes (/productivity/tasks, /goals, /habits with auth), productivity tests.
- Sprint 6: Calendar database schema (calendar_connections, calendar_events, reminders with user ownership, conflict detection), calendar service (event/reminder CRUD, conflict check), calendar API routes (/calendar/events, /reminders with auth), calendar tests, environment variables for calendar integration.

## Next
Sprint 7 — Communication / Messaging (if defined).

## Next Sprint Prerequisites
- Confirm Sprint 7 scope
- Integration tests with calendar entities
- Performance validation for calendar queries
- UI refinement for calendar screens
