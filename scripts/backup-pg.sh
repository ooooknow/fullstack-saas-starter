#!/usr/bin/env bash
# ============================================================
# Full-Stack SaaS Starter PostgreSQL 每日备份脚本（保留 7 天，原子校验）
# 用法：BACKUP_DIR=/var/backups/starter ./scripts/backup-pg.sh
# ============================================================
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

PG_USER="${POSTGRES_USER:-starter}"
PG_DB="${POSTGRES_DB:-starter_db}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="${BACKUP_DIR}/starter_${PG_DB}_${STAMP}.sql.gz"
TMP_TARGET="${TARGET}.tmp"
trap 'rm -f "$TMP_TARGET"' EXIT

echo "[backup] dumping ${PG_DB} -> ${TARGET}"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-privileges \
  | gzip -9 > "$TMP_TARGET"

gzip -t "$TMP_TARGET"
if [ "$(gzip -dc "$TMP_TARGET" | head -c 1 | wc -c)" -eq 0 ]; then
  echo "[backup] ERROR: decompressed backup is empty" >&2
  exit 1
fi
mv "$TMP_TARGET" "$TARGET"
trap - EXIT

find "$BACKUP_DIR" -name 'starter_*.sql.gz' -type f -mtime "+${RETENTION_DAYS}" -delete
echo "[backup] done: $(du -h "$TARGET" | cut -f1)"
