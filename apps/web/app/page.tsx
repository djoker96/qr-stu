import styles from "./home.module.css";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronDown, Download, QrCode } from "lucide-react";
import { PLANS, currencyForLocale } from "@/lib/plan-copy";
import { marketingOrigin, marketingUrl } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AccountQrCreator } from "@/components/account-qr-creator";
import { MarketingRibbon } from "@/components/marketing-ribbon";
import { HomeCapabilities, HomeGallery, HomeImageComparison } from "@/components/home-showcase";
import { PublicGuidesWebMcp } from "@/components/public-guides-webmcp";
import { LOCALES, OG_LOCALES, localizedPath, localizedPublicPath, publicRouteAlternates, type Locale } from "@/i18n/config.ts";

type HomeTranslator = (key: string, values?: Record<string, string | number>) => string;
const PUBLIC_PLAN_TIERS = ["free", "pro", "premium"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Home");
  const pageTitle = locale === "vi"
    ? "Tạo mã QR Code miễn phí online | QR STUDIO"
    : locale === "en" ? "QR STUDIO | Create, manage and track QR codes" : t("title");
  const pageDescription = locale === "vi"
    ? "Tạo mã QR từ link, file PDF hoặc danh sách liên kết. Xem trước miễn phí, đăng nhập để lưu mã và tải PNG hoặc JPEG theo hạn mức gói Free."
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
  eyebrow,
  title,
  body,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
}) {
  return (
    <div className={styles.sectionHeading}>
      {eyebrow && <p className="mb-3 text-sm font-medium text-primary-contrast">{eyebrow}</p>}
      <h2>
        {title}
      </h2>
      {body && <p className="measure mt-4 text-muted-foreground">{body}</p>}
    </div>
  );
}

type HomeCatalog = {
  qrTypes: Array<{ key: string; label: string; description: string; mode: "static" | "dynamic"; tier: "free" | "pro" }>;
  steps: Array<{ title: string; body: string }>;
  customization: Array<{ title: string; body: string }>;
  features: Array<{ title: string; body: string; span?: boolean }>;
  faq: Array<{ q: string; a: string }>;
};

const QUICK_QR_TYPES = [
  { type: "url" },
  { type: "pdf" },
  { type: "links" },
] as const;

const PARTNER_LOGOS = ["evian-logo", "canon-logo", "supercell-logo", "viettel-text-logo", "kelloggs-logo", "samsung-logo", "bitis-shoe-logo", "trung-nguyen-legend-logo", "vinamilk-symbol-logo", "ikea-oval-logo", "vingroup-bird-logo", "vinfast-v-logo"];

const STEP_IMAGES = [
  "woman-choosing-qr-code-content-types.webp",
  "artist-customizing-qr-code-design-tools.webp",
  "qr-code-scan-analytics-dashboard.webp",
];
const FEATURE_IMAGES = [
  "qr-code-free-infinity-palm-icon.webp",
  "artist-customizing-qr-code-design-tools.webp",
  "qr-code-timer-digital-background.webp",
  "custom-shaped-qr-codes-mcdo-starbucks-redbull-chanel.webp",
  "all-design-custom-ai-generated-qr-codes.webp",
  "creative-branded-qr-code-examples-amazon-google-appstore.webp",
  "locked-folder-qr-code-portrait-japan-style-starbucks.webp",
  "qr-code-type-icons-url-email-phone.webp",
  "robot-api-qr-code-integration.webp",
];
const TYPE_IMAGES: Record<string, string> = {
  url: "link", pdf: "pdf", links: "link", bio: "vcard", landing: "link",
  gallery: "instagram", menu: "menu", app: "link", coupon: "link", wifi: "wifi", social: "instagram",
};

