import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import { listUserSessions } from "@qr/auth";
import { requireUser } from "@/lib/auth-guard.ts";
import { isLocale, type Locale } from "@/i18n/config.ts";
import { getLocale, getTranslations } from "next-intl/server";
import { TIMEZONE_OPTIONS, isSupportedTimezone } from "@/lib/timezones.ts";
import SettingsPanel from "./settings-panel.tsx";
import { loadBillingPanelData } from "@/lib/billing-panel-data";
import { billingCountryOptions } from "@/lib/billing-country";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const t = await getTranslations("App");
  const locale = await getLocale();
  const { id } = await params;
  const query = await searchParams;
  const db = getDb();

  const role = await getMembership(db, id, user.id);
  if (!role) redirect("/workspaces");
  const canReadBilling = checkPermission(role, "billing:read");

  const [ws] = await db
    .select({
      id: schema.workspaces.id,
      name: schema.workspaces.name,
      logoUrl: schema.workspaces.logoUrl,
      ownerId: schema.workspaces.ownerId,
    })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, id))
    .limit(1);

  if (!ws) redirect("/workspaces");

  const [sessions, billingData] = await Promise.all([
    listUserSessions(db, user.id, user.sessionId),
    canReadBilling ? loadBillingPanelData(id, locale) : Promise.resolve(null),
  ]);

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-5 p-6">
      <div>
        <div className="mb-1 text-[13px] text-muted-foreground">{t("navSettings")} · {ws.name}</div>
        <h1 className="text-[23px] font-semibold tracking-tight leading-none">{t("navSettings")}</h1>
      </div>

      <SettingsPanel
        workspaceId={id}
        workspaceName={ws.name}
        workspaceLogoUrl={ws.logoUrl}
        isOwner={ws.ownerId === user.id}
        sessions={sessions.map((s) => ({
          id: s.id,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          current: s.current,
        }))}
        initialLocale={(isLocale(user.locale) ? user.locale : "vi") as Locale}
        initialTimezone={user.timezone && isSupportedTimezone(user.timezone) ? user.timezone : "Asia/Ho_Chi_Minh"}
        timezoneOptions={TIMEZONE_OPTIONS}
        initialTab={query.tab === "billing" && canReadBilling ? "billing" : "workspace"}
        billing={billingData ? {
          workspaceId: id,
          billingCountry: user.country,
          countryOptions: billingCountryOptions(locale),
          ...billingData,
        } : null}
      />
    </div>
  );
}
