"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  QrCode,
  LayoutGrid,
  Flag,
  Layers,
  BarChart3,
  Users,
  CreditCard,
  Settings,
  ChevronsUpDown,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export interface SidebarProps {
  workspaces: { id: string; name: string; role: string; logoUrl: string | null }[];
  planByWs: Record<string, { tier: string; qrUsed: number; qrLimit: number }>;
  isAdmin: boolean;
}

export default function AppSidebar(props: SidebarProps) {
  const path = usePathname();
  const wsIdFromPath = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? null;
  const activeWs =
    (wsIdFromPath ? props.workspaces.find((w) => w.id === wsIdFromPath) : null) ??
    props.workspaces[0] ??
    null;
  const ws = activeWs?.id ?? null;
  const wsName = activeWs?.name ?? "Chưa có workspace";
  const role = activeWs?.role ?? "";
  const plan = (ws ? props.planByWs[ws] : null) ?? { tier: "free", qrUsed: 0, qrLimit: 0 };
  const planTier = plan.tier;
  const qrUsed = plan.qrUsed;
  const qrLimit = plan.qrLimit;
  const items = [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutGrid },
    { href: ws ? `/workspaces/${ws}/qr` : "/workspaces", label: "Mã QR", icon: QrCode },
    { href: ws ? `/workspaces/${ws}/campaigns` : "#", label: "Chiến dịch", icon: Flag },
    { href: ws ? `/workspaces/${ws}/qr/bulk` : "#", label: "Tạo hàng loạt", icon: Layers },
    { href: ws ? `/workspaces/${ws}/analytics` : "#", label: "Phân tích", icon: BarChart3 },
  ];
  const account = [
    { href: ws ? `/workspaces/${ws}` : "/workspaces", label: "Nhóm", icon: Users },
    { href: ws ? `/workspaces/${ws}/billing` : "#", label: "Thanh toán", icon: CreditCard },
    { href: ws ? `/workspaces/${ws}/settings` : "/settings", label: "Cài đặt", icon: Settings },
  ];

  const isActive = (href: string, label?: string) => {
    if (href === "#") return false;
    if (path === href || path === href + "/") return true;
    // "Nhóm" chỉ active khi ở đúng trang workspace home, không match sub-page
    if (label === "Nhóm") return false;
    return path.startsWith(href + "/");
  };
  const pct = qrLimit < 0 ? 0 : Math.min(100, Math.round((qrUsed / Math.max(1, qrLimit)) * 100));
  const planName = planTier.charAt(0).toUpperCase() + planTier.slice(1);

  const NavLink = ({ href, label, Icon }: { href: string; label: string; Icon: typeof QrCode }) => (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
        isActive(href, label) && "bg-accent font-semibold text-accent-foreground",
      )}
    >
      <Icon className={cn("size-4 shrink-0", isActive(href, label) && "text-primary")} />
      <span className="whitespace-nowrap">{label}</span>
    </Link>
  );

  return (
    <aside className="sticky top-0 flex h-screen flex-col gap-1.5 border-r border-sidebar-border bg-sidebar p-3 max-md:hidden">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pb-3.5 pt-2">
        <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
          <QrCode className="size-4.5" />
        </span>
        <b className="text-[15px] font-semibold tracking-tight">QRStudio</b>
      </Link>

      <Link
        href="/workspaces"
        className="mb-1.5 flex items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2"
      >
        {activeWs?.logoUrl ? (
          <img
            src={activeWs.logoUrl}
            alt=""
            className="size-6.5 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span className="grid size-6.5 shrink-0 place-items-center rounded-md bg-linear-to-br from-primary to-lime-400 text-xs font-semibold text-primary-foreground">
            {(wsName || "W").charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium leading-tight">{wsName || "Workspace"}</div>
          <div className="text-[11px] text-muted-foreground">Workspace · {role || "—"}</div>
        </div>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </Link>

      <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground">Làm việc</div>
      <nav className="flex flex-col gap-0.5">
        {items.map((it) => (
          <NavLink key={it.label} href={it.href} label={it.label} Icon={it.icon} />
        ))}
      </nav>

      <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground">Tài khoản</div>
      <nav className="flex flex-col gap-0.5">
        {account.map((it) => (
          <NavLink key={it.label} href={it.href} label={it.label} Icon={it.icon} />
        ))}
      </nav>

      {props.isAdmin && (
        <>
          <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground">System</div>
          <nav className="flex flex-col gap-0.5">
            <NavLink href="/admin" label="Admin Panel" Icon={ShieldAlert} />
          </nav>
        </>
      )}

      <div className="mt-auto rounded-lg border bg-card p-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3.5" />
          <span>Gói hiện tại</span>
        </div>
        <div className="my-1 text-[17px] font-semibold tracking-tight">{planName}</div>
        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>Dynamic QR</span>
          <span className="mono">{qrUsed} / {qrLimit < 0 ? "∞" : qrLimit}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <Link
          href={ws ? `/workspaces/${ws}/billing` : "#"}
          className={cn(buttonVariants({ size: "sm" }), "mt-3 w-full")}
        >
          Nâng cấp
        </Link>
      </div>
    </aside>
  );
}
