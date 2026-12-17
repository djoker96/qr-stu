import { redirect } from "next/navigation";
import { checkPermission, getMembership } from "@qr/workspace";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/auth-guard.ts";
import { getDb } from "@qr/db";
import { loadBillingPanelData } from "@/lib/billing-panel-data";
import PageSkeleton from "@/components/page-skeleton";
import dynamicImport from "next/dynamic";

const BillingPanel = dynamicImport(() => import("./billing-panel.tsx"), {
  loading: () => <PageSkeleton stats={3} chart={false} rows={5} maxWidth={1100} />,
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function BillingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  const { id } = await params;
  const db = getDb();

  const role = await getMembership(db, id, user.id);
  if (!role || !checkPermission(role, "billing:read")) redirect("/workspaces");

  const billing = await loadBillingPanelData(id, locale);

  return (
    <div className="flex flex-col gap-5 p-6 max-w-275 w-full">
      <BillingPanel
        workspaceId={id}
        billingCountry={user.country}
        {...billing}
      />
    </div>
  );
}
