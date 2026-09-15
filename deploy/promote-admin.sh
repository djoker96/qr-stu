#!/bin/sh
set -eu

email=${1:?Usage: promote-admin.sh owner@example.com}
compose_file=${COMPOSE_FILE:-/opt/qrstu/compose.yml}
docker compose -f "$compose_file" exec -T postgres psql -U qr_app -d qr_saas \
  -v email="$email" -v ON_ERROR_STOP=1 \
  -c "UPDATE users SET is_admin = true WHERE lower(email) = lower(:'email') RETURNING id, email, is_admin;"
