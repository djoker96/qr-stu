import { redirect } from "next/navigation";
import { getMembership } from "@qr/workspace";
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
  if (!role) redirect("/workspaces");

  const canWrite = role === "owner" || role === "admin" || role === "editor";

  return (
    <CampaignDetailClient
      workspaceId={wsId}
      campaignId={campaignId}
      canWrite={canWrite}
    />
  );
}
