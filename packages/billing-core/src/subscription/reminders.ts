export const REMINDER_DAYS = [7, 3, 1] as const;
export const GRACE_PERIOD_MS = 3 * 24 * 60 * 60 * 1000;

export type BillingReminder = "7d" | "3d" | "1d" | "grace" | "expired";

/** Returns the one reminder bucket a daily job should process for a period end. */
export function billingReminderFor(
  periodEnd: Date | null | undefined,
  now: Date,
): BillingReminder | null {
  if (!periodEnd || !Number.isFinite(periodEnd.getTime())) return null;
  const diff = periodEnd.getTime() - now.getTime();
  const daysUntil = Math.ceil(diff / 86_400_000);
  if (daysUntil === 7) return "7d";
  if (daysUntil === 3) return "3d";
  if (daysUntil === 1) return "1d";
  if (diff <= 0 && diff > -GRACE_PERIOD_MS) return "grace";
  if (diff <= -GRACE_PERIOD_MS) return "expired";
  return null;
}
