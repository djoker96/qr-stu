import { redirect } from "next/navigation";
import Link from "next/link";
import {
  QrCode,
  ScanLine,
  Clock,
  Activity,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  AlertTriangle,
  Zap,
  Sparkles,
} from "lucide-react";
import { getDb } from "@qr/db";
import { getLocale, getTranslations } from "next-intl/server";
import { listForUser } from "@qr/workspace";
import { accountTier, getLimits } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { getDashboardData } from "@/lib/dashboard.ts";
import { isReportPeriod, periodToDates, type ReportPeriod } from "@/lib/report-export";
import AreaChart from "@/components/AreaChart.tsx";
import DashboardHeader from "@/components/DashboardHeader.tsx";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fmt(n: number, locale = "vi-VN"): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString(locale);
}
function pct(cur: number, prev: number): number {
  if (prev <= 0) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

function Trend({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-px text-xs font-semibold",
        up ? "bg-success/15 text-success" : "bg-destructive/12 text-destructive",
      )}
    >
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? "+" : ""}
      {value}
      {suffix}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  children,
}: {
  label: string;
  value: string;
  icon: typeof QrCode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2 p-[18px]">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
          <span className="grid size-8 place-items-center rounded-lg bg-secondary text-muted-foreground">
            <Icon className="size-4" />
          </span>
        </div>
        <div className="mono text-[28px] font-semibold leading-none tracking-tight">{value}</div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  );
}

