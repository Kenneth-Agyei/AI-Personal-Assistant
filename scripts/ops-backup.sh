#!/usr/bin/env bash
set -euo pipefail

# Verified SQLite WAL online backup + retention pruning (default: keep last 14 backups).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-${REPO_ROOT}/data/backups}"
KEEP_BACKUPS="${KEEP_BACKUPS:-14}"

cd "${REPO_ROOT}"
npm run db:backup

if [[ -d "${BACKUP_DIR}" ]]; then
  mapfile -t backups < <(ls -1t "${BACKUP_DIR}"/assistant-*.db 2>/dev/null || true)
  if (( ${#backups[@]} > KEEP_BACKUPS )); then
    for old_backup in "${backups[@]:KEEP_BACKUPS}"; do
      rm -f -- "${old_backup}"
    done
    echo "Pruned $((${#backups[@]} - KEEP_BACKUPS)) old backup(s); kept ${KEEP_BACKUPS}."
  fi
fi
