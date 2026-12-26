import { redirect } from "next/navigation";
import { planForWorkspace } from "@/lib/plan-guard";
import { checkPermission, getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import { requireUser } from "@/lib/auth-guard.ts";
import CampaignDetailClient from "./detail-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string; campaignId: string }>;
}) {
  const user = await requireUser();
  const { id: wsId, campaignId } = await params;
  const role = await getMembership(getDb(), wsId, user.id);
  if (!role || !checkPermission(role, "qr:read")) redirect("/workspaces");

  const { limits } = await planForWorkspace(wsId);

  return (
    <CampaignDetailClient
      workspaceId={wsId}
      campaignId={campaignId}
      canWrite={checkPermission(role, "qr:write")}
      shortHistory={limits.analyticsPeriods !== "all"}
    />
  );
}
