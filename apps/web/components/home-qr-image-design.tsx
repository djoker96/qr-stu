"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon, UploadCloud } from "lucide-react";
import { useLocale } from "next-intl";
import { BackgroundOpacity } from "./qr-background-picker";
import styles from "./home-tools.module.css";

export function HomeQrImageDesign({ image, onImage, opacity, onOpacity }: {
  image: string;
  onImage: (image: string) => void;
  opacity: number;
  onOpacity: (value: number) => void;
}) {
  const vi = useLocale() === "vi";
  const [error, setError] = useState("");
  const choices = ["marble", "swirl", "grass", "water", "brick", "leaves", "ocean", "sand"];
  function load(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setError(vi ? "Chọn ảnh JPG, PNG, WebP hoặc SVG tối đa 8 MB." : "Choose a JPG, PNG, WebP or SVG image up to 8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") { onImage(reader.result); setError(""); } };
    reader.onerror = () => setError(vi ? "Không đọc được ảnh. Hãy thử lại." : "Could not read the image. Please try again.");
    reader.readAsDataURL(file);
  }
  return <div className={styles.imageDesign}>
    <h4><ImageIcon size={18} />{vi ? "Ảnh nền" : "Background image"}</h4>
    <div className={styles.imageDesignGrid}>
      <label className={styles.upload} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); load(event.dataTransfer.files[0]); }}>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" aria-label={vi ? "Chọn ảnh nền QR" : "Choose QR background image"} onChange={(event) => load(event.target.files?.[0])} />
        {image ? <Image unoptimized width={400} height={400} src={image} alt={vi ? "Ảnh nền đã chọn" : "Selected background"} /> : <><UploadCloud size={27} /><span>{vi ? "Thả một tệp hoặc chọn một hình ảnh" : "Drop a file or choose an image"}</span><small>JPEG, JPG, PNG, WEBP, SVG</small></>}
      </label>
      <div className={styles.backgroundChoices}>
        {choices.map((name) => <button type="button" key={name} aria-label={`${vi ? "Ảnh nền" : "Background"} ${name}`} aria-pressed={image === `/marketing/reference/background-${name}.webp`} onClick={() => onImage(`/marketing/reference/background-${name}.webp`)}><Image src={`/marketing/reference/background-${name}.webp`} alt="" width={38} height={38} /></button>)}
        {["instagram", "facebook", "tiktok", "linkedin", "whatsapp", "twitter", "telegram", "snapchat"].map((name) => {
          const source = name === "twitter" || name === "snapchat" ? `/social/${name === "twitter" ? "twitter-x" : name}-qr-code-generator-logo.webp` : `/social/${name}.svg`;
          return <button type="button" key={name} aria-label={`${vi ? "Ảnh nền" : "Background"} ${name}`} aria-pressed={image === source} onClick={() => onImage(source)}><Image unoptimized src={source} alt="" width={28} height={28} /></button>;
        })}
        {["🌻", "🌷", "💐", "🌹", "🌸", "🎁", "🍔", "🍿"].map((emoji) => <button type="button" key={emoji} aria-label={`${vi ? "Ảnh nền" : "Background"} ${emoji}`} onClick={() => {
          const canvas = document.createElement("canvas"); canvas.width = canvas.height = 400;
          const context = canvas.getContext("2d"); if (!context) return;
          context.fillStyle = "#fff"; context.fillRect(0, 0, 400, 400); context.font = "280px system-ui"; context.textAlign = "center"; context.textBaseline = "middle"; context.fillText(emoji, 200, 220); onImage(canvas.toDataURL("image/png"));
        }}>{emoji}</button>)}
      </div>
    </div>
    {image && <BackgroundOpacity value={opacity} onChange={onOpacity} />}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </div>;
}
