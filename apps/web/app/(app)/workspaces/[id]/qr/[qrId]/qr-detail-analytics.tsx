"use client";

import { TrialFeatureButton, useTrialFeature } from "@/components/ProTrial";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Lock } from "lucide-react";
import type { ReportPeriod } from "@/lib/report-export";
import type { BreakdownRow, QrDetailData } from "@/lib/qr-detail";
import { aggregateSeries, type ChartGranularity } from "@/lib/qr-detail-analytics";
import AreaChart from "@/components/AreaChart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: "1", label: "Hôm qua" },
  { value: "7", label: "7 ngày qua" },
  { value: "30", label: "30 ngày qua" },
  { value: "all", label: "Toàn bộ thời gian" },
  { value: "custom", label: "Tuỳ chỉnh ngày" },
];

function BreakdownCard({
  title,
  tabs,
  locked = false,
}: {
  title: string;
  tabs: { key: string; label: string; rows: BreakdownRow[] }[];
  locked?: boolean;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [active, setActive] = useState(tabs[0]!.key);
  const [expanded, setExpanded] = useState(false);
  const rows = tabs.find((tab) => tab.key === active)?.rows ?? [];
  const visible = expanded ? rows : rows.slice(0, 6);
  return (
    <Card className="relative min-h-72">
      <CardHeader className="border-b">
        <CardTitle>{title}</CardTitle>
        <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label={title}>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active === tab.key}
              onClick={() => { setActive(tab.key); setExpanded(false); }}
              className={cn(
                "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground",
                active === tab.key && "bg-secondary text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {visible.length ? (
          <div className={cn("divide-y", expanded && "max-h-80 overflow-y-auto")}>
            {visible.map((row, index) => (
              <div key={`${row.name}-${row.country ?? ""}-${index}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {row.name}
                  {row.country && <span className="ml-1.5 text-xs font-normal text-muted-foreground">· {row.country}</span>}
                </span>
                <span className="font-mono font-semibold tabular-nums">{row.value.toLocaleString(locale)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid flex-1 place-items-center py-10 text-sm text-muted-foreground">{tx("Không có dữ liệu")}</div>
        )}
        {rows.length > 6 && (
          <Button variant="ghost" size="sm" className="mt-auto self-center" onClick={() => setExpanded((value) => !value)}>
            {expanded ? tx("Thu gọn") : tx("Xem tất cả")}
          </Button>
        )}
      </CardContent>
      {locked && (
        <div className="absolute inset-0 grid place-items-center bg-card/80 text-center">
          <div><Lock className="mx-auto mb-2 h-5 w-5" /><p className="font-semibold">{title}</p><TrialFeatureButton className="mt-2" fallback={<p className="text-xs text-muted-foreground">{tx("Nâng lên gói Pro để mở tính năng này.")}</p>} /></div>
        </div>
      )}
    </Card>
  );
}

function Heatmap({ data, locked }: { data: QrDetailData["heatmap"]; locked: boolean }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [selectedCell, setSelectedCell] = useState<{ day: number; hour: number } | null>(null);
  const labels = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
  const values = new Map(data.map((item) => [`${item.day}-${item.hour}`, item.value]));
  const max = Math.max(1, ...data.map((item) => item.value));
  return (
    <Card className="relative">
      <CardHeader className="border-b">
        <CardTitle>{tx("Bản đồ nhiệt hoạt động")}</CardTitle>
        <p className="text-xs text-muted-foreground">{tx("Hoạt động theo ngày và giờ")} · {tx("Thứ Hai–Chủ nhật")}</p>
      </CardHeader>
      <CardContent className={cn("overflow-x-auto", locked && "pointer-events-none opacity-30 blur-[2px]")}>
        <div className="min-w-[840px]">
          <div className="mb-1 grid grid-cols-[72px_repeat(24,minmax(28px,1fr))] gap-1 text-center text-[10px] text-muted-foreground">
            <span />{Array.from({ length: 24 }, (_, hour) => <span key={hour}>{hour}h</span>)}
          </div>
          {labels.map((label, day) => (
            <div key={label} className="mb-1 grid grid-cols-[72px_repeat(24,minmax(28px,1fr))] gap-1">
              <span className="self-center text-xs text-muted-foreground">{tx(label)}</span>
              {Array.from({ length: 24 }, (_, hour) => {
                const value = values.get(`${day}-${hour}`) ?? 0;
                const intensity = value ? 18 + Math.round(value / max * 82) : 5;
                const labelText = `${tx(label)}, ${hour}:00 — ${value.toLocaleString(locale)} ${tx("lượt quét")}`;
                return (
                  <button
                    key={hour}
                    type="button"
                    title={labelText}
                    aria-label={labelText}
                    aria-pressed={selectedCell?.day === day && selectedCell.hour === hour}
                    onClick={() => setSelectedCell({ day, hour })}
                    onFocus={() => setSelectedCell({ day, hour })}
                    className="h-7 rounded-sm border border-border/50 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ backgroundColor: `color-mix(in srgb, var(--chart-1) ${intensity}%, var(--secondary))` }}
                  />
                );
              })}
            </div>
          ))}
          <div className="mt-3 flex items-center justify-end gap-2 text-xs text-muted-foreground">
            <span>{tx("Ít")}</span>
            {[10, 30, 50, 70, 90].map((intensity) => (
              <span key={intensity} className="h-3 w-5 rounded-sm border border-border/50" style={{ backgroundColor: `color-mix(in srgb, var(--chart-1) ${intensity}%, var(--secondary))` }} />
            ))}
            <span>{tx("Nhiều")}</span>
          </div>
        </div>
      </CardContent>
      {!locked && <p role="status" className="min-h-5 px-4 pb-4 text-xs text-muted-foreground">{selectedCell && `${tx(labels[selectedCell.day]!)}, ${selectedCell.hour}:00 — ${(values.get(`${selectedCell.day}-${selectedCell.hour}`) ?? 0).toLocaleString(locale)} ${tx("lượt quét")}`}</p>}
      {locked && (
        <div className="absolute inset-0 grid place-items-center bg-card/75 text-center">
          <div><Lock className="mx-auto mb-2 h-5 w-5" /><p className="font-semibold">{tx("Bản đồ nhiệt hoạt động")}</p><TrialFeatureButton className="mt-2" fallback={<p className="text-xs text-muted-foreground">{tx("Nâng lên gói Pro để mở tính năng này.")}</p>} /></div>
        </div>
      )}
    </Card>
  );
}

export default function QrDetailAnalytics({
  data,
  allowedPeriods,
  advancedAnalytics,
  from,
  to,
}: {
  data: QrDetailData;
  allowedPeriods: readonly ReportPeriod[] | "all";
  advancedAnalytics: boolean;
  from?: string;
  to?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const router = useRouter();
  const pathname = usePathname();
  const trial = useTrialFeature();
  const [pending, startTransition] = useTransition();
  const [granularity, setGranularity] = useState<ChartGranularity>("day");
  const [filterPeriod, setFilterPeriod] = useState<ReportPeriod>(data.period);
  const [customFrom, setCustomFrom] = useState(from ?? "");
  const [customTo, setCustomTo] = useState(to ?? "");
  const chart = useMemo(() => aggregateSeries(data.series, granularity), [data.series, granularity]);
  const repeat = Math.max(0, data.stats.totalScans - data.stats.uniqueScans);
  const allowed = (period: ReportPeriod) => allowedPeriods === "all" || allowedPeriods.includes(period);

  useEffect(() => setFilterPeriod(data.period), [data.period]);

  function applyPeriod(period: ReportPeriod, nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams({ period });
    if (period === "custom" && nextFrom && nextTo) { params.set("from", nextFrom); params.set("to", nextTo); }
    startTransition(() => router.push(`${pathname}?${params}`));
  }

  if (data.qr.type !== "dynamic") {
    return <div role="status" className="rounded-lg border bg-secondary/30 p-8 text-center text-sm text-muted-foreground">{tx("Mã QR tĩnh không hỗ trợ theo dõi lượt quét.")}</div>;
  }

  return (
    <div className="space-y-4" aria-busy={pending}>
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-secondary/20 p-3">
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          <span>{tx("Khoảng thời gian")}</span>
          <select
            value={filterPeriod}
            onChange={(event) => {
              const period = event.target.value as ReportPeriod;
              function selectPeriod() {
                setFilterPeriod(period);
                if (period !== "custom") applyPeriod(period);
              }
              if (!allowed(period)) trial?.open(selectPeriod);
              else selectPeriod();
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
          >
            {PERIODS.map((item) => <option key={item.value} value={item.value} disabled={!allowed(item.value) && !trial}>{tx(item.label)}{!allowed(item.value) ? " · " + (trial?.label ?? "Pro") : ""}</option>)}
          </select>
        </label>
        {filterPeriod === "custom" && (
          <>
            <label className="grid gap-1 text-xs text-muted-foreground"><span>{tx("Từ ngày")}</span><input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" /></label>
            <label className="grid gap-1 text-xs text-muted-foreground"><span>{tx("Đến ngày")}</span><input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" /></label>
            <Button size="sm" disabled={!customFrom || !customTo || customFrom > customTo} onClick={() => applyPeriod("custom", customFrom, customTo)}>{tx("Áp dụng")}</Button>
          </>
        )}
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{data.timeZone}</span>
      </div>

      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><CardTitle>{tx("Số lượt quét mã QR")}</CardTitle><div className="mt-2 font-mono text-3xl font-semibold tabular-nums">{data.stats.totalScans.toLocaleString(locale)}</div></div>
            <div className="flex rounded-md border bg-secondary p-0.5">
              {(["day", "week", "month"] as const).map((value) => <button key={value} type="button" onClick={() => setGranularity(value)} aria-pressed={granularity === value} className={cn("rounded px-3 py-1.5 text-xs text-foreground/70", granularity === value && "bg-card font-semibold text-foreground shadow-sm")}>{tx(value === "day" ? "Ngày" : value === "week" ? "Tuần" : "Tháng")}</button>)}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            <span>{tx("Độc nhất")}: <strong className="text-foreground">{data.stats.uniqueScans.toLocaleString(locale)}</strong></span>
            <span>{tx("Quét lại")}: <strong className="text-foreground">{repeat.toLocaleString(locale)}</strong></span>
            <span>{tx("Hôm nay")} <span className="text-[10px]">({tx("phạm vi riêng")})</span>: <strong className="text-foreground">{data.stats.today.toLocaleString(locale)}</strong></span>
          </div>
        </CardHeader>
        <CardContent>{chart.length ? <AreaChart data={chart} locale={locale} /> : <div className="grid h-56 place-items-center text-sm text-muted-foreground">{tx("Chưa có lượt quét nào trong khoảng này")}</div>}</CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2 [&>div:last-child]:lg:col-span-2">
        <BreakdownCard title={tx("Vị trí")} locked={!advancedAnalytics} tabs={[
          { key: "country", label: tx("Quốc gia"), rows: data.groups.country },
          { key: "region", label: tx("Khu vực"), rows: data.groups.region },
          { key: "city", label: tx("Thành phố"), rows: data.groups.city },
        ]} />
        <BreakdownCard title={tx("Thiết bị và phần mềm")} tabs={[
          { key: "device", label: tx("Thiết bị"), rows: data.groups.device },
          { key: "browser", label: tx("Trình duyệt"), rows: data.groups.browser },
          { key: "os", label: tx("Hệ điều hành"), rows: data.groups.os },
          { key: "language", label: tx("Ngôn ngữ"), rows: data.groups.language },
        ]} />
        <BreakdownCard title="UTM" tabs={[
          { key: "source", label: "Source", rows: data.groups.utmSource },
          { key: "medium", label: "Medium", rows: data.groups.utmMedium },
          { key: "campaign", label: tx("Chiến dịch"), rows: data.groups.utmCampaign },
          { key: "term", label: "Term", rows: data.groups.utmTerm },
          { key: "content", label: "Content", rows: data.groups.utmContent },
        ]} />
      </div>
      <Heatmap data={data.heatmap} locked={!advancedAnalytics} />
    </div>
  );
}
