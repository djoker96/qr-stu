"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, Circle, Eye, EyeOff, LockKeyhole, Mail, MailCheck } from "lucide-react";
import { getPasswordRules, isPasswordValid } from "@qr/auth/password-policy";
import { AuthCaptcha } from "@/components/auth-captcha";
import { ResendVerification } from "@/components/resend-verification";
import { AuthShell } from "@/components/auth-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeReturnTo } from "@/lib/auth/return-to";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_RULES = [
  { key: "minLength", labelKey: "passwordRuleMinLength" },
  { key: "uppercase", labelKey: "passwordRuleUppercase" },
  { key: "number", labelKey: "passwordRuleNumber" },
  { key: "special", labelKey: "passwordRuleSpecial" },
] as const;

export default function RegisterPage() {
  const t = useTranslations("Auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [next, setNext] = useState("/dashboard");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  useEffect(() => {
    setNext(safeReturnTo(new URLSearchParams(window.location.search).get("next")));
  }, []);

  const rules = getPasswordRules(password);
  const passwordsMatch = password === confirmPassword;
  const confirmationMismatch = confirmPassword.length > 0 && !passwordsMatch;
  const canSubmit = EMAIL_PATTERN.test(email) && isPasswordValid(password) && passwordsMatch && Boolean(captchaToken);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, captchaToken, next }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; retryAfterMs?: number };
      if (data.ok) return setDone(true);
      if (data.error === "weak_password") {
        setError(t("weakPassword"));
        return;
      }
      setError(res.status === 429 ? t("emailRateLimited", { seconds: Math.ceil((data.retryAfterMs ?? 60_000) / 1000) }) : t("emailSendFailed"));
    } catch {
      setError(t("emailSendFailed"));
    } finally {
      setSubmitting(false);
      setCaptchaReset((n) => n + 1);
    }
  }

  return (
    <AuthShell
      footer={
        <>
          {t("haveAccount")} {" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("login")}
          </Link>
          <span className="mx-2 text-border">·</span>
          <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("home")}
          </Link>
        </>
      }
    >
      {done ? (
        <div className="flex flex-col items-start gap-4">
          <span className="grid size-11 place-items-center rounded-lg bg-success/15 text-success">
            <MailCheck className="size-5" />
          </span>
          <div>
            <h1 className="text-4xl font-semibold tracking-tight">{t("checkEmail")}</h1>
            <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
              {t("checkEmailDescription", { email })}
            </p>
          </div>
          <ResendVerification email={email} />
          <Link className="text-sm font-medium text-foreground underline-offset-4 hover:underline" href={`/login?next=${encodeURIComponent(next)}`}>
            {t("backToLogin")}
          </Link>
        </div>
      ) : (
        <>
          <header className="mb-7">
            <h1 className="text-4xl font-semibold tracking-tight">{t("registerTitle")}</h1>
            <p className="mt-2 text-[15px] text-muted-foreground">{t("registerDescription")}</p>
          </header>

          {error && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              {error} <Link className="underline" href="/verify">{t("resendVerification")}</Link>
            </p>
          )}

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
              <Label htmlFor="password" className="sr-only">{t("passwordLabel")}</Label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={128}
                  placeholder={t("password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="password-rules"
                  className="h-12 px-10 text-[15px]"
                  required
                />
                <button
                  type="button"
                  data-testid="password-visibility-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <ul id="password-rules" aria-label={t("passwordRequirements")} className="grid gap-1 py-1 text-[12px]" aria-live="polite">
              {PASSWORD_RULES.map((rule) => {
                const passed = rules[rule.key];
                return (
                  <li
                    key={rule.key}
                    data-testid={`password-rule-${rule.key}`}
                    data-state={passed ? "success" : "pending"}
                    className={passed ? "flex items-center gap-2 text-success" : "flex items-center gap-2 text-muted-foreground"}
                  >
                    {passed ? <Check aria-hidden="true" className="size-3.5" /> : <Circle aria-hidden="true" className="size-3.5" />}
                    <span>{t(rule.labelKey)}</span>
                    <span className="sr-only">{passed ? t("passwordRulePassed") : t("passwordRulePending")}</span>
                  </li>
                );
              })}
            </ul>

            <div>
              <Label htmlFor="password-confirmation" className="sr-only">{t("confirmPassword")}</Label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password-confirmation"
                  type={showConfirmation ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={128}
                  placeholder={t("confirmPassword")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={confirmationMismatch}
                  aria-describedby={confirmationMismatch ? "password-confirmation-error" : undefined}
                  className="h-12 px-10 text-[15px]"
                  required
                />
                <button
                  type="button"
                  data-testid="password-confirmation-visibility-toggle"
                  onClick={() => setShowConfirmation((value) => !value)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={showConfirmation ? t("hidePassword") : t("showPassword")}
                >
                  {showConfirmation ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {confirmationMismatch && (
                <p id="password-confirmation-error" role="alert" className="mt-1.5 text-[12px] text-destructive">
                  {t("passwordMismatch")}
                </p>
              )}
            </div>

            <Button type="submit" className="mt-1 h-12 w-full" disabled={!canSubmit || submitting}>
              {submitting ? t("submitting") : t("register")}
            </Button>
            <AuthCaptcha onToken={setCaptchaToken} resetKey={captchaReset} />
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11.5px] text-muted-foreground">{t("or")}</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <a
            href={`/api/auth/oauth/google?next=${encodeURIComponent(next)}`}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}
          >
            {t("googleRegister")}
          </a>

          <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
            {t("termsLead")} {" "}
            <Link href="/terms" className="text-foreground underline underline-offset-2">
              {t("terms")}
            </Link>{" "}
            và{" "}
            <Link href="/privacy" className="text-foreground underline underline-offset-2">
              {t("privacy")}
            </Link>
            .
          </p>
        </>
      )}
    </AuthShell>
  );
}
