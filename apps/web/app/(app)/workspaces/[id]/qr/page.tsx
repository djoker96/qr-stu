import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { listQr, listCampaigns, toPublicQr } from "@qr/qr-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import QrListClient from "./list-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function QrListPage({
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

  const canWrite = role === "owner" || role === "admin" || role === "editor";

  const search = typeof sp.search === "string" ? sp.search : undefined;
  const type = (typeof sp.type === "string" ? sp.type : undefined) as
    | "static" | "dynamic" | undefined;
  const status = (typeof sp.status === "string" ? sp.status : undefined) as
    | "active" | "paused" | "expired" | "draft" | "archived" | undefined;
  const campaignId = typeof sp.campaignId === "string" ? sp.campaignId : undefined;
  const sort = (typeof sp.sort === "string" ? sp.sort : "createdAt") as
    | "createdAt" | "name" | "expiresAt" | "scanCount";
  const order = (typeof sp.order === "string" ? sp.order : "desc") as "asc" | "desc";
  const page = parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1;

  const { items, total, pageSize } = await listQr(getDb(), id, {
    search, type, status, campaignId, sort, order, page, pageSize: 20,
  });

  const { campaigns } = await listCampaigns(getDb(), id, { limit: 100 });

  return (
    <div className="flex w-full max-w-275 flex-col gap-5 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">Mã QR</h1>
          <p className="text-sm text-muted-foreground">Tạo & quản lý mã QR của workspace.</p>
        </div>
        {canWrite && (
          <Link href={`/workspaces/${id}/qr/new`} className={cn(buttonVariants({ size: "sm" }))}>
            <Plus className="h-4 w-4" />
            Tạo QR
          </Link>
        )}
      </div>

      <QrListClient
        workspaceId={id}
        items={items.map(toPublicQr)}
        total={total}
        page={page}
        pageSize={pageSize}
        canWrite={canWrite}
        currentSearch={search ?? ""}
        currentType={type ?? ""}
        currentStatus={status ?? ""}
        currentCampaignId={campaignId ?? ""}
        campaigns={campaigns}
        currentSort={sort}
        currentOrder={order}
      />
    </div>
  );
}
