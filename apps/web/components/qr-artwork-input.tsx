"use client";

import Image from "next/image";
import { useEffect, useId, useState } from "react";
import { ImagePlus, Loader2, UploadCloud, X } from "lucide-react";
import { useOptionalTranslations } from "@/lib/intl-client";
import { createPreviewUrl, QR_IMAGE_LIMITS, QR_IMAGE_TYPES, type ArtworkKind } from "@/lib/qr-artwork";
import { prepareQrImage } from "@/lib/prepare-qr-image";
import { cn } from "@/lib/utils";
import type { DesignArtwork } from "@/app/(app)/workspaces/[id]/qr/new/use-design-artwork";

export function QrArtworkInput({ kind, artwork, onChange, savedUrl, disabled }: {
  kind: ArtworkKind;
  artwork: DesignArtwork;
  onChange: () => void;
  savedUrl?: string;
  disabled?: boolean;
}) {
  const t = useOptionalTranslations("App");
  const id = useId();
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const background = kind === "background";
  const mb = QR_IMAGE_LIMITS[kind] / (1024 * 1024);
  const pending = artwork.images[kind];
  const [thumbnail, setThumbnail] = useState<string>();
  const image = pending ? thumbnail : savedUrl;
  const label = t(background ? "qrUploadBackground" : "qrUploadLogo");
  const blocked = disabled || artwork.busy;

  useEffect(() => {
    const url = pending && createPreviewUrl(pending);
    setThumbnail(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [pending]);

  async function choose(file?: File) {
    if (!file || blocked) return;
    setError("");
    setLoading(true);
    artwork.setBusy(true);
    try {
      const source = await prepareQrImage(file, kind, artwork.images[background ? "logo" : "background"]);
      artwork.setImage(kind, source);
      onChange();
    } catch (reason) {
      const key = reason instanceof Error ? reason.message : "";
      setError(t(["qrImageLimit", "qrImageSvgLimit", "qrImageDraftLimit"].includes(key) ? key : "qrImageInvalid", { mb }));
    } finally {
      artwork.setBusy(false);
      setLoading(false);
    }
  }

  return (
    <div className={cn("min-w-0", background && "mt-4")}>
      <div className="flex items-center gap-2">
        <label
          className={cn(
            "relative flex min-h-20 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-primary/45 bg-background/80 px-3 py-3 hover:border-primary hover:bg-primary/5 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
            dragging && "border-primary bg-primary/10",
            blocked && "cursor-wait opacity-70",
          )}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); void choose(event.dataTransfer.files[0]); }}
        >
          <input
            className="sr-only"
            type="file"
            aria-label={image ? t(background ? "qrChangeBackground" : "qrChangeLogo") : label}
            aria-describedby={id}
            accept={QR_IMAGE_TYPES.join(",")}
            disabled={blocked}
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {image ? (
            <Image unoptimized src={image} width={56} height={56} alt="" className="size-14 shrink-0 rounded-lg border bg-white object-contain" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <UploadCloud className="size-5" aria-hidden="true" />
            </span>
          )}
          <span className="grid min-w-0 gap-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-primary-contrast" aria-live="polite">
              {loading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : image && <ImagePlus aria-hidden="true" className="size-4 shrink-0" />}
              {loading ? t("qrImageProcessing") : image ? t(background ? "qrChangeBackground" : "qrChangeLogo") : label}
            </span>
            <span id={id} className="text-xs leading-relaxed text-muted-foreground">
              {t("qrImageHint", { mb })}
            </span>
          </span>
        </label>
        {!background && image && (
          <button type="button" aria-label={t("qrRemoveLogo")} title={t("qrRemoveLogo")} disabled={blocked}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-muted hover:bg-foreground/10"
            onClick={() => { setError(""); artwork.setImage(kind); onChange(); }}>
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}
