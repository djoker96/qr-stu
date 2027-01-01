/**
 * Quota usage alerts.
 * Logs warnings when workspace usage exceeds thresholds.
 */

import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { gt } from "drizzle-orm";
import { getLimits } from "../plans.ts";
import { accountQrCount, accountScanCount, accountTier, ownerOfWorkspace } from "./account.ts";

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
    const ownerId = await ownerOfWorkspace(db, counter.workspaceId);
    if (!ownerId) continue;
    const [tier, qrCount, scanCount] = await Promise.all([
      accountTier(db, ownerId), accountQrCount(db, ownerId), accountScanCount(db, ownerId, counter.period),
    ]);
    const limits = getLimits(tier);
    const scanRatio = limits.scanQuotaMonthly > 0
      ? scanCount / limits.scanQuotaMonthly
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
        warnings.push(`Scan usage at ${pct}% (${scanCount}/${limits.scanQuotaMonthly})`);
      }
    }

    if (warnings.length > 0) {
      alerts.push({
        workspaceId: counter.workspaceId,
        tier,
        usage: { qrCount, scanCount },
        limits: { qrLimit: limits.qrLimit, scanQuotaMonthly: limits.scanQuotaMonthly },
        warnings,
      });
    }
  }

  return alerts;
}
