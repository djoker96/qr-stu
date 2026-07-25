/**
 * Quota usage alerts.
 * Logs warnings when workspace usage exceeds thresholds.
 */

import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { gt } from "drizzle-orm";
import { getLimits } from "../plans.ts";
import { accountQrCount, ownerOfWorkspace } from "./account.ts";

export interface QuotaAlert {
  workspaceId: string;
  tier: string;
  usage: { qrCount: number; scanCount: number };
  limits: { qrLimit: number; scanQuotaMonthly: number };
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
      scanCount: schema.usageCounters.scanCount,
    })
    .from(schema.usageCounters)
    .where(gt(schema.usageCounters.scanCount, 0));

  const alerts: QuotaAlert[] = [];

  for (const counter of counters) {
    const sub = await db.query.subscriptions.findFirst({
      where: (s: any, { eq }: any) => eq(s.workspaceId, counter.workspaceId),
    });

    if (!sub) continue;

    const tier = sub.planTier ?? "free";
    const limits = getLimits(tier);

    // Hạn mức QR tính theo tài khoản chủ workspace, đếm QR đang sống.
    const ownerId = await ownerOfWorkspace(db, counter.workspaceId);
    const qrCount = ownerId ? await accountQrCount(db, ownerId) : 0;

    const scanRatio = limits.scanQuotaMonthly > 0
      ? counter.scanCount / limits.scanQuotaMonthly
      : 0;
    const qrRatio = limits.qrLimit > 0 ? qrCount / limits.qrLimit : 0;

    const warnings: string[] = [];

    for (const threshold of THRESHOLDS) {
      if (qrRatio >= threshold) {
        const pct = Math.round(threshold * 100);
        warnings.push(`QR usage at ${pct}% (${qrCount}/${limits.qrLimit})`);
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
        usage: { qrCount, scanCount: counter.scanCount },
        limits: { qrLimit: limits.qrLimit, scanQuotaMonthly: limits.scanQuotaMonthly },
        warnings,
      });
    }
  }

  return alerts;
}
