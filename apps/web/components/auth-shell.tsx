"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BarChart3, Link2, Pause, Play, QrCode } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { LoginBackdrop } from "@/components/login-backdrop";
import { localizedPath, type Locale } from "@/i18n/config.ts";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";
import { cn } from "@/lib/utils";
import styles from "./auth-shell.module.css";

function LoginVisual() {
  const t = useOptionalTranslations("Auth");
  const home = useOptionalTranslations("Home");
  const app = useOptionalTranslations("App");
  const panelRef = useRef<HTMLElement>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const [motionPaused, setMotionPaused] = useState(false);
  const [backdropInView, setBackdropInView] = useState(false);
  const motionAction = t(motionPaused ? "resumeAnimation" : "pauseAnimation");

  useEffect(() => {
    const panel = panelRef.current;
    const scan = scanRef.current;
    if (!panel || !scan) return;

    let panelInView = false;
    const syncVisibility = () => {
      const pageVisible = !document.hidden;
      panel.toggleAttribute("data-page-visible", pageVisible);
      setBackdropInView(panelInView && pageVisible);
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === panel) panelInView = entry.isIntersecting;
        else scan.toggleAttribute("data-in-view", entry.isIntersecting);
      }
      syncVisibility();
    });
    observer.observe(panel);
    observer.observe(scan);

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  return (
    <aside
      ref={panelRef}
      data-testid="auth-visual"
      data-motion-paused={motionPaused || undefined}
      aria-labelledby="login-visual-title"
      className={cn("relative isolate hidden flex-col justify-between overflow-hidden rounded-3xl bg-[#0b2820] p-8 text-white lg:flex xl:p-12 2xl:p-16", styles.panel)}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_14%,#19543e,transparent_60%),radial-gradient(ellipse_at_5%_100%,#0e382a,transparent_64%)]" />
      <LoginBackdrop active={backdropInView && !motionPaused} />

      <div>
        <h2 id="login-visual-title" className="max-w-[19ch] text-[clamp(2rem,3.2vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-balance">
          {t("heroTitle")}
        </h2>
        <p className="mt-4 max-w-[43ch] text-[15px] leading-relaxed text-[#bbd8cb] xl:text-base">{t("heroBody")}</p>
      </div>

      <div aria-hidden="true" className="relative isolate mx-auto my-auto grid w-full max-w-[33rem] grid-cols-[1fr_1.1fr] items-center px-3 py-12 xl:px-6 xl:py-16">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_37%_50%,#61e4a92e,transparent_57%)]" />

        <div className={cn("relative -mt-8 rounded-2xl border border-[#98eac878] bg-[#123d30] p-3 shadow-[0_20px_64px_#041a1480] xl:p-4", styles.qrCard)}>
          <div ref={scanRef} className={cn("relative overflow-hidden rounded-lg", styles.scanPreview)}>
            <Image src="/marketing/login-qr.png" alt="" width={264} height={264} className="aspect-square w-full bg-[#effbf4]" unoptimized />
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#e1f5ea] xl:text-sm">
            <Link2 className="size-4 shrink-0 text-[#8ce7ba]" />
            {home("tableDynamic")}
          </div>
        </div>

        <div className={cn("relative -ml-2 mt-12 rounded-2xl border border-[#8dddbf45] bg-[#102f27] p-3 shadow-[0_24px_56px_#041a1480] xl:p-4", styles.chartCard)}>
          <p className="flex items-center gap-2 text-xs font-medium text-[#e1f5ea] xl:text-sm">
            <BarChart3 className="size-4 shrink-0 text-[#8ce7ba]" />
            {app("scansOverTime")}
          </p>
          <div className={cn("mt-4 flex h-20 items-end gap-1.5 border-b border-[#8dddbf45] bg-[linear-gradient(to_top,#8dddbf28_1px,transparent_1px)] bg-size-[100%_25%] px-1 xl:h-28 xl:gap-2", styles.chartBars)}>
            {["h-[24%]", "h-[38%]", "h-[32%]", "h-[53%]", "h-[62%]", "h-[49%]", "h-[78%]", "h-[94%]"].map((height) => (
              <span key={height} className={cn("flex-1 rounded-t-sm bg-linear-to-t from-[#22825c] to-[#88e8b7]", height)} />
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-[#8dddbf40] pt-5">
        <ul className="grid min-w-0 flex-1 grid-cols-3 gap-3 text-xs leading-snug font-medium text-[#c5e0d3] xl:gap-5 xl:text-sm">
          <li className="flex items-start gap-2"><QrCode aria-hidden="true" className="size-4 shrink-0 text-[#8ce7ba]" />{home("createQr")}</li>
          <li className="flex items-start gap-2"><Link2 aria-hidden="true" className="size-4 shrink-0 text-[#8ce7ba]" />{home("tableDynamic")}</li>
          <li className="flex items-start gap-2"><BarChart3 aria-hidden="true" className="size-4 shrink-0 text-[#8ce7ba]" />{app("navAnalytics")}</li>
        </ul>
        <button
          type="button"
          aria-label={motionAction}
          title={motionAction}
          className={cn("hidden size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-[#8dddbf60] text-[#c5e0d3] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8ce7ba]", styles.motionControl)}
          onClick={() => setMotionPaused((paused) => !paused)}
        >
          {motionPaused ? <Play aria-hidden="true" className="size-3.5" /> : <Pause aria-hidden="true" className="size-3.5" />}
        </button>
      </div>
    </aside>
  );
}

export function AuthShell({ children, footer, login = false }: { children: React.ReactNode; footer: React.ReactNode; login?: boolean }) {
  const t = useOptionalTranslations("Auth");
  const locale = useOptionalLocale() as Locale;
  return (
    <main id="content" className={cn("min-h-dvh bg-background p-3 lg:grid lg:gap-3", login ? "lg:grid-cols-[0.94fr_1.06fr] lg:p-4" : "lg:grid-cols-[3fr_2fr]")}>
      {!login && <aside
        data-testid="auth-visual"
        className="relative hidden overflow-hidden rounded-xl border bg-secondary p-10 lg:flex lg:flex-col"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[repeating-conic-gradient(color-mix(in_oklab,var(--foreground)_7%,transparent)_0%_25%,transparent_0%_50%)] bg-size-[24px_24px]"
        />
        <Link href={localizedPath(locale, "/")} className="relative flex w-fit items-center gap-2.5">
          <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto dark:hidden" priority />
          <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto hidden dark:block" priority />
        </Link>

        <div className="relative my-auto max-w-md">
          <div className="mb-8 grid size-24 place-items-center rounded-xl border bg-background text-primary shadow-sm">
            <QrCode className="size-14" strokeWidth={1.5} />
          </div>
          <p className="text-[13px] font-medium text-muted-foreground">{t("tagline")}</p>
          <h2 className="mt-2 text-4xl font-semibold tracking-tight">{t("heroTitle")}</h2>
          <p className="mt-4 max-w-sm text-[15px] leading-6 text-muted-foreground">
            {t("heroBody")}
          </p>
        </div>

        <p className="relative text-[12px] text-muted-foreground">© {new Date().getFullYear()} QR-Stu</p>
      </aside>}

      <section className="relative flex min-h-[calc(100dvh-1.5rem)] items-center justify-center px-3 py-8 sm:px-8 lg:min-h-0 lg:px-12">
        <div className="absolute right-3 top-3 sm:right-8 sm:top-8 lg:right-12">
          <LanguageSwitcher compact />
        </div>
        <div data-testid="auth-form" className={cn("w-full max-w-[460px]", login && styles.loginForm)}>
          <Link href={localizedPath(locale, "/")} className="mb-12 flex w-fit items-center gap-2.5">
            <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto dark:hidden" priority />
            <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto hidden dark:block" priority />
          </Link>
          {children}
          <div className="mt-10 text-center text-[13px] text-muted-foreground">{footer}</div>
        </div>
      </section>
      {login && <LoginVisual />}
    </main>
  );
}
