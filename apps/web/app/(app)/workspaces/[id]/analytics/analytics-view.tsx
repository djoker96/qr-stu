"use client";

import styles from "./analytics.module.css";
import { useChartCursor } from "./use-chart-cursor";
import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  QrCode, TrendingUp, TrendingDown, Users, ScanLine, CalendarDays, Clock,
  Smartphone, Monitor, Globe, Download, RefreshCw, ChevronDown, ChevronUp, Lock,
} from "lucide-react";
import { TrialBadge, TrialFeatureButton, useTrialFeature } from "@/components/ProTrial";
import { cn } from "@/lib/utils";
import { niceTicks, xLabelIndices } from "@/components/AreaChart";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { AnalyticsData } from "@/lib/analytics";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

/* ─── tiny helpers ─── */
function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return String(n);
}

function timeAgo(d: Date, snapshot: number) {
  const s = Math.max(0, Math.floor((snapshot - new Date(d).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

const DEVICE_COLORS = ["#15C654", "#22c55e", "#3b82f6", "#a855f7", "#f59e0b", "#64748b"];

/** Số dòng Realtime hiện khi chưa mở rộng. */
const RECENT_COLLAPSED = 10;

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

/* ─── Tooltip nổi dùng chung cho các chart (toạ độ tính theo % của khung bao) ─── */
function ChartTip({
  left, top, children,
}: {
  left: string;
  top: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-[var(--radius)] border border-border bg-popover px-2.5 py-1.5 text-[11.5px] shadow-md"
      style={{ left: `clamp(88px, ${left}, calc(100% - 88px))`, top }}
    >
      {children}
    </div>
  );
}

/* ─── Main chart: bar nhóm 2 cột liền kề (Tổng | Duy nhất) ─── */
const BAR_TOTAL = "#15C654";
const BAR_UNIQUE = "#3b82f6";

function GroupedBarChart({
  data, height = 240,
}: {
  data: { label: string; total: number; unique: number }[];
  height?: number;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [W, setWidth] = useState(600);
  const plot = useRef<HTMLDivElement>(null);
  const PAD = { t: 10, r: 8, b: 24, l: 42 };
  const { hover, index, props } = useChartCursor(data.length, PAD.l, PAD.r);
  const empty = !data.length;
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const resize = () => setWidth(Math.max(100, el.clientWidth));
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);

  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-[13px] text-muted-foreground">
        {tx("Không đủ dữ liệu")}
      </div>
    );
  }

  const H = height;
  const IW = W - PAD.l - PAD.r;
  const IH = H - PAD.t - PAD.b;

  const ticks = niceTicks(Math.max(...data.map((d) => Math.max(d.total, d.unique))));
  const yMax = ticks[ticks.length - 1]!;
  const y = (v: number) => PAD.t + (1 - v / yMax) * IH;

  const groupW = IW / data.length;
  const barW = Math.max(1, groupW * 0.36 - 0.5);
  const groupX = (i: number) => PAD.l + i * groupW;
  const centerX = (i: number) => groupX(i) + groupW / 2;

  // Week ranges are almost twice as wide as day labels.
  const labels = xLabelIndices(data.length, data[0]!.label.includes("–") ? IW * 0.65 : IW);
  const point = data[index]!;
  const active = hover === null ? null : point;

  return (
    <div ref={plot} {...props} className={styles.plot}
      aria-label={tx("Biểu đồ cột lượt quét")}
      aria-valuetext={`${point.label}, ${tx("Tổng")} ${point.total}, ${tx("Duy nhất")} ${point.unique}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={height} aria-hidden="true">
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)}
              stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke"
            />
            <text x={PAD.l - 7} y={y(t)} dy="0.32em" textAnchor="end" fontSize="10.5" fill="var(--muted-foreground)">
              {fmt(t)}
            </text>
          </g>
        ))}

        {data.map((d, i) => (
          <g key={d.label} className={styles.bars} opacity={hover === null || hover === i ? 1 : 0.35}>
            <rect
              x={groupX(i) + groupW / 2 - barW - 0.5} y={y(d.total)}
              width={barW} height={PAD.t + IH - y(d.total)}
              fill={BAR_TOTAL} rx="1.5"
            />
            <rect
              x={groupX(i) + groupW / 2 + 0.5} y={y(d.unique)}
              width={barW} height={PAD.t + IH - y(d.unique)}
              fill={BAR_UNIQUE} rx="1.5"
            />
          </g>
        ))}

        {hover !== null && <line x1={centerX(hover)} x2={centerX(hover)} y1={PAD.t} y2={PAD.t + IH}
          stroke="var(--foreground)" strokeDasharray="3 4" opacity={0.45} />}
        {data.map((d, i) =>
          labels.includes(i) ? (
            <text
              key={`lb-${d.label}`}
              x={centerX(i)} y={H - 7}
              textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
              fontSize="10" fill="var(--muted-foreground)"
            >
              {d.label}
            </text>
          ) : null,
        )}
      </svg>

      {active && (
        <ChartTip left={`${(centerX(hover!) / W) * 100}%`} top={`${Math.max(82, y(active.total))}px`}>
          <div className="mb-0.5 font-medium">{active.label}</div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: BAR_TOTAL }} />
            {tx("Tổng")} <span className="font-mono font-semibold">{active.total.toLocaleString(locale)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: BAR_UNIQUE }} />
            {tx("Duy nhất")} <span className="font-mono font-semibold">{active.unique.toLocaleString(locale)}</span>
          </div>
        </ChartTip>
      )}
    </div>
  );
}

/* ─── Donut chart (SVG) ─── */
function DonutChart({ data }: { data: { name: string; value: number }[] }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="text-[12px] text-muted-foreground">{tx("Không có dữ liệu")}</p>;

  const SIZE = 112;
  const R = 46;
  const r = 28;
  const cx = 56;
  const cy = 56;
  const circ = 2 * Math.PI * R;

  let offset = 0;
  const slices = data.slice(0, 6).map((d, i) => {
    const pct = d.value / total;
    const dash = pct * circ;
    // Điểm giữa cung -> neo tooltip. Bắt đầu từ 12h (-90°) đúng như transform rotate(-90deg).
    const midAngle = ((offset + dash / 2) / circ) * 2 * Math.PI - Math.PI / 2;
    const slice = {
      ...d, pct, dash, gap: circ - dash, offset, color: DEVICE_COLORS[i],
      tipX: cx + R * Math.cos(midAngle),
      tipY: cy + R * Math.sin(midAngle),
    };
    offset += dash;
    return slice;
  });

  const active = hover === null ? null : slices[hover];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative shrink-0">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--secondary)" strokeWidth={R - r} />
          {slices.map((s, i) => (
            <circle
              key={s.name}
              cx={cx}
              cy={cy}
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={R - r}
              strokeDasharray={`${s.dash} ${s.gap}`}
              strokeDashoffset={-s.offset}
              opacity={hover === null || hover === i ? 1 : 0.35}
              className="cursor-pointer"
              style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px` }}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={e => { if (e.pointerType !== "touch") setHover(null); }}
            />
          ))}
          <text x={cx} y={cy + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill="currentColor">
            {fmt(active ? active.value : total)}
          </text>
        </svg>
        {active && (
          <ChartTip left={`${(active.tipX / SIZE) * 100}%`} top={`${(active.tipY / SIZE) * 100}%`}>
            <span className="font-medium">{active.name}</span>
            <span className="ml-1.5 font-mono font-semibold">{active.value.toLocaleString(locale)}</span>
            <span className="ml-1 text-muted-foreground">({Math.round(active.pct * 100)}%)</span>
          </ChartTip>
        )}
      </div>
      <div className="min-w-36 flex-1">
        {slices.map((s, i) => (
          <button
            key={s.name}
            type="button"
            aria-pressed={hover === i}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => setHover(i)}
            onKeyDown={e => { if (e.key === "Escape") setHover(null); }}
            className="flex min-h-8 w-full items-center gap-2 text-left text-[12.5px]"
            style={{ opacity: hover === null || hover === i ? 1 : 0.45 }}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={e => { if (e.pointerType !== "touch") setHover(null); }}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 truncate">{s.name}</span>
            <span className="font-mono text-[11.5px] text-muted-foreground">{fmt(s.value)}</span>
            <span className="w-[34px] text-right font-mono font-semibold">{Math.round(s.pct * 100)}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── OS bar rows ─── */
function OsRows({ data }: { data: { name: string; value: number }[] }) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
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
        <p className="text-[12px] text-muted-foreground">{tx("Không có dữ liệu")}</p>
      )}
    </div>
  );
}

