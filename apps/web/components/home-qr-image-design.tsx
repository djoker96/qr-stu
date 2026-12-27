"use client";

import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { useOptionalTranslations } from "@/lib/intl-client";
import { BackgroundOpacity } from "./qr-background-picker";
import styles from "./home-tools.module.css";

export function HomeQrImageDesign({ image, onImage, opacity, onOpacity, disabled }: {
  image: string;
  disabled: boolean;
  onImage: (image: string) => void;
  opacity: number;
  onOpacity: (value: number) => void;
}) {
  const t = useOptionalTranslations("App");
  const title = t("qrPresetBackground");
  const choices = ["marble", "swirl", "grass", "water", "brick", "leaves", "ocean", "sand"];
  return <fieldset disabled={disabled} className={styles.imageDesign}>
    <h4><ImageIcon size={18} aria-hidden="true" />{title}</h4>
    <div className={styles.backgroundChoices}>
      {choices.map((name) => <button type="button" key={name} aria-label={`${title} ${name}`} aria-pressed={image === `/marketing/reference/background-${name}.webp`} onClick={() => onImage(`/marketing/reference/background-${name}.webp`)}><Image src={`/marketing/reference/background-${name}.webp`} alt="" width={38} height={38} /></button>)}
      {["instagram", "facebook", "tiktok", "linkedin", "whatsapp", "twitter", "telegram", "snapchat"].map((name) => {
        const source = name === "twitter" || name === "snapchat" ? `/social/${name === "twitter" ? "twitter-x" : name}-qr-code-generator-logo.webp` : `/social/${name}.svg`;
        return <button type="button" key={name} aria-label={`${title} ${name}`} aria-pressed={image === source} onClick={() => onImage(source)}><Image unoptimized src={source} alt="" width={28} height={28} /></button>;
      })}
      {["🌻", "🌷", "💐", "🌹", "🌸", "🎁", "🍔", "🍿"].map((emoji) => <button type="button" key={emoji} aria-label={`${title} ${emoji}`} onClick={() => {
        const canvas = document.createElement("canvas"); canvas.width = canvas.height = 400;
        const context = canvas.getContext("2d"); if (!context) return;
        context.fillStyle = "#fff"; context.fillRect(0, 0, 400, 400); context.font = "280px system-ui"; context.textAlign = "center"; context.textBaseline = "middle"; context.fillText(emoji, 200, 220); onImage(canvas.toDataURL("image/png"));
      }}>{emoji}</button>)}
    </div>
    {image && <BackgroundOpacity value={opacity} onChange={onOpacity} />}
  </fieldset>;
}
