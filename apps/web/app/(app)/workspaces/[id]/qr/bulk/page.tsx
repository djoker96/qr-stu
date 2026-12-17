import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { getDb } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";
import { listFolders, getQrQuota } from "@qr/qr-core";
import { getLimits, hasFeature, workspaceAccountTier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import PageSkeleton from "@/components/page-skeleton";

export const runtime = "nodejs";

const BulkCreateClient = dynamic(() => import("./bulk-client"), {
  loading: () => <PageSkeleton stats={0} chart={false} rows={6} />,
});

export default async function BulkCreatePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const role = await getMembership(getDb(), id, user.id);
  const canWrite = role === "owner" || role === "admin" || role === "editor";
  if (!canWrite) redirect(`/workspaces/${id}/qr`);

  // Tạo hàng loạt chỉ có từ gói Pro — chặn cả trang, không chỉ nút.
  const limits = getLimits(await workspaceAccountTier(getDb(), id));
  if (!hasFeature(limits, "bulk_create")) {
    redirect(checkPermission(role, "billing:read") ? `/workspaces/${id}/billing` : `/workspaces/${id}/qr`);
  }

  const [folders, quota] = await Promise.all([
    listFolders(getDb(), id),
    getQrQuota(getDb(), id),
  ]);

  return (
    <BulkCreateClient
      workspaceId={id}
      folders={folders.map((f) => ({ id: f.id, name: f.name }))}
      quota={quota}
    />
  );
}
