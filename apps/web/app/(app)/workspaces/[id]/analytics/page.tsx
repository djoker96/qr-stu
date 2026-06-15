import { redirect } from "next/navigation";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import { getWorkspaceAnalytics } from "@/lib/analytics";
import AnalyticsView from "./analytics-view";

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
  if (!role) redirect("/workspaces");

  const qrFilter =
    typeof sp.qr === "string"
      ? sp.qr.split(",").filter(Boolean)
      : Array.isArray(sp.qr)
        ? sp.qr
        : undefined;

  const data = await getWorkspaceAnalytics(id, qrFilter);

  return (
    <AnalyticsView
      workspaceId={id}
      data={data}
      activeQrIds={qrFilter ?? []}
    />
  );
}
