import Link from "next/link";
import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminAlerts } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export default async function AdminAlertsPage() {
  await requireAdmin();
  const alerts = await getAdminAlerts(getDb());
  return <div className="mx-auto max-w-6xl space-y-5 p-6">
    <h1 className="text-2xl font-semibold">Cảnh báo vận hành</h1>
    <p className="text-sm text-muted-foreground">Dữ liệu đang ghi nhận; các danh sách gói và thanh toán hiển thị tối đa 50 mục. Phiên thanh toán chờ cần đối chiếu với cổng trước khi xử lý.</p>
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Gói hết hạn trong 7 ngày ({alerts.expiring.length})</h2>
        {alerts.expiring.map((item) => <p key={item.workspaceId} className="mt-2 text-sm">{item.workspaceId.slice(0, 8)} · {item.tier} · {item.periodEnd?.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>)}</section>
      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Gói quá hạn ({alerts.overdue.length})</h2>
        {alerts.overdue.map((item) => <p key={item.workspaceId} className="mt-2 text-sm">{item.workspaceId.slice(0, 8)} · {item.status} · {item.periodEnd?.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) ?? "—"}</p>)}</section>
      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Thanh toán chờ quá 30 phút ({alerts.pending.length})</h2>
        {alerts.pending.map((item) => <p key={`${item.workspaceId}-${item.createdAt.toISOString()}`} className="mt-2 text-sm">{item.workspaceId.slice(0, 8)} · {item.gateway} · {item.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>)}</section>
      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Tài khoản dùng từ 80% hạn mức ({alerts.quota.length})</h2>
        {alerts.quota.map((item) => <p key={item.email} className="mt-2 text-sm">{item.email} · {item.tier} · QR {item.usage.qrTotal}/{item.limits.qrLimit < 0 ? "∞" : item.limits.qrLimit} · quét {item.usage.scans}/{item.limits.scanQuotaMonthly < 0 ? "∞" : item.limits.scanQuotaMonthly}</p>)}</section>
    </div>
    <Link href="/admin/moderation" className="text-sm text-primary underline">QR chờ kiểm duyệt: {alerts.pendingFlags}</Link>
  </div>;
}
