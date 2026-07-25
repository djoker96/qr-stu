"use client";

import { Fragment } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { QrCode, ChevronsUpDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { isNavItemActive, navGroups, type NavItem } from "@/lib/nav";

export interface PlanUsage {
  tier: string;
  qrUsed: number;
  qrLimit: number;
  scansUsed: number;
  scanLimit: number;
}

export interface SidebarProps {
  workspaces: { id: string; name: string; role: string; logoUrl: string | null }[];
  planByWs: Record<string, PlanUsage>;
  isAdmin: boolean;
}

const EMPTY_PLAN: PlanUsage = { tier: "free", qrUsed: 0, qrLimit: 0, scansUsed: 0, scanLimit: 0 };

// limit < 0 = không giới hạn → bar rỗng, hiện "∞".
function QuotaRow({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit < 0 ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  return (
    <>
      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="mono">
          {used.toLocaleString("vi-VN")} / {limit < 0 ? "∞" : limit.toLocaleString("vi-VN")}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </>
  );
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
  const plan = (ws ? props.planByWs[ws] : null) ?? EMPTY_PLAN;
  const groups = navGroups(ws, props.isAdmin);

  const planName = plan.tier.charAt(0).toUpperCase() + plan.tier.slice(1);

  const NavLink = ({ item }: { item: NavItem }) => {
    const active = isNavItemActive(path, item);
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={item.disabled ? "Tạo workspace trước để dùng mục này" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
          active && "bg-accent font-semibold text-accent-foreground",
          item.disabled && "opacity-45",
        )}
      >
        <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
        <span className="whitespace-nowrap">{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="sticky top-0 flex h-dvh flex-col gap-1.5 border-r border-sidebar-border bg-sidebar p-3 max-md:hidden">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pb-3.5 pt-2">
        <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
          <QrCode className="size-4.5" />
        </span>
        <b className="text-[15px] font-semibold tracking-tight">QRStudio</b>
      </Link>

      <Link
        href="/workspaces"
        className="mb-1.5 flex items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2 transition-colors hover:border-primary/40"
      >
        {activeWs?.logoUrl ? (
          <img
            src={activeWs.logoUrl}
            alt={`Logo workspace ${wsName}`}
            className="size-6.5 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span className="grid size-6.5 shrink-0 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
            {(wsName || "W").charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium leading-tight">{wsName || "Workspace"}</div>
          <div className="text-[11px] text-muted-foreground">Workspace · {role || "—"}</div>
        </div>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </Link>

      {groups.map((g) => (
        <Fragment key={g.title}>
          <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground">
            {g.title}
          </div>
          <nav aria-label={g.title} className="flex flex-col gap-0.5">
            {g.items.map((it) => (
              <NavLink key={it.label} item={it} />
            ))}
          </nav>
        </Fragment>
      ))}

      <div className="mt-auto rounded-lg border bg-card p-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3.5" />
          <span>Gói hiện tại</span>
        </div>
        <div className="my-1 text-[17px] font-semibold tracking-tight">{planName}</div>
        <QuotaRow label="Mã QR" used={plan.qrUsed} limit={plan.qrLimit} />
        <div className="mt-2.5">
          <QuotaRow label="Lượt quét / tháng" used={plan.scansUsed} limit={plan.scanLimit} />
        </div>
        <Link
          href={ws ? `/workspaces/${ws}/billing` : "/workspaces"}
          className={cn(buttonVariants({ size: "sm" }), "mt-3 w-full")}
        >
          Nâng cấp
        </Link>
      </div>
    </aside>
  );
}
