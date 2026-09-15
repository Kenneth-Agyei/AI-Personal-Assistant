# Deployment & DevOps

## Environments
Local -> development -> staging -> production.

## CI/CD
Install -> lint -> typecheck -> unit tests -> integration tests -> build -> security checks -> deploy.

## Operations
Centralized logs, metrics, traces, health checks, backups, migrations, alerting and rollback.

## Secrets
Environment/secret manager only. Never commit secrets.

## Reliability
Graceful degradation when AI providers or integrations fail. Queue long-running tasks and expose status.
