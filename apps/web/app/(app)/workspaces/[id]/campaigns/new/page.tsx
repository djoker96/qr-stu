import { getDb } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { redirect } from "next/navigation";
import { CreateCampaignForm } from "./create-campaign-form";

export const runtime = "nodejs";

export default async function NewCampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const role = await getMembership(getDb(), id, user.id);
  if (!role || !checkPermission(role, "qr:write")) redirect(`/workspaces/${id}/campaigns`);

  return <CreateCampaignForm workspaceId={id} />;
}
