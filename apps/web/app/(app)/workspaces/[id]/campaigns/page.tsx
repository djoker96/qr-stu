import { Suspense } from "react";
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
  const locale = await getLocale();

  return (
      <div className="flex w-full max-w-275 flex-col gap-5 p-6">
      <div>
        <div className="mb-1 text-[13px] text-muted-foreground">{dashboardText(locale, "Chiến dịch")}</div>
        <h1 className="text-[23px] font-semibold tracking-tight">{dashboardText(locale, "Quản lý chiến dịch")}</h1>
      </div>
      <Suspense fallback={<div className="text-[13px] text-muted-foreground">{dashboardText(locale, "Đang tải...")}</div>}>
        <CampaignsClient workspaceId={id} />
      </Suspense>
    </div>
  );
}
