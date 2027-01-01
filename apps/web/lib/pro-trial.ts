import { and, eq, isNotNull, isNull, notExists } from "drizzle-orm";
import { createTranslator } from "next-intl";
import { schema, type Db } from "@qr/db";
import type { EmailSender } from "@qr/auth";
import { accountPlan } from "@qr/billing-core";
import { messagesByLocale } from "@/i18n/messages";
import { localeFromLanguageTag } from "@/i18n/config";
import { accountTimeZone } from "./qr-detail-analytics";
import { appOrigin } from "./urls";

const notices = {
  14: ["pro_trial_started", "started"],
  7: ["pro_trial_7d", "seven"],
  3: ["pro_trial_3d", "three"],
  1: ["pro_trial_1d", "one"],
  0: ["pro_trial_expired", "expired"],
} as const;

export async function sendTrialNotices(db: Db, sender: Pick<EmailSender, "sendProTrial">, now: Date, userId?: string) {
  const { users, proTrialEvents: events } = schema;
  const rows = await db.select({
    id: users.id, email: users.email, locale: users.locale, timezone: users.timezone, end: users.proTrialEndsAt,
  }).from(users).where(and(
    userId ? eq(users.id, userId) : undefined,
    eq(users.status, "active"), isNotNull(users.emailVerifiedAt), isNotNull(users.proTrialEndsAt),
    isNull(users.proTrialConvertedAt),
    notExists(db.select({ id: events.userId }).from(events).where(and(
      eq(events.userId, users.id), eq(events.kind, "pro_trial_expired"), isNotNull(events.notifiedAt),
    ))),
  ));
  let sent = 0;
  for (const row of rows) {
    if (!row.end) continue;
    const days = Math.max(0, Math.ceil((+row.end - +now) / 86_400_000));
    const notice = notices[days as keyof typeof notices];
    if (!notice) continue;
    const [kind, key] = notice;
    const end = row.end;
    try {
      await db.insert(events).values({ userId: row.id, kind, occurredAt: days ? now : end }).onConflictDoNothing();
      await db.transaction(async (tx) => {
        // Claim just this milestone. A failed delivery rolls back the claim for retry.
        const [claimed] = await tx.update(events).set({ notifiedAt: now }).where(and(
          eq(events.userId, row.id), eq(events.kind, kind), isNull(events.notifiedAt),
        )).returning({ kind: events.kind });
        if (!claimed || !(await accountPlan(tx, row.id, now)).trial) return;
        const locale = localeFromLanguageTag(row.locale) ?? "vi";
        const messages = (await messagesByLocale[locale]()).default;
        const t = createTranslator({ locale, messages: messages.ProTrial as typeof import("../messages/vi.json").ProTrial });
        const date = end.toLocaleString(locale, { dateStyle: "medium", timeStyle: "long", timeZone: accountTimeZone(row.timezone) });
        const body = [t(key), ...(days ? [t("ends", { date }), t("policy")] : []), appOrigin() + "/dashboard"];
        if (!sender.sendProTrial) throw new Error("Trial email unavailable");
        await sender.sendProTrial(row.email, days ? t(key) : t("ended"), body.join("\n\n"), row.id + "-" + kind);
        sent++;
      });
    } catch {
      console.error("Trial notice pending retry", { kind });
    }
  }
  return sent;
}
