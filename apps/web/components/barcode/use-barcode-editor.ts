"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { createBarcodeSvg } from "@/lib/barcode";
import { validateBarcode, type BarcodeDesign, type BarcodeFormat, type BarcodeIssue } from "@/lib/barcode-data";
import { barcodeBlob, drawBarcode, saveBlob, type BarcodeExportFormat, type BarcodeExportSize } from "@/lib/barcode-export";
import { decodeMatches, rateScan, type ScanRating } from "@/lib/barcode-scan";

type Rendered = { svg: string; issue: BarcodeIssue | null; saved: { value: string; addon?: string } | null };
export type ExportStatus = "idle" | "working" | "failed" | "copied" | "copy_failed";
export type BarcodeEditor = ReturnType<typeof useBarcodeEditor>;

function render(design: BarcodeDesign): Rendered {
  const checked = validateBarcode(design);
  if (!checked.ok) return { svg: "", issue: checked.issue, saved: null };
  try {
    return { svg: createBarcodeSvg(design), issue: null, saved: { value: checked.value, addon: checked.addon } };
  } catch {
    return { svg: "", issue: { code: "rejected", field: "value" }, saved: null };
  }
}

/** Trạng thái chung của công cụ mã vạch; trang chủ và dashboard chỉ khác lớp vỏ. */
export function useBarcodeEditor(initial: () => BarcodeDesign) {
  const [design, setDesign] = useState(initial);
  // Đổi loại qua lại không làm mất dữ liệu đã nhập cho từng loại.
  const [entries, setEntries] = useState<Partial<Record<BarcodeFormat, Pick<BarcodeDesign, "value" | "addon">>>>({});
  const [scan, setScan] = useState<{ svg: string; rating: ScanRating | null } | null>(null);
  const [exportFormat, setExportFormat] = useState<BarcodeExportFormat>("png");
  const [exportSize, setExportSize] = useState<BarcodeExportSize>(1200);
  const [status, setStatus] = useState<ExportStatus>("idle");

  const deferred = useDeferredValue(design);
  const rendered = useMemo(() => render(deferred), [deferred]);
  const { svg } = rendered;

  useEffect(() => {
    if (!svg) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let rating: ScanRating | null = null;
      try {
        const canvas = await drawBarcode(svg, deferred.background, 0);
        const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
        rating = rateScan(deferred, await decodeMatches(pixels, canvas.width, canvas.height, deferred));
      } catch { /* Không kiểm tra được thì ẩn thanh đo, không báo sai là mã hỏng. */ }
      if (!cancelled) setScan({ svg, rating });
    }, 200);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [svg, deferred]);

  function update(patch: Partial<BarcodeDesign>) {
    setDesign((current) => ({ ...current, ...patch }));
    setStatus("idle");
  }

  function selectFormat(format: BarcodeFormat) {
    if (format === design.format) return;
    const { value, addon } = design;
    setEntries((current) => ({ ...current, [design.format]: { value, addon } }));
    const carried = validateBarcode({ format, value });
    update({ format, ...(entries[format] ?? { value: carried.ok ? value : "", addon: undefined }) });
  }

  function reset(next: BarcodeDesign) {
    setEntries({});
    setDesign(next);
    setStatus("idle");
  }

  async function download(fileName: (format: BarcodeExportFormat) => string) {
    if (!svg || status === "working") return;
    setStatus("working");
    try {
      saveBlob(await barcodeBlob(svg, deferred, exportFormat, exportSize), fileName(exportFormat));
      setStatus("idle");
    } catch { setStatus("failed"); }
  }

  async function copyImage() {
    if (!svg) return;
    try {
      // Safari cần nhận promise ngay trong lượt bấm, không đợi ảnh vẽ xong rồi mới gọi.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": barcodeBlob(svg, deferred, "png", exportSize) })]);
      setStatus("copied");
    } catch { setStatus("copy_failed"); }
  }

  const checked = scan?.svg === svg ? scan : null;
  return {
    design, ...rendered, update, selectFormat, reset,
    /** Bản vẽ đang chậm hơn dữ liệu vừa gõ. */
    pending: deferred !== design,
    checking: Boolean(svg) && !checked,
    rating: svg && checked ? checked.rating : null,
    exportFormat, setExportFormat, exportSize, setExportSize, status, download, copyImage,
  };
}
