"use client";

import { Check, LayoutGrid, Shuffle, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { QrDesign } from "@qr/qr-core";
import { QrCodeRenderer } from "./qr-code-renderer";
import styles from "@/app/home.module.css";

type TemplateStyle = Pick<QrDesign, "dots" | "cornerSquare" | "cornerDot" | "foreground" | "background" | "gradient">;
type Template = { vi: string; en: string; design: TemplateStyle };

const linear = (color: string, rotation = 45) => ({ type: "linear" as const, color, rotation });

export const CLASSIC_QR_STYLE: TemplateStyle = {
  dots: "extra-rounded", cornerSquare: "rounded", cornerDot: "square",
  foreground: "#222222", background: "#ffffff", gradient: undefined,
};

// Only apply the ink, paper and geometry. Keep the user's frame, logo and print margin.
const templates: Template[] = [
  { vi: "Cổ điển", en: "Classic", design: CLASSIC_QR_STYLE },
  { vi: "Tử đằng", en: "Wisteria", design: {
    dots: "rounded", cornerSquare: "extra-rounded", cornerDot: "dot",
    foreground: "#3431ba", background: "#f2edff", gradient: linear("#a022c2"),
  } },
  { vi: "Đại dương", en: "Ocean", design: {
    dots: "dots", cornerSquare: "dot", cornerDot: "dot",
    foreground: "#113891", background: "#e5f6ff", gradient: linear("#007e9a", 70),
  } },
  { vi: "Trà xanh", en: "Matcha", design: {
    dots: "classy-rounded", cornerSquare: "classy-rounded", cornerDot: "square",
    foreground: "#104634", background: "#ecf8df", gradient: linear("#498013"),
  } },
  { vi: "Hoàng hôn", en: "Sunset", design: {
    dots: "extra-rounded", cornerSquare: "rounded", cornerDot: "dot",
    foreground: "#b51658", background: "#fff0e6", gradient: linear("#d64b04", 65),
  } },
  { vi: "Hổ phách", en: "Amber", design: {
    dots: "rounded", cornerSquare: "rounded", cornerDot: "square",
    foreground: "#6f300b", background: "#ffefc6", gradient: linear("#ae5a05"),
  } },
  { vi: "Anh đào", en: "Cherry", design: {
    dots: "dots", cornerSquare: "extra-rounded", cornerDot: "heart",
    foreground: "#950b41", background: "#ffe7ef", gradient: linear("#d61066", 110),
  } },
  { vi: "Lam ngọc", en: "Jade", design: {
    dots: "extra-rounded", cornerSquare: "classy", cornerDot: "dot",
    foreground: "#063b54", background: "#def9f2", gradient: linear("#008463", 60),
  } },
  { vi: "Chàm", en: "Indigo", design: {
    dots: "square", cornerSquare: "square", cornerDot: "square",
    foreground: "#202157", background: "#e5ebff", gradient: linear("#2d54cc"),
  } },
  { vi: "Mận tím", en: "Plum", design: {
    dots: "classy", cornerSquare: "classy-rounded", cornerDot: "dot",
    foreground: "#4d166e", background: "#fbe9ff", gradient: linear("#a31d79"),
  } },
  { vi: "Thủy triều", en: "Tide", design: {
    dots: "rounded", cornerSquare: "dot", cornerDot: "dot",
    foreground: "#044f74", background: "#e1f6fc", gradient: linear("#00334b", 130),
  } },
  { vi: "Đất nung", en: "Terracotta", design: {
    dots: "classy-rounded", cornerSquare: "rounded", cornerDot: "diamond",
    foreground: "#842c26", background: "#ffebe3", gradient: linear("#b94a26", 120),
  } },
  { vi: "Cực quang", en: "Aurora", design: {
    dots: "extra-rounded", cornerSquare: "extra-rounded", cornerDot: "square",
    foreground: "#5921bf", background: "#efefff", gradient: linear("#0068bf", 115),
  } },
  { vi: "Rừng thông", en: "Pine", design: {
    dots: "dots", cornerSquare: "rounded", cornerDot: "square",
    foreground: "#063f33", background: "#e3f4e9", gradient: linear("#057b53", 20),
  } },
];

function matches(style: TemplateStyle, design: QrDesign) {
  return style.dots === design.dots && style.cornerSquare === design.cornerSquare &&
    style.cornerDot === design.cornerDot && style.foreground === design.foreground &&
    style.background === design.background && style.gradient?.color === design.gradient?.color &&
    style.gradient?.type === design.gradient?.type && style.gradient?.rotation === design.gradient?.rotation;
}

export function HomeQrTemplates({ design, onDesign, onCustomize }: {
  design: QrDesign;
  onDesign: (style: TemplateStyle) => void;
  onCustomize: () => void;
}) {
  const t = useTranslations("App");
  const language = useLocale() === "vi" ? "vi" : "en";
  const active = templates.find((template) => matches(template.design, design));

  function shuffle() {
    const others = templates.filter((template) => template !== active);
    onDesign(others[Math.floor(Math.random() * others.length)]!.design);
  }

  return (
    <section data-design-section="templates" className={styles.templates}>
      <div className={styles.templateHeader}>
        <h3><LayoutGrid size={17} aria-hidden="true" />{t("publicTemplatesTitle")}</h3>
        <span aria-live="polite">{active?.[language]}</span>
        <button type="button" onClick={shuffle}>
          <Shuffle size={14} aria-hidden="true" />{t("publicRandomTemplate")}
        </button>
      </div>
      <div className={styles.templateGrid}>
        {templates.map((template, index) => (
          <button
            key={template.en}
            type="button"
            title={template[language]}
            aria-label={`${t("publicTemplateLabel", { number: index + 1 })} · ${template[language]}`}
            aria-pressed={template === active}
            onClick={() => onDesign(template.design)}
            style={{ backgroundColor: template.design.background }}
          >
            <QrCodeRenderer data="https://qr-stu.com" design={template.design} size="auto" />
            {template === active && <span className={styles.templateCheck}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
          </button>
        ))}
        <button type="button" className={styles.customTemplate} aria-label={t("publicMoreStyles")} onClick={onCustomize}>
          <SlidersHorizontal size={24} aria-hidden="true" />
          <span>{language === "vi" ? "Tùy chỉnh" : "Customize"}</span>
        </button>
      </div>
    </section>
  );
}
