"use client";

import { useTranslations } from "next-intl";
import tools from "@/components/home-tools.module.css";
import { barcodeFormat } from "@/lib/barcode-data";
import type { ScanLevel } from "@/lib/barcode-scan";
import type { BarcodeEditor } from "./use-barcode-editor";
import styles from "./barcode.module.css";

const POSITION: Record<ScanLevel, number> = { high: 88, medium: 62, low: 36, unreadable: 9 };

export function BarcodeScanMeter({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const { rating, checking, design } = editor;
  return (
    <div className={`${tools.quality} ${styles.meter}`} role="status" data-empty={!rating || undefined} data-level={rating?.level}>
      <p>{rating ? t(`scan.${rating.level}`) : checking ? t("scan.checking") : ""}</p>
      <div aria-hidden="true"><span>{rating && <i style={{ left: `${POSITION[rating.level]}%`, right: "auto" }} />}</span></div>
      {rating && rating.reasons.length > 0 && (
        <ul>{rating.reasons.map((reason) => <li key={reason}>{t(`scan.reason.${reason}`, { count: barcodeFormat(design.format).quietZone })}</li>)}</ul>
      )}
    </div>
  );
}
