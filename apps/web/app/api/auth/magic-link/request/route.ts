import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requestMagicLink } from "@qr/auth";
import { getEmailSender } from "@/lib/auth/deps.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string };
  if (!body.email) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  await requestMagicLink(getDb(), body.email, { email: getEmailSender() });
  return NextResponse.json({ ok: true });
}
