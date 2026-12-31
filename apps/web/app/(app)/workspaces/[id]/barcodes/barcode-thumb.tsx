"use client";

import { useMemo } from "react";
import { ScanBarcode } from "lucide-react";
import { createBarcodeSvg } from "@/lib/barcode";
import { barcodeDataUrl } from "@/lib/barcode-export";
import { savedBarcodeDesign, type SavedBarcode } from "@/lib/barcode-record";

export default function BarcodeThumb({ item }: { item: SavedBarcode }) {
  const svg = useMemo(() => {
    try { return createBarcodeSvg({ ...savedBarcodeDesign(item), showText: false }); }
    catch { return null; }
  }, [item]);
  if (!svg) return <ScanBarcode className="size-5 text-muted-foreground" aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL sinh tại chỗ, không cần tối ưu
  return <img src={barcodeDataUrl(svg)} alt="" className="size-full object-contain" />;
}
