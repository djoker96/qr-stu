"use client";

import {
  buildQrScanPreviewDocument,
  type ScanPreviewType,
} from "@/lib/qr-scan-preview";
import { cn } from "@/lib/utils";
import type { QrDesign } from "@qr/qr-core";

export function QrScanPreview({
  type,
  content,
  assetUrls,
  design,
  className,
}: {
  type: ScanPreviewType;
  content: Record<string, unknown>;
  assetUrls: Record<string, string>;
  design?: QrDesign | Record<string, unknown>;
  className?: string;
}) {
  const srcDoc = buildQrScanPreviewDocument({
    type,
    content,
    assetUrls,
    design,
  });
  return (
    <div
      className={cn(
        // Vỏ máy giữ màu cố định (đây là mô phỏng vật lý), nhưng dùng zinc cho khớp hệ xám của app.
        "w-full rounded-[2.1rem] bg-zinc-900 p-1.5 shadow-xl ring-1 ring-inset ring-white/10",
        className,
      )}
      data-scan-preview="phone"
    >
      <div className="mx-auto mb-1.5 h-1.5 w-14 rounded-full bg-zinc-700" />
      <iframe
        title={`Mô phỏng sau khi quét - ${type}`}
        srcDoc={srcDoc}
        sandbox="allow-same-origin"
        // dvh thay vh: iOS Safari không co giãn khung khi thanh địa chỉ ẩn/hiện.
        className="h-[min(58dvh,540px)] min-h-90 w-full rounded-3xl border-0 bg-white"
        data-testid="scan-preview-frame"
      />
      <div className="mx-auto mt-1.5 h-1 w-20 rounded-full bg-zinc-700" />
    </div>
  );
}
