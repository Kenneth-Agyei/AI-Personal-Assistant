# Technical Architecture

## Suggested Baseline
- TypeScript end-to-end.
- Next.js/React web application.
- Node.js server-side runtime.
- PostgreSQL for relational data.
- Redis-compatible store for queues/cache when required.
- Object storage for files.
- Background worker for jobs.
- WebSocket/SSE for streaming and live updates.

## Repository
Use a monorepo:
apps/web
apps/mobile
apps/api
packages/ai
packages/auth
packages/db
packages/memory
packages/tools
packages/notifications
packages/shared
packages/security
packages/ui
docs
tests

## AI Gateway
Expose a stable internal interface:
generate()
stream()
embed()
moderate()/safetyCheck() where supported.

Do not couple business logic directly to one model vendor.

## Quality
TypeScript strict mode, linting, formatting, unit tests, integration tests, E2E tests, CI, migrations, environment validation.
