import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { redirect } from "next/navigation";
import CampaignsClient from "./campaigns-client";

export const runtime = "nodejs";

export default async function CampaignsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
      <div className="flex w-full max-w-275 flex-col gap-5 p-6">
      <div>
        <div className="mb-1 text-[13px] text-muted-foreground">Chiến dịch</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Quản lý chiến dịch</h1>
      </div>
      <Suspense fallback={<div className="text-[13px] text-muted-foreground">Đang tải...</div>}>
        <CampaignsClient workspaceId={id} />
      </Suspense>
    </div>
  );
}