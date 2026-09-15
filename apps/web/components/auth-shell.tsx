"use client";

import Link from "next/link";
import Image from "next/image";
import { QrCode } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { localizedPath, type Locale } from "@/i18n/config.ts";
import { useOptionalLocale, useOptionalTranslations } from "@/lib/intl-client";

export function AuthShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const t = useOptionalTranslations("Auth");
  const locale = useOptionalLocale() as Locale;
  return (
    <main id="content" className="min-h-dvh bg-background p-3 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-3">
      <aside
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
      </aside>

      <section className="relative flex min-h-[calc(100dvh-1.5rem)] items-center justify-center px-3 py-8 sm:px-8 lg:min-h-0 lg:px-12">
        <div className="absolute right-3 top-3 sm:right-8 sm:top-8 lg:right-12">
          <LanguageSwitcher compact />
        </div>
        <div data-testid="auth-form" className="w-full max-w-[460px]">
          <Link href={localizedPath(locale, "/")} className="mb-12 flex w-fit items-center gap-2.5">
            <Image src="/QR-STU-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto dark:hidden" priority />
            <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR-Stu" width={132} height={28} className="h-6 w-auto hidden dark:block" priority />
          </Link>
          {children}
          <div className="mt-10 text-center text-[13px] text-muted-foreground">{footer}</div>
        </div>
      </section>
    </main>
  );
}
