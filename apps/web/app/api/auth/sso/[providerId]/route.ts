import { requestUrl } from "@/lib/urls";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buildOidcAuthUrl } from "@qr/auth";
import { ssoErrorStatus } from "@/lib/sso/deps.ts";
import { safeReturnTo } from "@/lib/auth/return-to";

export const runtime = "nodejs";

/**
 * GET /api/auth/sso/:providerId
 *
 * Initiate SSO login: generate state, set cookie, redirect to IdP.
 */
export async function GET(req: Request, { params }: { params: Promise<{ providerId: string }> }) {
  try {
    const { providerId } = await params;

    // Generate CSRF state
    const stateBytes = new Uint8Array(16);
    crypto.getRandomValues(stateBytes);
    const state = Array.from(stateBytes).map((b) => b.toString(16).padStart(2, "0")).join("");

    // Determine redirect URI
    const url = requestUrl(req);
    const redirectUri = `${url.origin}/api/auth/sso/${providerId}/callback`;
    const next = safeReturnTo(url.searchParams.get("next"));

    // Build OIDC auth URL
    const authUrl = await buildOidcAuthUrl(providerId, state, redirectUri);

    // Set state cookie
    const jar = await cookies();
    jar.set("qr_sso_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600, // 10 minutes
    });
    jar.set("qr_sso_next", next, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });

    redirect(authUrl);
  } catch (e) {
    const m = ssoErrorStatus(e);
    if (m) {
      return new Response(m.error, { status: m.status });
    }
    throw e;
  }
}
