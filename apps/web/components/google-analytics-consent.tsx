"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ANALYTICS_CONSENT, ANALYTICS_SIGNUP, GA4_ID, analyticsDomain, analyticsPage, analyticsReferrer } from "@/lib/ga4";
import { analyticsAllowed, analyticsCookie, setAnalyticsCookie, trackFunnelEvent } from "@/lib/ga4-client";
import { buttonVariants } from "@/components/ui/button";
import { useOptionalTranslations } from "@/lib/intl-client";

type Consent = "granted" | "denied";

function locationOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

export default function GoogleAnalyticsConsent({
  nonce,
  privacyHref,
  inline = false,
  trialEvent,
}: {
  nonce?: string;
  privacyHref: string;
  inline?: boolean;
  trialEvent?: { name: "pro_trial_expired" | "pro_trial_converted"; at: number };
}) {
  const t = useOptionalTranslations("Common");
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const lastPage = useRef<string | null>(null);
  const app = process.env.NEXT_PUBLIC_APP_URL ?? locationOrigin();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? app;
  const domain = app && site ? analyticsDomain(site, app) : undefined;

  useEffect(() => {
    function syncConsent() {
      const value = analyticsCookie(ANALYTICS_CONSENT);
      if (value !== "granted" && window.gtag) {
        window[`ga-disable-${GA4_ID}`] = true;
      }
      setConsent(value === "granted" || value === "denied" ? value : null);
    }
    syncConsent();
    window.addEventListener("focus", syncConsent);
    window.addEventListener("pageshow", syncConsent);
    return () => {
      window.removeEventListener("focus", syncConsent);
      window.removeEventListener("pageshow", syncConsent);
    };
  }, []);

  useEffect(() => {
    if (consent !== "granted" || !analyticsAllowed() || lastPage.current === pathname) return;
    const initial = lastPage.current === null;
    const acquisitionPage = initial && (site === app || location.origin === new URL(site).origin);
    const page = analyticsPage(location.href, acquisitionPage);
    const page_referrer = acquisitionPage ? analyticsReferrer(document.referrer, [site, app]) : "";
    const context = { page_location: page.page_location, page_title: page.page_title, page_referrer, ignore_referrer: !page_referrer };
    if (!window.gtag) {
      window.dataLayer = window.dataLayer ?? [];
      // Google Tag expects its documented arguments object in the data layer.
      // eslint-disable-next-line prefer-rest-params
      window.gtag = function () { window.dataLayer?.push(arguments); };
      window.gtag("set", context);
      window.gtag("js", new Date());
      window.gtag("config", GA4_ID, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        ...(domain ? { cookie_domain: domain } : {}),
      });
    }
    window.gtag("set", context);
    window.gtag("event", "page_view", { ...page, ...context });
    lastPage.current = pathname;
    setReady(true);
    const method = analyticsCookie(ANALYTICS_SIGNUP);
    if (method === "email" || method === "google" || method === "sso") {
      setAnalyticsCookie(ANALYTICS_SIGNUP, "", 0);
      trackFunnelEvent({ name: "sign_up", params: { method } });
    }
  }, [app, consent, domain, pathname, site]);

  useEffect(() => {
    if (ready && consent === "granted" && trialEvent) {
      trackFunnelEvent({ name: trialEvent.name, params: {} }, String(trialEvent.at));
    }
  }, [ready, consent, trialEvent]);

  function saveConsent(value: Consent) {
    setAnalyticsCookie(ANALYTICS_CONSENT, value, 180 * 24 * 60 * 60, domain);
    if (value === "denied") {
      window[`ga-disable-${GA4_ID}`] = true;
      setAnalyticsCookie(ANALYTICS_SIGNUP, "", 0);
      for (const key of ["_ga", `_ga_${GA4_ID.slice(2)}`]) {
        setAnalyticsCookie(key, "", 0);
        if (domain) setAnalyticsCookie(key, "", 0, domain);
      }
      for (const storageName of ["localStorage", "sessionStorage"] as const) {
        try {
          const storage = window[storageName];
          for (const key of Object.keys(storage)) {
            if (key.startsWith("qrstudio:ga4:")) storage.removeItem(key);
          }
        } catch {
          // Consent and Google Tag stay disabled if storage is unavailable.
        }
      }
      setReady(false);
    } else if (window[`ga-disable-${GA4_ID}`] && window.gtag) {
      window.location.reload();
      return;
    } else {
      window[`ga-disable-${GA4_ID}`] = false;
    }
    setConsent(value);
    setEditing(false);
  }

  if (consent === undefined) return null;

  return (
    <>
      {ready && consent === "granted" && (
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} strategy="afterInteractive" nonce={nonce} referrerPolicy="no-referrer" />
      )}
      {consent !== null && !editing && (
        <button type="button" className="text-left text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => setEditing(true)}>
          {t("analyticsConsentSettings")}
        </button>
      )}
      {(consent === null || editing) && (
        <aside
          role="region"
          aria-label={t("analyticsConsentTitle")}
          className={`mx-auto max-w-2xl rounded-xl border bg-card/95 p-4 sm:p-5 ${inline ? "" : "fixed inset-x-3 bottom-3 z-50 shadow-lg backdrop-blur sm:inset-x-6"}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t("analyticsConsentTitle")}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t("analyticsConsentBody")} {" "}
                <Link href={privacyHref} className="underline underline-offset-4">
                  {t("privacy")}
                </Link>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                className={buttonVariants({ variant: "outline", size: "sm" })}
                onClick={() => saveConsent("denied")}
              >
                {t("analyticsConsentDecline")}
              </button>
              <button
                type="button"
                className={buttonVariants({ size: "sm" })}
                onClick={() => saveConsent("granted")}
              >
                {t("analyticsConsentAccept")}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
