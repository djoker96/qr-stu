import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard.ts";
import { listAdminWorkspaces } from "@/lib/admin-data.ts";
import AdminWorkspacesClient from "./workspaces-client.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function AdminWorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));
  const search = sp.search ?? "";

  const { rows, total } = await listAdminWorkspaces(getDb(), { page, pageSize: PAGE_SIZE, search });

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">Admin</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Workspaces</h1>
      </div>
      <AdminWorkspacesClient items={rows} total={total} page={page} pageSize={PAGE_SIZE} currentSearch={search} />
    </div>
  );
}
