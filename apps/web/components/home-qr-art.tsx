"use client";

import Image from "next/image";
import { useId, useRef, type ReactNode } from "react";
import {
  Check, CheckCircle2, Cpu, Images, Loader2, Monitor, Move,
  Palette, ScanLine, Sparkles, UploadCloud,
} from "lucide-react";
import { useOptionalTranslations } from "@/lib/intl-client";
import { ART_THEMES, themeUrl } from "@/lib/qr-art/shared";
import { MODELS, type Provider } from "@/lib/qr-art/models";
import { appHref } from "@/lib/urls";
import type { ArtEditor } from "./use-art-qr";
import { useTabMotion } from "./use-tab-motion";
import { Button, buttonVariants } from "./ui/button";
import home from "@/app/home.module.css";
import styles from "./home-qr-art.module.css";

export function HomeImageTabs({ art, selected, onSelect, children }: {
  art: ArtEditor; selected: boolean; onSelect: (selected: boolean) => void; children: ReactNode;
}) {
  const id = useId();
  const t = useOptionalTranslations("App");
  const motion = useTabMotion();
  const select = (index: number) => { motion.moveTo(index); onSelect(index === 1); };
  const tabs = [{ title: t("qrBackgroundTitle"), Icon: Images }, { title: t("artTitle"), Icon: Palette }];
  return (
    <section {...motion.root} className={`${home.templates} rounded-xl border bg-card`} data-art-editor>
      <div className={styles.tabs} role="tablist" aria-label={t("publicStyleImage")}>
        {tabs.map(({ title, Icon }, i) => {
          const active = Number(selected) === i;
          return <button key={title} type="button" role="tab" id={`${id}-tab-${i}`}
            aria-controls={`${id}-panel-${i}`} aria-selected={active} tabIndex={active ? 0 : -1}
            onClick={() => select(i)} onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "End", "Home"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - i;
              select(next);
              document.getElementById(`${id}-tab-${next}`)?.focus();
            }}>
            <Icon size={17} aria-hidden="true" />{title}{active && <span {...motion.indicator} />}
          </button>;
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={selected}>{!selected && children}</div>
      <div role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={!selected}>
        {selected && <ArtControls art={art} />}
      </div>
    </section>
  );
}

function PhotoCrop({ art }: { art: ArtEditor }) {
  const t = useOptionalTranslations("App");
  const drag = useRef<{ x: number; y: number; start: typeof art.crop } | null>(null);
  const { photo, crop, setCrop } = art;
  if (!photo || art.theme) return null;
  const side = Math.min(photo.width, photo.height) * 100 / crop.zoom;
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const origin = `${crop.x}% ${crop.y}%`;
  return <div className={styles.crop}>
    <div className={styles.viewport}
      onPointerDown={(e) => {
        if (art.busy || art.reading) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, start: crop };
      }}
      onPointerMove={(e) => {
        if (!drag.current || art.busy || art.reading) return;
        const { x, y, start } = drag.current;
        const ratio = side * 100 / e.currentTarget.clientWidth;
        setCrop({ ...start,
          x: photo.width > side ? clamp(start.x + (x - e.clientX) * ratio / (photo.width - side)) : 50,
          y: photo.height > side ? clamp(start.y + (y - e.clientY) * ratio / (photo.height - side)) : 50,
        });
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <Image unoptimized src={photo.src} alt={t("artPhoto")} draggable={false} fill
        style={{ objectFit: "cover", objectPosition: origin, transformOrigin: origin, transform: `scale(${crop.zoom / 100})` }} />
      <Move size={22} aria-hidden="true" />
    </div>
    <div className={styles.cropTools}>
      {(["zoom", "x", "y"] as const).map((key) => (
        <label key={key}>{t(`art_${key}`)}
          <input type="range" min={key === "zoom" ? 100 : 0} max={key === "zoom" ? 300 : 100}
            aria-valuetext={`${Math.round(crop[key])}%`} value={Math.round(crop[key])}
            disabled={(key === "x" && photo.width <= side) || (key === "y" && photo.height <= side)}
            onChange={(e) => setCrop({ ...crop, [key]: Number(e.target.value) })} />
        </label>
      ))}
    </div>
  </div>;
}

function ArtControls({ art }: { art: ArtEditor }) {
  const t = useOptionalTranslations("App");
  const slider = useId();
  const hasModels = Boolean(art.access?.providers.length);
  const processing = art.status === "checking";
  return (
    <div className={styles.editor}>
      <fieldset disabled={art.busy || art.reading}>
        <div role="group" aria-label={t("artThemes")} className={`${home.templateGrid} ${home.backgroundGrid}`}>
          {ART_THEMES.map((theme) => <button key={theme} type="button" aria-pressed={theme === art.theme}
            onClick={() => art.choose(theme)} aria-label={t(`art_${theme}`)} title={t(`art_${theme}`)}>
            <Image src={themeUrl(theme)} alt="" width={96} height={96} sizes="(max-width: 480px) 18vw, 96px" />
            {theme === art.theme && <span className={home.templateCheck}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
          </button>)}
        </div>
        <div className={styles.photoRow}>
          {art.photo && <button type="button" aria-pressed={!art.theme} className={styles.photo}
            onClick={() => art.choose(null)} aria-label={t("artPhoto")}>
            <Image src={art.photo.src} alt="" unoptimized width={64} height={64} />
          </button>}
          <label className={styles.drop} onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (!art.busy && !art.reading) void art.upload(e.dataTransfer.files[0]); }}>
            <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" aria-label={t("artUpload")}
              onChange={(event) => { void art.upload(event.target.files?.[0]); event.target.value = ""; }} />
            <UploadCloud size={20} aria-hidden="true" />
            <span>{t("artUpload")}<small>JPG, PNG, WebP · ≤ 8 MB</small></span>
          </label>
        </div>
        <PhotoCrop art={art} />
      </fieldset>
      <div className={home.backgroundOpacity}>
        <div><label htmlFor={slider}>{t("artBlend")}</label><span className="tabular-nums">{art.blend}%</span></div>
        <input type="range" id={slider} min={0} max={100} value={art.blend} aria-valuetext={`${art.blend}%`}
          onChange={(e) => art.setBlend(Number(e.target.value))} />
        <div className="text-xs text-muted-foreground"><span>{t("artMoreQr")}</span><span>{t("artMoreImage")}</span></div>
      </div>
      <div className={styles.method} role="group" aria-label={t("artProcessing")}>
        <button type="button" aria-pressed={!art.ai} disabled={art.busy} onClick={() => art.setAi(false)}>
          <Monitor size={16} aria-hidden="true" />{t("artLocal")}
        </button>
        <button type="button" aria-pressed={art.ai} disabled={art.busy || !hasModels} onClick={() => art.setAi(true)}>
          <Sparkles size={16} aria-hidden="true" />{t("artAi")}
        </button>
      </div>
      {art.ai ? <AiControls art={art} /> : <div className={styles.local}>
        {!art.error && <div className={styles.localStatus} data-ready={Boolean(art.png)}>
          {processing ? <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />
            : art.png ? <CheckCircle2 size={16} aria-hidden="true" /> : <ScanLine size={16} aria-hidden="true" />}
          {processing ? t("artProcessingNow") : art.png ? t("artReady") : t(`art_${art.status}`)}
        </div>}
        <p className={styles.hint}>{t("artPrivate")} {art.access && !hasModels && t("artOffline")}</p>
        {processing && <div className={styles.progress} role="progressbar" aria-label={t("artLocal")} />}
      </div>}
      {art.error && <p role="alert" className="mt-2 text-sm text-destructive">{t(`art_${art.error}`)}</p>}
    </div>
  );
}

function AiControls({ art }: { art: ArtEditor }) {
  const t = useOptionalTranslations("App");
  const { access, provider } = art;
  if (!provider || !access) return <p className={styles.hint}>{t("artOffline")}</p>;
  const { quota } = access;
  return <div className={styles.ai}>
    <label><Cpu size={16} aria-hidden="true" />{t("artModel")}
      <select disabled={art.busy} value={provider} onChange={(e) => art.setSelected(e.target.value as Provider)}>
        {access.providers.map((p) => <option key={p} value={p}>{MODELS[p].name}</option>)}
      </select>
    </label>
    <p>{t("artConsent", { name: MODELS[provider].name })}</p>
    {quota ? <>
      <div className="text-sm font-medium">{t(quota.period === "lifetime" ? "artLifetime" : "artMonthly", {
        remaining: quota.remaining, limit: quota.limit,
      })}</div>
      <Button type="button" className="w-full min-h-11 h-auto whitespace-normal" disabled={!art.canGenerate} onClick={() => void art.generate()}>
        {art.busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {t(art.busy ? "art_generating" : "artGenerate")}
      </Button>
    </> : <a href={appHref("/login?next=%2Fqr-art%2Freturn")} target="_blank" rel="noopener noreferrer"
      onClick={art.startLogin} className={buttonVariants({ variant: "outline" })}>
      {t("artLogin")}
    </a>}
  </div>;
}

export function ArtPreview({ art }: { art: ArtEditor }) {
  const t = useOptionalTranslations("App");
  const { x, y, zoom } = art.position;
  const position = `${x}% ${y}%`;
  return <div className={styles.preview} style={{ padding: 0 }} data-art-preview aria-busy={art.status === "checking" || art.busy}>
    {art.png ? <Image alt={t("artTitle")} unoptimized src={art.png} width={1200} height={1200} />
      : <div className={styles.unverified}>
        <Image unoptimized alt="" src={art.source} fill style={{
          objectFit: "cover", objectPosition: position, transformOrigin: position, transform: `scale(${zoom / 100})`,
        }} />
      </div>}
  </div>;
}

export function ArtReadiness({ art }: { art: ArtEditor }) {
  const t = useOptionalTranslations("App");
  const Icon = art.png ? CheckCircle2 : ["checking", "generating"].includes(art.status) ? Loader2 : ScanLine;
  return <div className={styles.readiness}>
    <div role="status" data-verified={Boolean(art.png)}>
      <Icon size={16} className={Icon === Loader2 ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
      <span>{t(`art_${art.status}`)}</span>
    </div>
    <small>PNG · 1200 × 1200 px</small>
  </div>;
}
