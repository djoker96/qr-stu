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

function fmt(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString("vi-VN");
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

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Chào buổi sáng";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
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
  const greeting: string = getGreeting();
  const userName = user.name || user.email.split("@")[0] || "User";

  const scanTrend = d.scansPreviousRange === null ? null : pct(d.scansInRange, d.scansPreviousRange);
  const todayTrend = pct(d.scansToday, d.scansYesterday);
  const dynPct = d.quota.dynamicLimit < 0 ? 0 : Math.min(100, Math.round((d.quota.dynamicUsed / Math.max(1, d.quota.dynamicLimit)) * 100));
  const scanPct = d.quota.scanQuota < 0 ? 0 : Math.min(100, Math.round((d.quota.scansThisMonth / Math.max(1, d.quota.scanQuota)) * 100));
  const rangeLabel = period === "1"
    ? "hôm qua"
    : period === "7"
      ? "7 ngày qua"
      : period === "30"
        ? "30 ngày qua"
        : period === "all"
          ? "toàn bộ thời gian"
          : `${from} đến ${to}`;

  const alerts: { kind: "warn" | "danger" | "primary"; text: string; tt: string }[] = [];
  if (scanPct >= 80) alerts.push({ kind: "warn", text: `Đã dùng ${scanPct}% hạn mức quét tháng này`, tt: "Cân nhắc nâng gói" });
  if (dynPct >= 80) alerts.push({ kind: "primary", text: `Dynamic QR sắp đầy (${d.quota.dynamicUsed}/${d.quota.dynamicLimit})`, tt: "Nâng gói để tạo thêm" });
  if (d.pausedQr > 0) alerts.push({ kind: "warn", text: `${d.pausedQr} QR đang tạm dừng`, tt: "Kiểm tra & kích hoạt lại" });
  if (d.totalQr === 0) alerts.push({ kind: "primary", text: "Chưa có QR nào — tạo QR đầu tiên", tt: "Bắt đầu ngay" });
  if (alerts.length === 0) alerts.push({ kind: "primary", text: "Mọi thứ đang chạy tốt 🎉", tt: "Không có cảnh báo" });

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
        <StatCard label="Tổng QR" value={fmt(d.totalQr)} icon={QrCode}>
          <Trend value={d.newThisMonth} suffix="" />
          <span>tháng này</span>
        </StatCard>
        <StatCard label="Tổng lượt quét" value={fmt(d.scansInRange)} icon={ScanLine}>
          {scanTrend === null ? <span>{rangeLabel}</span> : <><Trend value={scanTrend} /><span>so với kỳ trước</span></>}
        </StatCard>
        <StatCard label="Quét hôm nay" value={fmt(d.scansToday)} icon={Clock}>
          <Trend value={todayTrend} />
          <span>so với hôm qua</span>
        </StatCard>
        <StatCard label="QR đang chạy" value={fmt(d.activeQr)} icon={Activity}>
          <span>{d.pausedQr} tạm dừng</span>
        </StatCard>
      </div>

      {/* chart + quota */}
      <div className="grid grid-cols-[1.8fr_1fr] gap-4 max-[1080px]:grid-cols-1">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Lượt quét theo thời gian</CardTitle>
            <p className="text-[12.5px] text-muted-foreground">Tổng lượt quét trên tất cả QR · {rangeLabel}</p>
          </CardHeader>
          <CardContent className="px-[18px] pb-[18px] pt-2">
            <AreaChart data={d.daily} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Hạn mức (quota)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-[18px] pb-[18px]">
            <div>
              <div className="mb-1.5 flex justify-between text-[12.5px]">
                <span>Dynamic QR</span>
                <span className="mono text-muted-foreground">{d.quota.dynamicUsed} / {d.quota.dynamicLimit < 0 ? "∞" : d.quota.dynamicLimit}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${dynPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-[12.5px]">
                <span>Lượt quét / tháng</span>
                <span className="mono text-muted-foreground">{fmt(d.quota.scansThisMonth)} / {d.quota.scanQuota < 0 ? "∞" : fmt(d.quota.scanQuota)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${scanPct}%` }} />
              </div>
            </div>
            <Link href={`/workspaces/${active.id}/billing`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              <Sparkles />
              <span>Nâng cấp gói</span>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* top qr + attention */}
      <div className="grid grid-cols-[1.8fr_1fr] gap-4 max-[1080px]:grid-cols-1">
        <Card>
          <CardHeader className="flex-row items-center">
            <CardTitle className="text-sm">Top QR theo lượt quét · {rangeLabel}</CardTitle>
            <Link href={`/workspaces/${active.id}/qr`} className="ml-auto flex items-center gap-1 text-[12.5px] font-semibold text-primary">
              <span>Xem tất cả</span> <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">QR</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="pr-[18px] text-right">Lượt quét</TableHead>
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
                        {q.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="mono pr-[18px] text-right">{fmt(q.scans)}</TableCell>
                  </TableRow>
                ))}
                {d.topQr.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
                          <QrCode className="size-5" />
                        </span>
                        <p className="mt-0.5 text-[15px] font-medium">Chưa có mã QR nào</p>
                        <p className="measure text-[13px] leading-relaxed text-muted-foreground">
                          Tạo mã đầu tiên, dán vào tờ rơi hoặc bao bì, rồi quay lại đây xem lượt quét
                          đổ về theo thời gian thực.
                        </p>
                        <Link
                          href={`/workspaces/${active.id}/qr/new`}
                          className={cn(buttonVariants({ size: "sm" }), "mt-2")}
                        >
                          Tạo mã QR đầu tiên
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
            <CardTitle className="text-sm">Cần chú ý</CardTitle>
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
