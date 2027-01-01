"use client";

import { useId, type ReactNode } from "react";
import Image from "next/image";
import { Check, Frame, X } from "lucide-react";
import { QR_BACKGROUND_TEMPLATES, type QrDesign } from "@qr/qr-core/design";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { qrBackgroundName, qrBackgroundUrl } from "@/lib/qr-backgrounds";
import type { DesignArtwork } from "@/app/(app)/workspaces/[id]/qr/new/use-design-artwork";
import { QrArtworkInput } from "./qr-artwork-input";
import styles from "@/app/home.module.css";

export function BackgroundOpacity({ value, onChange }: {
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const t = useOptionalTranslations("App");
  return (
    <div className={styles.backgroundOpacity}>
      <div>
        <label htmlFor={id}>{t("qrBackgroundOpacity")}</label>
        <span className="tabular-nums">{value}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={value}
        aria-valuetext={`${value}%`}
        aria-describedby={`${id}-limits`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div id={`${id}-limits`} className="text-xs text-muted-foreground">
        <span>{t("qrBackgroundHidden")}</span>
        <span>{t("qrBackgroundVisible")}</span>
      </div>
    </div>
  );
}

export function QrBackgroundPicker({ design, onDesign, artwork, children, embedded = false }: {
  design: QrDesign;
  artwork: DesignArtwork;
  onDesign: (patch: Partial<QrDesign>) => void;
  children?: ReactNode;
  embedded?: boolean;
}) {
  const locale = useOptionalLocale();
  const t = useOptionalTranslations("App");
  const active = design.backgroundTemplate;
  const custom = artwork.images.background;
  const selected = !!(active || custom);
  const title = t("qrBackgroundTitle");
  function select(backgroundTemplate?: QrDesign["backgroundTemplate"]) {
    artwork.setImage("background");
    onDesign({
      backgroundTemplate, backgroundFileId: undefined,
      backgroundOpacity: backgroundTemplate ? design.backgroundOpacity ?? 100 : undefined,
    });
  }
  return (
    <section data-design-section="backgrounds" className={embedded ? undefined : `${styles.templates} rounded-xl border bg-card`}>
      <div className={styles.templateHeader}>
        <h3><Frame size={17} aria-hidden="true" />{title}</h3>
        <span aria-live="polite">{custom ? t("qrCustomBackground") : active && qrBackgroundName(active, locale)}</span>
        {selected && (
          <button type="button" disabled={artwork.busy} onClick={() => select()}>
            <X size={14} aria-hidden="true" />{t("qrBackgroundRemove")}
          </button>
        )}
      </div>
      <div className={`${styles.templateGrid} ${styles.backgroundGrid}`} role="group" aria-label={title}>
        {QR_BACKGROUND_TEMPLATES.map((id) => {
          const name = qrBackgroundName(id, locale);
          return (
            <button
              key={id}
              type="button"
              title={name}
              aria-label={t("qrBackgroundLabel", { name })}
              aria-pressed={id === active}
              disabled={artwork.busy}
              onClick={() => select(id)}
            >
              <Image src={qrBackgroundUrl(id)} alt="" width={96} height={96} sizes="(max-width: 480px) 18vw, 96px" />
              {id === active && <span className={styles.templateCheck}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
            </button>
          );
        })}
      </div>
      {selected && <BackgroundOpacity value={design.backgroundOpacity ?? 100} onChange={(backgroundOpacity) => onDesign({ backgroundOpacity })} />}
      {children}
      <QrArtworkInput key={active ?? (custom ? "custom" : "empty")} kind="background" artwork={artwork}
        onChange={() => onDesign({ backgroundTemplate: undefined, backgroundFileId: undefined, backgroundOpacity: design.backgroundOpacity ?? 100 })} />
    </section>
  );
}
