#!/bin/sh
set -eu

image=${1:?Usage: release.sh ghcr.io/djoker96/qr-stu:sha-COMMIT}
printf '%s\n' "$image" | grep -Eq '^ghcr\.io/djoker96/qr-stu:sha-[0-9a-f]{40}$' || {
  echo "Release image must use the full immutable QR-Stu SHA tag" >&2
  exit 1
}

deploy_dir=${DEPLOY_DIR:-/opt/qrstu}
compose_file="$deploy_dir/compose.yml"
env_file="$deploy_dir/.env"

cd "$deploy_dir"
export QR_STU_IMAGE="$image"
export QR_STU_ENV_FILE=.env
postgres_container=$(docker compose --env-file "$env_file" -f "$compose_file" ps -q postgres 2>/dev/null || true)
if [ -n "$postgres_container" ] && [ "$(docker inspect -f '{{.State.Running}}' "$postgres_container")" = true ]; then
  "$deploy_dir/backup.sh" >/dev/null
else
  echo "No running QR-Stu PostgreSQL container; skipping pre-release backup" >&2
fi
docker compose --env-file "$env_file" -f "$compose_file" pull
docker compose --env-file "$env_file" -f "$compose_file" run --rm web bun run db:migrate
docker compose --env-file "$env_file" -f "$compose_file" up -d --remove-orphans

attempt=0
until docker compose --env-file "$env_file" -f "$compose_file" exec -T web \
  node -e "fetch('http://127.0.0.1:4000/api/health').then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)}).catch(()=>process.exit(1))"
do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 12 ] || { docker compose -f "$compose_file" logs --tail=100 web; exit 1; }
  sleep 5
done

docker compose --env-file "$env_file" -f "$compose_file" exec -T web \
  node apps/web/scripts/check-static-assets.mjs https://qr-stu.com

printf '%s\n' "$image" > "$deploy_dir/current-image"
echo "Released $image"
