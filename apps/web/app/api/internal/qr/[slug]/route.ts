import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { and, count, eq } from "drizzle-orm";
import { buildCachePayload, hashQrPassword, isLegacyQrPasswordHash, listRules, refreshQrCache, rulesToCached, verifyQrPassword } from "@qr/qr-core";
import { getQrCache } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

// Nguồn warm cache cho redirect edge khi KV miss. Bảo vệ bằng internal secret.
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const secret = req.headers.get("x-internal-secret");
  if (!secret || secret !== process.env.INTERNAL_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const db = getDb();

  const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.slug, slug) });
  if (!qr) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Rebuild the same routing policy as refreshQrCache when KV misses.
  const [dest, [scans], rules] = await Promise.all([
    db.query.qrDestinations.findFirst({
      where: and(eq(schema.qrDestinations.qrId, qr.id), eq(schema.qrDestinations.isCurrent, true)),
    }),
    db
      .select({ count: count() })
      .from(schema.qrScanEvents)
      .where(and(
        eq(schema.qrScanEvents.qrId, qr.id),
        eq(schema.qrScanEvents.isBot, false),
      )),
    listRules(db, qr.workspaceId, qr.id),
  ]);

  return NextResponse.json(buildCachePayload(
    { ...qr, scanCount: scans?.count ?? 0 }, dest?.url ?? "", rulesToCached(rules),
  ));
}

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const secret = req.headers.get("x-internal-secret");
  if (!secret || secret !== process.env.INTERNAL_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const body = await req.json().catch(() => null) as { password?: unknown } | null;
  if (typeof body?.password !== "string" || !body.password || body.password.length > 2_000) {
    return NextResponse.json({ error: "invalid_password" }, { status: 400 });
  }

  const db = getDb();
  const [qr] = await db
    .select({
      id: schema.qrCodes.id,
      workspaceId: schema.qrCodes.workspaceId,
      passwordHash: schema.qrCodes.passwordHash,
      passwordSalt: schema.qrCodes.passwordSalt,
    })
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.slug, slug))
    .limit(1);
  if (!qr?.passwordHash || !qr.passwordSalt) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!await verifyQrPassword(body.password, qr.passwordHash, qr.passwordSalt)) {
    return NextResponse.json({ error: "incorrect_password" }, { status: 401 });
  }
  if (!isLegacyQrPasswordHash(qr.passwordHash)) {
    return NextResponse.json({ passwordHash: qr.passwordHash, passwordSalt: qr.passwordSalt });
  }

  const upgraded = await hashQrPassword(body.password);
  const [saved] = await db
    .update(schema.qrCodes)
    .set({ passwordHash: upgraded.hash, passwordSalt: upgraded.salt })
    .where(and(
      eq(schema.qrCodes.id, qr.id),
      eq(schema.qrCodes.passwordHash, qr.passwordHash),
      eq(schema.qrCodes.passwordSalt, qr.passwordSalt),
    ))
    .returning({ passwordHash: schema.qrCodes.passwordHash, passwordSalt: schema.qrCodes.passwordSalt });
  if (saved?.passwordHash && saved.passwordSalt) {
    await refreshQrCache(db, getQrCache(), qr.workspaceId, qr.id);
    return NextResponse.json({ passwordHash: saved.passwordHash, passwordSalt: saved.passwordSalt });
  }

  // Another verification or password change won the update race; return only the current verified hash.
  const [current] = await db
    .select({ passwordHash: schema.qrCodes.passwordHash, passwordSalt: schema.qrCodes.passwordSalt })
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qr.id))
    .limit(1);
  if (current?.passwordHash && current.passwordSalt && await verifyQrPassword(body.password, current.passwordHash, current.passwordSalt)) {
    await refreshQrCache(db, getQrCache(), qr.workspaceId, qr.id);
    return NextResponse.json({ passwordHash: current.passwordHash, passwordSalt: current.passwordSalt });
  }
  return NextResponse.json({ error: "password_changed" }, { status: 409 });
}
