import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { verifyEmail } from "@qr/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const result = await verifyEmail(getDb(), body.token);
  if (result === "verified") return NextResponse.json({ status: "verified" });
  return NextResponse.json({ status: result }, { status: 400 });
}
