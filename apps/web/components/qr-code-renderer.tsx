"use client";

import { useEffect, useRef, useState } from "react";
import type { QrDesign } from "@qr/qr-core";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";
import {
  TRANSPARENT_BACKGROUND,
  createStyledQrRenderer,
} from "@/lib/qr-renderer";

/**
 * Ô caro báo nền trong suốt — dùng idiom color-mix như lưới điểm ở wizard nên
 * tự đúng cả light lẫn dark mode.
 */
export const CHECKERBOARD =
  "bg-[repeating-conic-gradient(color-mix(in_oklab,var(--foreground)_12%,transparent)_0%_25%,transparent_0%_50%)] bg-size-[16px_16px]";

export function QrCodeRenderer({
  data,
  design,
  logoUrl,
  size = 300,
  className,
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  logoUrl?: string;
  size?: number | "auto";
  className?: string;
}) {
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const containerRef = useRef<HTMLDivElement>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  const renderSize = size === "auto" ? panelWidth : size;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  // Render the fluid homepage preview on its pixel grid. Rescaling an SVG
  // with adjacent clip paths otherwise leaves fine seams between QR modules.
  useEffect(() => {
    if (size !== "auto" || !containerRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect.width ?? 0);
      if (width > 0) setPanelWidth(width);
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [size]);

  useEffect(() => {
    if (!renderSize) return;
    let cancelled = false;
    const container = containerRef.current;
    setStatus("loading");

    void createStyledQrRenderer({ data, design, logoUrl, size: renderSize })
      .then(async (renderer) => {
        if (cancelled || !container) return;
        container.replaceChildren();
        renderer.append(container);
        await renderer.getRawData("svg");
        if (!cancelled) setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      container?.replaceChildren();
    };
  }, [data, design, logoUrl, renderSize]);

  const transparentBackground = design?.background === TRANSPARENT_BACKGROUND;

  return (
    <div
      className={cn(
        "grid w-full place-items-center overflow-hidden [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-full [&_svg]:w-full",
        className,
      )}
      data-qr-renderer="qr-code-styling"
      data-status={status}
      role="img"
      aria-label={tx("Xem trước mã QR")}
    >
      {/* Đứng trước container trong DOM nên luôn nằm dưới mã QR trong cùng ô grid. */}
      {transparentBackground && (
        <span
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 aspect-square w-full rounded-xl",
            CHECKERBOARD,
          )}
        />
      )}
      {/* Skeleton chiếm đúng ô grid của mã QR nên không có nhảy layout khi render xong. */}
      {status !== "ready" && (
        <div className="col-start-1 row-start-1 grid aspect-square w-full place-items-center">
          {status === "error" ? (
            <p className="px-4 text-center text-xs text-destructive">
              {tx("Không thể hiển thị mã QR")}
            </p>
          ) : (
            <Skeleton className="size-full rounded-xl" />
          )}
        </div>
      )}
      <div
        ref={containerRef}
        className={cn(
          "col-start-1 row-start-1 w-full transition-opacity duration-200",
          status !== "ready" && "invisible opacity-0",
        )}
      />
    </div>
  );
}
