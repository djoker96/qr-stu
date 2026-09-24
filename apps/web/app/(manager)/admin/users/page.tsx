import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard.ts";
import { listAdminUsers } from "@/lib/admin-data.ts";
import AdminUsersClient from "./users-client.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Math.min(100000, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const search = (typeof sp.search === "string" ? sp.search : "").slice(0, 200);
  const status = typeof sp.status === "string" && ["active", "suspended", "deleted"].includes(sp.status) ? sp.status : "";

  const { rows, total } = await listAdminUsers(getDb(), { page, pageSize: PAGE_SIZE, search, status });

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">Quản trị</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Tài khoản</h1>
      </div>
      <AdminUsersClient
        items={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        currentSearch={search}
        currentStatus={status}
      />
    </div>
  );
}
