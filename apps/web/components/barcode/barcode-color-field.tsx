"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { Pipette, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { hexToHsv, hsvToHex, isValidHex } from "@/components/ui/color-picker";
import styles from "./barcode-color.module.css";

const PALETTE = [
  "#000000", "#4a4a4a", "#8c8c8c", "#d6d6d6", "#ffffff", "#14305e", "#3f48ad", "#3d87e0",
  "#6cbef5", "#5cbfd3", "#4c9c8f", "#40623f", "#6fae66", "#9bc470", "#c7d655", "#6549b8",
  "#a55cbb", "#ef83a2", "#c5282f", "#d94f49", "#ee774d", "#f2a548", "#f5c773", "#fbee7b",
];

type Hsv = ReturnType<typeof hexToHsv>;
type EyeDropperWindow = Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

const clamp = (value: number, max = 1) => Math.min(max, Math.max(0, value));

export function BarcodeColorField({ label, icon, value, recent, onChange, onUsed }: {
  label: string;
  icon: ReactNode;
  value: string;
  recent: string[];
  onChange: (hex: string) => void;
  /** Gọi khi đóng bảng với một màu mới, để hiện lại ở hàng "vừa dùng". */
  onUsed: (hex: string) => void;
}) {
  const t = useTranslations("Barcode.color");
  const opened = useRef(value);
  return (
    <div className={styles.field}>
      <span className={styles.label}>{icon}{label}</span>
      <span className={styles.line} aria-hidden="true" />
      <Popover.Root onOpenChange={(open) => {
        if (open) opened.current = value;
        else if (opened.current !== value) onUsed(value);
      }}>
        <Popover.Trigger className={styles.trigger} aria-label={`${label}: ${value.toUpperCase()}`}><span style={{ background: value }} /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="top" align="center" sideOffset={10} collisionPadding={12} className="isolate z-50">
            <Popover.Popup className={styles.popup} aria-label={label}>
              <ColorPanel value={value} recent={recent} onChange={onChange} />
              <Popover.Close className={styles.close} aria-label={t("close")}><X size={16} aria-hidden="true" /></Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

function ColorPanel({ value, recent, onChange }: { value: string; recent: string[]; onChange: (hex: string) => void }) {
  const t = useTranslations("Barcode.color");
  // Giữ riêng HSV: màu đen, trắng, xám không mang tông màu nên không suy ngược từ mã hex được.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [draft, setDraft] = useState<string | null>(null);
  const current = hsvToHex(hsv) === value ? hsv : hexToHsv(value);
  const hue = Math.round(current.h) % 360;
  const saturation = Math.round(current.s * 100);
  const brightness = Math.round(current.v * 100);

  const commit = (next: Hsv) => { setHsv(next); setDraft(null); onChange(hsvToHex(next)); };
  const pick = (hex: string) => { setHsv(hexToHsv(hex)); setDraft(null); onChange(hex.toLowerCase()); };

  function drag(move: (x: number, y: number, box: DOMRect) => void) {
    const track = (event: PointerEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      move((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, box);
    };
    return {
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); track(event); },
      onPointerMove: (event: PointerEvent<HTMLDivElement>) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) track(event); },
    };
  }
  const wheel = drag((x, y) => commit({ ...current, h: (Math.atan2(x - 0.5, 0.5 - y) * 180 / Math.PI + 360) % 360 }));
  const shade = drag((x, y) => commit({ ...current, s: clamp(x), v: clamp(1 - y) }));

  function arrows(event: KeyboardEvent, move: (dx: number, dy: number) => void) {
    const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key] ?? [0, 0];
    if (!dx && !dy) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    move(dx * step, dy * step);
  }

  async function pickFromScreen() {
    const EyeDropper = (window as EyeDropperWindow).EyeDropper;
    if (!EyeDropper) return;
    try { pick((await new EyeDropper().open()).sRGBHex); } catch { /* Người dùng bấm Esc để thôi chọn. */ }
  }

  const angle = current.h * Math.PI / 180;
  const swatch = (hex: string) => <button key={hex} type="button" aria-label={hex.toUpperCase()} aria-pressed={hex === value} style={{ background: hex }} onClick={() => pick(hex)} />;

  return <>
    <div className={styles.wheel} {...wheel}>
      <span role="slider" tabIndex={0} aria-label={t("hue")} aria-valuemin={0} aria-valuemax={359} aria-valuenow={hue} aria-valuetext={`${hue}°`}
        className={styles.handle} style={{ left: `${50 + 42.8 * Math.sin(angle)}%`, top: `${50 - 42.8 * Math.cos(angle)}%`, background: hsvToHex({ h: current.h, s: 1, v: 1 }) }}
        onKeyDown={(event) => arrows(event, (dx, dy) => commit({ ...current, h: (current.h + dx + dy + 360) % 360 }))} />
    </div>
    <div className={styles.shade} style={{ backgroundColor: hsvToHex({ h: current.h, s: 1, v: 1 }) }} {...shade}>
      <span role="slider" tabIndex={0} aria-label={t("shade")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={saturation} aria-valuetext={`${saturation}%, ${brightness}%`}
        className={styles.handle} style={{ left: `${current.s * 100}%`, top: `${(1 - current.v) * 100}%`, background: value }}
        onKeyDown={(event) => arrows(event, (dx, dy) => commit({ ...current, s: clamp(current.s + dx / 100), v: clamp(current.v + dy / 100) }))} />
    </div>
    <div className={styles.hexRow}>
      <label className={styles.hex}><span aria-hidden="true">#</span>
        <input type="text" aria-label={t("hex")} autoComplete="off" spellCheck={false} maxLength={7} value={draft ?? value.slice(1).toUpperCase()}
          onChange={(event) => {
            const hex = event.target.value.replace(/[^0-9a-f]/gi, "").slice(0, 6).toUpperCase();
            if (hex.length === 6) pick(`#${hex}`);
            else setDraft(hex);
          }}
          onBlur={() => {
            // Dạng rút gọn 3 ký tự chỉ hiểu khi rời ô, để không chen ngang lúc đang gõ đủ 6.
            if (draft?.length === 3 && isValidHex(draft)) pick(hsvToHex(hexToHsv(draft)));
            else setDraft(null);
          }} />
      </label>
      {"EyeDropper" in window && <button type="button" className={styles.dropper} aria-label={t("eyedropper")} title={t("eyedropper")} onClick={() => void pickFromScreen()}><Pipette size={15} aria-hidden="true" /></button>}
    </div>
    {recent.length > 0 && <div className={styles.swatches} role="group" aria-label={t("recent")}>{recent.map(swatch)}</div>}
    <div className={styles.swatches} role="group" aria-label={t("palette")}>{PALETTE.map(swatch)}</div>
  </>;
}
