"use client";

// Area chart SVG zero-dep: trục X = ngày, trục Y = lượt quét, hover -> tooltip số quét của ngày.
// Theme color (var(--chart-1)).
import { useEffect, useRef, useState } from "react";
import { dashboardText } from "@/lib/dashboard-copy";

export interface DailyPoint {
  /** YYYY-MM-DD (UTC, khớp cách gom nhóm ở lib/dashboard.ts) */
  date: string;
  value: number;
}

const DEFAULT_WIDTH = 760;
const H = 260;
const PAD = { t: 12, r: 10, b: 26, l: 40 };
const IH = H - PAD.t - PAD.b;

/** Vạch trục Y "đẹp" (bước 1/2/2.5/5/10 × 10^n) phủ [0, max]. Gồm cả 0 và vạch trên cùng ≥ max. */
export function niceTicks(max: number, count = 5): number[] {
  const safeMax = Math.max(1, max);
  const raw = safeMax / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  // 2.5 chỉ dùng khi mag ≥ 10 để vạch luôn là số nguyên (lượt quét không có phần lẻ).
  const mults = mag >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  const step = Math.max(1, (mults.find((m) => m * mag >= raw) ?? 10) * mag);
  const ticks: number[] = [];
  for (let v = 0; v < safeMax + step; v += step) ticks.push(v);
  return ticks;
}

/** Vị trí chuột (tỉ lệ 0..1 theo bề ngang svg) -> index điểm dữ liệu gần nhất. */
export function indexFromRatio(ratio: number, n: number, width = DEFAULT_WIDTH): number {
  if (n <= 1) return 0;
  const inner = (ratio * width - PAD.l) / (width - PAD.l - PAD.r);
  return Math.min(n - 1, Math.max(0, Math.round(inner * (n - 1))));
}

/** Spread date labels across the available width, retaining both endpoints. */
export function xLabelIndices(n: number, innerWidth: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0];
  const count = Math.min(n, 6, Math.max(2, Math.floor(innerWidth / 90) + 1));
  return Array.from({ length: count }, (_, i) => Math.round(i * (n - 1) / (count - 1)));
}

function fmtDay(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00.000Z`),
  );
}
function fmtFull(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00.000Z`));
}

export default function AreaChart({ data, locale = "vi-VN" }: { data: DailyPoint[]; locale?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const containerRef = useRef<HTMLDivElement>(null);
  const tx = (value: string) => dashboardText(locale, value);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resize = () => setWidth(Math.max(PAD.l + PAD.r + 1, container.clientWidth));
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  if (data.length === 0) {
    return (
      <div className="flex h-[230px] items-center justify-center text-[13px] text-muted-foreground">
        {tx("Chưa có lượt quét nào trong khoảng này")}
      </div>
    );
  }

  const ticks = niceTicks(Math.max(...data.map((d) => d.value)));
  const yMax = ticks[ticks.length - 1]!;
  const n = data.length;
  const innerWidth = width - PAD.l - PAD.r;

  const x = (i: number) => PAD.l + (n > 1 ? (i / (n - 1)) * innerWidth : innerWidth / 2);
  const y = (v: number) => PAD.t + (1 - v / yMax) * IH;

  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)},${PAD.t + IH} L${x(0).toFixed(1)},${PAD.t + IH} Z`;

  const xLabels = xLabelIndices(n, innerWidth).map((i) => ({ d: data[i]!, i }));

  // ponytail: chỉ vẽ marker khi thưa điểm; dày hơn thì chấm chồng nhau thành vệt.
  const showDots = n <= 45;

  const active = hover === null ? null : data[hover]!;

  function pick(clientX: number, el: SVGSVGElement) {
    const rect = el.getBoundingClientRect();
    setHover(indexFromRatio((clientX - rect.left) / rect.width, n, width));
  }

  return (
    <div ref={containerRef} className="relative min-w-0">
      <svg
        viewBox={`0 0 ${width} ${H}`}
        style={{ width: "100%", height: 260, touchAction: "pan-y" }}
        role="img"
        aria-label={tx("Biểu đồ lượt quét theo ngày")}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
        onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => pick(e.touches[0]!.clientX, e.currentTarget)}
        onTouchMove={(e) => pick(e.touches[0]!.clientX, e.currentTarget)}
        onTouchEnd={() => setHover(null)}
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* trục Y: lưới + nhãn */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)}
              stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke"
            />
            <text
              x={PAD.l - 8} y={y(t)} dy="0.32em" textAnchor="end"
              fontSize="11" fill="var(--muted-foreground)"
            >
              {t.toLocaleString(locale)}
            </text>
          </g>
        ))}

        <path d={area} fill="url(#areaGrad)" />
        <path
          d={line} fill="none" stroke="var(--chart-1)" strokeWidth="2.5"
          strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
        />

        {showDots &&
          data.map((d, i) => (
            <circle
              key={d.date} cx={x(i)} cy={y(d.value)} r="3"
              fill="var(--card)" stroke="var(--chart-1)" strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
            />
          ))}

        {/* crosshair khi hover */}
        {active && (
          <g pointerEvents="none">
            <line
              x1={x(hover!)} x2={x(hover!)} y1={PAD.t} y2={PAD.t + IH}
              stroke="var(--muted-foreground)" strokeWidth="1" strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={x(hover!)} cy={y(active.value)} r="4.5"
              fill="var(--chart-1)" stroke="var(--card)" strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}

        {/* trục X: nhãn ngày */}
        {xLabels.map(({ d, i }) => (
          <text
            key={d.date}
            x={x(i)} y={H - 8}
            textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fontSize="11" fill="var(--muted-foreground)"
          >
            {fmtDay(d.date, locale)}
          </text>
        ))}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-[var(--radius)] border border-border bg-popover px-2.5 py-1.5 text-[12px] shadow-md"
          style={{ left: `${(x(hover!) / width) * 100}%`, top: `${(y(active.value) / H) * 100}%` }}
        >
          <div className="text-muted-foreground">{fmtFull(active.date, locale)}</div>
          <div className="mono font-semibold text-foreground">
            {active.value.toLocaleString(locale)} {tx("lượt quét")}
          </div>
        </div>
      )}
    </div>
  );
}
