import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getGoogleConfig, googleAuthUrl } from "@/lib/auth/google.ts";

export const runtime = "nodejs";

const STATE_COOKIE = "qr_oauth_state";

// Bắt đầu OAuth: tạo state (CSRF) → redirect Google. 501 nếu chưa có creds.
export async function GET() {
  const cfg = getGoogleConfig();
  if (!cfg) {
    return NextResponse.json({ error: "oauth_not_configured" }, { status: 501 });
  }
  const state = randomBytes(16).toString("hex");
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return NextResponse.redirect(googleAuthUrl(cfg, state));
}
