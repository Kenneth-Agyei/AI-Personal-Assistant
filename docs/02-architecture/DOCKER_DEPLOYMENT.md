# Docker & Production Deployment Guide

AI Personal Assistant (`Kenny AI`) is a **local-first Next.js 16 + SQLite (WAL mode)** application. Because it persists `assistant.db`, uploaded files, and backups on disk under `./data`, deploy it on a stateful container runtime with a persistent volume mounted at `/app/data`.

## 1. Local / Self-Hosted Docker Compose

1. Ensure `.env.local` exists (copy from `.env.example`) with real secrets:
   - `SESSION_SECRET`: at least 32 random characters
   - `DATA_ENCRYPTION_KEY`: 32-byte key (`64` hex chars or base64-encoded 32 bytes)
   - At least one AI provider (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, or `OLLAMA_BASE_URL=http://host.docker.internal:11434/v1`)
2. Build and start:
   ```bash
   docker compose up -d --build
   ```
3. Verify health:
   ```bash
   curl -fsS http://localhost:3000/api/health
   ```

> **Note on Cookies:** Session cookies set `Secure` when `NODE_ENV=production`. Access the app over `http://localhost:3000` locally or via HTTPS in production.

## 2. HTTPS Reverse Proxy (Optional Caddy Profile)

`compose.yaml` includes an optional `proxy` profile using `caddy:2-alpine` and `deploy/Caddyfile`:

```bash
APP_DOMAIN=assistant.yourdomain.com docker compose --profile proxy up -d
```

Set `APP_URL=https://assistant.yourdomain.com` (and update `GOOGLE_CALENDAR_REDIRECT_URI` if using Google Calendar OAuth) in `.env.local`.

## 3. Scheduled Backups & Automation Ticks

- **Verified SQLite Backups:** Run `scripts/ops-backup.sh` via cron or systemd timer (creates an online `PRAGMA integrity_check`-verified backup via `npm run db:backup` and keeps the newest 14 backups):
  ```cron
  0 3 * * * /path/to/AI-Personal-Assistant/scripts/ops-backup.sh >> /var/log/kenny-ai-backup.log 2>&1
  ```
- **Automation Ticks:** Trigger `POST /api/automations/tick` with an authenticated session cookie (or use the in-app **Automations** workspace).

## 4. Cloud Container Hosts (VPS, Fly.io, Railway, Render)

Use `Dockerfile` directly on any container host with:
- **Port:** `3000`
- **Healthcheck path:** `/api/health`
- **Persistent Volume mount:** `/app/data`
- **Required Env Vars:** `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `DATABASE_PATH=/app/data/assistant.db`, `BACKUP_DIR=/app/data/backups`, `FILES_DIR=/app/data/files`, `APP_URL`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`, and your AI provider keys.
