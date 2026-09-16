# QR-Stu production deployment

The production layout is one isolated Compose project on the shared VPS, a Cloudflare Tunnel for the web app, and a Cloudflare Worker for QR redirects. The GitHub repository and GHCR image remain private.

## 1. Accounts and DNS

1. Create a private GitHub repository named `qr-stu`. Before the first push, inspect the complete staged set and run a secret scan over the Git history.
2. Add `qr-stu.com` to Cloudflare. Export the current GoDaddy DNS zone first, reproduce every required MX/TXT/CNAME record, then change the authoritative nameservers. The current apex and `www` records must be replaced only after Cloudflare reports the zone active.
3. Create a named Cloudflare Tunnel. Publish `qr-stu.com` to `http://web:4000` and add `www.qr-stu.com` as a redirect rule to `https://qr-stu.com${uri}` with status 308.
4. Create KV namespace `qr-stu-production`, queues `qr-scan-events` and `qr-scan-events-dlq`, and an R2 bucket named `qr-stu-production`. Keep the R2 bucket private and disable its `r2.dev` URL.
5. Attach `qr.qr-stu.com` to the `qr-redirect` Worker as its Custom Domain.

For the Worker API token, grant only Workers Scripts, Workers KV Storage and Queues edit access for the QR-Stu account/zone. The application token used for KV synchronization only needs write access to the selected namespace.

## 2. GitHub settings

Create a `production` environment for release secrets. Add these secrets:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`
- `VPS_HOST`, `VPS_USER`, `VPS_SSH_PRIVATE_KEY`, `VPS_SSH_KNOWN_HOSTS`
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_KV_NAMESPACE_ID`, `INTERNAL_SECRET`

GitHub Free does not provide branch protection for this private repository. The release workflow compensates by accepting only a full SHA reachable from `main` with a successful completed `CI` push run for that exact SHA. Restrict repository write access to the owner and do not push directly to `main` without review. The VPS deployment user uses a dedicated forced-command SSH key. Log that user into GHCR once using a read-only classic PAT:

```sh
printf '%s' "$GHCR_READ_TOKEN" | docker login ghcr.io -u GITHUB_OWNER --password-stdin
```

## 3. Repeat releases (quick path)

Once production is bootstrapped, release a reviewed `main` commit through the
existing GitHub Actions workflow. Run this from the repository root:

```sh
git fetch origin main
test -z "$(git status --porcelain)"
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
release_sha="$(git rev-parse HEAD)"

ci_run="$(gh run list --workflow ci.yml --branch main --commit "$release_sha" --limit 1 --json databaseId,conclusion --jq '.[0] | select(.conclusion == "success") | .databaseId')"
test -n "$ci_run" || {
  echo "CI is not green for $release_sha" >&2
  exit 1
}

release_url="$(gh workflow run release.yml --ref main -f ref="$release_sha")"
release_run="${release_url##*/}"
gh run watch "$release_run" --exit-status
curl -fsS https://qr-stu.com/api/health
```

The release workflow builds the immutable GHCR image, runs the VPS migration
and health-check, then deploys the redirect Worker. No manual SSH or Worker
deployment is needed. Use the full 40-character SHA; short SHAs are rejected.
If a release fails, inspect it with `gh run view <run-id> --log-failed` before
retrying. The application-only rollback remains:
`/opt/qrstu/rollback.sh ghcr.io/OWNER/qr-stu:sha-PREVIOUS_COMMIT`.

## 4. VPS bootstrap

Run `deploy/preflight.sh` and confirm there is enough free RAM/disk and no conflicting project named `qrstu`. Then install the deployment bundle:

```sh
sudo install -d -m 750 -o "$USER" -g "$USER" /opt/qrstu
cp deploy/compose.yml deploy/release.sh deploy/ci-release.sh deploy/rollback.sh deploy/backup.sh deploy/promote-admin.sh /opt/qrstu/
cp -R deploy/cron /opt/qrstu/cron
cp deploy/crontab /opt/qrstu/crontab
cp deploy/.env.example /opt/qrstu/.env
cp deploy/.backup.env.example /opt/qrstu/.backup.env
chmod 600 /opt/qrstu/.env /opt/qrstu/.backup.env
```

Generate a different random value for every secret. `POSTGRES_PASSWORD` must match the password embedded, with URL encoding, in `DATABASE_URL`; the same rule applies to Redis. Set `QR_STU_IMAGE` to an existing immutable `sha-*` image. Leave `S3_PUBLIC_URL_BASE` empty.

Set the Tunnel token and all provider settings in `/opt/qrstu/.env`. Runtime values for public browser variables must match the values supplied to the image build. Install a daily host cron for encrypted database backups:

```cron
15 18 * * * BACKUP_ENV_FILE=/opt/qrstu/.backup.env /opt/qrstu/backup.sh >>/var/log/qrstu-backup.log 2>&1
```

This runs at 01:15 Asia/Ho_Chi_Minh on a UTC host. Configure `BACKUP_REMOTE` as an off-server rclone destination and test both upload and restore into a disposable database. The script keeps local encrypted dumps for 14 days and validates every dump with `pg_restore --list`.

## 5. First release

Run CI and fix every failed gate. Trigger **Release production** with the full reviewed commit SHA. The workflow builds and publishes an immutable GHCR image, then the VPS script backs up an existing running database (the first deployment has nothing to back up), pulls the image, migrates, restarts the stack and checks `/api/health`. Finally it updates the Worker secret and deploys the redirect Worker.

For the first Worker deployment, verify the `INTERNAL_SECRET` exists after the workflow and that its value equals the VPS value. Verify `qr.qr-stu.com` has no pre-existing CNAME before attaching it as a Worker Custom Domain.

Register the owner through the public registration and email verification flow, then run:

```sh
/opt/qrstu/promote-admin.sh owner@example.com
```

Do not run any demo seed script in production.

## 6. Provider go-live

For email, Google and Turnstile setup and acceptance, follow [production authentication](auth-production.md).

- Turnstile: authorize `qr-stu.com` and store the production site/secret keys.
- Resend: verify an isolated sending subdomain using SPF and DKIM; add DMARC after delivery is confirmed.
- Google OAuth: register `https://qr-stu.com/api/auth/oauth/google/callback` exactly.
- SePay: validate sandbox first, then configure the production merchant, `/api/webhooks/sepay`, and production return URLs.
- Paddle: verify the live domain and catalog, create the four Pro/Premium monthly/yearly prices, configure `/api/webhooks/paddle`, then set `PADDLE_ENABLED=true`. Keep it false until a real live checkout and webhook have passed.

## 7. Acceptance and rollback

Smoke-test registration, verification, password reset, Google login, workspace authorization, QR create/edit/scan, password and expiry behavior, R2 upload/download, bulk generation and analytics. Test successful and rejected/duplicate payment webhooks. Confirm the existing VPS applications remain healthy.

Monitor web health, a synthetic QR redirect, Worker/Queue failures, disk usage and backup completion. Keep at least the previous application image and Worker version. To roll application code back without touching the database:

```sh
/opt/qrstu/rollback.sh ghcr.io/OWNER/qr-stu:sha-PREVIOUS_COMMIT
```

Only use this when the previous application is compatible with the migrated schema. Database restoration is a separate incident procedure and must first be rehearsed against a disposable database.
