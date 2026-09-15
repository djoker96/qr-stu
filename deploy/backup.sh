#!/bin/sh
set -eu

backup_env=${BACKUP_ENV_FILE:-/opt/qrstu/.backup.env}
if [ -f "$backup_env" ]; then
  set -a
  . "$backup_env"
  set +a
fi
: "${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY in $backup_env}"
deploy_dir=${DEPLOY_DIR:-/opt/qrstu}
compose_file=${COMPOSE_FILE:-$deploy_dir/compose.yml}
env_file=${ENV_FILE:-$deploy_dir/.env}
backup_dir=${BACKUP_DIR:-$deploy_dir/backups}
current_image_file=${CURRENT_IMAGE_FILE:-$deploy_dir/current-image}
if [ -z "${QR_STU_IMAGE:-}" ] && [ -f "$current_image_file" ]; then
  QR_STU_IMAGE=$(cat "$current_image_file")
  export QR_STU_IMAGE
fi
: "${QR_STU_IMAGE:?Set QR_STU_IMAGE or create $current_image_file before backing up}"
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
output="$backup_dir/qrstu-$timestamp.dump.enc"

mkdir -p "$backup_dir"
umask 077
dump_file=$(mktemp "$backup_dir/qrstu.XXXXXX.dump")
encrypted_file="$output.tmp"
trap 'rm -f "$dump_file" "$encrypted_file"' EXIT HUP INT TERM

docker compose --env-file "$env_file" -f "$compose_file" exec -T postgres pg_dump -U qr_app -d qr_saas -Fc > "$dump_file"
openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
  -in "$dump_file" -out "$encrypted_file"
mv "$encrypted_file" "$output"
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
  -in "$output" -out "$dump_file"
docker compose --env-file "$env_file" -f "$compose_file" exec -T postgres pg_restore --list < "$dump_file" >/dev/null

find "$backup_dir" -type f -name 'qrstu-*.dump.enc' -mtime +14 -delete
if [ -n "${BACKUP_REMOTE:-}" ]; then
  command -v rclone >/dev/null || { echo "rclone is required for BACKUP_REMOTE" >&2; exit 1; }
  rclone copyto "$output" "${BACKUP_REMOTE%/}/$(basename "$output")"
fi
echo "$output"
