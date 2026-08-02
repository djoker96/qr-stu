import { getDb } from "@qr/db";
import { listForUser } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import WorkspaceList from "./list.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const workspaces = await listForUser(getDb(), user.id);
  const params = await searchParams;
  const resumeQr = params.resumeQr === "1";
  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5 p-6">
      <div>
        <h1 className="text-[23px] font-semibold tracking-tight">Workspace</h1>
        <p className="text-sm text-muted-foreground">Quản lý tổ chức / khách hàng của bạn.</p>
      </div>
      <WorkspaceList initial={workspaces} resumeQr={resumeQr} />
    </div>
  );
}
