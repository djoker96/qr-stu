import { requestUrl } from "@/lib/urls";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/integrations/google-sheets
 *
 * Initiate Google Sheets OAuth flow.
 * Query: ?workspaceId=...&connId=...
 * Stores workspace/conn in state cookie, redirects to Google.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = requestUrl(req);
  const workspaceId = url.searchParams.get("workspaceId");
  const connId = url.searchParams.get("connId");

  if (!workspaceId || !connId) {
    return new Response("Missing workspaceId and connId", { status: 400 });
  }

  try {
    await requireMembership(user.id, workspaceId, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = `${url.origin}/api/integrations/google-sheets/callback`;

  if (!clientId) {
    return new Response("Google OAuth not configured", { status: 501 });
  }

  // Generate CSRF state
  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  const state = Array.from(stateBytes).map((b) => b.toString(16).padStart(2, "0")).join("");

  // Store connect info in state cookie
  const jar = await cookies();
  jar.set("qr_gsheets_state", JSON.stringify({
    state,
    workspaceId,
    connId,
    userId: user.id,
    sessionId: user.sessionId,
  }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  // Build Google OAuth URL with Sheets scope
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile https://www.googleapis.com/auth/spreadsheets",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