function getGreeting(t: (key: string) => string): string {
  const hour = new Date().getHours();
  if (hour < 12) return t("greetingMorning");
  if (hour < 18) return t("greetingAfternoon");
  return t("greetingEvening");
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations("App");
  const sp = await searchParams;
  const db = getDb();
  const workspaces = await listForUser(db, user.id);
  const active = workspaces[0];
  if (!active) redirect("/workspaces");

  const tier = await accountTier(db, user.id);
  const limits = getLimits(tier);
  const allowedPeriods = limits.analyticsPeriods;
  const defaultPeriod: ReportPeriod = allowedPeriods === "all" ? "30" : (allowedPeriods[0] ?? "7");
  let period: ReportPeriod = isReportPeriod(sp.period) ? sp.period : defaultPeriod;
  let from = typeof sp.from === "string" ? sp.from : undefined;
  let to = typeof sp.to === "string" ? sp.to : undefined;
  // Gói không cho phép khoảng ngày này → ép về khoảng mặc định của gói.
  if (allowedPeriods !== "all" && !allowedPeriods.includes(period)) {
    period = defaultPeriod;
    from = undefined;
    to = undefined;
  }
  try {
    periodToDates(period, new Date(), from, to);
  } catch {
    period = defaultPeriod;
    from = undefined;
    to = undefined;
  }
  const d = await getDashboardData(active.id, tier, { period, from, to });
  const greeting: string = getGreeting(t);
  const userName = user.name || user.email.split("@")[0] || "User";

  const scanTrend = d.scansPreviousRange === null ? null : pct(d.scansInRange, d.scansPreviousRange);
  const todayTrend = pct(d.scansToday, d.scansYesterday);
  const qrPct = d.quota.qrLimit < 0 ? 0 : Math.min(100, Math.round((d.quota.qrUsed / Math.max(1, d.quota.qrLimit)) * 100));
  const scanPct = d.quota.scanQuota < 0 ? 0 : Math.min(100, Math.round((d.quota.scansThisMonth / Math.max(1, d.quota.scanQuota)) * 100));
  const rangeLabel = period === "1"
    ? t("periodYesterday")
    : period === "7"
      ? t("period7")
      : period === "30"
        ? t("period30")
        : period === "all"
          ? t("periodAll")
          : t("periodCustom", { from: from ?? "—", to: to ?? "—" });

  const alerts: { kind: "warn" | "danger" | "primary"; text: string; tt: string }[] = [];
  if (scanPct >= 80) alerts.push({ kind: "warn", text: t("quotaWarning", { percent: scanPct }), tt: t("considerUpgrade") });
  if (qrPct >= 80) alerts.push({ kind: "primary", text: t("qrQuotaWarning", { used: d.quota.qrUsed, limit: d.quota.qrLimit }), tt: t("upgradeToCreate") });
  if (d.pausedQr > 0) alerts.push({ kind: "warn", text: t("pausedQrWarning", { count: d.pausedQr }), tt: t("checkAndReactivate") });
  if (d.totalQr === 0) alerts.push({ kind: "primary", text: t("emptyQrWarning"), tt: t("startNow") });
  if (alerts.length === 0) alerts.push({ kind: "primary", text: t("allGood"), tt: t("noWarnings") });

  const statusBadge = (s: string) =>
    s === "active"
      ? "border-success/40 bg-success/10 text-success"
      : s === "paused" || s === "expired"
        ? "border-destructive/40 bg-destructive/8 text-destructive"
        : "bg-secondary text-secondary-foreground border-transparent";

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <DashboardHeader
        greeting={greeting}
        userName={userName}
        workspaceId={active.id}
        period={period}
        from={from}
        to={to}
        allowedPeriods={allowedPeriods}
        canExportReport={limits.features.report_export}
      />

      {/* stats */}
      <div className="grid grid-cols-4 gap-4 max-[1080px]:grid-cols-2">
        <StatCard label={t("dashboardQrTotal")} value={fmt(d.totalQr, locale)} icon={QrCode}>
          <Trend value={d.newThisMonth} suffix="" />
          <span>{t("thisMonth")}</span>
        </StatCard>
        <StatCard label={t("dashboardScansTotal")} value={fmt(d.scansInRange, locale)} icon={ScanLine}>
          {scanTrend === null ? <span>{rangeLabel}</span> : <><Trend value={scanTrend} /><span>{t("vsPrevious")}</span></>}
        </StatCard>
        <StatCard label={t("dashboardScansToday")} value={fmt(d.scansToday, locale)} icon={Clock}>
          <Trend value={todayTrend} />
          <span>{t("vsYesterday")}</span>
        </StatCard>
        <StatCard label={t("dashboardQrRunning")} value={fmt(d.activeQr, locale)} icon={Activity}>
          <span>{d.pausedQr} {t("paused")}</span>
        </StatCard>
      </div>

      {/* chart + quota */}
      <div className="grid grid-cols-[1.8fr_1fr] gap-4 max-[1080px]:grid-cols-1">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("scansOverTime")}</CardTitle>
            <p className="text-[12.5px] text-muted-foreground">{t("dashboardScansTotal")} · {rangeLabel}</p>
          </CardHeader>
          <CardContent className="px-[18px] pb-[18px] pt-2">
            <AreaChart data={d.daily} locale={locale} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("quota")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-[18px] pb-[18px]">
            <div>
              <div className="mb-1.5 flex justify-between text-[12.5px]">
                <span>{t("navQr")}</span>
                <span className="mono text-muted-foreground">{fmt(d.quota.qrUsed, locale)} / {d.quota.qrLimit < 0 ? "∞" : fmt(d.quota.qrLimit, locale)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${qrPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-[12.5px]">
                <span>{t("scans")}</span>
                <span className="mono text-muted-foreground">{fmt(d.quota.scansThisMonth, locale)} / {d.quota.scanQuota < 0 ? "∞" : fmt(d.quota.scanQuota, locale)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${scanPct}%` }} />
              </div>
            </div>
            <Link href={`/workspaces/${active.id}/billing`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              <Sparkles />
              <span>{t("upgradePlan")}</span>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* top qr + attention */}
      <div className="grid grid-cols-[1.8fr_1fr] gap-4 max-[1080px]:grid-cols-1">
        <Card>
          <CardHeader className="flex-row items-center">
            <CardTitle className="text-sm">{t("topQr")} · {rangeLabel}</CardTitle>
            <Link href={`/workspaces/${active.id}/qr`} className="ml-auto flex items-center gap-1 text-[12.5px] font-semibold text-primary">
              <span>{t("viewAll")}</span> <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">QR</TableHead>
                  <TableHead>{t("type")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead className="pr-[18px] text-right">{t("scans")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.topQr.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="pl-[18px]">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-[34px] shrink-0 place-items-center rounded-md border bg-card">
                          <QrCode className="size-4" />
                        </span>
                        <div>
                          <div className="font-medium leading-tight">{q.name}</div>
                          <div className="mono text-[11px] leading-tight text-muted-foreground">{q.id.slice(0, 8)}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{q.type}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-medium", statusBadge(q.status))}>
                        {q.status === "active" ? t("active") : q.status === "paused" ? t("paused") : t("statusUnknown")}
                      </Badge>
                    </TableCell>
                    <TableCell className="mono pr-[18px] text-right">{fmt(q.scans, locale)}</TableCell>
                  </TableRow>
                ))}
                {d.topQr.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
                          <QrCode className="size-5" />
                        </span>
                        <p className="mt-0.5 text-[15px] font-medium">{t("noQr")}</p>
                        <p className="measure text-[13px] leading-relaxed text-muted-foreground">
                          {t("noQrBody")}
                        </p>
                        <Link
                          href={`/workspaces/${active.id}/qr/new`}
                          className={cn(buttonVariants({ size: "sm" }), "mt-2")}
                        >
                          {t("firstQr")}
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center">
            <CardTitle className="text-sm">{t("attention")}</CardTitle>
            <Badge variant="secondary" className="ml-auto">{alerts.length}</Badge>
          </CardHeader>
          <CardContent className="flex flex-col px-0 pb-0">
            {alerts.map((a, i) => (
              <div key={i} className="flex items-start gap-3 border-b px-[18px] py-3 last:border-b-0">
                <span
                  className={cn(
                    "grid size-[30px] shrink-0 place-items-center rounded-lg",
                    a.kind === "danger" && "bg-destructive/12 text-destructive",
                    a.kind === "warn" && "bg-warning/15 text-warning",
                    a.kind === "primary" && "bg-primary/18 text-primary",
                  )}
                >
                  {a.kind === "danger" ? <AlertTriangle className="size-[15px]" /> : a.kind === "warn" ? <Zap className="size-[15px]" /> : <Sparkles className="size-[15px]" />}
                </span>
                <div>
                  <div className="text-[13px] leading-snug">{a.text}</div>
                  <div className="mt-0.5 text-[11.5px] text-muted-foreground">{a.tt}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
