import { Users, LayoutGrid, QrCode, ScanLine, TrendingUp } from "lucide-react";
import { getDb } from "@qr/db";
import { requireAdmin } from "@/lib/admin-guard.ts";
import { getTrialStats, getSystemStats, getSubscriptionsByTier, getTopWorkspacesByScans } from "@/lib/admin-data.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PLANS, type Tier } from "@/lib/plan-copy";
import { formatMoney } from "@qr/billing-core";
import { getRevenueSummary, parseRevenueFilters } from "@/lib/admin-revenue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function TierBarChart({ data }: { data: { tier: string; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const COLORS: Record<string, string> = {
    free: "oklch(0.75 0.18 145)",
    pro: "oklch(0.65 0.22 145)",
    premium: "oklch(0.55 0.24 145)",
    enterprise: "oklch(0.45 0.22 145)",
  };
  const BAR_W = 48, GAP = 20, H = 100;
  const width = data.length * (BAR_W + GAP) || 200;
  return (
    <svg viewBox={`0 0 ${width} ${H + 24}`} className="w-full max-w-xs" aria-label="Gói đang hoạt động theo cấp">
      {data.map((d, i) => {
        const barH = Math.max(4, Math.round((d.count / max) * H));
        const x = i * (BAR_W + GAP);
        return (
          <g key={d.tier}>
            <rect x={x} y={H - barH} width={BAR_W} height={barH} rx={4} fill={COLORS[d.tier] ?? "oklch(0.65 0.22 145)"} />
            <text x={x + BAR_W / 2} y={H + 14} textAnchor="middle" fontSize={10} className="fill-muted-foreground">{PLANS[d.tier as Tier]?.name ?? d.tier}</text>
            <text x={x + BAR_W / 2} y={H - barH - 4} textAnchor="middle" fontSize={10} className="fill-foreground font-mono">{d.count}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StatCard({ label, value, sub, icon: Icon }: {
  label: string; value: string; sub: string; icon: typeof QrCode;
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
        <div className="text-xs text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const db = getDb();
  const filters = parseRevenueFilters(new URLSearchParams())!;
  const [stats, tierData, topWs, revenue, trials] = await Promise.all([
    getSystemStats(db),
    getSubscriptionsByTier(db),
    getTopWorkspacesByScans(db),
    getRevenueSummary(db, filters),
    getTrialStats(db),
  ]);

  return (
    <div className="flex w-full max-w-[1400px] flex-col gap-5 p-6">
      <div>
        <div className="mb-0.5 text-[13px] text-muted-foreground">Hệ thống</div>
        <h1 className="text-[23px] font-semibold tracking-tight">Tổng quan hệ thống</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Gói đang hoạt động" value={fmt(tierData.reduce((sum, item) => sum + item.count, 0))} sub="Các workspace có gói đang hoạt động" icon={LayoutGrid} />
        {(["VND", "USD"] as const).map((currency) => {
          const item = revenue.totals.find((row) => row.currency === currency);
          return <StatCard key={currency} label={`Tiền thu ${currency}`} value={formatMoney(Number(item?.amount ?? 0), currency, "vi-VN")}
            sub="30 ngày gần nhất · giao dịch thành công" icon={TrendingUp} />;
        })}
      </div>
      <div className="grid grid-cols-4 gap-4 max-[1080px]:grid-cols-2">
        <StatCard label="Tài khoản" value={fmt(stats.totalUsers)} sub={`+${fmt(stats.newUsers30d)} trong 30 ngày`} icon={Users} />
        <StatCard label="Workspace" value={fmt(stats.totalWorkspaces)} sub="Từ trước đến nay" icon={LayoutGrid} />
        <StatCard label="Mã QR" value={fmt(stats.totalQrCodes)} sub="Từ trước đến nay" icon={QrCode} />
        <StatCard label="Lượt quét" value={fmt(stats.totalScans)} sub={`+${fmt(stats.newScans30d)} trong 30 ngày`} icon={ScanLine} />
      </div>
      {(trials.started > 0 || process.env.PRO_TRIAL_ENABLED === "true") && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Dùng thử Pro 14 ngày</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {[
                ["Đã kích hoạt", fmt(trials.started)], ["Đang dùng thử", fmt(trials.active)],
                ["Hết hạn", fmt(trials.expired)], ["Đã mua gói", fmt(trials.converted)],
                ["Tỷ lệ mua gói", trials.conversionRate.toLocaleString("vi-VN") + "%"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}
      <div className="grid grid-cols-[1fr_1.8fr] gap-4 max-[1080px]:grid-cols-1">
        <Card>
          <CardHeader><CardTitle className="text-sm">Gói đang hoạt động theo cấp</CardTitle></CardHeader>
          <CardContent className="px-[18px] pb-[18px]">
            <TierBarChart data={tierData.map((r) => ({ tier: r.tier, count: r.count }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">5 workspace có nhiều lượt quét nhất</CardTitle></CardHeader>
          <CardContent className="p-0 pb-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">Workspace</TableHead>
                  <TableHead className="pr-[18px] text-right">Lượt quét</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topWs.map((ws, i) => (
                  <TableRow key={ws.workspaceId}>
                    <TableCell className="pl-[18px]">
                      <div className="flex items-center gap-2">
                        <span className="mono text-[11px] text-muted-foreground">#{i + 1}</span>
                        <TrendingUp className="size-3.5 text-primary" />
                        <span className="font-medium">{ws.workspaceName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="mono pr-[18px] text-right font-semibold">{fmt(ws.scanCount)}</TableCell>
                  </TableRow>
                ))}
                {topWs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={2} className="py-10 text-center">
                      <p className="text-[14px] font-medium">Chưa có lượt quét nào được ghi nhận</p>
                      <p className="measure mx-auto mt-1 text-[13px] text-muted-foreground">
                        Bảng xếp hạng xuất hiện ngay khi workspace đầu tiên có mã QR được quét.
                      </p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