const PLATFORM_CARDS = [
  { key: "facebook", label: "Facebook", guide: "/guides/facebook-page-qr-code" },
  { key: "tiktok", label: "TikTok" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube", guide: "/guides/youtube-video-qr-code" },
  { key: "google-reviews", label: "Google Review", guide: "/guides/google-review-qr-code" },
  { key: "google-maps", label: "Google Maps", guide: "/guides/google-maps-location-qr-code" },
  { key: "telegram", label: "Telegram" },
  { key: "canva", label: "Canva" },
  { key: "spotify", label: "Spotify" },
  { key: "google-forms", label: "Google Form", guide: "/guides/google-forms-qr-code" },
] as const;

const VI_TYPE_LINKS: Record<string, string> = {
  url: "/?type=url#tao-qr",
  pdf: "/pdf-qr-code",
  bio: "/guides/qr-code-business-card",
  gallery: "/tao-ma-qr-hinh-anh",
  menu: "/qr-code-menu",
  wifi: "/tao-ma-qr-wifi",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const locale = (await getLocale()) as Locale;
  const requestedType = (await searchParams).type;
  const initialType = QUICK_QR_TYPES.find(({ type }) => type === requestedType)?.type;
  const homeHref = localizedPath(locale, "/");
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const translations = await getTranslations("Home");
  const t = translations as unknown as HomeTranslator & { raw: (key: string) => unknown };
  const appTranslations = await getTranslations("App");
  const catalog = (appTranslations as unknown as { raw: (key: string) => unknown }).raw("homeCatalog") as HomeCatalog;
  const platformCards = PLATFORM_CARDS.map((platform) => ({
    key: platform.key,
    label: platform.label,
    description: locale === "vi"
      ? `Tạo mã QR từ liên kết ${platform.label} để chia sẻ nội dung của bạn. Thêm logo, tùy chỉnh màu sắc và quản lý đích đến trong QR STUDIO.`
      : `Create a QR code for your ${platform.label} link to share your content. Add a logo, customize colors and manage the destination in QR STUDIO.`,
    image: platform.key,
    href: "guide" in platform ? localizedPublicPath(locale, platform.guide) : `${homeHref}?type=url#tao-qr`,
  }));
  const featureCards = t.raw("featureCards") as Array<{ title: string; body: string }>;
  const contentCards = catalog.qrTypes.map((type) => ({
    ...type,
    image: TYPE_IMAGES[type.key] ?? "link",
    href: QUICK_QR_TYPES.some(({ type: key }) => key === type.key)
      ? `${homeHref}?type=${type.key}#tao-qr`
      : locale === "vi" ? VI_TYPE_LINKS[type.key] ?? "#tao-qr" : "#tao-qr",
  }));
  const qrCards = [
    contentCards[0]!, ...platformCards.slice(0, 4), contentCards[1]!, contentCards[9]!,
    ...platformCards.slice(4, 6), ...contentCards.slice(2, 6),
    ...platformCards.slice(6), ...contentCards.slice(6, 9), contentCards[10]!,
  ];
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
          url: marketingUrl(localizedPublicPath(locale, "/pricing")),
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
        <div className={styles.heroStage}>
        <MarketingRibbon />
        <section className={styles.hero}>
          <h1 className={styles.heroTitle}>{t("title")}</h1>
          <p>{t("heroDescription")}</p>
        </section>

        <AccountQrCreator inline initialType={initialType} />
        </div>

        <section className={styles.platforms} aria-label={t("typesEyebrow")}>
          <p>{t("introTitle")}</p>
          <div>{[...PARTNER_LOGOS, ...PARTNER_LOGOS].map((name, index) => (
            <Image key={`${name}-${index}`} aria-hidden={index >= PARTNER_LOGOS.length || undefined} src={`/marketing/reference/${name}.webp`} alt={index >= PARTNER_LOGOS.length ? "" : name.replaceAll("-", " ")} width={100} height={45} />
          ))}</div>
        </section>

        <section id="cach-tao-qr" className={styles.section}>
          <SectionHeading title={t("processTitle")} body={t("processBody")} />
          <ol className={styles.stepsGrid}>
            {[catalog.steps[0]!, catalog.steps[2]!, catalog.steps[3]!].map((item, index) => (
              <li key={item.title} className={styles.stepCard}>
                <span className={styles.stepNumber}>0{index + 1}</span>
                <div className={styles.stepArt}><Image src={`/marketing/reference/${STEP_IMAGES[index]}`} alt={item.title} width={600} height={450} sizes="(min-width: 768px) 30vw, 90vw" /></div>
                <div className={styles.stepCopy}><h3>{item.title}</h3><p>{item.body}</p></div>
              </li>
            ))}
          </ol>
        </section>

        <section id="qr-tinh-dong" className={styles.section}>
          <SectionHeading title={t("comparisonTitle")} body={t("comparisonBody")} />
          <HomeImageComparison beforeLabel={t("beforeLabel")} afterLabel={t("afterLabel")} label={t("compareImages")} />
          <a href="#tao-qr" className={styles.action}>{t("createQr")}</a>
        </section>

        <section id="ung-dung" className={`${styles.section} ${styles.gallerySection}`}>
          <SectionHeading title={t("galleryTitle")} body={t("galleryBody")} />
          <HomeGallery
            images={["Facebook", "Tiger", "MrBeast", "Launch-Liftoff", "Instagram", "Snowy-Temples-Harmony", "Instagram-Profil", "Minecraft", "DaftPunk", "Iron-Man-Unleashed", "Spotify", "Cheerleader-Shine", "Hyperrealism-Woman", "Biological-Complexity"].map((name) => ({ src: `/marketing/reference/${name}.png`, alt: `${t("qrExamples")} ${name.replaceAll("-", " ")}` }))}
            pauseLabel={t("pauseGallery")} playLabel={t("playGallery")}
          />
          <a href="#thiet-ke-qr" className={styles.action}>{t("galleryCta")}</a>
        </section>

        <section id="gioi-thieu" className={`${styles.section} ${styles.scaleSection}`}>
          <div className={styles.scaleIntro}><h2>{t("scaleTitle")}</h2><p>{t("scaleBody")}</p></div>
          <HomeCapabilities items={[
            { value: "11", label: t("capabilityTypes") },
            { value: "5", label: t("capabilityFormats") },
            { value: "3", label: t("capabilityFree") },
          ]} />
        </section>

        <section id="tinh-nang" className={styles.section}>
          <SectionHeading title={t("featuresTitle")} body={t("featuresBody")} />
          <div className={styles.featureGrid}>
            {featureCards.map((item, index) => (
              <article key={item.title}>
                <Image src={`/marketing/reference/${FEATURE_IMAGES[index]}`} alt={item.title} width={700} height={500} sizes="(min-width: 768px) 30vw, 90vw" />
                <div><h3>{item.title}</h3><p>{item.body}</p></div>
              </article>
            ))}
          </div>
          <a href="#tao-qr" className={styles.action}>{t("createQr")}</a>
        </section>

        <section id="loai-ma-qr" className={styles.section}>
          <SectionHeading title={t("typesTitle")} body={t("typesBody")} />
          {locale === "vi" && (
            <ul className="my-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <li><Link className="underline underline-offset-4" href="/tao-ma-qr-mien-phi">Tạo mã QR miễn phí</Link></li>
              <li><Link className="underline underline-offset-4" href="/tao-ma-qr-tu-link">Tạo mã QR từ link</Link></li>
              <li><Link className="underline underline-offset-4" href="/tao-ma-qr-co-logo">Tạo mã QR có logo</Link></li>
              <li><Link className="underline underline-offset-4" href="/tao-ma-qr-theo-nen-tang">Tạo mã QR theo nền tảng</Link></li>
            </ul>
          )}
          <div className={styles.typeGrid}>
            {qrCards.map((type) => (
              <article key={type.key}>
                <Image src={`/marketing/reference/${type.image}-qr-code-generator-card.webp`} alt={`QR ${type.label}`} width={600} height={450} sizes="(min-width: 768px) 30vw, 90vw" />
                <div><h3>QR {type.label}</h3><p>{type.description}</p>
                  <a href={type.href} className={styles.action}>{t("createQr")}</a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <span id="loi-ich" />
        <span id="meo-tao-qr" />
        <span id="an-toan" />
        <span id="bang-gia" />
        {[t("faqBasics"), t("faqCreate"), t("faqPrivacy")].map((title, group) => (
          <section key={title} id={group === 0 ? "cau-hoi" : undefined} className={`${styles.section} ${styles.faqSection}`}>
            {group === 0 && <h2>{t("faqTitle")}</h2>}
            <p className={styles.faqGroupTitle}>{title}</p>
            <div className={styles.faq}>
              {catalog.faq.slice(group === 0 ? 0 : group === 1 ? 9 : 17, group === 0 ? 9 : group === 1 ? 17 : undefined).map((item, index) => (
                <details key={item.q} open={index === 0}>
                  <summary>{item.q}<ChevronDown aria-hidden="true" /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <section id="bat-dau" className={styles.start}>
          <div className={styles.startNotes}><span><QrCode size={19} />{t("ctaStaticDynamic")}</span><span><Download size={19} />{t("ctaFormats")}</span></div>
          <h2>{t("ctaTitle")}</h2>
          <p>{t("ctaBody")}</p>
          <a href="#tao-qr" className={styles.action}>{t("ctaButton")}</a>
        </section>
      </main>

      <SiteFooter />
      <PublicGuidesWebMcp />
    </div>
  );
}
