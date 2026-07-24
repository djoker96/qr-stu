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
        "w-full rounded-[2rem] border-[6px] border-slate-900 bg-slate-900 p-1 shadow-xl",
        className,
      )}
      data-scan-preview="phone"
    >
      <div className="mx-auto mb-1.5 h-1.5 w-16 rounded-full bg-slate-600" />
      <iframe
        title={`Mô phỏng sau khi quét - ${type}`}
        srcDoc={srcDoc}
        sandbox="allow-same-origin"
        className="h-[min(64vh,620px)] min-h-[480px] w-full rounded-[1.45rem] border-0 bg-white"
        data-testid="scan-preview-frame"
      />
    </div>
  );
}
