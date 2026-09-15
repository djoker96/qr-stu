#!/bin/sh
set -eu

image=${1:?Usage: rollback.sh ghcr.io/OWNER/qr-stu:sha-PREVIOUS_COMMIT}
case "$image" in
  *:sha-*) ;;
  *) echo "Rollback image must use an immutable sha-* tag" >&2; exit 1 ;;
esac

deploy_dir=${DEPLOY_DIR:-/opt/qrstu}
cd "$deploy_dir"
export QR_STU_IMAGE="$image"
export QR_STU_ENV_FILE=.env
docker compose --env-file .env -f compose.yml pull web bulk-worker
docker compose --env-file .env -f compose.yml up -d --no-deps web bulk-worker
echo "Rolled application processes back to $image; database was not changed."
