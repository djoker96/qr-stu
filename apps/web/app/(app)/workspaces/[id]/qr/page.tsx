import { redirect } from "next/navigation";
import Link from "next/link";
import { Layers, Lock, Plus } from "lucide-react";
import { getDb } from "@qr/db";
import { getTranslations } from "next-intl/server";
import { checkPermission, getMembership } from "@qr/workspace";
import { listQr, listTags, listFolders, listCampaigns, toPublicQr } from "@qr/qr-core";
import { getLimits, hasFeature, workspaceAccountTier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { TrialFeatureButton } from "@/components/ProTrial";
import QrListClient, { CreateFolderButton } from "./list-client";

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
  const t = await getTranslations("App");
  const { id } = await params;
  const sp = await searchParams;

  const role = await getMembership(getDb(), id, user.id);
  if (!role || !checkPermission(role, "qr:read")) redirect("/workspaces");

  const canWrite = checkPermission(role, "qr:write");

  const search = typeof sp.search === "string" ? sp.search : undefined;
  const type = (typeof sp.type === "string" ? sp.type : undefined) as
    | "static" | "dynamic" | undefined;
  const status = (typeof sp.status === "string" ? sp.status : undefined) as
    | "active" | "paused" | "expired" | "draft" | "archived" | undefined;
  const campaignId = typeof sp.campaignId === "string" ? sp.campaignId : undefined;
  const folderId = typeof sp.folderId === "string" ? sp.folderId : undefined;
  const tag = typeof sp.tag === "string" ? sp.tag : undefined;
  const dateFrom = typeof sp.dateFrom === "string" ? sp.dateFrom : undefined;
  const dateTo = typeof sp.dateTo === "string" ? sp.dateTo : undefined;
  const scanFrom = dateFrom ? new Date(`${dateFrom}T00:00:00Z`) : undefined;
  const scanTo = dateTo ? new Date(`${dateTo}T00:00:00Z`) : undefined;
  if (scanTo && !Number.isNaN(scanTo.valueOf())) scanTo.setUTCDate(scanTo.getUTCDate() + 1);
  const sort = (typeof sp.sort === "string" ? sp.sort : "createdAt") as
    | "createdAt" | "name" | "expiresAt" | "scanCount";
  const order = (typeof sp.order === "string" ? sp.order : "desc") as "asc" | "desc";
  const page = parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1;

  const { items, total, pageSize } = await listQr(getDb(), id, {
    search, type, status, campaignId, folderId, sort, order, page, pageSize: 20, tag,
    dateFrom: scanFrom && !Number.isNaN(scanFrom.valueOf()) ? scanFrom : undefined,
    dateTo: scanTo && !Number.isNaN(scanTo.valueOf()) ? scanTo : undefined,
  });

  // A bulk operation can remove the final row from the last page.
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (page > lastPage || page < 1) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      if (typeof value === "string") query.set(key, value);
    }
    query.set("page", String(Math.min(lastPage, Math.max(1, page))));
    redirect(`/workspaces/${id}/qr?${query}`);
  }

  const [campaignsResult, tags, folders, tier] = await Promise.all([
    listCampaigns(getDb(), id, { limit: 100 }),
    listTags(getDb(), id),
    listFolders(getDb(), id),
    workspaceAccountTier(getDb(), id),
  ]);
  const { campaigns } = campaignsResult;
  const canBulk = hasFeature(getLimits(tier), "bulk_create");
  const canReadBilling = checkPermission(role, "billing:read");

  return (
    <div className="flex w-full max-w-275 flex-col gap-5 p-6 max-sm:gap-4 max-sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">{t("navQr")}</h1>
          <p className="text-sm text-muted-foreground">{t("qrManage")}</p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2 max-md:[&>a]:h-10 max-md:[&>button]:h-10">
            <CreateFolderButton workspaceId={id} />
            {canBulk ? (
              <Link href={`/workspaces/${id}/qr/bulk`} className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>
                <Layers className="size-4" /> {t("bulkCreate")}
              </Link>
            ) : canReadBilling ? (
              <TrialFeatureButton href={`/workspaces/${id}/qr/bulk`} fallback={
                <Link href={`/workspaces/${id}/billing`} title={t("upgradeToCreate")}
                  className={cn(buttonVariants({ size: "sm", variant: "outline" }), "opacity-60")}>
                  <Lock className="size-4" /> {t("bulkCreate")}
                </Link>
              }>
                <Layers className="size-4" /> {t("bulkCreate")}
              </TrialFeatureButton>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <Lock className="size-4" /> {t("bulkCreate")}
              </Button>
            )}
            <Link href={`/workspaces/${id}/qr/new`} className={cn(buttonVariants({ size: "sm" }))}>
              <Plus className="h-4 w-4" />
              {t("create")}
            </Link>
          </div>
        )}
      </div>

      <QrListClient
        workspaceId={id}
        redirectBaseUrl={process.env.REDIRECT_BASE_URL ?? "http://localhost:8787"}
        items={items.map(toPublicQr)}
        total={total}
        page={page}
        pageSize={pageSize}
        canWrite={canWrite}
        canExport={checkPermission(role, "analytics:read") && hasFeature(getLimits(tier), "report_export")}
        currentSearch={search ?? ""}
        currentType={type ?? ""}
        currentStatus={status ?? ""}
        currentCampaignId={campaignId ?? ""}
        currentFolderId={folderId ?? ""}
        currentTag={tag ?? ""}
        dateFrom={dateFrom ?? ""}
        dateTo={dateTo ?? ""}
        campaigns={campaigns}
        tags={tags}
        folders={folders}
        currentSort={sort}
        currentOrder={order}
      />
    </div>
  );
}
