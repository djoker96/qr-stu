import { appHref } from "@/lib/urls";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { getPublicRoute, LOCALE_LABELS, localizedPath, localizedPublicPath, type Locale } from "@/i18n/config.ts";
import GoogleAnalyticsConsent from "@/components/google-analytics-consent";
import { MarketingNavigation } from "@/components/marketing-navigation";

// Chrome dùng chung cho trang giới thiệu và các trang pháp lý.

export async function SiteHeader() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Common");
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-7 sm:px-6">
        <Link href={localizedPath(locale, "/")} className="flex shrink-0 items-center gap-2.5">
          <Image src="/QR-STU-LOGO.svg" alt="QR STUDIO" width={120} height={25} className="h-4 w-auto sm:h-5 dark:hidden" priority />
          <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR STUDIO" width={120} height={25} className="h-4 w-auto sm:h-5 hidden dark:block" priority />
        </Link>
        <MarketingNavigation locale={locale === "en" ? "en" : "vi"} label={t("mainNavigation")} />
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <Link
            href={appHref(localizedPath(locale, "/login"))}
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "max-sm:hidden")}
          >
            {t("signIn")}
          </Link>
          <Link href={appHref(localizedPath(locale, "/register"))} className={cn(buttonVariants({ size: "lg" }), "max-sm:max-w-24 max-sm:whitespace-normal max-sm:px-2 max-sm:text-center max-sm:text-xs")}>
            {t("createAccount")}
          </Link>
        </div>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Common");
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const pathname = requestHeaders.get("x-pathname");
  const route = pathname ? getPublicRoute(pathname) : null;
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-x-8 gap-y-5 px-6 py-10 text-[13px]">
        <div className="flex items-center gap-2.5">
          <Image src="/QR-STU-LOGO.svg" alt="QR STUDIO" width={110} height={23} className="h-4.5 w-auto dark:hidden" />
          <Image src="/QR-STU-WHITE-LOGO.svg" alt="QR STUDIO" width={110} height={23} className="h-4.5 w-auto hidden dark:block" />
        </div>
        <nav aria-label={t("footerNavigation")} className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
          <Link href={localizedPublicPath(locale, "/pricing")} className="transition-colors hover:text-foreground">
            {t("pricing")}
          </Link>
          <Link href={localizedPublicPath(locale, "/dynamic-qr-code")} className="transition-colors hover:text-foreground">{locale === "en" ? "Dynamic QR" : "QR động"}</Link>
          <Link href={localizedPublicPath(locale, "/pdf-qr-code")} className="transition-colors hover:text-foreground">QR PDF</Link>
          <Link href={localizedPublicPath(locale, "/qr-code-menu")} className="transition-colors hover:text-foreground">QR Menu</Link>
          <Link href={localizedPublicPath(locale, "/qr-code-analytics")} className="transition-colors hover:text-foreground">QR Analytics</Link>
          <Link href={localizedPublicPath(locale, "/guides")} className="transition-colors hover:text-foreground">{locale === "en" ? "Guides" : "Hướng dẫn"}</Link>
          <Link href={localizedPublicPath(locale, "/blog")} className="transition-colors hover:text-foreground">Blog</Link>
          <Link href={localizedPublicPath(locale, "/about")} className="transition-colors hover:text-foreground">
            {t("about")}
          </Link>
          <Link href={appHref(localizedPath(locale, "/login"))} className="transition-colors hover:text-foreground">
            {t("signIn")}
          </Link>
          <Link href={localizedPublicPath(locale, "/privacy")} className="transition-colors hover:text-foreground">
            {t("privacy")}
          </Link>
          <Link href={localizedPublicPath(locale, "/terms")} className="transition-colors hover:text-foreground">
            {t("terms")}
          </Link>
        </nav>
        <p className="ml-auto text-muted-foreground max-md:ml-0">
          © {new Date().getFullYear()} QR STUDIO
        </p>
      </div>
      {route?.published && route.surface === "marketing" && route.locales.length > 1 && (
        <nav aria-label={t("chooseLanguage")} className="mx-auto flex max-w-7xl flex-wrap gap-x-4 gap-y-2 px-6 pb-6 text-[13px]">
          {route.locales.map((language) => (
            <Link
              key={language}
              href={localizedPath(language, route.pathname)}
              prefetch={false}
              hrefLang={language}
              lang={language}
              aria-current={language === locale ? "page" : undefined}
              className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {LOCALE_LABELS[language]}
            </Link>
          ))}
        </nav>
      )}
      <GoogleAnalyticsConsent nonce={nonce} privacyHref={localizedPublicPath(locale, "/privacy")} />
    </footer>
  );
}
