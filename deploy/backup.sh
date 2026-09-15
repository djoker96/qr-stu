#!/bin/sh
set -eu

backup_env=${BACKUP_ENV_FILE:-/opt/qrstu/.backup.env}
if [ -f "$backup_env" ]; then
  set -a
  . "$backup_env"
  set +a
fi
: "${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY in $backup_env}"
compose_file=${COMPOSE_FILE:-/opt/qrstu/compose.yml}
backup_dir=${BACKUP_DIR:-/opt/qrstu/backups}
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
output="$backup_dir/qrstu-$timestamp.dump.enc"

mkdir -p "$backup_dir"
umask 077
dump_file=$(mktemp "$backup_dir/qrstu.XXXXXX.dump")
encrypted_file="$output.tmp"
trap 'rm -f "$dump_file" "$encrypted_file"' EXIT HUP INT TERM

docker compose -f "$compose_file" exec -T postgres pg_dump -U qr_app -d qr_saas -Fc > "$dump_file"
openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
  -in "$dump_file" -out "$encrypted_file"
mv "$encrypted_file" "$output"
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
  -in "$output" -out "$dump_file"
docker compose -f "$compose_file" exec -T postgres pg_restore --list < "$dump_file" >/dev/null

find "$backup_dir" -type f -name 'qrstu-*.dump.enc' -mtime +14 -delete
if [ -n "${BACKUP_REMOTE:-}" ]; then
  command -v rclone >/dev/null || { echo "rclone is required for BACKUP_REMOTE" >&2; exit 1; }
  rclone copyto "$output" "${BACKUP_REMOTE%/}/$(basename "$output")"
fi
echo "$output"
