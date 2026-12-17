"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronsLeftRight, Pause, Play } from "lucide-react";
import styles from "@/app/home.module.css";

export function HomeImageComparison({ beforeLabel, afterLabel, label }: { beforeLabel: string; afterLabel: string; label: string }) {
  const [position, setPosition] = useState(50);

  return (
    <div className={styles.imageComparison}>
      <Image src="/marketing/reference/creative-qr-codes-dinosaur-monkey-instagram-wechat.webp" alt={afterLabel} fill sizes="(min-width: 1200px) 1160px, 95vw" />
      <div className={styles.beforeImage} style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        <Image src="/marketing/reference/black-and-white-qr-code-scam-hacker-phishing.webp" alt={beforeLabel} fill sizes="(min-width: 1200px) 1160px, 95vw" />
      </div>
      <div className={styles.comparisonHandle} style={{ left: `${position}%` }} aria-hidden="true"><ChevronsLeftRight /></div>
      <span className={styles.beforeLabel}>{beforeLabel}</span>
      <span className={styles.afterLabel}>{afterLabel}</span>
      <input aria-label={label} type="range" min="0" max="100" value={position} onChange={(event) => setPosition(Number(event.target.value))} />
    </div>
  );
}

export function HomeGallery({ images, pauseLabel, playLabel }: { images: Array<{ src: string; alt: string }>; pauseLabel: string; playLabel: string }) {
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
        {[...images, ...images].map((image, index) => (
          <div key={`${image.src}-${index}`} className={styles.galleryImage} aria-hidden={index >= images.length || undefined}>
            <Image src={image.src} alt={index < images.length ? image.alt : ""} width={230} height={230} sizes="230px" />
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? playLabel : pauseLabel}>
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </div>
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
