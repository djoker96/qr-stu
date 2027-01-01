"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trackFunnelEvent } from "@/lib/ga4-client";

export type TrialState = { status: "eligible" | "verify" | "active" | "expired"; endsAt: number | null };
type Resume = () => void;
type CurrentTrial = TrialState & { days: number; timeZone: string; label: string; open: (resume?: Resume) => void };
const Trial = createContext<CurrentTrial | null>(null);
const DAY = 86_400_000;

export function ProTrialProvider({ trials, defaultWorkspace, now, timeZone, children }: {
  trials: Record<string, TrialState>;
  defaultWorkspace?: string;
  now: number;
  timeZone: string;
  children: ReactNode;
}) {
  const path = usePathname();
  const ws = path.match(/\/workspaces\/([^/]+)/)?.[1] ?? defaultWorkspace;
  const trial = ws ? trials[ws] : null;
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const requested = useRef<{ path: string; run: Resume } | null>(null);

  // Resume only after the server has refreshed this workspace's entitlements.
  useEffect(() => {
    const action = requested.current;
    if (!action) return;
    if (path !== action.path) requested.current = null;
    else if (trial?.status === "active") {
      requested.current = null;
      action.run();
    }
  }, [path, trial?.status]);

  function open(run?: Resume) {
    if (trial?.status === "verify") return router.push("/settings#email-verification");
    requested.current = run ? { path, run } : null;
    setFailed(false);
    dialog.current?.showModal();
  }
  const t = useOptionalTranslations("ProTrial");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const remaining = trial?.endsAt ? trial.endsAt - now : 0;
  const days = Math.max(0, Math.ceil(remaining / DAY));

  useEffect(() => {
    if (trial?.status !== "active" || !trial.endsAt) return;
    const timer = setTimeout(() => router.refresh(), remaining - (days - 1) * DAY + 100);
    const refresh = () => {
      if (!document.hidden && Date.now() >= trial.endsAt!) router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [trial, days, remaining, router]);

  async function start() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch("/api/account/pro-trial", {
        method: "POST", headers: { "content-type": "application/json" }, body: "{}",
      });
      if (!res.ok && res.status !== 409) {
        setFailed(true);
        return;
      }
      if (res.ok) trackFunnelEvent({ name: "pro_trial_started", params: {} });
      dialog.current?.close();
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Trial.Provider value={trial ? { ...trial, days, timeZone, label: t("feature"), open } : null}>
      {children}
      {trial?.status === "eligible" && (
        <dialog ref={dialog} onCancel={(event) => {
          if (busy) event.preventDefault();
          else requested.current = null;
        }} aria-labelledby="trial-title" aria-describedby="trial-terms"
          className="m-auto w-[min(92vw,440px)] rounded-2xl border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/45">
          <Sparkles aria-hidden className="mb-4 size-6 text-primary-contrast" />
          <h2 id="trial-title" className="text-xl font-semibold tracking-tight">{t("title")}</h2>
          <p className="mt-3 text-sm leading-relaxed">{t("benefits")}</p>
          <p id="trial-terms" className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("policy")}</p>
          {failed && <p role="alert" className="mt-2 text-sm text-destructive-contrast">{t("error")}</p>}
          <div className="mt-6 flex flex-wrap-reverse justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => { requested.current = null; dialog.current?.close(); }}>{t("later")}</Button>
            <Button disabled={busy} onClick={start}>{t("start")}</Button>
          </div>
        </dialog>
      )}
    </Trial.Provider>
  );
}

export function useTrialFeature() {
  const trial = useContext(Trial);
  return trial?.status === "eligible" || trial?.status === "verify" ? trial : null;
}

// Downloads must use the refreshed tier and the user's original format choice.
export function useTrialDownload<T>(download: (format: T) => void) {
  const trial = useTrialFeature();
  const latest = useRef(download);
  useLayoutEffect(() => { latest.current = download; }, [download]);
  return (format: T) => trial?.open(() => latest.current(format));
}

export function TrialBadge({ className, label }: { className?: string; label?: string }) {
  const trial = useTrialFeature();
  const text = trial?.label ?? label;
  if (!text) return null;
  return (
    <span className={cn("inline-block max-w-full rounded-md bg-primary/10 px-1.5 py-0.5 text-center text-[11px] font-medium leading-tight whitespace-normal text-primary-contrast", className)}>
      {text}
    </span>
  );
}

export function TrialFeatureButton({ fallback, href, children, className }: {
  fallback?: ReactNode; href?: string; children?: ReactNode; className?: string;
}) {
  const trial = useTrialFeature();
  const router = useRouter();
  if (!trial) return fallback;
  return (
    <button type="button" aria-haspopup={trial.status === "eligible" ? "dialog" : undefined}
      onClick={() => trial.open(href ? () => router.push(href) : undefined)}
      className={cn(buttonVariants({ size: "sm", variant: children ? "outline" : "default" }), "h-auto min-h-8 whitespace-normal", className)}>
      {children ? <>{children}<TrialBadge /></> : trial.label}
    </button>
  );
}

export function TrialOffer({ className, fallback = null, onActivated }: { className?: string; fallback?: ReactNode; onActivated?: Resume }) {
  const trial = useContext(Trial);
  const t = useOptionalTranslations("ProTrial");
  if (!trial || (trial.status !== "eligible" && trial.status !== "verify")) return fallback;
  const styles = cn(buttonVariants({ size: "sm" }), "h-auto min-h-8 whitespace-normal py-1.5 text-center", className);
  return trial.status === "verify"
    ? <Link href="/settings#email-verification" className={styles}>{t("verify")}</Link>
    : <button type="button" aria-haspopup="dialog" onClick={() => trial.open(onActivated)} className={styles}>{t("offer")}</button>;
}

export function TrialInfo({ compact = false }: { compact?: boolean }) {
  const trial = useContext(Trial);
  const t = useOptionalTranslations("ProTrial");
  const locale = useOptionalLocale();
  if (!trial) return null;
  if (trial.status === "eligible" || trial.status === "verify") {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
        <Sparkles className="size-5 text-primary-contrast" aria-hidden />
        <div className="min-w-[min(14rem,100%)] flex-1">
          <p className="font-semibold">{t("title")}</p>
          <p className="mt-1 text-muted-foreground">{t("benefits")}</p>
        </div>
        <TrialOffer />
      </div>
    );
  }
  if (trial.status === "expired") {
    return compact ? null : <p role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">{t("expired")}</p>;
  }
  if (compact) return (
    <div className="mb-3 text-xs font-medium text-primary-contrast">
      {t("days", { days: trial.days })}
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: trial.days / 14 * 100 + "%" }} />
      </div>
    </div>
  );
  const reminder = trial.days === 14 ? "started" : trial.days === 7 ? "seven" : trial.days === 3 ? "three" : trial.days === 1 ? "one" : "label";
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
      <Sparkles className="size-5 text-primary-contrast" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(reminder)}</p>
        <p className="mt-1 text-muted-foreground">{t("ends", { date: new Date(trial.endsAt!).toLocaleString(locale, {
          timeZone: trial.timeZone, dateStyle: "medium", timeStyle: "long",
        }) })}</p>
      </div>
      <span className="text-xs font-medium text-primary-contrast md:hidden">{t("days", { days: trial.days })}</span>
    </div>
  );
}
