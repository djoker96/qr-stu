import Link from "next/link";
import { requireAdmin } from "@/lib/admin-guard";
import { ManagerLogout } from "./manager-logout";

export const metadata = { robots: { index: false, follow: false }, title: "QR STUDIO Manager" };
export const dynamic = "force-dynamic";

const links = [
  ["/", "Tổng quan"], ["/admin/users", "Tài khoản"], ["/admin/workspaces", "Workspace"],
  ["/admin/billing", "Đăng ký gói"], ["/admin/revenue", "Doanh thu"],
  ["/admin/alerts", "Cảnh báo"], ["/admin/coupons", "Coupon"],
  ["/admin/ai", "Cấu hình AI"],
  ["/admin/moderation", "Kiểm duyệt"], ["/admin/sla", "Sự cố"], ["/admin/audit", "Nhật ký"],
] as const;

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const managerConfigured = Boolean(process.env.PUBLIC_MANAGER_URL);
  return <div className="min-h-dvh md:grid md:grid-cols-[230px_1fr]">
    <aside className="border-b border-border bg-card p-5 md:border-b-0 md:border-r">
      <div className="mb-5 text-lg font-semibold">QR STUDIO Manager</div>
      <nav aria-label="Quản trị" className="flex flex-wrap gap-1 md:flex-col">
        {links.map(([href, label]) => <Link key={href} href={href === "/" && !managerConfigured ? "/admin" : href}
          className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">{label}</Link>)}
      </nav>
      <div className="mt-6 border-t pt-4 text-xs text-muted-foreground">{admin.email}</div>
      <ManagerLogout loginHref={managerConfigured ? "/login" : "/manager-login"} />
    </aside>
    <main id="content" className="min-w-0">{children}</main>
  </div>;
}
