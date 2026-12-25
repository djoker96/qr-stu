# QR-Stu production deployment

The production layout is one isolated Compose project on the shared VPS, a Cloudflare Tunnel for the web app, and a Cloudflare Worker for QR redirects. The GitHub repository and GHCR image remain private.

Use Bun **1.4.4** for installs, CI and the Docker build/runtime. The lockfile uses version 3 for the scoped `@typescript-eslint/typescript-estree>minimatch` security override; older Bun versions cannot reproduce it. Run `bun install --frozen-lockfile` with the pinned version. Keep the unaffected minimatch 3 consumers on their existing API.

## Domain cutover

- `qr-stu.com`: marketing, pricing and legal pages; existing signed payment webhooks and internal Worker endpoints remain here.
- `dashboard.qr-stu.com`: authentication and application. `/` displays the dashboard; `/dashboard` redirects to `/`.
- `manager.qr-stu.com`: private administrator console. It uses the existing web service with its own password + 2FA login and host-only session cookie. Publish this hostname to `http://web:4000` through the same Cloudflare Tunnel. Configure the owner account's password, verified email, admin flag and 2FA on the dashboard before opening manager.
- `scan.qr-stu.com`: short links, `/p/:id`, public QR files and their assets. The Worker Route handles short links and forwards only the public content paths to the Tunnel origin. Do not add a blanket redirect or cache-everything rule.

Runtime `/opt/qrstu/.env` must contain:

```dotenv
NEXT_PUBLIC_SITE_URL=https://qr-stu.com
NEXT_PUBLIC_APP_URL=https://dashboard.qr-stu.com
PUBLIC_APP_URL=https://dashboard.qr-stu.com
REDIRECT_BASE_URL=https://scan.qr-stu.com
PUBLIC_MANAGER_URL=https://manager.qr-stu.com
GOOGLE_REDIRECT_URI=https://dashboard.qr-stu.com/api/auth/oauth/google/callback
```

The two `NEXT_PUBLIC_*_URL` values are also image build arguments. Rebuild and release the image after changing them; a container restart alone does not update browser links. Keep Redis enabled for the short-lived session/draft handoff. The handoff reuses the original session record so revocation/logout still applies, and retains the source draft until the receiving browser has saved it. Browser-bound codes expire after 120 seconds; no session token is sent to JavaScript or put in a URL.

Before release, register the new Google callback and, if Sheets is enabled,
`https://dashboard.qr-stu.com/api/integrations/google-sheets/callback`.
Update configured OIDC providers and approve the dashboard domain in Paddle if enabled.
Keep the existing SePay/Paddle webhook URLs and email sender DNS records.

Release web and Worker together using the existing pipeline after CI passes. Verify
session transfer, guest draft transfer, Google/2FA, email links, checkout/webhooks,
scan password forms, PDF/assets and scan event ingestion. Stored hosted destinations on
`qr-stu.com/p/:id` temporarily redirect to `scan.qr-stu.com/p/:id`; no data rewrite
is required. The same applies to old public file and `/api/render/:id` links.

Rollback must restore the prior image, runtime URL values, Worker configuration
and domain attachment together. Record the prior image digest and Worker version
before release. Redirects between hosts are temporary and marked `no-store`.
Watch `handoff.start_failed`, `handoff.transfer_failed`, `redis.connection_failed`,
Worker ingest failures and existing billing reconciliation logs; do not log codes,
session tokens or drafts.

The HTTPS regression suite is `bun run --filter '@qr/web' test:e2e:domains` after
building with the four `*.qr.test:4443` origins and `QRSTU_DOMAIN_E2E=1`.
It uses only `qr_saas_test`, synthetic accounts, an isolated Redis database, a
temporary certificate and the provider mock. The CI `domain-e2e` job supplies
these settings. Ordinary development and the existing E2E suite keep one origin.

## QR vector exports

