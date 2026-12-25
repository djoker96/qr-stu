"use client";

import { useId } from "react";
import Image from "next/image";
import { Check, Images, X } from "lucide-react";
import { QR_BACKGROUND_TEMPLATES, type QrDesign } from "@qr/qr-core/design";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { qrBackgroundName, qrBackgroundUrl } from "@/lib/qr-backgrounds";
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

export function QrBackgroundPicker({ design, onDesign, embedded = false }: {
  design: QrDesign;
  onDesign: (patch: Partial<QrDesign>) => void;
  embedded?: boolean;
}) {
  const locale = useOptionalLocale();
  const t = useOptionalTranslations("App");
  const active = design.backgroundTemplate;
  const title = t("qrBackgroundTitle");
  return (
    <section data-design-section="backgrounds" className={embedded ? undefined : `${styles.templates} rounded-xl border bg-card`}>
      {(!embedded || active) && <div className={styles.templateHeader}>
        {!embedded && <h3><Images size={17} aria-hidden="true" />{title}</h3>}
        <span aria-live="polite">{active && qrBackgroundName(active, locale)}</span>
        {active && (
          <button type="button" onClick={() => onDesign({ backgroundTemplate: undefined, backgroundOpacity: undefined })}>
            <X size={14} aria-hidden="true" />{t("qrBackgroundRemove")}
          </button>
        )}
      </div>}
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
              onClick={() => onDesign({ backgroundTemplate: id, backgroundOpacity: design.backgroundOpacity ?? 100 })}
            >
              <Image src={qrBackgroundUrl(id)} alt="" width={96} height={96} sizes="(max-width: 480px) 18vw, 96px" />
              {id === active && <span className={styles.templateCheck}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
            </button>
          );
        })}
      </div>
      {active && <BackgroundOpacity value={design.backgroundOpacity ?? 100} onChange={(backgroundOpacity) => onDesign({ backgroundOpacity })} />}
    </section>
  );
}
