import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getGoogleConfig, googleAuthUrl } from "@/lib/auth/google";
import { getAuthSecret } from "@/lib/auth/deps";
import { authCookieOptions } from "@/lib/auth/complete";
import { createGoogleFlow, encodeGoogleFlow, GOOGLE_FLOW_COOKIE, GOOGLE_FLOW_TTL, authAppUrl } from "@/lib/auth/google-flow";
import { requestUrl } from "@/lib/urls";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const cfg = getGoogleConfig();
  if (!cfg) return NextResponse.redirect(authAppUrl("/login?error=oauth_not_configured"));
  const flow = createGoogleFlow(requestUrl(req).searchParams.get("next"));
  (await cookies()).set(GOOGLE_FLOW_COOKIE, encodeGoogleFlow(flow, getAuthSecret()), { ...authCookieOptions, maxAge: GOOGLE_FLOW_TTL });
  return NextResponse.redirect(googleAuthUrl(cfg, flow.state));
}
