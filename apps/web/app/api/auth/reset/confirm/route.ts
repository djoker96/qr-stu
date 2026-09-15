import { readAuthBody, authString } from "@/lib/auth/input";
import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { resetPassword } from "@qr/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.token, 256) || !authString(body?.password, 128)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const r = await resetPassword(getDb(), body.token, body.password);
  if (r.status === "ok") return NextResponse.json({ status: "ok" });
  return NextResponse.json({ status: r.status }, { status: 400 });
}
