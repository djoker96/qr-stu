// Lucian UX/UI Prompt #225 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#225
"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useOptionalTranslations } from "@/lib/intl-client";
import styles from "./cookie-consent-banner.module.css";

function CookieIcon({ bite = false }: { bite?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <defs><mask id={id}>
        <rect width="44" height="44" fill="#fff" />
        {bite && <g className={styles.bite}>
          <circle cx="38" cy="7" r="9" fill="#000" />
          <circle cx="42" cy="17" r="6" fill="#000" />
          <circle cx="30" cy="2" r="6" fill="#000" />
        </g>}
      </mask></defs>
      <g mask={`url(#${id})`}>
        <circle cx="22" cy="22" r="19" fill="#F2B866" stroke="#D97706" strokeWidth="2" />
        <circle cx="15" cy="16" r="3" fill="#78350F" />
        <circle cx="26" cy="27" r="3.2" fill="#78350F" />
        <circle cx="14" cy="29" r="2.2" fill="#78350F" />
        <circle cx="29" cy="15" r="2" fill="#78350F" />
      </g>
    </svg>
  );
}

export function CookieConsentBanner({ consent, onSave, privacyHref, inline = false }: {
  consent: "granted" | "denied" | null;
  onSave: (value: "granted" | "denied") => void;
  privacyHref: string;
  inline?: boolean;
}) {
  const t = useOptionalTranslations("Common");
  const id = useId();
  const [phase, setPhase] = useState<"closed" | "open" | "saving">("closed");
  const [expanded, setExpanded] = useState(false);
  const [analytics, setAnalytics] = useState(consent === "granted");
  const analyticsRef = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const visible = consent === null || phase !== "closed";
  const saving = phase === "saving";

  useEffect(() => {
    if (!expanded) return;
    analyticsRef.current?.focus({ preventScroll: true });
    if (document.activeElement === analyticsRef.current) return;
    // Reopening starts with the banner hidden by its entry animation.
    const timer = window.setTimeout(() => analyticsRef.current?.focus({ preventScroll: true }), 300);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  useEffect(() => {
    if (phase === "closed" && restoreFocus.current) {
      restoreFocus.current = false;
      // The user may already be editing the QR while the banner fades out.
      if (document.activeElement === document.body) fabRef.current?.focus({ preventScroll: true });
    }
    if (phase !== "saving") return;
    const timer = window.setTimeout(() => {
      setExpanded(false);
      setPhase("closed");
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1050);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function settings() {
    setAnalytics(consent === "granted");
    setPhase("open");
    setExpanded(true);
  }

  function save(value: "granted" | "denied") {
    if (saving) return;
    // Persist the choice immediately; the bite animation only delays dismissal.
    onSave(value);
    // Accepting the initial prompt must not move focus down to the footer.
    restoreFocus.current = value === "denied" || consent === "granted";
    setPhase("saving");
  }

  if (!visible && consent === "granted") {
    return (
      <button
        ref={fabRef}
        type="button"
        onClick={settings}
        className="text-left text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("analyticsConsentSettings")}
      </button>
    );
  }

  return (
    <div className={styles.u225} data-inline={inline || undefined} data-phase={saving ? "saving" : visible ? "open" : "closed"}>
      {visible ? (
        <div
          id={`${id}-banner`}
          role="dialog"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-description`}
          className={styles.banner}
          data-expanded={expanded || undefined}
          inert={saving}
        >
          <div className={styles.top}>
            <span className={styles.cookie} aria-hidden="true">
              <CookieIcon bite />
              <i className={styles.crumb} /><i className={styles.crumb} /><i className={styles.crumb} />
            </span>
            <div className={styles.copy}>
              <p id={`${id}-title`} className={styles.title}>{t("analyticsConsentTitle")}</p>
              <p id={`${id}-description`} className={styles.description}>
                {t("analyticsConsentBody")} {" "}
                <Link href={privacyHref}>{t("privacy")}</Link>
              </p>
            </div>
          </div>
          <div id={`${id}-options`} className={styles.expander} inert={!expanded} aria-hidden={!expanded}>
            <div>
              <div className={styles.row}>
                <div><b>{t("cookieEssential")}</b><small>{t("cookieEssentialBody")}</small></div>
                <em>{t("cookieAlwaysOn")}</em>
                <button type="button" role="switch" aria-label={t("cookieEssential")} aria-checked="true" disabled className={styles.switch} />
              </div>
              <div className={styles.row}>
                <div><b>{t("cookieAnalytics")}</b><small>{t("cookieAnalyticsBody")}</small></div>
                <button ref={analyticsRef} type="button" role="switch" aria-label={t("cookieAnalytics")} aria-checked={analytics} onClick={() => setAnalytics((value) => !value)} className={styles.switch} />
              </div>
            </div>
          </div>
          <div className={styles.actions}>
            {expanded ? (
              <button type="button" className={styles.secondary} onClick={() => save(analytics ? "granted" : "denied")}>{t("cookieSaveChoices")}</button>
            ) : (
              <button type="button" className={styles.secondary} aria-expanded={false} aria-controls={`${id}-options`} onClick={settings}>{t("cookieSettings")}</button>
            )}
            <button type="button" className={styles.secondary} onClick={() => save("denied")}>{t("analyticsConsentDecline")}</button>
            <button type="button" className={styles.accept} onClick={() => save("granted")}>{t("analyticsConsentAccept")}</button>
          </div>
        </div>
      ) : (
        <button ref={fabRef} type="button" className={styles.fab} aria-label={t("analyticsConsentSettings")} title={t("analyticsConsentSettings")} onClick={settings}>
          <CookieIcon />
        </button>
      )}
      <span aria-live="polite" aria-atomic="true" className={styles.live}>{saving ? t("cookieChoicesSaved") : ""}</span>
    </div>
  );
}
