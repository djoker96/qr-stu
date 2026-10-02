"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronDown, Info, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

// ─── Color math (HSV ↔ hex) ──────────────────────────────────

interface Hsv {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

export function isValidHex(hex: string) {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

function normalizeHex(hex: string): string {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return "#" + h.toLowerCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = normalizeHex(hex).slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return "#" + to(r) + to(g) + to(b);
}

export function hexToHsv(hex: string): Hsv {
  if (!isValidHex(hex)) return { h: 0, s: 0, v: 0 };
  const { r, g, b } = hexToRgb(hex);
  const rr = r / 255,
    gg = g / 255,
    bb = b / 255;
  const max = Math.max(rr, gg, bb),
    min = Math.min(rr, gg, bb);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

// ─── Drag helper ─────────────────────────────────────────────

function useDragTrack(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const track = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    onMove(
      clamp((clientX - r.left) / r.width, 0, 1),
      clamp((clientY - r.top) / r.height, 0, 1),
    );
  };
  return {
    ref,
    onPointerDown: (e: ReactPointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      track(e.clientX, e.clientY);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.buttons !== 1) return;
      track(e.clientX, e.clientY);
    },
  };
}

// ─── Swatch row ──────────────────────────────────────────────

function SwatchRow({
  colors,
  value,
  removable,
  onPick,
  onRemove,
}: {
  colors: string[];
  value: string;
  removable?: boolean;
  onPick: (c: string) => void;
  onRemove?: (c: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          onClick={() => (removable && onRemove ? onRemove(c) : onPick(c))}
          className={cn(
            "group relative size-8 rounded-lg border shadow-sm transition-transform hover:scale-105",
            c.toLowerCase() === value.toLowerCase()
              ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
              : "border-black/10",
          )}
          style={{ backgroundColor: c }}
        >
          {removable && (
            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-foreground text-background">
              <X className="size-2.5" />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── ColorPicker ─────────────────────────────────────────────

export function ColorPicker({
  value,
  onChange,
  label,
  brandColors = [],
  recentColors = [],
  onSaveBrandColors,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  brandColors?: string[];
  recentColors?: string[];
  onSaveBrandColors?: (colors: string[]) => void;
  className?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const [open, setOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const rootRef = useRef<HTMLDivElement>(null);
  const initialRef = useRef(value);

  // Sync internal HSV when the external value changes (and differs).
  useEffect(() => {
    if (!isValidHex(value)) return;
    if (normalizeHex(value) !== hsvToHex(hsv)) setHsv(hexToHsv(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    // Closing on pointerdown can move another trigger before its click finishes.
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  const commit = (next: Hsv) => {
    setHsv(next);
    onChange(hsvToHex(next));
  };

  const satDrag = useDragTrack((x, y) =>
    commit({ ...hsv, s: x, v: 1 - y }),
  );
  const hueDrag = useDragTrack((_x, y) => commit({ ...hsv, h: y * 360 }));

  const hueHex = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  const saveBrand = () => {
    if (!onSaveBrandColors) return;
    const hex = normalizeHex(value);
    if (!isValidHex(hex) || brandColors.some((c) => c.toLowerCase() === hex)) return;
    onSaveBrandColors([...brandColors, hex]);
  };
  const removeBrand = (c: string) =>
    onSaveBrandColors?.(brandColors.filter((x) => x.toLowerCase() !== c.toLowerCase()));

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }}
    >
      {/* Trigger */}
      <button
        type="button"
        aria-label={label ? tx(label) : undefined}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-full items-center gap-2.5 rounded-lg border bg-background px-3 text-left text-sm shadow-sm transition-colors hover:bg-foreground/8"
      >
        <span
          className="size-5 shrink-0 rounded-md border border-black/10"
          style={{ backgroundColor: isValidHex(value) ? value : "#000" }}
        />
        <span className="font-mono lowercase text-foreground">{value}</span>
        <ChevronDown className="ml-auto size-4 text-muted-foreground" />
      </button>

      {/* Popover */}
      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 w-[300px] rounded-xl border bg-popover p-3 shadow-xl">
          <div className="flex gap-2">
            {/* Saturation / value square */}
            <div
              {...satDrag}
              className="relative h-40 flex-1 cursor-crosshair touch-none rounded-lg"
              style={{
                backgroundColor: hueHex,
                backgroundImage:
                  "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
              }}
            >
              <span
                className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                  backgroundColor: hsvToHex(hsv),
                }}
              />
            </div>
            {/* Hue slider */}
            <div
              {...hueDrag}
              className="relative h-40 w-4 cursor-pointer touch-none rounded-full"
              style={{
                backgroundImage:
                  "linear-gradient(to bottom, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)",
              }}
            >
              <span
                className="pointer-events-none absolute left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
                style={{
                  top: `${(hsv.h / 360) * 100}%`,
                  backgroundColor: hueHex,
                }}
              />
            </div>
          </div>

          {/* Hex row */}
          <div className="mt-3 flex items-center gap-2">
            <div className="flex flex-1 items-center rounded-lg border bg-background pl-2.5">
              <span className="text-sm text-muted-foreground">#</span>
              <input
                value={(isValidHex(value) ? normalizeHex(value).slice(1) : value.replace(/^#/, "")).toUpperCase()}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
                  onChange("#" + v);
                }}
                className="h-8 w-full bg-transparent px-1 font-mono text-sm uppercase outline-none"
                maxLength={6}
                aria-label={tx("Mã hex")}
              />
            </div>
            <div className="flex h-8 items-center gap-1 rounded-lg border bg-background px-2 text-xs font-medium text-muted-foreground">
              HEX
              <ChevronDown className="size-3" />
            </div>
            <button
              type="button"
              aria-label={tx("Đặt lại")}
              onClick={() => onChange(initialRef.current)}
              className="flex size-8 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:bg-accent"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>

          {/* Brand colors */}
          {onSaveBrandColors && (
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{tx("Màu thương hiệu")}</span>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <button
                    type="button"
                    aria-label={tx("Lưu màu hiện tại")}
                    onClick={saveBrand}
                    className="flex size-6 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-primary"
                  >
                    <Plus className="size-4" />
                  </button>
                  {brandColors.length > 0 && (
                    <button
                      type="button"
                      aria-label={tx("Chỉnh sửa màu thương hiệu")}
                      onClick={() => setEditingBrand((e) => !e)}
                      className={cn(
                        "flex size-6 items-center justify-center rounded-md transition-colors hover:bg-accent",
                        editingBrand && "bg-accent text-primary",
                      )}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {brandColors.length > 0 ? (
                <div className="mt-2">
                  <SwatchRow
                    colors={brandColors}
                    value={value}
                    removable={editingBrand}
                    onPick={onChange}
                    onRemove={removeBrand}
                  />
                </div>
              ) : (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    {tx("Lưu màu thương hiệu để tái sử dụng trên các mẫu.")}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Recently used colors */}
          {recentColors.length > 0 && (
            <div className="mt-4">
              <span className="text-sm font-semibold">{tx("Màu đã dùng gần đây")}</span>
              <div className="mt-2">
                <SwatchRow colors={recentColors} value={value} onPick={onChange} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
