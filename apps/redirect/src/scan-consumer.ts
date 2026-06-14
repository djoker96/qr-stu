// Scan queue consumer: ScanEvent[] -> qr_scan_events + cập nhật usage_counters.
// Bot / vượt quota: vẫn lưu raw event (flag) nhưng KHÔNG tăng quota (docs/04_decisions §1,§3).
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { getLimits, shouldCountScan, type Tier } from "@qr/billing-core";
import type { ScanEvent } from "./index.ts";

function periodOf(ts: string): string {
  return ts.slice(0, 7); // YYYY-MM
}

function parseUa(ua: string): { device: string; os: string | null; browser: string | null } {
  const device = /mobile|iphone|android/i.test(ua) ? "mobile" : "desktop";
  const os = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ios/i.test(ua)
      ? "iOS"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : null;
  const browser = /edg/i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
      ? "Chrome"
      : /firefox/i.test(ua)
        ? "Firefox"
        : /safari/i.test(ua)
          ? "Safari"
          : null;
  return { device, os, browser };
}

export async function processScanEvents(db: Db, events: ScanEvent[]): Promise<void> {
  for (const ev of events) {
    const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, ev.qrId) });
    if (!qr) continue; // QR đã xóa -> bỏ

    const { device, os, browser } = parseUa(ev.ua);

    // 1) Luôn lưu raw event (analytics lọc is_bot sau).
    await db.insert(schema.qrScanEvents).values({
      qrId: ev.qrId,
      visitorHash: ev.visitorHash,
      isBot: ev.isBot,
      country: ev.country,
      device,
      os,
      browser,
      scannedAt: new Date(ev.ts),
    });

    if (ev.isBot) continue; // bot: không tính quota

    // 2) Tăng usage_counters nếu còn quota.
    const period = periodOf(ev.ts);
    const sub = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, qr.workspaceId),
    });
    const tier: Tier = (sub?.planTier as Tier) ?? "free";
    const limits = getLimits(tier);

    const counter = await db.query.usageCounters.findFirst({
      where: and(
        eq(schema.usageCounters.workspaceId, qr.workspaceId),
        eq(schema.usageCounters.period, period),
      ),
    });
    const current = counter?.scanCount ?? 0;
    const dynamicQrCount = counter?.dynamicQrCount ?? 0;

    if (!shouldCountScan({ dynamicQrCount, scanCount: current }, limits)) continue; // vượt quota -> không tính

    await db
      .insert(schema.usageCounters)
      .values({ workspaceId: qr.workspaceId, period, scanCount: 1 })
      .onConflictDoUpdate({
        target: [schema.usageCounters.workspaceId, schema.usageCounters.period],
        set: { scanCount: sql`${schema.usageCounters.scanCount} + 1` },
      });
  }
}