/* ─── Hour of day chart ─── */
function HourChart({ data }: { data: { hour: number; value: number }[] }) {
  const locale = useOptionalLocale();
  const { hover, index, props } = useChartCursor(data.length);
  const point = data[index];
  if (!point) return <p>{dashboardText(locale, "Không có dữ liệu")}</p>;
  const maxV = Math.max(...data.map((d) => d.value), 1);
  const active = hover === null ? null : data[hover]!;
  return (
    <>
      <div {...props} className={cn(styles.plot, "flex h-[110px] items-end gap-[3px] px-[2px]")}
        aria-label={dashboardText(locale, "Theo giờ trong ngày")}
        aria-valuetext={`${String(point.hour).padStart(2, "0")}:00, ${point.value} ${dashboardText(locale, "Lượt quét")}`}>
        {data.map((d, i) => (
          <div
            key={d.hour}
            className={cn(
              "flex-1 cursor-pointer rounded-t-[3px] bg-primary transition-opacity",
              hover === null || hover === i ? "opacity-100" : "opacity-35",
            )}
            style={{ height: `${Math.max(3, (d.value / maxV) * 100)}%`, minHeight: 3 }}
          />
        ))}
        {active && (
          <ChartTip
            left={`${((hover! + 0.5) / data.length) * 100}%`}
            top={`${Math.max(42, 100 - (active.value / maxV) * 100)}%`}
          >
            <span className="font-medium">{String(active.hour).padStart(2, "0")}:00</span>
            <span className="ml-1.5 font-mono font-semibold">{active.value.toLocaleString(locale)}</span>
            <span className="ml-1 text-muted-foreground">{dashboardText(locale, "Lượt quét")}</span>
          </ChartTip>
        )}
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
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  if (data.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
          {tx("Không có dữ liệu")}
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
  "VN": [106, 16], "Vietnam": [106, 16], "US": [-98, 39], "United States": [-98, 39],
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
  const locale = useOptionalLocale();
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
            tabIndex={0}
            role="img"
            aria-label={`${b.name}, ${b.value}`}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onKeyDown={e => { if (e.key === "Escape") setHover(null); }}
            cx={b.x}
            cy={b.y}
            r={b.r}
            className={cn(
              "cursor-pointer fill-primary stroke-background transition-opacity",
              hover === null || hover === i ? "opacity-70" : "opacity-30",
            )}
            strokeWidth={0.8}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={e => { if (e.pointerType !== "touch") setHover(null); }}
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
        <span className="ml-0.5">{dashboardText(locale, "Lượt quét")}</span>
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
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-[6px] whitespace-nowrap rounded-full border px-3 text-[12.5px] font-medium transition-colors",
        active
          ? "border-foreground bg-secondary text-foreground"
          : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
      )}
    >
      <QrCode className="h-[13px] w-[13px]" />
      <span className="truncate">{qr.name}</span>
    </button>
  );
}

