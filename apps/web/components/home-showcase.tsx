"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChevronsLeftRight, Pause, Play } from "lucide-react";
import { QR_BACKGROUND_TEMPLATES } from "@qr/qr-core/design";
import { useOptionalLocale } from "@/lib/intl-client";
import { QR_BACKGROUNDS, qrBackgroundName, qrBackgroundUrl } from "@/lib/qr-backgrounds";
import styles from "@/app/home.module.css";

export function HomeImageComparison({ beforeLabel, afterLabel, label }: { beforeLabel: string; afterLabel: string; label: string }) {
  const [position, setPosition] = useState(50);

  return (
    <div className={styles.imageComparison}>
      <Image src="/marketing/home/comparison/after.webp" alt={afterLabel} fill sizes="(min-width: 1200px) 1160px, 95vw" />
      <div className={styles.beforeImage} style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        <Image src="/marketing/home/comparison/before.webp" alt={beforeLabel} fill sizes="(min-width: 1200px) 1160px, 95vw" />
      </div>
      <div className={styles.comparisonHandle} style={{ left: `${position}%` }} aria-hidden="true"><ChevronsLeftRight /></div>
      <span className={styles.beforeLabel}>{beforeLabel}</span>
      <span className={styles.afterLabel}>{afterLabel}</span>
      <input aria-label={label} type="range" min="0" max="100" value={position} onChange={(event) => setPosition(Number(event.target.value))} />
    </div>
  );
}

// The three vector codes point to https://qr-stu.com and stay sharp over the glass artwork.
// Show the newest artwork first while keeping the picker order stable.
const GALLERY_SAMPLES = [...QR_BACKGROUND_TEMPLATES, ...QR_BACKGROUND_TEMPLATES].reverse();

export function HomeGallery({ exampleLabel, pauseLabel, playLabel }: { exampleLabel: string; pauseLabel: string; playLabel: string }) {
  const locale = useOptionalLocale();
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const gallery = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = gallery.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={gallery} className={styles.gallery}>
      <div className={styles.galleryTrack} data-paused={paused || !visible || undefined}>
        {GALLERY_SAMPLES.map((id, index) => (
          <div key={`${id}-${index}`} className={styles.galleryImage} aria-hidden={index >= QR_BACKGROUND_TEMPLATES.length || undefined}>
            <Image src={qrBackgroundUrl(id)} alt={index < QR_BACKGROUND_TEMPLATES.length ? `${exampleLabel} ${qrBackgroundName(id, locale)}` : ""} width={230} height={230} sizes="230px" />
            <Image src={`/marketing/home/gallery/${QR_BACKGROUNDS[id].code}.svg`} alt="" width={164} height={164} className={styles.galleryCode} />
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? playLabel : pauseLabel}>
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </div>
  );
}

/** Every card stays in the HTML. Phones collapse the list with CSS until the reader asks for the rest. */
export function HomeTypeGrid({ children, showAllLabel }: { children: ReactNode; showAllLabel: string }) {
  const [expanded, setExpanded] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={grid} className={styles.typeGrid} data-collapsed={!expanded || undefined}>{children}</div>
      {!expanded && (
        <button
          type="button"
          className={styles.showAll}
          onClick={() => {
            const next = grid.current?.children[6]?.querySelector<HTMLElement>("a");
            setExpanded(true);
            // The button disappears, so hand focus to the first card it revealed.
            requestAnimationFrame(() => next?.focus({ preventScroll: true }));
          }}
        >
          {showAllLabel}
        </button>
      )}
    </>
  );
}

export function HomeCapabilities({ items }: { items: Array<{ value: string; label: string }> }) {
  const [active, setActive] = useState(0);
  return (
    <div className={styles.capabilities}>
      <div className={styles.capabilityChoices}>
        {items.map((item, index) => (
          <button type="button" key={item.label} aria-pressed={index === active} onClick={() => setActive(index)}>
            <span>{item.label}</span><strong>{item.value}</strong>
          </button>
        ))}
      </div>
      <div key={active} className={styles.capabilityDisplay} aria-live="polite"><strong>{items[active]!.value}</strong><p>{items[active]!.label}</p></div>
    </div>
  );
}
