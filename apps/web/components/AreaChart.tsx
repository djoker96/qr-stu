"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { dashboardText } from "@/lib/dashboard-copy";
import styles from "./AreaChart.module.css";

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
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resize = () => setWidth(Math.max(PAD.l + PAD.r + 1, container.clientWidth));
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="min-w-0">
      {data.length ? (
        <Plot key={`${data[0]!.date}/${data.at(-1)!.date}`} data={data} locale={locale} width={width} />
      ) : (
        <div className="flex h-[230px] items-center justify-center text-[13px] text-muted-foreground">
          {dashboardText(locale, "Chưa có lượt quét nào trong khoảng này")}
        </div>
      )}
    </div>
  );
}

function Plot({ data, locale, width }: { data: DailyPoint[]; locale: string; width: number }) {
  const [cursor, setCursor] = useState<number | null>(null);
  const gradient = useId();
  const tx = (value: string) => dashboardText(locale, value);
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

  const index = cursor ?? n - 1;
  const point = data[index]!;
  const date = fmtFull(point.date, locale);
  const count = `${point.value.toLocaleString(locale)} ${tx("lượt quét")}`;
  const left = (x(index) / width) * 100;
  const top = y(point.value);

  function pick(clientX: number, el: HTMLDivElement) {
    const rect = el.getBoundingClientRect();
    setCursor(indexFromRatio((clientX - rect.left) / rect.width, n, width));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown": setCursor(Math.max(0, index - 1)); break;
      case "ArrowRight":
      case "ArrowUp": setCursor(Math.min(n - 1, index + 1)); break;
      case "Home": setCursor(0); break;
      case "End": setCursor(n - 1); break;
      case "Escape": setCursor(null); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div
      role="slider"
      aria-label={tx("Biểu đồ lượt quét theo ngày")}
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={index + 1}
      aria-valuetext={`${date}, ${count}`}
      tabIndex={0}
      className={`${styles.plot} relative cursor-crosshair rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary-contrast`}
      style={{ touchAction: "pan-y pinch-zoom" }}
      onFocus={() => setCursor(n - 1)}
      onBlur={() => setCursor(null)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.focus({ preventScroll: true });
        pick(event.clientX, event.currentTarget);
      }}
      onPointerMove={event => pick(event.clientX, event.currentTarget)}
      onPointerLeave={event => { if (event.pointerType !== "touch") setCursor(null); }}
      onPointerCancel={() => setCursor(null)}
    >
      <svg viewBox={`0 0 ${width} ${H}`} width="100%" height={H} aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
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

        <g className={styles.series}>
          <path d={area} fill={`url(#${gradient})`} />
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
        </g>

        {cursor !== null && (
          <g pointerEvents="none">
            <line
              x1={x(index)} x2={x(index)} y1={PAD.t} y2={PAD.t + IH}
              stroke="var(--muted-foreground)" strokeWidth="1" strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={x(index)} cy={top} r="10" fill="var(--chart-1)" fillOpacity="0.22" />
            <circle
              cx={x(index)} cy={top} r="4.5"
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
            textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fontSize="11" fill="var(--muted-foreground)"
          >
            {fmtDay(d.date, locale)}
          </text>
        ))}
      </svg>

      {cursor !== null && (
        <div
          role="tooltip"
          className={`${styles.tooltip} pointer-events-none absolute z-10 w-max max-w-full rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md`}
          // Match the anchor within the tooltip to its position in the plot. Both edges stay inside.
          style={{ left: `${left}%`, top, transform: `translate(-${left}%, ${top < 76 ? "14px" : "calc(-100% - 14px)"})` }}
        >
          <div className="text-muted-foreground">{date}</div>
          <div className="mt-0.5 font-semibold tabular-nums">{count}</div>
        </div>
      )}
    </div>
  );
}
