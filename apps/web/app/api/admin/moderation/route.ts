import { NextResponse } from "next/server";
import { eq, desc, and, inArray } from "drizzle-orm";
import { getDb, schema, type Db } from "@qr/db";
import { setStatus } from "@qr/qr-core";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard.ts";
import { getQrCache } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

/**
 * GET /api/admin/moderation
 *
 * List flagged QR codes for moderation review.
 * Query: ?status=pending to filter
 */
export async function GET(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const db = getDb();

  const url = new URL(req.url);
  const statusFilter = url.searchParams.get("status");

  const conditions = [];
  if (statusFilter) conditions.push(eq(schema.qrFlags.status, statusFilter));

  const flags = await db
    .select()
    .from(schema.qrFlags)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.qrFlags.createdAt))
    .limit(50);

  // Resolve flagged QR info + users
  const qrIds = [...new Set(flags.map((f) => f.qrId))];
  const userIds = [...new Set([...flags.map((f) => f.flaggedBy), ...flags.filter((f) => f.reviewedBy).map((f) => f.reviewedBy!)])];

  const [qrs, users] = await Promise.all([
    qrIds.length > 0
      ? db.select({ id: schema.qrCodes.id, name: schema.qrCodes.name, status: schema.qrCodes.status, workspaceId: schema.qrCodes.workspaceId })
          .from(schema.qrCodes).where(inArray(schema.qrCodes.id, qrIds))
      : [],
    userIds.length > 0
      ? db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
          .from(schema.users).where(inArray(schema.users.id, userIds))
      : [],
  ]);

  const qrMap = new Map(qrs.map((q) => [q.id, q]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const items = flags.map((f) => ({
    id: f.id,
    qrId: f.qrId,
    qrName: qrMap.get(f.qrId)?.name ?? null,
    qrStatus: qrMap.get(f.qrId)?.status ?? null,
    workspaceId: qrMap.get(f.qrId)?.workspaceId ?? null,
    flaggedByEmail: userMap.get(f.flaggedBy)?.email ?? f.flaggedBy,
    reason: f.reason,
    status: f.status,
    reviewedByEmail: f.reviewedBy ? (userMap.get(f.reviewedBy)?.email ?? f.reviewedBy) : null,
    createdAt: f.createdAt,
  }));

  return NextResponse.json({ items });
}

/**
 * POST /api/admin/moderation
 *
 * Review a flag: dismiss or take down the QR.
 * Body: { flagId: string, action: "dismiss" | "take_down" }
 */
export async function POST(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const admin = access.user;
  const db = getDb();

  const body = (await req.json().catch(() => ({}))) as {
    flagId?: string;
    action?: string;
  };

  if (!body.flagId || !body.action) {
    return NextResponse.json({ error: "flagId and action required" }, { status: 400 });
  }

  const flagId: string = body.flagId;

  if (!["dismiss", "take_down"].includes(body.action)) {
    return NextResponse.json({ error: "action must be 'dismiss' or 'take_down'" }, { status: 400 });
  }

  // Get the flag
  const [flag] = await db
    .select()
    .from(schema.qrFlags)
    .where(eq(schema.qrFlags.id, flagId))
    .limit(1);

  if (!flag) {
    return NextResponse.json({ error: "Flag not found" }, { status: 404 });
  }

  if (flag.status !== "pending") {
    return NextResponse.json({ error: "Flag already reviewed" }, { status: 400 });
  }

  if (body.action === "dismiss") {
    await db.transaction(async (tx) => {
      await tx.update(schema.qrFlags)
        .set({ status: "dismissed", reviewedBy: admin.id, reviewedAt: new Date() })
        .where(eq(schema.qrFlags.id, flagId));
      await tx.insert(schema.auditLogs).values({ workspaceId: null, actorUserId: admin.id,
        action: "admin:moderation:dismiss", targetType: "qr", targetId: flag.qrId });
    });
  } else {
    const [qr] = await db
      .select({ workspaceId: schema.qrCodes.workspaceId })
      .from(schema.qrCodes)
      .where(eq(schema.qrCodes.id, flag.qrId))
      .limit(1);
    if (!qr) return NextResponse.json({ error: "QR not found" }, { status: 404 });

    const cache = getQrCache();
    // Commit only after the edge payload is taken down; a cache failure keeps the flag retryable.
    await db.transaction(async (tx) => {
      await tx
        .update(schema.qrFlags)
        .set({ status: "taken_down", reviewedBy: admin.id, reviewedAt: new Date() })
        .where(eq(schema.qrFlags.id, flagId));
      await setStatus(tx as unknown as Db, cache, qr.workspaceId, flag.qrId, "taken_down");
      await tx.insert(schema.auditLogs).values({ workspaceId: qr.workspaceId, actorUserId: admin.id,
        action: "admin:moderation:take_down", targetType: "qr", targetId: flag.qrId });
    });
  }

  return NextResponse.json({ ok: true });
}