PDF/EPS QR exports require `inkscape` and `xmllint` on the web server. The Docker runtime installs Inkscape and `libxml2-utils` and registers the bundled Noto Sans fonts. For local development on Debian/Ubuntu, install `inkscape libxml2-utils`; PNG/JPEG/SVG/print still run in the browser. A missing engine returns a retryable export error without substituting a raster PDF or a different EPS design.

`POST /api/workspaces/:id/qr/:qrId/export` checks login, `qr:read`, workspace ownership of the QR and the workspace owner's export plan. It accepts only PDF/EPS at 512, 1024, 2048 or 4096, with a 15 MiB streamed JSON limit, a 15-second conversion deadline, two concurrent converters per web process and ten requests per minute per user. XML is checked with `xmllint --nonet`; active content, stylesheets and external resources are rejected. PDF is explicitly exported as version 1.4, preserving alpha and keeping page dictionaries readable across Cairo versions; EPS Level 3 flattens alpha onto the chosen background (white for a transparent background) and returns `X-QR-Export-Warning: eps_transparency_flattened`. QR, frames and SVG logos stay vector except for local EPS transparency flattening; raster logos stay embedded images. Whole-page EPS raster fallback is rejected. Frame captions are already Noto Sans Bold outlines in the common SVG. Two-stop gradients repeat the first stop without changing colors so Cairo produces stitched functions that Illustrator can import as editable linear gradients. EPS retains the requested square BoundingBox; Illustrator may open generic EPS on its last used artboard size, so use Place or fit the artboard when editing an EPS.

Manual checks with Illustrator 2026 and the Docker converter (Inkscape 1.2.2, Cairo 1.16.0) confirmed linear-gradient PDF/EPS artwork and SVG logos import as paths. Radial-gradient PDFs still produce an unknown-shading warning, and PNG logos with alpha produce an unknown-imaging warning, although the tested artwork renders correctly. Full Adobe editing/print acceptance remains pending for these cases and for InDesign, which was unavailable on the test machine.

Run `bun test --isolate apps/web/lib/qr-export.test.ts 'apps/web/app/api/workspaces/[id]/qr/[qrId]/export/route.test.ts'` with the native tools installed, and `cd apps/web && bun run test:e2e e2e/qr-export.spec.ts e2e/qr-wizard.spec.ts` against the dedicated test database/server. Final print acceptance also requires opening the generated PDF/EPS in Illustrator and placing them in InDesign; browser and converter checks do not certify Adobe import behavior or physical printing.

## Artwork QR codes

Artwork made on the visitor's device needs no configuration. AI restyling stays unavailable until both `REDIS_URL` and `QR_ART_MASTER_KEY` (64 hex characters, `openssl rand -hex 32`) are set in `/opt/qrstu/.env` and an administrator adds a provider key at `https://manager.qr-stu.com/admin/ai`. Use the same master key on every web replica. It encrypts the stored provider keys, so after changing or losing it every provider key must be entered again.

The release script applies migration `0018_qr_art`. The web container needs outgoing HTTPS to the enabled providers: `generativelanguage.googleapis.com`, `api.openai.com`, `api.minimax.io` and `api.grok.com`. A finished image stays in Redis for ten minutes; images and links are not written to PostgreSQL or to the logs. After adding a key, generate one image per provider: the automated tests use a mock and never call a paid API. [QR art gallery](qr-art-gallery.md) explains the encoder.

## 1. Accounts and DNS

1. Create a private GitHub repository named `qr-stu`. Before the first push, inspect the complete staged set and run a secret scan over the Git history.
2. Add `qr-stu.com` to Cloudflare. Export the current GoDaddy DNS zone first, reproduce every required MX/TXT/CNAME record, then change the authoritative nameservers. The current apex and `www` records must be replaced only after Cloudflare reports the zone active.
3. Create a named Cloudflare Tunnel. Publish `qr-stu.com`, `dashboard.qr-stu.com`, `manager.qr-stu.com`, and `scan.qr-stu.com` to `http://web:4000` and add `www.qr-stu.com` as a redirect rule to `https://qr-stu.com${uri}` with status 308.
4. Create KV namespace `qr-stu-production`, queues `qr-scan-events` and `qr-scan-events-dlq`, and an R2 bucket named `qr-stu-production`. Keep the R2 bucket private and disable its `r2.dev` URL.
5. Attach Worker Route `scan.qr-stu.com/*` in zone `qr-stu.com` to `qr-redirect`. Keep the proxied Tunnel DNS record for `scan`; do not configure it as a Worker Custom Domain.

