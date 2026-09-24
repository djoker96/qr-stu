#!/bin/sh
set -eu

email=${1:?Usage: promote-admin.sh owner@example.com}
compose_file=${COMPOSE_FILE:-/opt/qrstu/compose.yml}
deploy_dir=$(dirname "$compose_file")
if [ -z "${QR_STU_IMAGE:-}" ]; then QR_STU_IMAGE=$(cat "$deploy_dir/current-image"); fi
export QR_STU_IMAGE
updated=$(docker compose --env-file "$deploy_dir/.env" -f "$compose_file" exec -T postgres psql -X -qAt -U qr_app -d qr_saas \
  -v email="$email" -v ON_ERROR_STOP=1 <<'SQL'
UPDATE users SET is_admin = true WHERE lower(email) = lower(:'email') RETURNING is_admin;
SQL
)
[ "$updated" = t ] || { echo "Account not found: $email" >&2; exit 1; }
echo "Admin enabled: $email"
