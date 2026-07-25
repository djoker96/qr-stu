import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { and, count, eq } from "drizzle-orm";
import { buildCachePayload } from "@qr/qr-core";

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

  // Path này là cache warm khi KV miss — 2 query độc lập, không xếp hàng.
  const [dest, [scans]] = await Promise.all([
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
  ]);

  return NextResponse.json({
    ...buildCachePayload(qr, dest?.url ?? ""),
    scanCount: scans?.count ?? 0,
  });
}
