"use client";

import { useId } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { BARCODE_EXPORT_FORMATS, exportExtension, exportWidths } from "@/lib/barcode-export";
import type { BarcodeEditor } from "./use-barcode-editor";
import styles from "./barcode.module.css";

export function BarcodeExportControls({ editor }: { editor: BarcodeEditor }) {
  const t = useTranslations("Barcode");
  const id = useId();
  const { svg, exportFormat, setExportFormat, exportSize, setExportSize, status } = editor;
  const widths = svg ? exportWidths(svg) : [];
  // Cỡ đang chọn có thể trùng bề rộng với cỡ nhỏ hơn và đã được gộp lại.
  const selected = widths.findLast(({ size }) => size <= exportSize)?.size;
  return (
    <div className={styles.export}>
      <div className={`${styles.choices} ${styles.formats}`} role="radiogroup" aria-label={t("export.format")}>
        {BARCODE_EXPORT_FORMATS.map((format) => (
          <label key={format}><input type="radio" name={`${id}-format`} checked={exportFormat === format} onChange={() => setExportFormat(format)} /><span>{exportExtension(format).toUpperCase()}</span></label>
        ))}
      </div>
      <div className={styles.exportRow}>
        {exportFormat !== "svg" && (
          <div className={styles.choices} role="radiogroup" aria-label={t("export.size")}>
            {widths.map(({ size, width }) => (
              <label key={size}><input type="radio" name={`${id}-size`} checked={selected === size} onChange={() => setExportSize(size)} /><span>{width}px</span></label>
            ))}
          </div>
        )}
        <button type="button" className={styles.copy} aria-label={t("export.copy")} title={t("export.copy")} onClick={() => void editor.copyImage()}>
          {status === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        </button>
        <span role="status" className="sr-only">{status === "copied" && t("export.copied")}</span>
      </div>
      {(status === "failed" || status === "copy_failed") && <p role="alert" className={styles.exportError}>{t(status === "failed" ? "export.failed" : "export.copyFailed")}</p>}
    </div>
  );
}
