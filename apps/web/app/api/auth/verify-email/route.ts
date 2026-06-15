import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { verifyEmail } from "@qr/auth";
import { createWorkspace, listForUser } from "@qr/workspace";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const db = getDb();
  const result = await verifyEmail(db, body.token);

  if (result.status !== "verified") {
    return NextResponse.json({ status: result.status }, { status: 400 });
  }

  // Auto-create personal workspace nếu user chưa có workspace nào.
  const existing = await listForUser(db, result.userId);
  if (existing.length === 0) {
    // Lấy email để đặt tên workspace
    const [user] = await db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, result.userId))
      .limit(1);
    const name = user?.email?.split("@")[0] ?? "Cá nhân";
    await createWorkspace(db, `${name}'s workspace`, result.userId);
  }

  return NextResponse.json({ status: "verified" });
}
