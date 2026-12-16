import { requestUrl } from "@/lib/urls";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { getSsoProviderById, exchangeOidcCode, loginWithOidc } from "@qr/auth";
import { acceptSession, requireSecondFactor } from "@/lib/auth/complete";
import { authAppUrl } from "@/lib/auth/google-flow";
import { SessionPolicyError } from "@qr/auth";
import { ssoErrorStatus } from "@/lib/sso/deps.ts";
import { safeReturnTo } from "@/lib/auth/return-to";

export const runtime = "nodejs";

/**
 * GET /api/auth/sso/:providerId/callback
 *
 * Handle IdP callback: validate state, exchange code, login, set session.
 */
export async function GET(req: Request, { params }: { params: Promise<{ providerId: string }> }) {
  let next = safeReturnTo(null);
  try {
    const { providerId } = await params;
    const url = requestUrl(req);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    if (error) {
      return NextResponse.json({ error: `SSO provider returned error: ${error}` }, { status: 400 });
    }

    if (!code || !state) {
      return NextResponse.json({ error: "Missing code or state" }, { status: 400 });
    }

    // Validate CSRF state
    const jar = await cookies();
    const savedState = jar.get("qr_sso_state")?.value;
    next = safeReturnTo(jar.get("qr_sso_next")?.value);
    jar.delete("qr_sso_state");
    jar.delete("qr_sso_next");

    if (!savedState || savedState !== state) {
      return NextResponse.json({ error: "Invalid state (CSRF)" }, { status: 400 });
    }

    // Get provider config
    const config = await getSsoProviderById(providerId);
    if (config.status !== "active") {
      return NextResponse.json({ error: "SSO provider is not active" }, { status: 400 });
    }

    // Exchange code for user info
    const redirectUri = `${url.origin}/api/auth/sso/${providerId}/callback`;
    const profile = await exchangeOidcCode(config, code, redirectUri);

    // Login/create user
    const db = getDb();
    const result = await loginWithOidc(db, providerId, profile);

    // Set session cookie
    await acceptSession(result.session, result.created ? "sso" : undefined);

    // Redirect to dashboard
    return NextResponse.redirect(new URL(next, url.origin));
  } catch (e) {
    if (await requireSecondFactor(e, "oauth_oidc")) {
      return NextResponse.redirect(authAppUrl(`/login?twoFactor=1&next=${encodeURIComponent(next)}`));
    }
    if (e instanceof SessionPolicyError) return NextResponse.redirect(authAppUrl("/login?error=oauth_failed"));
    const m = ssoErrorStatus(e);
    if (m) {
      return NextResponse.json({ error: m.error }, { status: m.status });
    }
    throw e;
  }
}
