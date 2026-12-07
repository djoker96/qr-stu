import styles from "./home.module.css";
import { appHref } from "@/lib/urls";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import {
  Activity,
  AppWindow,
  ArrowRight,
  Check,
  Download,
  Eye,
  FileText,
  FolderPlus,
  Globe2,
  Images,
  Layers,
  LayoutTemplate,
  List,
  Lock,
  MonitorSmartphone,
  Palette,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkle,
  TicketPercent,
  UtensilsCrossed,
  UserRound,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import {
  MAX_YEARLY_DISCOUNT,
  PLANS,
  currencyForLocale,
  localizedPlanBullet,
  planBulletEntries,
  planPricingForCurrency,
} from "@/lib/plan-copy";
import { marketingOrigin, marketingUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { HomeQrCreator } from "@/components/home-qr-creator";
import { PublicGuidesWebMcp } from "@/components/public-guides-webmcp";
import { LOCALES, OG_LOCALES, localizedPath, localizedPublicPath, publicRouteAlternates, type Locale } from "@/i18n/config.ts";

type HomeTranslator = (key: string, values?: Record<string, string | number>) => string;
const PUBLIC_PLAN_TIERS = ["free", "pro", "premium"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Home");
  const pageTitle = locale === "vi"
    ? "Công cụ tạo mã QR Code online | QR STUDIO"
    : locale === "en" ? "QR STUDIO | Create, manage and track QR codes" : t("title");
  const pageDescription = locale === "vi"
    ? "Tạo và quản lý mã QR cho website, tài liệu, hình ảnh, menu và Wi-Fi. Xem trước thiết kế và theo dõi lượt quét với QR STUDIO."
    : locale === "en"
      ? "Create QR codes online with QR STUDIO for websites, Google Drive, Forms and PDFs. Start with Free within its limits, save codes and track scans."
      : t("description");
  const socialTitle = /QR STUDIO/i.test(pageTitle) ? pageTitle : `${pageTitle} | QR STUDIO`;
  const canonical = localizedPath(locale, "/");
  const languages = publicRouteAlternates("/");

  return {
    title: { absolute: socialTitle },
    description: pageDescription,
    alternates: { canonical, languages },
    openGraph: {
      type: "website",
      locale: OG_LOCALES[locale],
      siteName: "QR STUDIO",
      title: socialTitle,
      description: pageDescription,
      url: canonical,
      images: [{ url: marketingUrl("/opengraph-image"), width: 1200, height: 630, alt: "QR STUDIO" }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: pageDescription,
      images: [marketingUrl("/opengraph-image")],
    },
  };
}

function SectionHeading({
  number,
  eyebrow,
  title,
  body,
}: {
  number: string;
  eyebrow?: string;
  title: string;
  body?: string;
}) {
  return (
    <div className={styles.sectionHeading}>
      {eyebrow && (
        <p className={styles.sectionLabel}>
          <span className="mono">[ <span className="text-primary-contrast">{number}</span> / 12 ]</span>
          <span>{eyebrow}</span>
        </p>
      )}
      <h2 className="mt-6 text-2xl font-semibold leading-tight sm:text-3xl">
        {title}
      </h2>
      {body && <p className="measure mt-4 text-muted-foreground">{body}</p>}
    </div>
  );
}

function PricingCards({ cycle, locale, t }: { cycle: "monthly" | "yearly"; locale: string; t: HomeTranslator }) {
  const yearly = cycle === "yearly";

  return (
    <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
      {PUBLIC_PLAN_TIERS.map((tier) => {
        const p = PLANS[tier];
        const planKey = tier.charAt(0).toUpperCase() + tier.slice(1);
        const featured = p.popular === true;
        const pricing = planPricingForCurrency(tier, currencyForLocale(locale), locale);
        const price = yearly ? pricing.yearlyMonthly : pricing.monthly;
        const hasPrice = yearly ? p.priceYearlyMonthly >= 0 : p.priceMonthly >= 0;
        return (
          <div
            key={tier}
            className={cn(
              "flex flex-col rounded-xl border border-border bg-background p-6",
              featured && "bg-primary/8 ring-2 ring-primary",
              p.comingSoon && "opacity-95",
            )}
          >
            <div className="flex h-[132px] flex-col">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold tracking-tight">{t(`plan${planKey}Name`)}</h3>
                {featured && (
                  <span className="rounded bg-primary px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-primary-foreground">
                    {t("popular")}
                  </span>
                )}
                {p.comingSoon && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-foreground">
                    {t("comingSoon")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-snug text-foreground/70">{t(`plan${planKey}Blurb`)}</p>
              <div className="mt-auto">
                <div className="flex items-baseline gap-1">
                  <span className="mono text-[30px] font-semibold leading-none tracking-tight">
                    {price}
                  </span>
                  {hasPrice && (
                    <span className="text-[13px] text-foreground/70">{t("perMonth")}</span>
                  )}
                </div>
                {yearly && pricing.discountPercent > 0 && (
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    {t("paidYearly")}
                  </p>
                )}
              </div>
            </div>

            <ul className="mt-6 flex flex-col gap-2.5 text-[13.5px]">
              {planBulletEntries(tier)
                .filter(({ id }) => id !== "white_label" && id !== "integrations")
                .map(({ id }) => {
                  const label = localizedPlanBullet(tier, id, t);
                  return (
                    <li key={label} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary-contrast" aria-hidden="true" />
                      <span className="leading-snug">{label}</span>
                    </li>
                  );
                })}
            </ul>

            {p.comingSoon ? (
              <span
                aria-disabled="true"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "mt-8 w-full cursor-not-allowed opacity-60",
                )}
              >
                {t(`plan${planKey}Cta`)}
              </span>
            ) : (
              <Link
                href={appHref(localizedPath(locale as Locale, "/register"))}
                className={cn(
                  buttonVariants({ variant: featured ? "default" : "outline", size: "lg" }),
                  "mt-8 w-full",
                )}
              >
                {t(`plan${planKey}Cta`)}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

type HomeCatalog = {
  introLong: string;
  qrTypes: Array<{ key: string; label: string; description: string; mode: "static" | "dynamic"; tier: "free" | "pro" }>;
  steps: Array<{ title: string; body: string }>;
  customization: Array<{ title: string; body: string }>;
  features: Array<{ title: string; body: string; span?: boolean }>;
  industries: Array<{ title: string; body: string }>;
  benefits: string[];
  tips: string[];
  trustSignals: Array<{ title: string; body: string; href?: "privacy" | "terms" }>;
  faq: Array<{ q: string; a: string }>;
  comparison: {
    rows: Array<{ label: string; staticValue: string; dynamicValue: string }>;
    staticTitle: string;
    staticBody: string;
    dynamicTitle: string;
    dynamicBody: string;
  };
};

const QR_TYPE_ICONS: LucideIcon[] = [
  Globe2, FileText, List, UserRound, LayoutTemplate, Images,
  UtensilsCrossed, AppWindow, TicketPercent, Wifi, Share2,
];
const STEP_ICONS: LucideIcon[] = [List, FileText, Palette, Download];
const CUSTOMIZATION_ICONS: LucideIcon[] = [QrCode, Palette, Sparkle, Download];
const FEATURE_ICONS: LucideIcon[] = [RefreshCw, Activity, MonitorSmartphone, FolderPlus, Layers, ShieldCheck];
const INDUSTRY_ICONS: LucideIcon[] = [UtensilsCrossed, TicketPercent, Activity, FileText, LayoutTemplate, Images];
const TRUST_ICONS: LucideIcon[] = [Eye, QrCode, ShieldCheck, Lock];

const VI_TYPE_LINKS: Record<string, string> = {
  url: "/tao-ma-qr-tu-link",
  pdf: "/pdf-qr-code",
  bio: "/guides/qr-code-business-card",
  gallery: "/tao-ma-qr-hinh-anh",
  menu: "/qr-code-menu",
  wifi: "/tao-ma-qr-wifi",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const locale = (await getLocale()) as Locale;
  const linkEntry = locale === "vi" && (await searchParams).type === "url";
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const translations = await getTranslations("Home");
  const t = translations as unknown as HomeTranslator & { raw: (key: string) => unknown };
  const appTranslations = await getTranslations("App");
  const catalog = (appTranslations as unknown as { raw: (key: string) => unknown }).raw("homeCatalog") as HomeCatalog;
  const faqStructuredData = {
    "@type": "FAQPage",
    inLanguage: locale,
    mainEntity: catalog.faq.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: {
        "@type": "Answer",
        text: a,
      },
    })),
  };
  const siteUrl = marketingOrigin();
  const organizationId = `${siteUrl}/#organization`;
  const currency = currencyForLocale(locale);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "QR STUDIO",
        alternateName: "QR-Stu",
        url: siteUrl,
        logo: marketingUrl("/QR-STU-FAVICON.svg"),
        email: "contact@qr-stu.com",
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "QR STUDIO",
        alternateName: "QR-Stu",
        url: siteUrl,
        inLanguage: LOCALES,
        publisher: { "@id": organizationId },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#software`,
        name: "QR STUDIO",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: marketingUrl(localizedPath(locale, "/")),
        description: t("description"),
        provider: { "@id": organizationId },
        offers: PUBLIC_PLAN_TIERS.map((tier) => ({
          "@type": "Offer",
          name: PLANS[tier].name,
          price: currency === "VND" ? PLANS[tier].priceMonthly : PLANS[tier].priceUsdMonthly / 100,
          priceCurrency: currency,
          url: `${marketingUrl(localizedPath(locale, "/"))}#bang-gia`,
        })),
      },
      faqStructuredData,
    ],
  };
  return (
    <div className={styles.page}>
      <script
        id="home-structured-data"
        type="application/ld+json"
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader />

      <main id="content" className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.heroMark} aria-hidden="true"><QrCode /></div>
          <a href="#tao-qr" className={styles.heroBadge}>
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {t("badge")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
          <h1 className={styles.heroTitle}>
            {t("title")}{" "}
            <span className="mt-2 block text-primary-contrast">QR STUDIO</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {t("description")}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a href="#tao-qr" className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-5 text-sm") }>
              {t("createQr")}
              <ArrowRight className="size-4" />
            </a>
            <a
              href="#bang-gia"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 rounded-xl px-5")}
            >
              {t("viewPricing")}
            </a>
          </div>
          <ul className="mx-auto mt-10 grid max-w-xl gap-x-5 gap-y-3 text-xs text-muted-foreground sm:grid-cols-2">
            {[
              t("noInstall"),
              t("livePreview"),
              t("staticDynamic"),
              t("formats"),
            ].map((item) => (
              <li key={item} className="flex items-center justify-center gap-1.5">
                <Check className="size-3.5 text-primary-contrast" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.creator} data-markdown-exclude>
          <HomeQrCreator initialType={linkEntry ? "url" : undefined} />
        </div>

        <section id="gioi-thieu" className={styles.section}>
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-10 lg:grid-cols-[1.05fr_0.95fr] max-md:py-12">
            <div>
              <SectionHeading
                number="01"
                eyebrow={t("introEyebrow")}
                title={t("introTitle")}
                body={t("introBody")}
              />
              <p className="measure mt-6 text-[15px] leading-relaxed text-muted-foreground">
                {catalog.introLong}
              </p>
              {(locale === "vi" || locale === "en") && (
                <nav aria-label={locale === "vi" ? "Hướng dẫn bắt đầu" : "Getting started guides"} className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm">
                  {locale === "vi" && (
                    <>
                      <Link href="/tao-ma-qr-mien-phi" className="underline underline-offset-4">Tạo QR với gói Free</Link>
                      <Link href="/tao-ma-qr-theo-nen-tang" className="underline underline-offset-4">Tạo QR theo nền tảng</Link>
                    </>
                  )}
                  <Link href={localizedPublicPath(locale, "/guides/google-drive-qr-code")} className="underline underline-offset-4">
                    {locale === "vi" ? "Tạo QR cho Google Drive" : "Create a Google Drive QR"}
                  </Link>
                  <Link href={localizedPublicPath(locale, "/guides/google-forms-qr-code")} className="underline underline-offset-4">
                    {locale === "vi" ? "Tạo QR cho Google Form" : "Create a Google Forms QR"}
                  </Link>
                </nav>
              )}
            </div>
            <div className="grid gap-px overflow-hidden border-y border-border bg-border self-end sm:grid-cols-2">
              {[
                [t("introContentCount"), t("introContentBody")],
                [t("introStepsCount"), t("introStepsBody")],
                [t("introPreviewCount"), t("introPreviewBody")],
                [t("introLanguageCount"), t("introLanguageBody")],
              ].map(([title, body]) => (
                <div key={title} className="bg-background p-6">
                  <p className="text-[15px] font-semibold tracking-tight">{title}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="loai-ma-qr" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <SectionHeading
            number="02"
            eyebrow={t("typesEyebrow")}
            title={t("typesTitle")}
            body={t("typesBody")}
          />
          <div className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {catalog.qrTypes.map((type, index) => {
              const Icon = QR_TYPE_ICONS[index] ?? QrCode;
              return (
                <article key={type.key} className={cn("flex flex-col bg-background p-6", index === catalog.qrTypes.length - 1 && "lg:col-span-2")}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary-contrast">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                      <span className="rounded bg-secondary px-1.5 py-1 text-secondary-foreground">QR {type.mode === "static" ? t("static") : t("dynamic")}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-1",
                          type.tier === "free"
                            ? "bg-primary/12 text-primary-contrast"
                            : "bg-muted text-foreground",
                        )}
                      >
                        {type.tier === "free" ? t("free") : t("pro")}
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">QR {type.label}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted-foreground">{type.description}</p>
                  <a
                    href={locale === "vi" ? VI_TYPE_LINKS[type.key] ?? "#tao-qr" : "#tao-qr"}
                    className="mt-4 inline-flex min-h-8 items-center gap-1.5 text-[13px] font-medium text-primary-contrast underline-offset-4 hover:underline"
                  >
                    {locale === "vi" && type.key === "url" ? "Tạo mã QR từ link" : `${t("openTool")} ${type.label}`}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        <section id="cach-tao-qr" className={styles.section}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 max-md:py-12">
            <SectionHeading
              number="03"
              eyebrow={t("processEyebrow")}
              title={t("processTitle")}
              body={t("processBody")}
            />
            <ol className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {catalog.steps.map((step, index) => {
                const Icon = STEP_ICONS[index] ?? FileText;
                return (
                  <li key={step.title} className="bg-background p-6">
                    <div className="flex items-center justify-between">
                      <span className="mono text-[12px] font-semibold text-primary-contrast">0{index + 1}</span>
                      <Icon className="size-5 text-primary-contrast" aria-hidden="true" />
                    </div>
                    <h3 className="mt-8 text-[17px] font-medium tracking-tight">{step.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{step.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section id="qr-tinh-dong" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <SectionHeading
            number="04"
            eyebrow={t("compareEyebrow")}
            title={t("compareTitle")}
            body={t("compareBody")}
          />
          <div className="mt-10 overflow-x-auto rounded-xl border">
            <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
              <thead className="bg-muted/50 text-[12px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-4 sm:px-5 font-semibold">{t("tableFeature")}</th>
                  <th scope="col" className="px-3 py-4 sm:px-5 font-semibold">{t("tableStatic")}</th>
                  <th scope="col" className="px-3 py-4 sm:px-5 font-semibold">{t("tableDynamic")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {catalog.comparison.rows.map(({ label, staticValue, dynamicValue }) => (
                  <tr key={label}>
                    <th scope="row" className="px-3 py-4 sm:px-5 font-medium">{label}</th>
                    <td className="px-3 py-4 sm:px-5 text-muted-foreground">{staticValue}</td>
                    <td className="px-3 py-4 sm:px-5 text-muted-foreground">{dynamicValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <article className="bg-background p-6">
              <h3 className="text-[17px] font-medium tracking-tight">{catalog.comparison.staticTitle}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                {catalog.comparison.staticBody}
              </p>
            </article>
            <article className="bg-background p-6">
              <h3 className="text-[17px] font-medium tracking-tight">{catalog.comparison.dynamicTitle}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                {catalog.comparison.dynamicBody}
              </p>
            </article>
          </div>
        </section>

        <section id="thiet-ke-qr" className={styles.section}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 max-md:py-12">
            <SectionHeading
              number="05"
              eyebrow={t("designEyebrow")}
              title={t("designTitle")}
              body={t("designBody")}
            />
            {locale === "vi" && (
              <Link href="/tao-ma-qr-co-logo" className="mt-4 inline-block text-sm font-medium text-primary-contrast underline underline-offset-4">
                Tạo mã QR có logo
              </Link>
            )}
            <div className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2">
              {catalog.customization.map((item, index) => {
                const Icon = CUSTOMIZATION_ICONS[index] ?? Palette;
                return (
                  <article key={item.title} className="bg-background p-6">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary-contrast">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[17px] font-medium tracking-tight">{item.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{item.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="tinh-nang" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <SectionHeading
            number="06"
            eyebrow={t("featuresEyebrow")}
            title={t("featuresTitle")}
            body={t("featuresBody")}
          />
          <div className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border md:grid-cols-3">
            {catalog.features.map((feature, index) => {
              const Icon = FEATURE_ICONS[index] ?? Activity;
              return (
                <article
                  key={feature.title}
                  className={cn(
                    "bg-background p-6",
                    feature.span && "col-span-2 max-md:col-span-1",
                  )}
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary-contrast">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">{feature.title}</h3>
                  <p className="measure mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{feature.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="bang-gia" className={styles.section}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 max-md:py-12">
            <SectionHeading
              number="07"
              eyebrow={t("pricingEyebrow")}
              title={t("pricingTitle")}
              body={t("pricingBody", { discount: MAX_YEARLY_DISCOUNT })}
            />

            <div className="group mt-10">
              <div className="inline-flex rounded-lg border bg-background p-1" role="radiogroup" aria-label={t("pricingCycle")}>
                <input
                  id="pricing-monthly"
                  name="pricing-cycle"
                  type="radio"
                  defaultChecked
                  className="peer/monthly sr-only"
                />
                <label
                  htmlFor="pricing-monthly"
                  className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors peer-checked/monthly:bg-foreground peer-checked/monthly:text-background peer-focus-visible/monthly:ring-2 peer-focus-visible/monthly:ring-ring peer-focus-visible/monthly:ring-offset-2 peer-focus-visible/monthly:ring-offset-background"
                >
                  {t("monthly")}
                </label>
                <input id="pricing-yearly" name="pricing-cycle" type="radio" className="peer/yearly sr-only" />
                <label
                  htmlFor="pricing-yearly"
                  className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors peer-checked/yearly:bg-foreground peer-checked/yearly:text-background peer-focus-visible/yearly:ring-2 peer-focus-visible/yearly:ring-ring peer-focus-visible/yearly:ring-offset-2 peer-focus-visible/yearly:ring-offset-background"
                >
                  {t("yearly")} <span className="ml-1 text-[12px]">(-{MAX_YEARLY_DISCOUNT}%)</span>
                </label>
              </div>

              <div
                id="pricing-monthly-panel"
                className="mt-8 group-has-[#pricing-yearly:checked]:hidden"
                aria-label={t("pricingByMonth")}
              >
                <PricingCards cycle="monthly" locale={locale} t={t} />
              </div>
              <div
                id="pricing-yearly-panel"
                className="mt-8 hidden group-has-[#pricing-yearly:checked]:block"
                aria-label={t("pricingByYear")}
              >
                <PricingCards cycle="yearly" locale={locale} t={t} />
              </div>
            </div>
          </div>
        </section>

        <section id="ung-dung" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <SectionHeading
            number="08"
            eyebrow={t("industriesEyebrow")}
            title={t("industriesTitle")}
            body={t("industriesBody")}
          />
          <div className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {catalog.industries.map((industry, index) => {
              const Icon = INDUSTRY_ICONS[index] ?? Activity;
              return (
                <article key={industry.title} className="bg-background p-6">
                  <span className="grid size-9 place-items-center rounded-lg bg-secondary text-foreground">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">{industry.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{industry.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="loi-ich" className={styles.section}>
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-10 lg:grid-cols-[0.8fr_1.2fr] max-md:py-12">
            <SectionHeading
              number="09"
              eyebrow={t("benefitsEyebrow")}
              title={t("benefitsTitle")}
              body={t("benefitsBody")}
            />
            <ul className="grid gap-3 sm:grid-cols-2">
              {catalog.benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-[14px] leading-relaxed">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary-contrast" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="meo-tao-qr" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <SectionHeading
            number="10"
            eyebrow={t("tipsEyebrow")}
            title={t("tipsTitle")}
            body={t("tipsBody")}
          />
          <ol className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {catalog.tips.map((tip, index) => (
              <li key={tip} className="bg-background p-6">
                <span className="mono text-[12px] font-semibold text-primary-contrast">{String(index + 1).padStart(2, "0")}</span>
                <p className="mt-5 text-[14px] leading-relaxed">{tip}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="an-toan" className={styles.section}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 max-md:py-12">
            <SectionHeading
              number="11"
              eyebrow={t("trustEyebrow")}
              title={t("trustTitle")}
              body={t("trustBody")}
            />
            <div className="mt-10 grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {catalog.trustSignals.map((signal, index) => {
                const Icon = TRUST_ICONS[index] ?? ShieldCheck;
                const content = (
                  <>
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary-contrast">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[16px] font-medium tracking-tight">{signal.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{signal.body}</p>
                    {signal.href && (
                      <span className="mt-4 inline-flex text-[13px] font-medium text-primary-contrast underline-offset-4 group-hover:underline">
                        {t("readMore")} <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </>
                );
                return signal.href ? (
                  <Link key={signal.title} href={localizedPublicPath(locale as Locale, `/${signal.href}`)} className="group bg-background p-6">
                    {content}
                  </Link>
                ) : (
                  <article key={signal.title} className="bg-background p-6">
                    {content}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="cau-hoi" className={cn(styles.section, "px-6 py-12 sm:px-10 sm:py-16")}>
          <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div>
              <SectionHeading
                number="12"
                eyebrow={t("faqEyebrow")}
                title={t("faqTitle")}
                body={t("faqBody")}
              />
              <p className="measure mt-6 text-[13.5px] leading-relaxed text-muted-foreground">
                {t("faqContact")} {" "}
                <a
                  href="mailto:contact@qr-stu.com"
                  className="text-foreground underline underline-offset-4 transition-colors hover:text-primary-contrast"
                >
                  contact@qr-stu.com
                </a>
                .
              </p>
            </div>
            <dl className="flex flex-col">
              {catalog.faq.map((item) => (
                <div key={item.q} className="border-b py-5 first:pt-0 last:border-b-0">
                  <dt className="text-[15px] font-medium tracking-tight">{item.q}</dt>
                  <dd className="measure mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="bat-dau" className={cn(styles.section, styles.start)}>
          <div className={styles.startInner}>
            <p className="inline-flex items-center gap-2 border-b border-border pb-3 text-sm">
              <span className="text-muted-foreground" aria-hidden="true">{"//"}</span>
              <Sparkle className="size-4 text-primary-contrast" aria-hidden="true" />
              {t("createQr")}
              <span className="text-muted-foreground" aria-hidden="true">\\</span>
            </p>
            <h2 className="mt-6 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
              {t("ctaTitle")}
            </h2>
            <p className="mx-auto mt-5 text-base leading-relaxed text-muted-foreground">
              {t("ctaBody")}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href="#tao-qr" className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-4")}>
                {t("ctaButton")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <a href="#bang-gia" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-11 rounded-xl px-4")}>
                {t("viewPricing")}
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <PublicGuidesWebMcp />
    </div>
  );
}
