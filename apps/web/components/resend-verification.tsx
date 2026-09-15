"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { AuthCaptcha } from "./auth-captcha";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function ResendVerification({ email: initialEmail = "" }: { email?: string }) {
  const t = useTranslations("Auth");
  const [email, setEmail] = useState(initialEmail);
  const [captchaToken, setCaptchaToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/verify-email/resend", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, captchaToken }),
      });
      const data = await response.json();
      setMessage(response.ok ? t("verificationResent") : response.status === 429
        ? t("emailRateLimited", { seconds: Math.ceil((data.retryAfterMs ?? 60_000) / 1000) }) : t("emailSendFailed"));
    } catch { setMessage(t("emailSendFailed")); }
    finally { setBusy(false); setResetKey((n) => n + 1); }
  }
  return <form onSubmit={submit} className="mt-4 flex w-full flex-col gap-3">
    <Input type="email" aria-label={t("emailAddress")} autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
    <AuthCaptcha onToken={setCaptchaToken} resetKey={resetKey} />
    <Button type="submit" variant="outline" disabled={busy || !captchaToken}>{busy ? t("submitting") : t("resendVerification")}</Button>
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </form>;
}
