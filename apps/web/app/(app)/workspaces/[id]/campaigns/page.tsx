import { getDb } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import CampaignsClient from "./campaigns-client";
import { dashboardText } from "@/lib/dashboard-copy";

export const runtime = "nodejs";

export default async function CampaignsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const role = await getMembership(getDb(), id, user.id);
  if (!role || !checkPermission(role, "qr:read")) redirect("/workspaces");
  const locale = await getLocale();

  return (
    <div className="flex w-full max-w-275 flex-col gap-5 p-6 max-sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[23px] font-semibold tracking-tight">{dashboardText(locale, "Quản lý chiến dịch")}</h1>
        {checkPermission(role, "qr:write") && (
          <Link href={`/workspaces/${id}/campaigns/new`} className={buttonVariants({className: "max-md:h-11"})}>
            <Plus />{dashboardText(locale, "Tạo chiến dịch")}
          </Link>
        )}
      </div>
      <CampaignsClient workspaceId={id} />
    </div>
  );
}
