"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type TurnstileApi = {
  render: (container: HTMLElement, options: { sitekey: string; callback: (token: string) => void; "expired-callback": () => void; "error-callback": () => void }) => string;
  remove: (widgetId: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

export function AuthCaptcha({ onToken, resetKey = 0 }: { onToken: (token: string) => void; resetKey?: number }) {
  const t = useTranslations("Auth");
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    onToken("");
    setFailed(false);
    if (!sitekey) {
      if (process.env.NODE_ENV !== "production") onToken("dev");
      else setFailed(true);
      return;
    }
    let widget: string | undefined;
    let disposed = false;
    const fail = () => { if (!disposed) { onToken(""); setFailed(true); } };
    const render = () => {
      if (disposed || widget !== undefined || !container.current || !window.turnstile) return;
      widget = window.turnstile.render(container.current, {
        sitekey, callback: (token) => { onToken(token); setFailed(false); },
        "expired-callback": () => onToken(""), "error-callback": fail,
      });
    };
    if (window.turnstile) {
      render();
      return () => { disposed = true; if (widget !== undefined) window.turnstile?.remove(widget); };
    }
    let script = document.getElementById("qr-turnstile") as HTMLScriptElement | null;
    if (script?.dataset.failed) { script.remove(); script = null; }
    if (!script) {
      script = document.createElement("script");
      script.id = "qr-turnstile";
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      document.head.appendChild(script);
    }
    const loadError = () => { script!.dataset.failed = "true"; fail(); };
    script.addEventListener("load", render);
    script.addEventListener("error", loadError);
    render();
    return () => {
      disposed = true;
      script?.removeEventListener("load", render);
      script?.removeEventListener("error", loadError);
      if (widget !== undefined) window.turnstile?.remove(widget);
    };
  }, [sitekey, resetKey, retry, onToken]);
  return <div>
    <div ref={container} aria-label={t("securityVerification")} />
    {failed && <p role="alert" className="text-sm text-destructive">{t("captchaUnavailable")} {sitekey && <button type="button" className="underline" onClick={() => setRetry((n) => n + 1)}>{t("tryAgain")}</button>}</p>}
  </div>;
}
