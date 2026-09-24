import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminUserDetails } from "@/lib/admin-data";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminUserDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const details = await getAdminUserDetails(getDb(), id);
  if (!details) notFound();
  const { user, workspaces, memberships, effectiveTier } = details;
  return <div className="mx-auto max-w-5xl space-y-5 p-6">
    <Link href="/admin/users" className="text-sm text-primary underline">← Tài khoản</Link>
    <h1 className="text-2xl font-semibold">{user.email}</h1>
    <div className="grid gap-3 rounded-xl border bg-card p-5 text-sm sm:grid-cols-2">
      <p>Tên: {user.name ?? "—"}</p><p>Trạng thái: {user.status}</p>
      <p>Điện thoại: {user.phone ?? "—"}</p><p>Công ty: {user.company ?? "—"}</p>
      <p>Quốc gia: {user.country ?? "—"}</p><p>Xác minh email: {user.emailVerifiedAt ? "Đã xác minh" : "Chưa xác minh"}</p>
      <p>2FA: {user.twoFactorEnabled ? "Đã bật" : "Chưa bật"}</p><p>Gói thực tế: {effectiveTier}</p>
      <p>Ngày tạo: {user.createdAt.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
    </div>
    <h2 className="text-lg font-semibold">Workspace tham gia</h2>
    <div className="rounded-xl border bg-card p-5 text-sm">
      {memberships.length ? memberships.map((ws) => <p key={ws.id}>{ws.name} · {ws.role}</p>) : "Chưa tham gia workspace."}
    </div>
    <h2 className="text-lg font-semibold">Workspace sở hữu</h2>
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-left text-sm"><thead><tr className="border-b">
        <th className="p-3">Workspace</th><th className="p-3">Gói đăng ký</th><th className="p-3">Trạng thái</th><th className="p-3">Hạn dùng</th>
      </tr></thead><tbody>{workspaces.map((ws) => <tr key={ws.id} className="border-b last:border-0">
        <td className="p-3">{ws.name}</td><td className="p-3">{ws.planTier ?? "free"}</td>
        <td className="p-3">{ws.planStatus ?? "—"}</td><td className="p-3">{ws.periodEnd?.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) ?? "—"}</td>
      </tr>)}</tbody></table>
      {workspaces.length === 0 && <p className="p-5 text-sm text-muted-foreground">Chưa có workspace.</p>}
    </div>
  </div>;
}
