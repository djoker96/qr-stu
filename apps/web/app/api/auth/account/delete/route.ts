import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { deleteAccount } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { clearSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!body.password) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const r = await deleteAccount(getDb(), user.id, body.password);
  if (r.status !== "ok") {
    return NextResponse.json({ error: r.status }, { status: 400 });
  }
  await clearSessionCookie();
  // trả export data để client tải về trước khi xóa
  return NextResponse.json({ ok: true, export: r.export });
}
