import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { verifyEmail } from "@qr/auth";
import { ensurePersonalWorkspace } from "@qr/workspace";
import { readAuthBody, authString } from "@/lib/auth/input";
import { getCurrentUser } from "@/lib/auth-guard";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.token, 256)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const current = await getCurrentUser();
  const result = await getDb().transaction(async (tx) => {
    const result = await verifyEmail(
      tx,
      body.token as string,
      new Date(),
      current ? { userId: current.id, sessionId: current.sessionId } : undefined,
    );
    if (result.status === "verified") await ensurePersonalWorkspace(tx, result.userId);
    return result;
  });
  return NextResponse.json({
    status: result.status,
    authenticated: result.status === "verified" && current?.id === result.userId,
  }, { status: result.status === "verified" ? 200 : 400 });
}
