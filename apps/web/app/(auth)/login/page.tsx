"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { ResendVerification } from "@/components/resend-verification";
import { AuthShell } from "@/components/auth-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeReturnTo } from "@/lib/auth/return-to";

function fmtCountdown(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}:${String(sec).padStart(2, "0")}` : `${sec}s`;
}

export default function LoginPage() {
  const t = useTranslations("Auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [retryAfterSec, setRetryAfterSec] = useState(0);
  const [ssoProviders, setSsoProviders] = useState<{ id: string; label: string }[]>([]);
  const [ssoChecking, setSsoChecking] = useState(false);
  const [ssoNotFound, setSsoNotFound] = useState(false);
  const [next, setNext] = useState("/dashboard");
  const [magicLoading, setMagicLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNext(safeReturnTo(params.get("next")));
    if (params.get("twoFactor") === "1") setChallenge("cookie");
    const code = params.get("error");
    if (code) setError(code === "account_exists" ? t("googleAccountExists") : code === "oauth_cancelled" ? t("googleCancelled") : code === "oauth_not_configured" ? t("googleUnavailable") : t("googleFailed"));
  }, [t]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (!token) return;
    setMagicLoading(true);
    void fetch("/api/auth/magic-link/consume", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (data.status === "ok") {
          window.location.href = safeReturnTo(params.get("next"));
        } else if (data.status === "needs_2fa") {
          setChallenge("cookie");
        } else {
          setError(t("emailLinkInvalid"));
        }
      })
      .catch(() => setError(t("emailLinkError")))
      .finally(() => setMagicLoading(false));
  }, [t]);

  useEffect(() => {
    if (retryAfterSec <= 0) return;
    timerRef.current = setInterval(() => {
      setRetryAfterSec((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [retryAfterSec > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setAttemptsRemaining(null);
    setVerificationRequired(false);
    setSubmitting(true);
    try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = next);
    if (data.status === "needs_2fa") return setChallenge(data.challenge);
    if (data.status === "verification_required") { setVerificationRequired(true); return; }
    if (data.status === "rate_limited") {
      const secs = Math.ceil((data.retryAfterMs ?? 60000) / 1000);
      setRetryAfterSec(secs);
      setAttemptsRemaining(0);
      setError("rate_limited");
      return;
    }
    setAttemptsRemaining(data.attemptsRemaining ?? null);
    setError(t("invalidCredentials"));
    } catch { setError(t("loginFailed")); }
    finally { setSubmitting(false); }
  }

  async function findSso() {
    setSsoNotFound(false);
    if (!email.includes("@")) {
      setError(t("ssoEmailRequired"));
      return;
    }
    setError("");
    setSsoChecking(true);
    try {
      const res = await fetch("/api/auth/sso/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { providers?: { id: string; label: string }[] };
      const found = data.providers ?? [];
      setSsoProviders(found);
      if (found.length === 0) setSsoNotFound(true);
      const only = found.length === 1 ? found[0] : undefined;
      if (only) window.location.href = `/api/auth/sso/${only.id}`;
    } finally {
      setSsoChecking(false);
    }
  }

  async function submit2fa(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
    setError("");
    const res = await fetch("/api/auth/login/2fa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...(challenge === "cookie" ? {} : { challenge }), code }),
    });
    const data = await res.json();
    if (data.status === "ok") return (window.location.href = next);
    setError(t("invalidTwoFactor"));
    } catch { setError(t("loginFailed")); }
    finally { setSubmitting(false); }
  }

  return (
    <AuthShell
      footer={
        <>
          {t("noAccount")} {" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("register")}
          </Link>
          <span className="mx-2 text-border">·</span>
          <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("home")}
          </Link>
        </>
      }
    >
      <header className="mb-7">
        <h1 className="text-4xl font-semibold tracking-tight">
          {challenge ? t("twoFactor") : t("login")}
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          {magicLoading ? t("loading") : challenge ? t("twoFactorPrompt") : t("loginPrompt")}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {error === "rate_limited" ? (
            retryAfterSec > 0
              ? t("rateLimited", { time: fmtCountdown(retryAfterSec) })
              : t("rateLimitOpen")
          ) : (
            <>
              {error}
              {attemptsRemaining !== null && attemptsRemaining <= 2 && attemptsRemaining > 0 && (
                <span className="mt-0.5 block text-[12px] font-medium">
                  {t("attemptsRemaining", { count: attemptsRemaining })}
                </span>
              )}
            </>
          )}
        </div>
      )}

      {verificationRequired && <section className="mb-5 rounded-lg border p-3">
        <p className="text-sm">{t("verificationRequired")}</p>
        <ResendVerification email={email} />
      </section>}
      {!challenge ? (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div>
            <Label htmlFor="email" className="sr-only">{t("emailAddress")}</Label>
            <div className="relative">
              <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                placeholder={t("emailAddress")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 pl-10 text-[15px]"
                required
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <Label htmlFor="pw" className="sr-only">{t("passwordLabel")}</Label>
              <span aria-hidden="true" />
              <Link
                href="/reset"
                className="text-[12.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("forgotPassword")}
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="pw"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder={t("password")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 px-10 text-[15px]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={showPassword ? t("hidePassword") : t("showPassword")}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
            <Button type="submit" className="mt-1 h-12 w-full" disabled={submitting || retryAfterSec > 0}>
            {retryAfterSec > 0 ? t("retryAfter", { time: fmtCountdown(retryAfterSec) }) : t("login")}
          </Button>
        </form>
      ) : (
        <form onSubmit={submit2fa} className="flex flex-col gap-3">
          <Label htmlFor="two-factor-code" className="sr-only">{t("twoFactorCode")}</Label>
          <Input
            id="two-factor-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={t("code6")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-12 text-[15px]"
            required
          />
          <Button type="submit" className="h-12 w-full" disabled={submitting}>{t("confirm")}</Button>
        </form>
      )}

      {!challenge && (
        <>
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11.5px] text-muted-foreground">{t("or")}</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <a
            href={`/api/auth/oauth/google?next=${encodeURIComponent(next)}`}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}
          >
            {t("googleSignIn")}
          </a>
        </>
      )}

      {!challenge && (
        <div className="mt-4 border-t pt-4">
          {ssoProviders.length > 1 && (
            <div className="mb-3 flex flex-col gap-2">
              {ssoProviders.map((provider) => (
                <a
                  key={provider.id}
                  href={`/api/auth/sso/${provider.id}?next=${encodeURIComponent(next)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}
                >
                  {t("ssoSignIn")} · {provider.label}
                </a>
              ))}
            </div>
          )}
          {ssoNotFound && (
            <p className="mb-2 text-center text-[12px] text-muted-foreground">
              {t("ssoNotFound")}
            </p>
          )}
          <p className="text-center text-[12px] text-muted-foreground">
            {t("businessPrompt")} {" "}
            <button
              type="button"
              onClick={findSso}
              disabled={ssoChecking}
              className="font-medium text-primary hover:underline disabled:opacity-60"
            >
              {ssoChecking ? t("ssoLoading") : t("ssoSignIn")}
            </button>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
