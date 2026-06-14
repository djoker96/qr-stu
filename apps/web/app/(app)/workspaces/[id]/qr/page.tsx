import { redirect } from "next/navigation";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { listQr } from "@qr/qr-core";
import { requireUser } from "@/lib/auth-guard.ts";
import QrCreate from "./create.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function QrListPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) redirect("/workspaces");
  const { items } = await listQr(getDb(), id, { pageSize: 50 });
  const canWrite = role === "owner" || role === "admin" || role === "editor";

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-2xl font-bold">QR Codes</h1>
      {canWrite && <QrCreate workspaceId={id} />}
      <ul className="space-y-1 text-sm">
        {items.map((q) => (
          <li key={q.id} className="flex justify-between rounded border p-2">
            <span>
              {q.name} <span className="text-gray-400">· {q.type} · {q.status}</span>
            </span>
            {q.slug && <code className="text-xs text-gray-500">/{q.slug}</code>}
          </li>
        ))}
        {items.length === 0 && <li className="text-gray-500">Chưa có QR nào.</li>}
      </ul>
    </main>
  );
}
