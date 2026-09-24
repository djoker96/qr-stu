import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard.ts";
import { listAdminSubscriptions } from "@/lib/admin-data.ts";
import AdminBillingClient from "./billing-client.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function AdminBillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Math.min(100000, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const tier = typeof sp.tier === "string" && ["free", "pro", "premium", "enterprise"].includes(sp.tier) ? sp.tier : "";
  const status = typeof sp.status === "string" && ["active", "trialing", "past_due", "grace", "cancelled", "expired"].includes(sp.status) ? sp.status : "";

  const { rows, total } = await listAdminSubscriptions(getDb(), { page, pageSize: PAGE_SIZE, tier, status });

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">Quản trị</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Đăng ký gói</h1>
      </div>
      <AdminBillingClient
        items={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        currentTier={tier}
        currentStatus={status}
      />
    </div>
  );
}
