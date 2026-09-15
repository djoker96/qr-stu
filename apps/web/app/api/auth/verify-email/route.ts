import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { verifyEmail } from "@qr/auth";
import { ensurePersonalWorkspace } from "@qr/workspace";
import { readAuthBody, authString } from "@/lib/auth/input";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.token, 256)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const result = await getDb().transaction(async (tx) => {
    const result = await verifyEmail(tx, body.token as string);
    if (result.status === "verified") await ensurePersonalWorkspace(tx, result.userId);
    return result;
  });
  return NextResponse.json({ status: result.status }, { status: result.status === "verified" ? 200 : 400 });
}
