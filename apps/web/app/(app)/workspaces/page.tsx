import { getDb } from "@qr/db";
import { listForUser } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import WorkspaceList from "./list.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspacesPage() {
  const user = await requireUser();
  const workspaces = await listForUser(getDb(), user.id);
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-2xl font-bold">Workspace</h1>
      <WorkspaceList initial={workspaces} />
    </main>
  );
}
