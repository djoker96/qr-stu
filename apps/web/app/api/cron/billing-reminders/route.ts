import { NextResponse } from "next/server";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { billingReminderFor, GRACE_PERIOD_MS } from "@qr/billing-core";
import { sendTrialNotices } from "@/lib/pro-trial";
import { getEmailSender } from "@/lib/auth/deps";

export const runtime = "nodejs";

/** Daily SePay reminders and the three-day manual-renewal grace window. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron_disabled" }, { status: 404 });
  if (req.headers.get("x-cron-secret") !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date();
  const configuredAppUrl = (process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "");
  if (!configuredAppUrl) return NextResponse.json({ error: "app_url_not_configured" }, { status: 503 });
  const rows = await db
    .select({
      id: schema.subscriptions.id,
      status: schema.subscriptions.status,
      periodEnd: schema.subscriptions.currentPeriodEnd,
      workspaceId: schema.subscriptions.workspaceId,
      email: schema.users.email,
    })
    .from(schema.subscriptions)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.subscriptions.workspaceId))
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaces.ownerId))
    .where(and(
      eq(schema.subscriptions.paymentProvider, "sepay"),
      inArray(schema.subscriptions.status, ["active", "past_due", "grace"]),
      isNotNull(schema.subscriptions.currentPeriodEnd),
    ));

  const sender = getEmailSender();
  const billingUrl = `${configuredAppUrl}/workspaces`;
  let sent = 0;
  let expired = 0;

  for (const row of rows) {
    if (!row.periodEnd) continue;
    const kind = billingReminderFor(row.periodEnd, now);
    if (!kind) continue;

    if (kind === "expired") {
      await db
        .update(schema.subscriptions)
        .set({ status: "expired", graceEndsAt: new Date(row.periodEnd.getTime() + GRACE_PERIOD_MS), updatedAt: now })
        .where(and(eq(schema.subscriptions.id, row.id), inArray(schema.subscriptions.status, ["active", "past_due", "grace"])));
      expired++;
      continue;
    }

    if (kind === "grace") {
      await db
        .update(schema.subscriptions)
        .set({
          status: row.status === "active" ? "past_due" : "grace",
          graceEndsAt: new Date(row.periodEnd.getTime() + GRACE_PERIOD_MS),
          updatedAt: now,
        })
        .where(eq(schema.subscriptions.id, row.id));
    }

    const [log] = await db
      .insert(schema.billingReminderLogs)
      .values({ subscriptionId: row.id, periodEnd: row.periodEnd, kind })
      .onConflictDoNothing()
      .returning({ id: schema.billingReminderLogs.id });
    if (!log) continue;

    try {
      await sender.sendBillingReminder?.(row.email, kind, row.periodEnd, `${billingUrl}/${row.workspaceId}/billing`);
      sent++;
    } catch (error) {
      await db.delete(schema.billingReminderLogs).where(eq(schema.billingReminderLogs.id, log.id));
      console.error("billing reminder failed", { subscriptionId: row.id, error });
    }
  }

  const trialSent = await sendTrialNotices(db, sender, now);
  return NextResponse.json({ sent, trialSent, expired, total: rows.length });
}
