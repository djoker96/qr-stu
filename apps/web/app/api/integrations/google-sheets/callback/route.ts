import { requestUrl } from "@/lib/urls";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { updateConnection } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/integrations/google-sheets/callback
 *
 * Handle Google OAuth callback for Sheets integration.
 * Exchanges code for tokens, stores in integration config.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = requestUrl(req);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return new Response(`Google OAuth error: ${error}`, { status: 400 });
  }

  if (!code || !state) {
    return new Response("Missing code or state", { status: 400 });
  }

  // Validate CSRF state
  const jar = await cookies();
  let connectInfo: {
    state: string;
    workspaceId: string;
    connId: string;
    userId: string;
    sessionId: string;
  } | null = null;
  try {
    connectInfo = JSON.parse(jar.get("qr_gsheets_state")?.value ?? "null");
  } catch {}
  jar.delete("qr_gsheets_state");

  if (!connectInfo || connectInfo.state !== state) {
    return new Response("Invalid state (CSRF)", { status: 400 });
  }
  if (connectInfo.userId !== user.id || connectInfo.sessionId !== user.sessionId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  try {
    await requireMembership(user.id, connectInfo.workspaceId, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = `${url.origin}/api/integrations/google-sheets/callback`;

  if (!clientId || !clientSecret) {
    return new Response("Google OAuth not configured", { status: 501 });
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text().catch(() => "unknown");
      return new Response(`Token exchange failed: ${err.slice(0, 200)}`, { status: 400 });
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    // Store tokens in integration config
    const db = getDb();
    const config: Record<string, unknown> = {
      accessToken: tokens.access_token,
      expiresIn: tokens.expires_in,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    };
    if (tokens.refresh_token) {
      config.refreshToken = tokens.refresh_token;
    }

    await updateConnection(db, connectInfo.workspaceId, connectInfo.connId, { config });

    return NextResponse.redirect(
      new URL(`/workspaces/${connectInfo.workspaceId}/settings?tab=integrations`, url.origin),
    );
  } catch (e) {
    return new Response(`OAuth failed: ${e instanceof Error ? e.message : "unknown"}`, { status: 500 });
  }
}
