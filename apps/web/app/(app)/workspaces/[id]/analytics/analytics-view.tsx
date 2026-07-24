"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  QrCode, TrendingUp, TrendingDown, Users, ScanLine, CalendarDays, Clock,
  Smartphone, Monitor, Globe, Download, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { AnalyticsData } from "@/lib/analytics";

/* ─── tiny helpers ─── */
function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return String(n);
}

function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

const DEVICE_COLORS = ["#84cc16", "#22c55e", "#3b82f6", "#a855f7", "#f59e0b", "#64748b"];

/* ─── Trend badge ─── */
function Trend({ curr, prev }: { curr: number; prev: number }) {
  if (prev === 0 && curr === 0) return <span className="text-[12px] text-muted-foreground">—</span>;
  const pct = prev === 0 ? 100 : Math.round(((curr - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[3px] rounded-[6px] px-[6px] py-px text-[12px] font-semibold",
        up
          ? "bg-success/14 text-success"
          : "bg-destructive/12 text-destructive",
      )}
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(pct)}%
    </span>
  );
}

/* ─── Live dot ─── */
function LiveDot() {
  return (
    <span className="relative flex h-2 w-2 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
    </span>
  );
}

/* ─── Stat card ─── */
function StatCard({
  icon: Icon, label, value, foot, trend,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  foot?: string;
  trend?: { curr: number; prev: number };
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2 p-[18px]">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
          <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-secondary text-muted-foreground">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div className="font-mono text-[28px] font-semibold leading-none tracking-tight">
          {fmt(value)}
        </div>
        <div className="flex items-center gap-[5px] text-[12px] text-muted-foreground">
          {trend && <Trend curr={trend.curr} prev={trend.prev} />}
          {foot && <span>{foot}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Granularity tabs (for main chart) ─── */
const GRANS = [
  { key: "day", label: "Ngày" },
  { key: "week", label: "Tuần" },
  { key: "month", label: "Tháng" },
] as const;
type Gran = typeof GRANS[number]["key"];

/* ─── Main area chart (SVG) ─── */
function AreaChart({
  data, height = 220,
}: {
  data: { label: string; total: number; unique: number }[];
  height?: number;
}) {
  const W = 760;
  const H = height;
  const PAD = { t: 10, b: 4, l: 4, r: 4 };
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;

  if (data.length < 2) {
    return (
      <div className="flex h-[220px] items-center justify-center text-[13px] text-muted-foreground">
        Không đủ dữ liệu
      </div>
    );
  }

  const maxV = Math.max(...data.map((d) => d.total), 1);

  function px(i: number) {
    return PAD.l + (i / (data.length - 1)) * iw;
  }
  function py(v: number) {
    return PAD.t + (1 - v / maxV) * ih;
  }

  const totalPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${px(i)},${py(d.total)}`).join(" ");
  const uniquePath = data.map((d, i) => `${i === 0 ? "M" : "L"}${px(i)},${py(d.unique)}`).join(" ");

  const totalFill =
    totalPath +
    ` L${px(data.length - 1)},${PAD.t + ih} L${PAD.l},${PAD.t + ih} Z`;
  const uniqueFill =
    uniquePath +
    ` L${px(data.length - 1)},${PAD.t + ih} L${PAD.l},${PAD.t + ih} Z`;

  // x labels: show ~6 evenly spaced
  const step = Math.max(1, Math.floor(data.length / 6));
  const xLabels = data
    .map((d, i) => ({ label: d.label, i }))
    .filter(({ i }) => i % step === 0 || i === data.length - 1);

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height }}
      >
        <defs>
          <linearGradient id="g_total" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#84cc16" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#84cc16" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="g_unique" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={totalFill} fill="url(#g_total)" />
        <path d={uniqueFill} fill="url(#g_unique)" />
        <path d={totalPath} fill="none" stroke="#84cc16" strokeWidth="2" />
        <path d={uniquePath} fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="4 2" />
      </svg>
      <div className="mt-1 flex justify-between px-1">
        {xLabels.map(({ label, i }) => (
          <span
            key={i}
            className="font-mono text-[9.5px] text-muted-foreground"
            style={{ width: "1px", overflow: "visible", whiteSpace: "nowrap" }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─── Donut chart (SVG) ─── */
function DonutChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="text-[12px] text-muted-foreground">Không có dữ liệu</p>;

  const R = 46;
  const r = 28;
  const cx = 56;
  const cy = 56;
  const circ = 2 * Math.PI * R;

  let offset = 0;
  const slices = data.slice(0, 6).map((d, i) => {
    const pct = d.value / total;
    const dash = pct * circ;
    const gap = circ - dash;
    const slice = { ...d, pct, dash, gap, offset, color: DEVICE_COLORS[i] };
    offset += dash;
    return slice;
  });

  return (
    <div className="flex items-center gap-[22px]">
      <svg width={112} height={112} viewBox="0 0 112 112" className="shrink-0">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--secondary)" strokeWidth={R - r} />
        {slices.map((s) => (
          <circle
            key={s.name}
            cx={cx}
            cy={cy}
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth={R - r}
            strokeDasharray={`${s.dash} ${s.gap}`}
            strokeDashoffset={-s.offset + circ / 4}
            style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px` }}
          />
        ))}
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill="currentColor">
          {fmt(total)}
        </text>
      </svg>
      <div className="flex-1">
        {slices.map((s) => (
          <div key={s.name} className="mb-[9px] flex items-center gap-2 text-[12.5px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 truncate">{s.name}</span>
            <span className="font-mono font-semibold">{Math.round(s.pct * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── OS bar rows ─── */
function OsRows({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="flex flex-col gap-[10px]">
      {data.slice(0, 7).map((row, i) => (
        <div key={row.name} className="flex items-center gap-2 text-[12.5px]">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DEVICE_COLORS[i % DEVICE_COLORS.length] }} />
          <span className="w-[90px] shrink-0 truncate font-medium">{row.name}</span>
          <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(row.value / total) * 100}%` }}
            />
          </div>
          <span className="w-[36px] text-right font-mono text-[11.5px] text-muted-foreground">
            {fmt(row.value)}
          </span>
        </div>
      ))}
      {data.length === 0 && (
        <p className="text-[12px] text-muted-foreground">Không có dữ liệu</p>
      )}
    </div>
  );
}

/* ─── Hour of day chart ─── */
function HourChart({ data }: { data: { hour: number; value: number }[] }) {
  const maxV = Math.max(...data.map((d) => d.value), 1);
  return (
    <>
      <div className="flex h-[110px] items-end gap-[3px] px-[2px]">
        {data.map((d) => (
          <div
            key={d.hour}
            title={`${d.hour}:00 — ${d.value} lượt`}
            className="flex-1 rounded-t-[3px] bg-primary opacity-80 transition-opacity hover:opacity-100"
            style={{ height: `${Math.max(3, (d.value / maxV) * 100)}%`, minHeight: 3 }}
          />
        ))}
      </div>
      <div className="mt-[5px] flex gap-[3px] px-[2px]">
        {data
          .filter((d) => d.hour % 6 === 0)
          .map((d) => (
            <span
              key={d.hour}
              className="font-mono text-[9.5px] text-muted-foreground"
              style={{ flex: "0 0 calc(25% - 3px)" }}
            >
              {d.hour}h
            </span>
          ))}
      </div>
    </>
  );
}

/* ─── Geo table ─── */
function GeoTable({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  if (data.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
          Không có dữ liệu
        </TableCell>
      </TableRow>
    );
  }
  return (
    <>
      {data.map((row) => (
        <TableRow key={row.name}>
          <TableCell className="font-medium">{row.name}</TableCell>
          <TableCell className="text-right font-mono">{fmt(row.value)}</TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <div className="h-[5px] min-w-[40px] flex-1 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(row.value / total) * 100}%` }}
                />
              </div>
              <span className="w-[36px] text-right font-mono text-[11.5px] text-muted-foreground">
                {Math.round((row.value / total) * 100)}%
              </span>
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

/* ─── Map bubble (Highcharts mapbubble style, SVG, no deps) ─── */
// Equirectangular projection on a 0 0 360 180 viewBox: x = lon+180, y = 90-lat.
const MAP_W = 360;
const MAP_H = 180;
const project = (lon: number, lat: number): [number, number] => [lon + 180, 90 - lat];

// Real [lon, lat] of the countries we surface.
const GEO_LL: Record<string, [number, number]> = {
  "Vietnam": [106, 16], "US": [-98, 39], "United States": [-98, 39],
  "China": [104, 35], "Japan": [138, 36], "Korea": [127, 37],
  "Germany": [10, 51], "France": [2, 46], "UK": [-1, 52], "United Kingdom": [-1, 52],
  "India": [78, 22], "Brazil": [-51, -10], "Australia": [133, -25],
  "Thailand": [100, 15], "Indonesia": [113, -2], "Singapore": [103, 1],
};

// Simplified continent silhouettes in equirectangular space (recognisable backdrop).
const CONTINENTS = [
  "M60,28 C42,32 34,44 44,54 C40,64 56,60 66,64 C78,68 96,58 106,66 C116,74 110,60 100,52 C114,50 122,40 108,34 C90,26 78,24 60,28 Z",
  "M118,84 C108,88 108,104 116,116 C122,132 132,140 138,132 C146,120 150,104 146,94 C142,84 130,80 118,84 Z",
  "M176,34 C168,36 168,46 176,50 C188,52 202,46 206,40 C200,32 188,30 176,34 Z",
  "M182,56 C174,62 176,80 186,96 C194,112 206,120 214,110 C224,96 230,76 224,64 C216,54 196,50 182,56 Z",
  "M206,30 C202,26 214,24 232,26 C270,28 312,34 328,44 C336,52 322,60 300,58 C270,56 244,66 226,72 C214,76 210,60 214,52 C204,50 200,38 206,30 Z",
  "M300,102 C290,104 288,116 298,122 C312,128 330,124 334,114 C330,102 314,98 300,102 Z",
];

function MapBox({ data }: { data: { name: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const maxV = Math.max(...data.map((d) => d.value), 1);
  const minR = 4;
  const maxR = 20;
  // Area-proportional sizing (r ∝ √value), matching Highcharts sizeBy:'area'.
  const radius = (v: number) => minR + (maxR - minR) * Math.sqrt(v / maxV);

  // Largest first so small bubbles stay clickable on top.
  const bubbles = data
    .map((d) => ({ ...d, ll: GEO_LL[d.name] }))
    .filter((d): d is typeof d & { ll: [number, number] } => !!d.ll)
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
    .map((d) => {
      const [x, y] = project(d.ll[0], d.ll[1]);
      return { ...d, x, y, r: radius(d.value) };
    });

  return (
    <div className="relative min-h-[220px] overflow-hidden rounded-[var(--radius)] bg-secondary">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 h-full w-full">
        {/* graticule */}
        <g className="stroke-muted-foreground/10" strokeWidth={0.5}>
          {[30, 60, 90, 120, 150].map((y) => (
            <line key={`h${y}`} x1={0} y1={y} x2={MAP_W} y2={y} />
          ))}
          {[30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((x) => (
            <line key={`v${x}`} x1={x} y1={0} x2={x} y2={MAP_H} />
          ))}
        </g>
        {/* landmasses */}
        <g className="fill-muted-foreground/20">
          {CONTINENTS.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        {/* bubbles */}
        {bubbles.map((b, i) => (
          <circle
            key={b.name}
            cx={b.x}
            cy={b.y}
            r={b.r}
            className={cn(
              "cursor-pointer fill-primary stroke-background transition-opacity",
              hover === null || hover === i ? "opacity-70" : "opacity-30",
            )}
            strokeWidth={0.8}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>

      {/* tooltip */}
      {hover !== null && bubbles[hover] && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[var(--radius)] border bg-popover px-2 py-1 text-[11px] shadow-md"
          style={{
            left: `${(bubbles[hover].x / MAP_W) * 100}%`,
            top: `${(bubbles[hover].y / MAP_H) * 100}%`,
            marginTop: -bubbles[hover].r - 4,
          }}
        >
          <span className="font-medium">{bubbles[hover].name}</span>
          <span className="ml-1.5 font-mono text-muted-foreground">{fmt(bubbles[hover].value)}</span>
        </div>
      )}

      {/* size legend */}
      <div className="absolute bottom-3 left-3 flex items-end gap-2 text-[11px] text-muted-foreground">
        {[maxV, maxV / 4].map((v, i) => {
          const r = radius(v);
          return (
            <span
              key={i}
              className="inline-block rounded-full bg-primary/30 ring-1 ring-primary/50"
              style={{ width: r, height: r }}
            />
          );
        })}
        <span className="ml-0.5">Lượt quét</span>
      </div>
    </div>
  );
}

/* ─── QR chip ─── */
function QrChip({
  qr, active, onClick,
}: {
  qr: { id: string; name: string };
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-[6px] whitespace-nowrap rounded-full border px-3 text-[12.5px] font-medium transition-colors",
        active
          ? "border-foreground bg-secondary font-semibold text-foreground"
          : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
      )}
    >
      <QrCode className="h-[13px] w-[13px]" />
      {qr.name}
    </button>
  );
}

/* ─── Main ─── */
export default function AnalyticsView({
  workspaceId,
  data,
  activeQrIds,
}: {
  workspaceId: string;
  data: AnalyticsData;
  activeQrIds: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  const [gran, setGran] = useState<Gran>("day");
  const [geoTab, setGeoTab] = useState<"country" | "city">("country");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  async function exportReport(format: "csv" | "excel") {
    setExporting(true);
    setExportError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/reports/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          format,
          period: "all",
          qrIds: activeQrIds.length ? activeQrIds : undefined,
        }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const ext = format === "excel" ? "xlsx" : "csv";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `analytics-export.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Không thể xuất báo cáo. Vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  }

  function toggleQr(id: string) {
    const next = activeQrIds.includes(id)
      ? activeQrIds.filter((x) => x !== id)
      : [...activeQrIds, id];
    const p = new URLSearchParams();
    if (next.length) p.set("qr", next.join(","));
    startTransition(() => router.push(`${pathname}?${p.toString()}`));
  }

  const chartData = gran === "day" ? data.daily : gran === "week" ? data.weekly : data.monthly;
  const geoData = geoTab === "country" ? data.byCountry : data.byCity;

  const { stats } = data;

  return (
    <div className="flex w-full max-w-[1200px] flex-col gap-5 p-6">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">Phân tích</h1>
          <p className="text-sm text-muted-foreground">Thống kê lượt quét QR theo workspace.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exportError && (
            <span className="text-[12.5px] text-destructive">{exportError}</span>
          )}
          <button
            type="button"
            onClick={() => startTransition(() => router.refresh())}
            className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-[13px] font-medium hover:bg-accent"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => exportReport("csv")}
            className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-[13px] font-medium hover:bg-accent disabled:opacity-50"
            title="Xuất CSV"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? "Đang xuất..." : "CSV"}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => exportReport("excel")}
            className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-[13px] font-medium hover:bg-accent disabled:opacity-50"
            title="Xuất Excel"
          >
            <Download className="h-3.5 w-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* QR filter chips */}
      {data.qrs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => startTransition(() => router.push(pathname))}
            className={cn(
              "inline-flex h-8 items-center gap-[6px] rounded-full border px-3 text-[12.5px] font-medium transition-colors",
              activeQrIds.length === 0
                ? "border-foreground bg-secondary font-semibold text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
            )}
          >
            Tất cả
          </button>
          {data.qrs.map((qr) => (
            <QrChip
              key={qr.id}
              qr={qr}
              active={activeQrIds.includes(qr.id)}
              onClick={() => toggleQr(qr.id)}
            />
          ))}
        </div>
      )}

      {/* stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          icon={ScanLine}
          label="Tổng lượt quét"
          value={stats.totalScans}
          foot="toàn bộ thời gian"
        />
        <StatCard
          icon={Users}
          label="Lượt quét duy nhất"
          value={stats.uniqueScans}
          foot="unique visitor hash"
        />
        <StatCard
          icon={CalendarDays}
          label="30 ngày qua"
          value={stats.last30}
          trend={{ curr: stats.last30, prev: stats.prev30 }}
          foot="so với 30 ngày trước"
        />
        <StatCard
          icon={TrendingUp}
          label="Hôm nay"
          value={stats.today}
          foot={`TB ${fmt(stats.avgPerDay)}/ngày`}
        />
      </div>

      {/* main chart + realtime */}
      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between pb-2 pt-4">
            <div>
              <div className="font-semibold">Lượt quét theo thời gian</div>
              <div className="text-[12.5px] text-muted-foreground">Tổng · Duy nhất</div>
            </div>
            <div className="flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
              {GRANS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGran(g.key)}
                  className={cn(
                    "h-7 rounded-[calc(var(--radius)-2px)] px-3 text-[12px] font-medium transition-colors",
                    gran === g.key
                      ? "bg-card font-semibold text-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pb-4">
            {/* legend */}
            <div className="mb-3 flex gap-4 text-[12px]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-sm bg-primary opacity-80" />
                Tổng
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-4 rounded-sm"
                  style={{ background: "#3b82f6", opacity: 0.7 }}
                />
                Duy nhất
              </span>
            </div>
            <AreaChart data={chartData} height={220} />
          </CardContent>
        </Card>

        {/* realtime feed */}
        <Card>
          <CardHeader className="pb-1 pt-4">
            <div className="flex items-center gap-2 font-semibold">
              <LiveDot />
              Realtime
              <span className="ml-auto rounded-[6px] border border-success/40 bg-success/10 px-2 py-px text-[11px] font-semibold text-success">
                live
              </span>
            </div>
            <p className="text-[12px] text-muted-foreground">20 lượt quét gần nhất</p>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {data.recent.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted-foreground">
                Chưa có lượt quét nào.
              </p>
            ) : (
              <div>
                {data.recent.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center gap-[10px] border-b border-border py-[9px] text-[12.5px] last:border-none"
                  >
                    <span className="min-w-[80px] font-semibold">
                      {row.country ?? "Unknown"}
                    </span>
                    <span className="flex-1 text-muted-foreground">
                      {row.device ?? "—"} · {row.browser ?? "—"}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {timeAgo(row.scannedAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* device + os + hour */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[14px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Smartphone className="h-4 w-4 text-muted-foreground" />
              Thiết bị
            </div>
            <DonutChart data={data.byDevice} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[14px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Monitor className="h-4 w-4 text-muted-foreground" />
              Hệ điều hành
            </div>
            <OsRows data={data.byOs} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[10px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Theo giờ trong ngày
            </div>
            <HourChart data={data.byHour} />
          </CardContent>
        </Card>
      </div>

      {/* geo */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <Card>
          <CardHeader className="flex-row items-center pb-2 pt-4">
            <div className="font-semibold">Quốc gia / Thành phố</div>
            <div className="ml-auto flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
              {(["country", "city"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGeoTab(g)}
                  className={cn(
                    "h-7 rounded-[calc(var(--radius)-2px)] px-3 text-[12px] font-medium transition-colors",
                    geoTab === g
                      ? "bg-card font-semibold text-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {g === "country" ? "Quốc gia" : "Thành phố"}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Vị trí</TableHead>
                  <TableHead className="text-right">Lượt quét</TableHead>
                  <TableHead>Tỉ lệ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <GeoTable data={geoData} />
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold">
              <Globe className="h-4 w-4 text-muted-foreground" />
              Bản đồ lượt quét
            </div>
            <MapBox data={data.byCountry} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
