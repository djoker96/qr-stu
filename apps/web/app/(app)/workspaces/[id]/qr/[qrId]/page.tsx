import { redirect } from "next/navigation";
import { getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import { getLimits, workspaceAccountTier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { getQrDetail } from "@/lib/qr-detail";
import QrDetailView from "./detail";
import { accountTimeZone, analyticsRange } from "@/lib/qr-detail-analytics";
import { isReportPeriod, type ReportPeriod } from "@/lib/report-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function QrDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; qrId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id, qrId } = await params;
  const sp = await searchParams;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) redirect("/workspaces");

  const canWrite = role === "owner" || role === "admin" || role === "editor";
  const tier = await workspaceAccountTier(getDb(), id);
  const limits = getLimits(tier);
  const defaultPeriod: ReportPeriod = limits.analyticsPeriods === "all" ? "30" : "7";
  let period = isReportPeriod(sp.period) ? sp.period : defaultPeriod;
  let from = typeof sp.from === "string" ? sp.from : undefined;
  let to = typeof sp.to === "string" ? sp.to : undefined;
  if (limits.analyticsPeriods !== "all" && !limits.analyticsPeriods.includes(period)) {
    period = defaultPeriod;
    from = undefined;
    to = undefined;
  }
  const timeZone = accountTimeZone(user.timezone);
  try { analyticsRange(period, new Date(), timeZone, from, to); }
  catch { period = defaultPeriod; from = undefined; to = undefined; }
  const data = await getQrDetail(id, qrId, {
    period, from, to, timeZone,
    advancedAnalytics: limits.features.analytics_advanced,
  });

  return (
    <QrDetailView
      data={data}
      workspaceId={id}
      canWrite={canWrite}
      tier={tier}
      allowedPeriods={limits.analyticsPeriods}
      advancedAnalytics={limits.features.analytics_advanced}
      from={from}
      to={to}
    />
  );
}
