# API Specification

## Implemented MVP Route Groups (`src/app/api/`)

- `/api/health` — `GET` health check reporting SQLite WAL mode status
- `/api/auth` — `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `PATCH /profile`, `PATCH /password`
- `/api/consent` — `GET`, `POST` hosted AI provider prompt-egress consent grant/revocation
- `/api/approvals` — `GET` session approvals, `POST /[id]/decide`, `POST /[id]/execute`
- `/api/audit` — `GET` user-scoped audit trail
- `/api/models` — `GET` catalog, `GET/PUT /config`
- `/api/conversations` — `GET`, `POST`, `GET /[id]`, `DELETE /[id]`
- `/api/assistant/chat` — `POST` streaming Vercel AI SDK UI message stream with bounded memory injection and policy-gated tools
- `/api/memory` — `GET`, `POST`, `GET /search`, `GET/PUT/DELETE /[id]`, `POST /[id]/correct`
- `/api/productivity` — `tasks` (`GET`, `POST`, `PATCH/DELETE /[id]`), `goals` (`GET`, `POST`, `PATCH/DELETE /[id]`), `habits` (`GET`, `POST`, `PATCH/DELETE /[id]`)
- `/api/calendar` — `events` (`GET`, `POST`, `GET /conflict`, `GET/PATCH/DELETE /[id]`), `reminders` (`GET`, `POST`, `PATCH/DELETE /[id]`)
- `/api/integrations/google-calendar` — `GET` status, `DELETE` disconnect, `GET /connect`, `GET /callback`, `POST /sync`
- `/api/files` — `GET`, `POST` (multipart upload + text chunking), `GET /search`, `GET/DELETE /[id]`
- `/api/research` — `GET`, `POST`, `GET/DELETE /[id]`, `POST /[id]/sources`, `POST /[id]/compile`
- `/api/notifications` — `GET`, `POST`, `PATCH` (mark all read), `PATCH/DELETE /[id]`
- `/api/privacy` — `GET /export` (JSON data export), `POST /sync` (duplicate-safe JSON snapshot import), `DELETE /account` (confirmed cascade deletion)
- `/api/people` — `GET`, `POST`, `DELETE /[id]` (contacts and upcoming birthday detection)
- `/api/messages/drafts` — `GET`, `POST` (custom or birthday drafts; non-sending), `DELETE /[id]`, `POST /[id]/send` (Tier-2 approval gated Gmail/WhatsApp dispatch)
- `/api/missions` — `GET`, `POST`, `DELETE /[id]`, `POST/PATCH /[id]/milestones`
- `/api/automations` — `GET`, `POST`, `PATCH/DELETE /[id]`, `POST /[id]/run` (dry-run simulation or Tool Gateway Tier-2 execution), `POST /tick` (scheduled trigger evaluation + proactive notifications)
- `/api/agents` — `GET` specialist directory & recent runs, `POST` audited read-bounded briefing
- `/api/learning` — `GET`, `POST` (study plans & flashcards), `POST /flashcards/[id]/review` (spaced repetition)
- `/api/developer` — `GET` list / `?inspectId=` bounded read-only entry listing, `POST` register repo, `DELETE ?id=`
- `/api/finance` — `GET` ledger/budgets/bills/savings overview, `POST` discriminated finance actions (including `parse_receipt`)
- `/api/briefing` — `GET` proactive daily briefing, workload metrics, and actionable suggestions

## Requirements
- Validate every request body with Zod (`parseJsonBody`).
- Return consistent JSON error shapes (`{ error, code, issues? }`).
- Enforce server-side session authentication (`HttpOnly` cookie or `Bearer` token) and `user_id` ownership on every user resource.
- Never expose secrets, password hashes, or session token hashes in API responses or audit metadata.
