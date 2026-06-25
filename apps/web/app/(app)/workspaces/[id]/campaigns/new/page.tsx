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

  return <CreateCampaignForm workspaceId={id} />;
}
