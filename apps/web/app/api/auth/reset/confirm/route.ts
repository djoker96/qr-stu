import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { resetPassword } from "@qr/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string; password?: string };
  if (!body.token || !body.password) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const r = await resetPassword(getDb(), body.token, body.password);
  if (r.status === "ok") return NextResponse.json({ status: "ok" });
  return NextResponse.json({ status: r.status }, { status: 400 });
}
