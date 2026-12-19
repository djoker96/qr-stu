"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { Lock, Search, X } from "lucide-react";
import { useLocale } from "next-intl";
import { TrialBadge, useTrialFeature } from "./ProTrial";
import styles from "./home-tools.module.css";

export const PUBLIC_URL_DESTINATIONS = [
  { id: "url", label: "URL WEBSITE", name: "URL website", logo: "link", placeholder: "https://website.com" },
  { id: "facebook", label: "FACEBOOK", name: "Facebook", logo: "facebook", placeholder: "https://facebook.com/" },
  { id: "tiktok", label: "TIKTOK", name: "TikTok", logo: "tiktok", placeholder: "https://tiktok.com/@" },
  { id: "instagram", label: "INSTAGRAM", name: "Instagram", logo: "instagram", placeholder: "https://instagram.com/" },
  { id: "youtube", label: "YOUTUBE", name: "YouTube", logo: "youtube", placeholder: "https://youtube.com/" },
] as const;

export type PublicContentChoice = { id: string; label: string; name?: string; logo: string; locked?: boolean };

/** The public tools share the reference's five shortcuts and searchable type sheet. */
export function HomeContentTypes({ active, choices, shortcuts = PUBLIC_URL_DESTINATIONS, moreLogo = "text", onSelect }: { active: string; choices: PublicContentChoice[]; shortcuts?: readonly PublicContentChoice[]; moreLogo?: string; onSelect: (id: string) => void }) {
  const trial = useTrialFeature();
  const vi = useLocale() === "vi";
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const extras = choices.filter(({ id }) => !shortcuts.some((choice) => choice.id === id));
  const all = [...shortcuts.map(({ id, label, name, logo }) => ({ id, label: name ?? label, logo, locked: false })), ...extras];
  const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replaceAll("đ", "d");
  const filtered = all.filter(({ label }) => normalized(label).includes(normalized(query)));
  function select(id: string) { dialog.current?.close(); onSelect(id); }
  return <>
    <div className={styles.destinationTypes} role="group" aria-label={vi ? "Nội dung liên kết" : "Link content"}>
      {shortcuts.map((item) => <button type="button" key={item.id} aria-pressed={active === item.id} onClick={() => select(item.id)}>
        <Image src={`/social/${item.logo}-qr-code-generator-logo.webp`} alt="" width={32} height={32} /><span>{item.label}</span>
      </button>)}
      <button type="button" aria-haspopup="dialog" aria-pressed={extras.some(({ id }) => id === active)} onClick={() => { setQuery(""); dialog.current?.showModal(); }}>
        <Image src={`/social/${moreLogo}-qr-code-generator-logo.webp`} alt="" width={32} height={32} /><span>{vi ? "XEM THÊM" : "MORE"}</span>
      </button>
    </div>
    <dialog ref={dialog} className={styles.typeDialog} aria-labelledby={titleId} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.typeSheet}>
        <h2 id={titleId} className="sr-only">{vi ? "Chọn loại nội dung QR" : "Choose QR content type"}</h2>
        <div className={styles.typeSearch}><Search size={20} /><input autoFocus aria-label={vi ? "Tìm loại mã QR" : "Find QR type"} placeholder={vi ? "Tìm loại mã QR…" : "Search QR types…"} value={query} onChange={(event) => setQuery(event.target.value)} /><button type="button" aria-label={vi ? "Đóng bảng chọn" : "Close type picker"} onClick={() => dialog.current?.close()}><X size={20} /></button></div>
        <div className={styles.typeSheetGrid}>
          {filtered.map((item) => <button type="button" key={item.id} aria-pressed={active === item.id} aria-disabled={item.locked && !trial || undefined} onClick={() => select(item.id)}><Image src={`/social/${item.logo}-qr-code-generator-logo.webp`} alt="" width={42} height={42} /><span>{item.label}</span>{item.locked && (trial ? <TrialBadge /> : <Lock size={12} aria-hidden="true" />)}</button>)}
        </div>
        {!filtered.length && <p role="status">{vi ? "Không tìm thấy loại mã QR" : "No QR types found"}</p>}
      </div>
    </dialog>
  </>;
}
