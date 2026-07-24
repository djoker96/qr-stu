/**
 * Quota usage alerts.
 * Logs warnings when workspace usage exceeds thresholds.
 */

import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { gt, or } from "drizzle-orm";

export interface QuotaAlert {
  workspaceId: string;
  tier: string;
  usage: { dynamicQrCount: number; scanCount: number };
  limits: { dynamicQrLimit: number; scanQuotaMonthly: number };
  warnings: string[];
}

const THRESHOLDS = [0.8, 0.9, 1.0];

/**
 * Check quota usage for all workspaces and return those exceeding thresholds.
 * Returns alerts for workspaces > 80%, > 90%, or at 100% usage.
 */
export async function checkQuotaAlerts(
  db: Db,
): Promise<QuotaAlert[]> {
  const counters = await db
    .select({
      workspaceId: schema.usageCounters.workspaceId,
      period: schema.usageCounters.period,
      dynamicQrCount: schema.usageCounters.dynamicQrCount,
      scanCount: schema.usageCounters.scanCount,
    })
    .from(schema.usageCounters)
    .where(
      or(
        gt(schema.usageCounters.dynamicQrCount, 0),
        gt(schema.usageCounters.scanCount, 0),
      ),
    );

  const alerts: QuotaAlert[] = [];

  for (const counter of counters) {
    const sub = await db.query.subscriptions.findFirst({
      where: (s: any, { eq }: any) => eq(s.workspaceId, counter.workspaceId),
    });

    if (!sub) continue;

    const tier = sub.planTier ?? "free";
    const { getLimits } = await import("../plans.ts");
    const limits = getLimits(tier);

    const scanRatio = limits.scanQuotaMonthly > 0
      ? counter.scanCount / limits.scanQuotaMonthly
      : 0;
    const dynamicQrRatio = limits.dynamicQrLimit > 0
      ? counter.dynamicQrCount / limits.dynamicQrLimit
      : 0;

    const warnings: string[] = [];

    for (const threshold of THRESHOLDS) {
      if (dynamicQrRatio >= threshold) {
        const pct = Math.round(threshold * 100);
        warnings.push(`Dynamic QR usage at ${pct}% (${counter.dynamicQrCount}/${limits.dynamicQrLimit})`);
      }
      if (scanRatio >= threshold) {
        const pct = Math.round(threshold * 100);
        warnings.push(`Scan usage at ${pct}% (${counter.scanCount}/${limits.scanQuotaMonthly})`);
      }
    }

    if (warnings.length > 0) {
      alerts.push({
        workspaceId: counter.workspaceId,
        tier,
        usage: { dynamicQrCount: counter.dynamicQrCount, scanCount: counter.scanCount },
        limits: { dynamicQrLimit: limits.dynamicQrLimit, scanQuotaMonthly: limits.scanQuotaMonthly },
        warnings,
      });
    }
  }

  return alerts;
}