For the Worker API token, grant only Workers Scripts, Workers KV Storage, Queues edit access, and Workers Routes write access on zone `qr-stu.com` for the QR-Stu account/zone. The application token used for KV synchronization only needs write access to the selected namespace.

### Public agent discovery

Release the application before advertising its agent catalog in DNS. Confirm that `https://qr-stu.com/.well-known/ai-catalog.json` and the URLs it advertises resolve on the marketing host.

1. QR-Stu negotiates Markdown at the origin for published marketing pages on `qr-stu.com`. Send `Accept: text/markdown` to request the page content as Markdown. The response is uncacheable and the origin serves HTML by default. This works through Cloudflare Free.
2. Add a DNS-only ServiceMode record named `_index._agents.qr-stu.com` with priority `1`, target `qr-stu.com.`, and parameters `alpn="h2" port=443`. Prefer `SVCB` where the provider accepts it, or use a manual `HTTPS` record at the DNS-only name. The target serves the organization catalog at `/.well-known/ai-catalog.json`. See the [DNS-AID draft](https://www.ietf.org/archive/id/draft-mozleywilliams-dnsop-dnsaid-02.html#section-3.2) and [Cloudflare record guidance](https://developers.cloudflare.com/dns/manage-dns-records/reference/dns-record-types/#svcb-and-https).
3. [Enable DNSSEC](https://developers.cloudflare.com/dns/dnssec/) on the Cloudflare zone and publish the Cloudflare-provided DS record at the registrar. Verify the discovery record through a validating resolver after the DS record propagates.

```sh
curl -fsS -D - -o /dev/null https://qr-stu.com/
curl -fsS -D - -o /dev/null -H 'Accept: text/markdown' https://qr-stu.com/
curl -fsS https://qr-stu.com/robots.txt
delv qr-stu.com DS
delv _index._agents.qr-stu.com SVCB
delv _index._agents.qr-stu.com HTTPS
```

Test the origin-managed [agent search](https://qr-stu.com/docs/agent-search.md) with `curl --get 'https://qr-stu.com/.well-known/search' --data-urlencode 'q=dynamic QR'`. Search uses the published marketing catalog, which updates with each deployment.

Expect `text/html` for the default homepage, `text/markdown` for the negotiated response, and a fully validated DNS answer for the published record type. The public marketing routes and `robots.txt` declare `ai-train=no, search=yes, ai-input=yes`. The marketing `robots.txt` also publishes crawler-specific training opt-outs.

### Agent OAuth

The [agent OAuth guide](https://qr-stu.com/docs/agent-oauth.md) describes the production Authorization Code flow. The installed-agent client works without extra configuration. To register a hosted public client, set `AGENT_OAUTH_CLIENTS` in the web environment to a JSON array of objects with `id`, `name` and an exact HTTPS `redirectUri`. Hosted clients exchange the code from their backend. Recreating the web container loads the updated allowlist.

Signing keys are generated on demand and live in the persistent Redis volume, encrypted with a key derived from `AUTH_SECRET` for the issuer. Rotating that secret or rebuilding an empty Redis instance creates a new signing key and invalidates previously issued tokens. Users can authorize again immediately. If Redis returns an unreadable key, OAuth fails closed. Restore the corresponding Redis data and auth secret, or remove only the unreadable signing-key entry and restart the web instances to regenerate it. Authorization codes expire after two minutes and access tokens after ten. Redeeming a code again fails. A previously issued access token remains bound to its expiry and authorizing session and workspace role.

## 2. GitHub settings

Create a `production` environment for release secrets. Add these secrets:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`
- `VPS_HOST`, `VPS_USER`, `VPS_SSH_PRIVATE_KEY`, `VPS_SSH_KNOWN_HOSTS`
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_KV_NAMESPACE_ID`, `INTERNAL_SECRET`

GitHub Free does not provide branch protection for this private repository. The release workflow compensates by accepting only a full SHA reachable from `main` with a successful completed `CI` push run for that exact SHA. Restrict repository write access to the owner and do not push directly to `main` without review. The VPS deployment user uses a dedicated forced-command SSH key.

The `deploy-vps` job grants its `GITHUB_TOKEN` only `packages: read` and sends it through SSH stdin. `ci-release.sh` logs into GHCR with that job token in an isolated temporary `DOCKER_CONFIG`, runs the release, and removes the credentials on success, failure or a catchable termination signal. No long-lived registry token is needed for CI releases. The token expires when the job finishes. See [GitHub token permissions](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token) and [Docker registry login](https://docs.docker.com/reference/cli/docker/login/).

Install the current `deploy/ci-release.sh` on the VPS before releasing with this workflow; the SSH command remains restricted to `release` plus one validated immutable image tag. Run the workflow from updated `main` rather than rerunning a workflow version that predates stdin authentication. Manual release/rollback commands outside CI need their own registry authentication.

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

For the first Worker deployment, verify the `INTERNAL_SECRET` exists after the workflow and that its value equals the VPS value. Verify `scan.qr-stu.com` has its proxied Tunnel DNS record and the Worker Route points to `qr-redirect`.

Register the owner through the public registration and email verification flow, then run:

```sh
/opt/qrstu/promote-admin.sh owner@example.com
```

Do not run any demo seed script in production.

## 6. Provider go-live

For email, Google and Turnstile setup and acceptance, follow [production authentication](auth-production.md).

- Turnstile: authorize `dashboard.qr-stu.com` and store the production site/secret keys.
- Resend: verify an isolated sending subdomain using SPF and DKIM; add DMARC after delivery is confirmed.
- Google OAuth: register `https://dashboard.qr-stu.com/api/auth/oauth/google/callback` exactly.
- SePay: use the live bank QR + HMAC flow below (not hosted Checkout/IPN).
- Paddle: verify the live domain and catalog, create the four Pro/Premium monthly/yearly prices, configure `/api/webhooks/paddle`, then set `PADDLE_ENABLED=true`. Keep it false until a real live checkout and webhook have passed.

### SePay live QR payments

The app computes the selected plan/cycle price on the server, subtracts eligible
VND upgrade credit, stores a payment session and returns a VietQR image with that
exact amount and a unique `QR` + 30 uppercase hexadecimal-character reference.
The existing billing modal displays the image and polls the local payment status.
While the modal is open, SePay API reconciliation runs automatically every 30
seconds, alongside database status checks every three seconds. Confirmed paid
status opens a success dialog; API failures show support contact information and
continue retrying. Server logs use `sepay.configuration_missing`,
`sepay.transactions_api_failed` (HTTP status only), and `billing.reconciliation_*`
to distinguish configuration/API errors from payments needing review, without
logging tokens or bank payloads.
Client-supplied amounts and the “I have transferred” button cannot activate a plan.

Set these server-only values in `/opt/qrstu/.env` (never `NEXT_PUBLIC_*`):

- `SEPAY_BANK_ACCOUNT`: the linked receiving bank account number.
- `SEPAY_BANK_CODE`: the bank identifier supported by VietQR.
- `SEPAY_ACCOUNT_HOLDER`: optional account-holder display name, without accents.
- `SEPAY_WEBHOOK_SECRET`: the exact HMAC secret configured on the live webhook.
- `SEPAY_BANK_ACCOUNT_ID`: the linked account's **API v2 UUID**, not its account number.
- `SEPAY_API_TOKEN`: live API token with transaction read access, for reconciliation.
- `SEPAY_API_BASE_URL=https://userapi.sepay.vn`.

In SePay Live, enable payment-code extraction with prefix `QR`, suffix minimum
and maximum **30**, numbers and letters. Configure the selected account's
incoming-only JSON webhook at `https://qr-stu.com/api/webhooks/sepay`, choose
HMAC-SHA256 and enable retries. Keep the server clock synchronized (NTP).
This integration assumes the previously selected normal linked bank account,
not a VA/TKP setup; check SePay's bank-specific QR requirements before changing banks.

The backend verifies HMAC over `timestamp.rawBody` with a five-minute signature
window, then matches code, account, VND amount and transaction time. A payment
made within the session window can arrive by webhook later. Transfers outside
the window or against superseded/expired sessions are not automatically applied.
They and amount mismatches are stored in `webhook_logs.payload._billing` as
`refund_required` for operator review; **no automatic refund is issued**.
Payment, subscription, invoice and webhook record commit together before ACK.
The existing payment/session uniqueness constraint prevents duplicate grants
even when both webhook and API reconciliation report the payment.

Manual checks and `/api/cron/reconcile` use the live API v2, not hosted Checkout.
Unavailable, rate-limited, ambiguous or incomplete API responses remain unknown.
Keep the existing reconciliation cron enabled for missed webhooks.

Before rollout, drain/review old hosted SePay sessions: merchant/form-post IPNs
are no longer accepted by this adapter. No payment history is deleted and no new
migration is needed; existing billing migration `0012` must already be applied.
Deploy the reviewed image through the normal release workflow and recreate the
web container so it loads the new environment. Do not overwrite the existing env
file with the example. Verify all four plan/cycle QR amounts, then authorize a
real live transfer and verify one payment, one invoice and the correct active plan.
Local automated tests use synthetic data, not SePay sandbox or real bank money.

Official references: [QR image parameters](https://developer.sepay.vn/vi/tien-ich-khac/tao-qr-code),
[HMAC verification](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc),
[webhook ACK/retries](https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook),
[API v2 transactions](https://developer.sepay.vn/vi/sepay-api/v2/giao-dich/danh-sach).

## 7. Acceptance and rollback

Keep cloudflared on `2026.8.2` or a later verified release. Versions `2026.8.0`
and `2026.8.1` normalize URL paths and break Next.js route chunks containing
route groups and dynamic segments ([upstream regression](https://github.com/cloudflare/cloudflared/issues/1719)).
After updating `deploy/compose.yml` or `deploy/release.sh`, synchronize those files
to `/opt/qrstu`; the release workflow does not copy host deployment configuration.
For a Tunnel-only update, set `export QR_STU_IMAGE=$(cat current-image)`,
then run `docker compose pull cloudflared` followed by
`docker compose up -d --no-deps cloudflared` from `/opt/qrstu` with the existing
environment. Verify the originally failing chunk URL returns JavaScript with
HTTP 200. Releases also check every built JavaScript chunk through the public
Tunnel using `node apps/web/scripts/check-static-assets.mjs https://qr-stu.com`
inside the web container; an origin health check alone cannot catch this error.

Smoke-test registration, verification, password reset, Google login, workspace authorization, QR create/edit/scan, password and expiry behavior, R2 upload/download, bulk generation and analytics. Test successful and rejected/duplicate payment webhooks. Confirm the existing VPS applications remain healthy.

Monitor web health, a synthetic QR redirect, Worker/Queue failures, disk usage and backup completion. Keep at least the previous application image and Worker version. To roll application code back without touching the database:

```sh
/opt/qrstu/rollback.sh ghcr.io/OWNER/qr-stu:sha-PREVIOUS_COMMIT
```

Only use this when the previous application is compatible with the migrated schema. Database restoration is a separate incident procedure and must first be rehearsed against a disposable database.
