import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { loginWithOAuthGoogle, linkGoogleAccount, GoogleAccountError } from "@qr/auth";
import { getGoogleConfig, exchangeGoogleCode } from "@/lib/auth/google";
import { getAuthSecret, requestContext } from "@/lib/auth/deps";
import { acceptSession, requireSecondFactor } from "@/lib/auth/complete";
import { decodeGoogleFlow, GOOGLE_FLOW_COOKIE, authAppUrl } from "@/lib/auth/google-flow";
import { getCurrentUser } from "@/lib/auth-guard";
import { requestUrl } from "@/lib/urls";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const jar = await cookies();
  const url = requestUrl(req);
  const flow = decodeGoogleFlow(jar.get(GOOGLE_FLOW_COOKIE)?.value, url.searchParams.get("state"), getAuthSecret());
  jar.delete(GOOGLE_FLOW_COOKIE);
  const errorPage = flow?.link ? "/settings" : "/login";
  const fail = (error: string) => NextResponse.redirect(authAppUrl(`${errorPage}?error=${error}&next=${encodeURIComponent(flow?.next ?? "/dashboard")}`));
  if (!flow) return fail("invalid_state");
  if (url.searchParams.has("error")) return fail("oauth_cancelled");
  const cfg = getGoogleConfig();
  if (!cfg) return fail("oauth_not_configured");
  const code = url.searchParams.get("code");
  if (!code || code.length > 4096) return fail("invalid_state");
  try {
    const google = await exchangeGoogleCode(cfg, code);
    const profile = { providerUserId: google.sub, email: google.email, name: google.name };
    if (flow.link) {
      const user = await getCurrentUser();
      if (!user || !user.emailVerifiedAt || user.id !== flow.link.userId || user.sessionId !== flow.link.sessionId) return fail("link_session_expired");
      await linkGoogleAccount(getDb(), user.id, user.sessionId, profile);
      return NextResponse.redirect(authAppUrl("/settings?google=linked"));
    }
    const result = await loginWithOAuthGoogle(getDb(), profile, requestContext(req));
    await acceptSession(result.session, result.created ? "google" : undefined);
    return NextResponse.redirect(authAppUrl(flow.next));
  } catch (error) {
    if (!flow.link && await requireSecondFactor(error, "oauth_google")) {
      return NextResponse.redirect(authAppUrl(`/login?twoFactor=1&next=${encodeURIComponent(flow.next)}`));
    }
    return fail(error instanceof GoogleAccountError ? error.message : "oauth_failed");
  }
}
