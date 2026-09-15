import { eq, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import {
  accountScanCount,
  getLimits,
  ownerOfWorkspace,
  shouldCountScan,
  workspaceAccountTier,
} from "@qr/billing-core";
import type { ScanEnvelope } from "./scan-event.ts";

function parseUa(ua: string): { device: string; os: string | null; browser: string | null } {
  const device = /mobile|iphone|android/i.test(ua) ? "mobile" : "desktop";
  const os = /android/i.test(ua) ? "Android"
    : /iphone|ipad|ios/i.test(ua) ? "iOS"
      : /windows/i.test(ua) ? "Windows"
        : /mac os/i.test(ua) ? "macOS"
          : /linux/i.test(ua) ? "Linux" : null;
  const browser = /edg/i.test(ua) ? "Edge"
    : /chrome|crios/i.test(ua) ? "Chrome"
      : /firefox/i.test(ua) ? "Firefox"
        : /safari/i.test(ua) ? "Safari" : null;
  return { device, os, browser };
}

export async function processScanEnvelopes(db: Db, envelopes: ScanEnvelope[]): Promise<void> {
  for (const { messageId, event } of envelopes) {
    await db.transaction(async (tx) => {
      const qr = await tx.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, event.qrId) });
      if (!qr) return;
      const { device, os, browser } = parseUa(event.ua);
      const inserted = await tx.insert(schema.qrScanEvents).values({
        messageId,
        qrId: event.qrId,
        visitorHash: event.visitorHash,
        isBot: event.isBot,
        country: event.country,
        region: event.region,
        city: event.city,
        language: event.language,
        device,
        os,
        browser,
        utmSource: event.utmSource,
        utmMedium: event.utmMedium,
        utmCampaign: event.utmCampaign,
        utmTerm: event.utmTerm,
        utmContent: event.utmContent,
        scannedAt: new Date(event.ts),
      }).onConflictDoNothing({ target: schema.qrScanEvents.messageId }).returning({ id: schema.qrScanEvents.id });

      if (inserted.length === 0 || event.isBot) return;
      const period = event.ts.slice(0, 7);
      const limits = getLimits(await workspaceAccountTier(tx, qr.workspaceId));
      const ownerId = await ownerOfWorkspace(tx, qr.workspaceId);
      const current = ownerId ? await accountScanCount(tx, ownerId, period) : 0;
      if (!shouldCountScan({ scanCount: current }, limits)) return;
      await tx.insert(schema.usageCounters)
        .values({ workspaceId: qr.workspaceId, period, scanCount: 1 })
        .onConflictDoUpdate({
          target: [schema.usageCounters.workspaceId, schema.usageCounters.period],
          set: { scanCount: sql`${schema.usageCounters.scanCount} + 1` },
        });
    });
  }
}
