"use client";

import { useId, useState } from "react";
import { Paintbrush, Pipette } from "lucide-react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import tools from "@/components/home-tools.module.css";
import { barcodeFormat, MAX_BARCODE_MARGIN } from "@/lib/barcode-data";
import { BarcodeColorField } from "./barcode-color-field";
import type { BarcodeEditor } from "./use-barcode-editor";
import color from "./barcode-color.module.css";
import styles from "./barcode.module.css";

const TICK_STEP = 2;
const TICKS = Array.from({ length: MAX_BARCODE_MARGIN / TICK_STEP + 1 }, (_, index) => index * TICK_STEP);
const THUMB_WIDTH = 32;
/** Tâm nút kéo của trình duyệt chạy từ nửa bề rộng nút, nên vạch chia phải theo cùng phép tính. */
const tickLeft = (value: number) => `calc(${THUMB_WIDTH / 2}px + (100% - ${THUMB_WIDTH}px) * ${value / MAX_BARCODE_MARGIN})`;

export function BarcodeAppearance({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const id = useId();
  const { design, update } = editor;
  const { label, quietZone } = barcodeFormat(design.format);
  const [recent, setRecent] = useState<string[]>([]);
  const remember = (hex: string) => setRecent((current) => [hex, ...current.filter((item) => item !== hex)].slice(0, 8));
  return (
    <fieldset className={`${styles.fields} ${tools.appearance}`} aria-label={t("stepStyle")}>
      <div className={color.colors}>
        <BarcodeColorField label={t("foreground")} icon={<Pipette size={15} aria-hidden="true" />} value={design.foreground} recent={recent} onChange={(foreground) => update({ foreground })} onUsed={remember} />
        <BarcodeColorField label={t("background")} icon={<Paintbrush size={16} aria-hidden="true" />} value={design.background} recent={recent} onChange={(background) => update({ background })} onUsed={remember} />
      </div>
      <div className={styles.field}>
        <div className={color.slider}>
          <div className={color.track}>
            {TICKS.map((value, index) => {
              const distance = Math.abs(value - design.margin);
              return <span key={value} aria-hidden="true" className={color.tick} style={{ left: tickLeft(value) }} data-major={index % 5 === 0 || undefined} data-near={(distance > 1 && distance <= 3) || undefined} />;
            })}
            <input id={`${id}-margin`} type="range" min="0" max={MAX_BARCODE_MARGIN} value={design.margin} aria-describedby={quietZone ? `${id}-margin-hint` : undefined} onChange={(event) => update({ margin: Number(event.target.value) })} />
          </div>
          <div className={color.reading}>
            <label htmlFor={`${id}-margin`}>{t("margin")}</label>
            <output htmlFor={`${id}-margin`}>{design.margin}</output>
          </div>
        </div>
        {quietZone > 0 && <p id={`${id}-margin-hint`} className={styles.hint} data-warn={design.margin < quietZone || undefined}>{t("marginHint", { label, count: quietZone })}</p>}
      </div>
      {design.format !== "data-matrix" && <Switch checked={design.showText} onChange={(showText) => update({ showText })} label={t("showText")} />}
    </fieldset>
  );
}
