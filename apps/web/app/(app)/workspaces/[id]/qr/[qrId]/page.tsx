import { redirect } from "next/navigation";
import { getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import { workspaceAccountTier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { getQrDetail } from "@/lib/qr-detail";
import QrDetailView from "./detail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function QrDetailPage({
  params,
}: {
  params: Promise<{ id: string; qrId: string }>;
}) {
  const user = await requireUser();
  const { id, qrId } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) redirect("/workspaces");

  const data = await getQrDetail(id, qrId);
  const canWrite = role === "owner" || role === "admin" || role === "editor";
  const tier = await workspaceAccountTier(getDb(), id);

  return <QrDetailView data={data} workspaceId={id} canWrite={canWrite} tier={tier} />;
}
