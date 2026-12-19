"use client";

import { Fragment } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ChevronsUpDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { isNavItemActive, navGroups, type NavItem } from "@/lib/nav";
import { INTL_LOCALES, type Locale } from "@/i18n/config.ts";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import { TrialBadge, TrialInfo, TrialOffer, useTrialFeature } from "./ProTrial";
import ThemeToggle from "./ThemeToggle.tsx";
import LanguageSwitcher from "./LanguageSwitcher";

export interface PlanUsage {
  tier: string;
  trialActive?: boolean;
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
function QuotaRow({ label, used, limit, locale }: { label: string; used: number; limit: number; locale: string }) {
  const pct = limit < 0 ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  return (
    <>
      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="mono">
          {used.toLocaleString(locale)} / {limit < 0 ? "∞" : limit.toLocaleString(locale)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </>
  );
}

export default function AppSidebar(props: SidebarProps) {
  const t = useOptionalTranslations("App");
  const trial = useOptionalTranslations("ProTrial");
  const localeCode = useOptionalLocale();
  const locale = INTL_LOCALES[localeCode as Locale];
  const path = usePathname();
  const router = useRouter();
  const feature = useTrialFeature();
  const wsIdFromPath = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? null;
  const activeWs =
    (wsIdFromPath ? props.workspaces.find((w) => w.id === wsIdFromPath) : null) ??
    props.workspaces[0] ??
    null;
  const ws = activeWs?.id ?? null;
  const wsName = activeWs?.name ?? t("workspaceMissing");
  const role = activeWs?.role ?? "";
  const plan = (ws ? props.planByWs[ws] : null) ?? EMPTY_PLAN;
  const groups = navGroups(ws, props.isAdmin);

  const planName = plan.tier.charAt(0).toUpperCase() + plan.tier.slice(1);

  const NavLink = ({ item }: { item: NavItem }) => {
    const active = isNavItemActive(path, item);
    if (item.id === "bulk" && feature && !item.disabled) {
      return (
        <button type="button" onClick={() => feature.open(() => router.push(item.href))}
          className="flex min-h-9 items-center gap-2 rounded-md px-2.5 py-1 text-left text-[13.5px] font-medium text-muted-foreground hover:bg-foreground/4 hover:text-foreground">
          <item.icon className="size-4 shrink-0" />
          <span>{t(item.labelKey)}</span>
          <TrialBadge className="ml-auto shrink-0 max-w-24 text-[10px]" />
        </button>
      );
    }
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={item.disabled ? t("workspaceMissing") : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] font-medium text-muted-foreground transition-colors",
          active ? "bg-foreground/8 font-semibold text-accent-foreground" : "hover:bg-foreground/4 hover:text-accent-foreground",
          item.disabled && "opacity-45",
        )}
      >
        <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
        <span className="whitespace-nowrap">{t(item.labelKey)}</span>
      </Link>
    );
  };

  return (
    <aside className="sticky top-0 flex h-dvh flex-col gap-1.5 border-r border-sidebar-border bg-sidebar p-3 max-md:hidden">
      <div className="flex items-center justify-between px-2 pb-3.5 pt-2">
        <Link href="/dashboard">
          <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={120} height={25} className="h-5 w-auto dark:hidden" priority />
          <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR-Stu" width={120} height={25} className="hidden h-5 w-auto dark:block" priority />
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LanguageSwitcher compact />
        </div>
      </div>

      <Link
        href="/workspaces"
        className="mb-1.5 flex items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2 transition-colors hover:border-primary/40"
      >
        {activeWs?.logoUrl ? (
          <img
            src={activeWs.logoUrl}
            alt={`${t("workspace")} ${wsName}`}
            className="size-6.5 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span className="grid size-6.5 shrink-0 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
            {(wsName || "W").charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium leading-tight">{wsName || t("workspace")}</div>
          <div className="text-[11px] text-muted-foreground">{t("workspace")} · {role ? dashboardText(localeCode, role) : "—"}</div>
        </div>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </Link>

      {groups.map((g) => (
        <Fragment key={g.title}>
          <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground">
            {t(g.titleKey)}
          </div>
          <nav aria-label={t(g.titleKey)} className="flex flex-col gap-0.5">
            {g.items.map((it) => (
              <NavLink key={it.label} item={it} />
            ))}
          </nav>
        </Fragment>
      ))}

      <div className="mt-auto rounded-lg border bg-card p-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3.5" />
          <span>{t("currentPlan")}</span>
        </div>
        <div className="my-1 text-[17px] font-semibold tracking-tight">{plan.trialActive ? trial("label") : planName}</div>
        {plan.trialActive && <TrialInfo compact />}
        <QuotaRow label={t("navQr")} used={plan.qrUsed} limit={plan.qrLimit} locale={locale} />
        <div className="mt-2.5">
          <QuotaRow label={t("scans")} used={plan.scansUsed} limit={plan.scanLimit} locale={locale} />
        </div>
        <TrialOffer className="mt-3 w-full" fallback={
          <Link
            href={ws ? `/workspaces/${ws}/billing` : "/workspaces"}
            className={cn(buttonVariants({ size: "sm" }), "mt-3 w-full")}
          >
            {plan.trialActive ? trial("buy") : t("upgrade")}
          </Link>
        } />
      </div>
    </aside>
  );
}