/* ─── Khoá theo gói ─── */
function PlanLocked({
  locked,
  title,
  children,
}: {
  locked: boolean;
  title: string;
  children: ReactNode;
}) {
  const locale = useOptionalLocale();
  if (!locked) return <>{children}</>;
  return (
    <div className="relative">
      <div inert aria-hidden className="pointer-events-none select-none opacity-35 blur-[3px]">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-[var(--radius)] bg-card/70 p-4 text-center">
        <Lock className="h-5 w-5 text-muted-foreground" />
        <p className="text-[13px] font-semibold">{title}</p>
        <TrialFeatureButton fallback={
          <p className="text-[12px] text-muted-foreground">{dashboardText(locale, "Nâng lên gói Pro để mở tính năng này.")}</p>
        } />
      </div>
    </div>
  );
}

/* ─── Main ─── */
export default function AnalyticsView({
  workspaceId,
  snapshot,
  data,
  activeQrIds,
  advancedAnalytics = true,
  canExportReport = true,
}: {
  workspaceId: string;
  snapshot: number;
  data: AnalyticsData;
  activeQrIds: string[];
  /** Realtime + quốc gia/thành phố + bản đồ — chỉ có từ gói Pro. */
  advancedAnalytics?: boolean;
  canExportReport?: boolean;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string, vars?: Record<string, string | number>) => dashboardText(locale, value, vars);
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const [gran, setGran] = useState<Gran>("day");
  const [geoTab, setGeoTab] = useState<"country" | "city">("country");
  const [showAllRecent, setShowAllRecent] = useState(false);
  const recentToggle = useRef<HTMLButtonElement>(null);
  const trial = useTrialFeature();
  const [selected, setSelected] = useOptimistic(activeQrIds);
  const [exporting, setExporting] = useState<"csv" | "excel" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  async function exportReport(format: "csv" | "excel") {
    setExporting(format);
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
      setExportError(tx("Không thể xuất báo cáo. Vui lòng thử lại."));
    } finally {
      setExporting(null);
    }
  }

  function filterQr(next: string[]) {
    setExportError(null);
    startTransition(() => {
      setSelected(next);
      const params = new URLSearchParams({ qr: next.join(",") });
      router.push(next.length ? `${pathname}?${params}` : pathname, { scroll: false });
    });
  }

  const chartData = (gran === "day" ? data.daily : gran === "week" ? data.weekly : data.monthly).map((point) =>
    gran === "month" ? { ...point, label: point.label.replace(/^T/, "") } : point,
  );
  const geoData = geoTab === "country" ? data.byCountry : data.byCity;

  const { stats } = data;

  return (
    <div className={styles.view}>
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight">{tx("Phân tích")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Thống kê lượt quét QR theo workspace.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="sr-only">{isPending ? tx("Đang tải...") : exporting ? tx("Đang xuất...") : ""}</span>
          {exportError && (
            <span role="alert" className="text-[12.5px] text-destructive">{exportError}</span>
          )}
          <button
            type="button"
            disabled={isPending}
            onClick={() => startTransition(() => router.refresh())}
            className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-[13px] font-medium hover:bg-accent disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isPending && "animate-spin")} />
            {isPending ? tx("Đang tải...") : tx("Làm mới")}
          </button>
          {(["csv", "excel"] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={isPending || !!exporting || (!canExportReport && !trial)}
              onClick={() => canExportReport ? exportReport(format) : trial?.open(() => void exportReport(format))}
              className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 py-1 text-[13px] font-medium hover:bg-accent disabled:opacity-50"
              title={canExportReport ? tx(format === "csv" ? "Xuất CSV" : "Xuất Excel") : trial?.label ?? tx("Nâng lên Pro để xuất báo cáo")}
            >
              {canExportReport || trial ? <Download className="size-3.5" /> : <Lock className="size-3.5" />}
              {exporting === format ? tx("Đang xuất...") : format === "csv" ? "CSV" : "Excel"}
              {!canExportReport && <TrialBadge />}
            </button>
          ))}
        </div>
      </div>

      {/* QR filter chips */}
      {data.qrs.length > 0 && (
        <div className={styles.chips} aria-busy={isPending}>
          <button
            type="button"
            aria-pressed={selected.length === 0}
            onClick={() => filterQr([])}
            className={cn(
              "inline-flex h-8 items-center gap-[6px] rounded-full border px-3 text-[12.5px] font-medium transition-colors",
              selected.length === 0
                ? "border-foreground bg-secondary text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
            )}
          >
            {tx("Tất cả")}
          </button>
          {data.qrs.map((qr) => (
            <QrChip
              key={qr.id}
              qr={qr}
              active={selected.includes(qr.id)}
              onClick={() => filterQr(selected.includes(qr.id) ? selected.filter(id => id !== qr.id) : [...selected, qr.id])}
            />
          ))}
        </div>
      )}

      {/* stat cards */}
      <div className={cn(styles.stats, "grid grid-cols-2 gap-4 sm:grid-cols-4")}>
        <StatCard
          icon={ScanLine}
          label={tx("Tổng lượt quét")}
          value={stats.totalScans}
          foot={tx("toàn bộ thời gian")}
        />
        <StatCard
          icon={Users}
          label={tx("Lượt quét duy nhất")}
          value={stats.uniqueScans}
          foot={tx("toàn bộ thời gian")}
        />
        <StatCard
          icon={CalendarDays}
          label={tx("30 ngày qua")}
          value={stats.last30}
          trend={{ curr: stats.last30, prev: stats.prev30 }}
          foot={tx("so với 30 ngày trước")}
        />
        <StatCard
          icon={TrendingUp}
          label={tx("Hôm nay")}
          value={stats.today}
          foot={`TB ${fmt(stats.avgPerDay)}/${tx("Ngày")}`}
        />
      </div>

      {/* main chart + realtime */}
      <div className={cn(styles.split, "grid gap-4 lg:grid-cols-[1.65fr_1fr]")}>
        <Card>
          <CardHeader className="flex-row items-start justify-between pb-2 pt-4">
            <div>
              <div className="font-semibold">{tx("Tổng lượt quét theo thời gian")}</div>
              <div className="text-[12.5px] text-muted-foreground">
                {tx(gran === "day" ? "30 ngày gần nhất" : gran === "week" ? "12 tuần gần nhất" : "12 tháng gần nhất")}
              </div>
            </div>
            <div className="flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
              {GRANS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  aria-pressed={gran === g.key}
                  onClick={() => setGran(g.key)}
                  className={cn(
                    "h-7 rounded-[calc(var(--radius)-2px)] px-3 text-[12px] font-medium transition-colors",
                    gran === g.key
                      ? "bg-card font-semibold text-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {tx(g.label)}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pb-4">
            {/* legend */}
            <div className="mb-3 flex gap-4 text-[12px]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-sm" style={{ background: BAR_TOTAL }} />
                {tx("Tổng")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-sm" style={{ background: BAR_UNIQUE }} />
                {tx("Duy nhất")}
              </span>
            </div>
            <GroupedBarChart key={gran} data={chartData} height={240} />
          </CardContent>
        </Card>

        {/* realtime feed */}
        <PlanLocked locked={!advancedAnalytics} title={tx("Realtime")}>
        <Card>
          <CardHeader className="pb-1 pt-4">
            <div className="flex w-full items-center gap-2 font-semibold">
              <LiveDot />
              {tx("Realtime")}
              <span className="ml-auto rounded-[6px] border border-success/40 bg-success/10 px-2 py-px text-[11px] font-semibold text-success">
                {tx("live")}
              </span>
            </div>
            <p className="text-[12px] text-muted-foreground">
              {tx("{count} lượt quét gần nhất", { count: data.recent.length })}
            </p>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {data.recent.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted-foreground">
                {tx("Chưa có lượt quét nào.")}
              </p>
            ) : (
              <div>
                {data.recent.map((row, index) => (
                  <div
                    key={row.id}
                    hidden={!showAllRecent && index >= RECENT_COLLAPSED}
                    className={cn(styles.recent, "flex items-center gap-[10px] border-b border-border py-[9px] text-[12.5px] last:border-none")}
                  >
                    <span className="min-w-[80px] font-semibold">
                      {row.country ?? "Unknown"}
                    </span>
                    <span className="flex-1 text-muted-foreground">
                      {row.device ?? "—"} · {row.browser ?? "—"}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {timeAgo(row.scannedAt, snapshot)}
                    </span>
                  </div>
                ))}
                {data.recent.length > RECENT_COLLAPSED && (
                  <button
                    type="button"
                    ref={recentToggle}
                    aria-expanded={showAllRecent}
                    onClick={() => {
                      setShowAllRecent(v => !v);
                      if (showAllRecent) requestAnimationFrame(() => recentToggle.current?.scrollIntoView({ block: "nearest" }));
                    }}
                    className="mt-2 flex w-full items-center justify-center gap-1 rounded-[var(--radius)] py-2 text-[12.5px] font-semibold text-primary hover:bg-accent"
                  >
                    {showAllRecent ? (
                      <>{tx("Thu gọn")} <ChevronUp className="h-3.5 w-3.5" /></>
                    ) : (
                      <>{tx("Xem thêm {count}", { count: data.recent.length - RECENT_COLLAPSED })} <ChevronDown className="h-3.5 w-3.5" /></>
                    )}
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
        </PlanLocked>
      </div>

      {/* device + os + hour */}
      <div className={cn(styles.breakdowns, "grid gap-4 sm:grid-cols-3")}>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[14px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Smartphone className="h-4 w-4 text-muted-foreground" />
              {tx("Thiết bị")}
            </div>
            <DonutChart key={activeQrIds.join(",")} data={data.byDevice} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[14px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Monitor className="h-4 w-4 text-muted-foreground" />
              {tx("Hệ điều hành")}
            </div>
            <OsRows data={data.byOs} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-[10px] flex items-center gap-2 text-[13.5px] font-semibold">
              <Clock className="h-4 w-4 text-muted-foreground" />
              {tx("Theo giờ trong ngày")}
            </div>
            <HourChart data={data.byHour} />
          </CardContent>
        </Card>
      </div>

      {/* geo */}
      <div className={cn(styles.split, "grid gap-4 lg:grid-cols-[1fr_1.15fr]")}>
        <PlanLocked locked={!advancedAnalytics} title={tx("Quốc gia / Thành phố")}>
        <Card>
          <CardHeader className="flex-row items-center pb-2 pt-4">
            <div className="font-semibold">{tx("Quốc gia / Thành phố")}</div>
            <div className="ml-auto flex rounded-[var(--radius)] border border-border bg-secondary p-0.5">
              {(["country", "city"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={geoTab === g}
                  onClick={() => setGeoTab(g)}
                  className={cn(
                    "h-7 rounded-[calc(var(--radius)-2px)] px-3 text-[12px] font-medium transition-colors",
                    geoTab === g
                      ? "bg-card font-semibold text-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {tx(g === "country" ? "Quốc gia" : "Thành phố")}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">{tx("Vị trí")}</TableHead>
                  <TableHead className="text-right">{tx("Lượt quét")}</TableHead>
                  <TableHead>{tx("Tỉ lệ")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody key={geoTab}>
                <GeoTable data={geoData} />
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        </PlanLocked>

        <PlanLocked locked={!advancedAnalytics} title={tx("Bản đồ lượt quét")}>
        <Card>
          <CardContent className="p-[18px]">
            <div className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold">
              <Globe className="h-4 w-4 text-muted-foreground" />
              {tx("Bản đồ lượt quét")}
            </div>
            <MapBox key={activeQrIds.join(",")} data={data.byCountry} />
          </CardContent>
        </Card>
        </PlanLocked>
      </div>
    </div>
  );
}
