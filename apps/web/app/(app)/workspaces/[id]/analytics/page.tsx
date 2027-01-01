import { redirect } from "next/navigation";
import { getDb } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import { getLimits, workspaceAccountTier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { getWorkspaceAnalytics } from "@/lib/analytics";
import PageSkeleton from "@/components/page-skeleton";
import dynamicImport from "next/dynamic";

const AnalyticsView = dynamicImport(() => import("./analytics-view"), {
  loading: () => <PageSkeleton stats={4} chart rows={6} />,
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;

  const role = await getMembership(getDb(), id, user.id);
  if (!role || !checkPermission(role, "analytics:read")) redirect("/workspaces");

  const qrFilter =
    typeof sp.qr === "string"
      ? sp.qr.split(",").filter(Boolean)
      : Array.isArray(sp.qr)
        ? sp.qr
        : undefined;

  const limits = getLimits(await workspaceAccountTier(getDb(), id));
  const advanced = limits.features.analytics_advanced;

  const snapshot = new Date();
  const data = await getWorkspaceAnalytics(id, qrFilter, snapshot);
  // Gói không có analytics nâng cao: không gửi dữ liệu địa lý / realtime xuống client.
  if (!advanced) {
    data.byCountry = [];
    data.byCity = [];
    data.recent = [];
  }

  return (
    <AnalyticsView
      workspaceId={id}
      data={data}
      snapshot={snapshot.getTime()}
      activeQrIds={qrFilter ?? []}
      advancedAnalytics={advanced}
      canExportReport={limits.features.report_export}
    />
  );
}
