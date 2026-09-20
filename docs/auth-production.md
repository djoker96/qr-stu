# Email and Google authentication in production

Email/password accounts receive a session immediately and can verify their email later. Google does not automatically merge accounts with the same email. Sign in to the existing account, verify its email, then use **Settings → Link Google** with the same email. Existing 2FA applies to Google and other session-issuing routes.

Production currently uses the already verified `qr-stu.com` sending domain and `QR-Stu <noreply@qr-stu.com>`. The subdomain instructions below are the default for a new setup; keep the verified sender configured on the VPS.

## Provider setup (owner)

### Resend

1. Create an account at https://resend.com and open **Domains → Add Domain**.
2. Add `auth.qr-stu.com`. Copy the exact SPF, DKIM and bounce MX records shown by Resend into Cloudflare DNS. Preserve the existing domain's mail records. Wait for **Verified**.
3. Create a key named `qrstu-production`, permission **Sending access**, restricted to that sending domain.
4. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL=QR-Stu <noreply@auth.qr-stu.com>` in `/opt/qrstu/.env`.

References: https://resend.com/docs/dashboard/domains/introduction and https://resend.com/docs/dashboard/api-keys/introduction

### Google

1. In Google Cloud Console, create **QR-Stu Production**; open **Google Auth Platform**.
2. Configure branding **QR-Stu**, audience **External**, and owner-controlled contact/support email. Add authorized domain `qr-stu.com`, home `https://qr-stu.com`, privacy `/privacy`, terms `/terms`.
3. Use only `openid email profile`. Add the owner's Gmail under test users for initial acceptance.
4. Create a **Web application** client named `QR-Stu Production Web` with redirect URI exactly `https://dashboard.qr-stu.com/api/auth/oauth/google/callback`.
5. Save `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in `/opt/qrstu/.env`.
6. After a real sign-in passes, publish the audience **In production** and complete any verification Google requests.

References: https://developers.google.com/workspace/guides/configure-oauth-consent and https://developers.google.com/identity/protocols/oauth2/web-server

### Turnstile

1. Cloudflare Dashboard → **Turnstile → Add widget**.
2. Name **QR-Stu Production**, hostname `dashboard.qr-stu.com`, mode **Managed**.
3. Set `TURNSTILE_SECRET_KEY` on the VPS. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` both on the VPS and in GitHub environment `production` before building the image. Changing only the VPS site key does not update the browser bundle.

Reference: https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/

## API behavior and recovery

- `POST /api/auth/register`: email, password, captchaToken. Returns generic success for existing emails, never replaces their password.
- `POST /api/auth/verify-email/resend`: email, captchaToken. Generic success for unknown, verified or pending accounts. Successful resend replaces earlier verification tokens.
- `POST /api/auth/reset/request` and `/api/auth/magic-link/request`: email, captchaToken.
- All email requests share Redis limits: five requests per address and thirty per IP per fifteen minutes, plus a sixty-second per-address cooldown. HTTP 429 includes `retryAfterMs` and `Retry-After`.
- Registration succeeds and creates a session even when verification email delivery fails; the user can resend later. Delivery/configuration failures on the other email endpoints return HTTP 503, `service_unavailable`. Inspect provider delivery status without logging credentials or tokens.
- Correct credentials allow unverified email/password accounts to sign in. Verification expires after 24 hours; reset expires after 1 hour. Reset consumes outstanding reset tokens and revokes all sessions.
- Unverified accounts can use the dashboard and QR features, but accepting workspace invitations, linking Google, enabling 2FA and administrator access return HTTP 403, `verification_required`.
- `POST /api/auth/oauth/google/link` requires an authenticated verified session and returns the Google authorization URL. Signed state binds intent to that exact session for ten minutes. Linking cannot transfer a Google identity.
- OAuth callbacks redirect to the configured application origin (`PUBLIC_APP_URL=https://dashboard.qr-stu.com` in production), with allowlisted error messages. Google 2FA challenges are stored in HttpOnly cookies for five minutes, never in URLs.
- Suspended and deleted accounts cannot use sessions. Existing unverified users can sign in and verify later; no migration or demo seed is needed.

## Verification and release

Run unit/integration against a dedicated `TEST_DATABASE_URL`. The auth E2E suite uses **only** `qr_saas_test`, synthetic recipients and a test-only Node preload (`apps/web/e2e/mock-auth-providers.mjs`); that preload is excluded from Docker and refuses non-test environments. CI supplies its dummy credentials. Do not put provider credentials in CI test jobs.

Before a production release: confirm the six provider values are populated, Resend domain is verified and the GitHub Turnstile site key matches the VPS. Release only the full SHA with successful `quality` and `e2e` jobs, using the existing backup/release workflow. Keep payments disabled.

The owner completes actual Google consent and mailbox verification on HTTPS. Check registration → immediate dashboard → verification, Google new/returning/linking/2FA, password reset and logout. Provider-mocked tests do not prove real email delivery or Google consent configuration. Do not declare production authentication accepted until these real flows pass.
