"use client";

import { BatteryFull, Lock, RotateCw, SignalHigh, WifiHigh } from "lucide-react";
import {
  buildQrScanPreviewDocument,
  type ScanPreviewType,
} from "@/lib/qr-scan-preview";
import { cn } from "@/lib/utils";
import type { QrDesign } from "@qr/qr-core";
import { dashboardText } from "@/lib/dashboard-copy";

/** Giờ cố định: lấy giờ thật sẽ lệch hydration giữa server và client. */
const MOCK_CLOCK = "10:24";

/** Địa chỉ hiện trên thanh trình duyệt — chỉ nhận http/https, bỏ phần scheme. */
function browserAddress(data?: string): string | undefined {
  if (!data) return undefined;
  try {
    const url = new URL(data);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.host + (url.pathname === "/" ? "" : url.pathname);
  } catch {
    return undefined;
  }
}

export function QrScanPreview({
  type,
  content,
  assetUrls,
  design,
  locale,
  data,
  label,
  className,
}: {
  type: ScanPreviewType;
  content: Record<string, unknown>;
  assetUrls: Record<string, string>;
  design?: QrDesign | Record<string, unknown>;
  locale?: string;
  /** Chuỗi mã hoá trong QR — dùng dựng thanh địa chỉ cho đúng đích thật. */
  data?: string;
  /** Tên loại QR bằng tiếng Việt cho nhãn trợ năng của iframe. */
  label?: string;
  className?: string;
}) {
  const tx = (value: string, vars?: Record<string, string | number>) =>
    dashboardText(locale ?? "vi", value, vars);
  const srcDoc = buildQrScanPreviewDocument({
    type,
    content,
    assetUrls,
    design,
    locale,
  });
  // Wi‑Fi không mở trình duyệt: hệ điều hành hiện hộp thoại kết nối.
  const address = type === "wifi" ? undefined : browserAddress(data);

  return (
    <div
      className={cn("mx-auto w-[320px] max-w-full", className)}
      data-scan-preview="phone"
    >
      {/*
        Vỏ máy giữ tông tối cố định vì đây là mô phỏng một vật thật, không đổi
        theo theme. Thứ phải đổi theo theme là đường tách vỏ máy khỏi card:
        ring + shadow lấy từ --foreground nên dark mode không bị chìm vào nền.
      */}
      <div className="relative h-[693px] rounded-[2.3rem] bg-[linear-gradient(160deg,var(--color-zinc-700),var(--color-zinc-900)_45%,var(--color-zinc-950))] p-2 shadow-[0_20px_50px_-18px_color-mix(in_oklab,var(--foreground)_45%,transparent)] ring-1 ring-foreground/12">
        {/* Gờ sáng mép trên: tách vỏ máy khỏi màn hình, thay cho viền phẳng. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[2.3rem] ring-1 ring-inset ring-white/12"
        />

        <div className="relative flex h-full flex-col overflow-hidden rounded-[1.7rem] bg-white">
          {/* Chrome của máy luôn sáng: trang được mô phỏng là trang public nền sáng. */}
          <div
            aria-hidden
            className="flex items-center justify-between bg-zinc-100 px-4 pt-2 pb-1 text-[11px] font-semibold text-zinc-900 tabular-nums"
          >
            <span>{MOCK_CLOCK}</span>
            {/* Dynamic island — mốc nhận dạng thiết bị, đặt giữa hai cụm status. */}
            <span className="h-4.5 w-18 rounded-full bg-zinc-950" />
            <span className="flex items-center gap-1 text-zinc-800">
              <SignalHigh className="size-3.5" />
              <WifiHigh className="size-3.5" />
              <BatteryFull className="size-4" />
            </span>
          </div>

          {address ? (
            <div
              aria-hidden
              className="flex items-center gap-2 bg-zinc-100 px-3 pt-1.5 pb-2.5"
            >
              <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-zinc-700 ring-1 ring-zinc-900/8">
                <Lock className="size-3 shrink-0 text-zinc-500" />
                <span className="truncate">{address}</span>
              </span>
              <RotateCw className="size-3.5 shrink-0 text-zinc-500" />
            </div>
          ) : (
            <div
              aria-hidden
              className="flex items-center gap-1.5 bg-zinc-100 px-4 pt-1.5 pb-2.5 text-[11px] font-medium text-zinc-600"
            >
              <WifiHigh className="size-3.5 shrink-0 text-zinc-500" />
              {tx("Hộp thoại hệ thống, không mở trình duyệt")}
            </div>
          )}

          <iframe
            title={tx("Mô phỏng sau khi quét - {label}", { label: label ?? type })}
            srcDoc={srcDoc}
            sandbox="allow-same-origin"
            referrerPolicy="no-referrer"
            className="min-h-0 w-full flex-1 border-0 bg-white"
            data-testid="scan-preview-frame"
          />

          {/*
            Vạch home có dải riêng thay vì đè lên trang: nội dung mô phỏng cao
            hơn khung nên vạch nổi luôn cắt ngang chữ ở đáy, trông như lỗi.
            Dải này cũng đóng khung nội dung cân với chrome ở trên.
          */}
          <div aria-hidden className="flex justify-center bg-zinc-100 pt-1.5 pb-2">
            <span className="h-1 w-28 rounded-full bg-zinc-900/25" />
          </div>
        </div>
      </div>
    </div>
  );
}
