"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { useOptionalTranslations } from "@/lib/intl-client";

const GOOGLE_ANALYTICS_ID = "G-JW9DME4QFX";
const CONSENT_STORAGE_KEY = "qrstudio:analytics-consent:v1";
type Consent = "granted" | "denied";

function readConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

function saveConsent(value: Consent): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {
    // Private browsing or blocked storage should not prevent the current choice.
  }
}

export default function GoogleAnalyticsConsent({
  nonce,
  privacyHref,
}: {
  nonce?: string;
  privacyHref: string;
}) {
  const t = useOptionalTranslations("Common");
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);

  useEffect(() => setConsent(readConsent()), []);

  if (consent === undefined) return null;

  return (
    <>
      {consent === "granted" && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`}
            strategy="afterInteractive"
            nonce={nonce}
          />
          <Script id="google-analytics" strategy="afterInteractive" nonce={nonce}>
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_ANALYTICS_ID}');`}
          </Script>
        </>
      )}
      {consent === null && (
        <aside
          role="region"
          aria-label={t("analyticsConsentTitle")}
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-xl border bg-card/95 p-4 shadow-lg backdrop-blur sm:inset-x-6 sm:p-5"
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
                onClick={() => {
                  saveConsent("denied");
                  setConsent("denied");
                }}
              >
                {t("analyticsConsentDecline")}
              </button>
              <button
                type="button"
                className={buttonVariants({ size: "sm" })}
                onClick={() => {
                  saveConsent("granted");
                  setConsent("granted");
                }}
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
