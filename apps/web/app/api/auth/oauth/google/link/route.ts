import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth-guard";
import { getGoogleConfig, googleAuthUrl } from "@/lib/auth/google";
import { getAuthSecret } from "@/lib/auth/deps";
import { authCookieOptions } from "@/lib/auth/complete";
import { createGoogleFlow, encodeGoogleFlow, GOOGLE_FLOW_COOKIE, GOOGLE_FLOW_TTL } from "@/lib/auth/google-flow";
export const runtime = "nodejs";
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerifiedAt) return NextResponse.json({ error: "verification_required" }, { status: 403 });
  const cfg = getGoogleConfig();
  if (!cfg) return NextResponse.json({ error: "oauth_not_configured" }, { status: 503 });
  const flow = createGoogleFlow("/settings", { userId: user.id, sessionId: user.sessionId });
  (await cookies()).set(GOOGLE_FLOW_COOKIE, encodeGoogleFlow(flow, getAuthSecret()), { ...authCookieOptions, maxAge: GOOGLE_FLOW_TTL });
  return NextResponse.json({ url: googleAuthUrl(cfg, flow.state) });
}
