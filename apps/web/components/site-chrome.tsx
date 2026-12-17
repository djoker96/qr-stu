import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { LOCALE_LABELS, getPublicRoute, localizedPath, localizedPublicPath, type Locale } from "@/i18n/config.ts";
import { appHref } from "@/lib/urls";
import GoogleAnalyticsConsent from "@/components/google-analytics-consent";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { MarketingNavigation } from "@/components/marketing-navigation";
import ThemeToggle from "@/components/ThemeToggle";
import styles from "./site-chrome.module.css";

async function getSiteNavigation() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Common");
  const home = await getTranslations("Home");
  const app = await getTranslations("App");
  const publicLink = (label: string, href: string) => ({ label, href: localizedPublicPath(locale, href) });
  const homeHref = localizedPath(locale, "/");
  const signIn = { label: t("signIn"), href: appHref(localizedPath(locale, "/login")) };
  const pricing = publicLink(t("pricing"), "/pricing");
  const qrLink = (label: string, href: string, logo: string) => ({
    label: locale === "vi" ? `Công cụ tạo mã QR ${label}` : `${label} QR code generator`,
    href,
    image: `/social/${logo}-qr-code-generator-logo.webp`,
  });
  const typeLink = (key: string, logo: string, route?: string) => qrLink(app(`qrType${key[0]!.toUpperCase()}${key.slice(1)}Label`), route ? localizedPublicPath(locale, route) : `${homeHref}?type=${key}#tao-qr`, logo);
  const platformLink = (label: string, logo: string, route?: string) => qrLink(label, route ? localizedPublicPath(locale, route) : `${homeHref}?type=url#tao-qr`, logo);
  const categoryLabel = (vi: string, en: string) => locale === "vi" ? vi : en;
  const categories = [
    { label: categoryLabel("Link và nội dung", "Links and content"), icon: "link", links: [typeLink("url", "link"), typeLink("pdf", "pdf"), typeLink("links", "linktree"), typeLink("gallery", "gallery", "/tao-ma-qr-hinh-anh"), typeLink("menu", "menu", "/qr-code-menu")] },
    { label: categoryLabel("Mạng xã hội", "Social media"), icon: "social", links: [platformLink("Facebook", "facebook", "/guides/facebook-page-qr-code"), platformLink("TikTok", "tiktok"), platformLink("Instagram", "instagram"), platformLink("YouTube", "youtube", "/guides/youtube-video-qr-code"), platformLink("Telegram", "telegram")] },
    { label: categoryLabel("Bộ công cụ Google", "Google tools"), icon: "google", links: [platformLink("Google Reviews", "google-reviews", "/guides/google-review-qr-code"), platformLink("Google Maps", "google-maps", "/guides/google-maps-location-qr-code"), platformLink("Google Forms", "google-forms", "/guides/google-forms-qr-code")] },
    { label: categoryLabel("Danh thiếp và hồ sơ", "Business cards and profiles"), icon: "profile", links: [typeLink("bio", "vcard", "/guides/qr-code-business-card"), platformLink("LinkedIn", "linkedin")] },
    { label: categoryLabel("Thực đơn và nhà hàng", "Menus and restaurants"), icon: "menu", links: [typeLink("menu", "menu", "/qr-code-menu"), typeLink("wifi", "wifi", "/guides/wifi-qr-code")] },
    { label: categoryLabel("Tài liệu và hình ảnh", "Documents and images"), icon: "files", links: [typeLink("pdf", "pdf"), typeLink("gallery", "gallery", "/tao-ma-qr-hinh-anh"), platformLink("Canva", "canva")] },
    { label: categoryLabel("Ứng dụng và âm nhạc", "Apps and music"), icon: "apps", links: [platformLink("App Store / Google Play", "app-store-play-store"), platformLink("Spotify", "spotify"), platformLink("YouTube", "youtube", "/guides/youtube-video-qr-code")] },
    { label: categoryLabel("Chiến dịch và phân tích", "Campaigns and analytics"), icon: "coupon", links: [publicLink("QR Analytics", "/qr-code-analytics"), publicLink(home("utmExampleGuide"), "/guides/qr-code-campaign-utm"), publicLink(t("navDynamicQr"), "/dynamic-qr-code")] },
    { label: categoryLabel("Mẫu và tùy chỉnh", "Templates and design"), icon: "templates", links: [{ label: home("designTitle"), href: `${homeHref}#thiet-ke-qr` }, publicLink(categoryLabel("Thêm logo vào mã QR", "Add a logo to your QR code"), "/guides/qr-code-with-logo")] },
    { label: t("navGuides"), icon: "guides", links: [publicLink(t("navGuides"), "/guides"), publicLink("Blog", "/blog")] },
  ];

  return {
    t,
    home,
    homeHref,
    creator: {
      label: home("createQr"),
      categories,
      links: [
        { label: app("qrTypeUrlLabel"), href: `${homeHref}?type=url#tao-qr` },
        { label: app("qrTypePdfLabel"), href: `${homeHref}?type=pdf#tao-qr` },
        { label: app("qrTypeLinksLabel"), href: `${homeHref}?type=links#tao-qr` },
        publicLink(app("qrTypeWifiLabel"), "/guides/wifi-qr-code"),
        publicLink(app("qrTypeBioLabel"), "/guides/qr-code-business-card"),
        publicLink("QR Menu", "/qr-code-menu"),
      ],
    },
    signIn,
    pricing,
    products: {
      label: t("navProducts"),
      links: [
        publicLink(t("navDynamicQr"), "/dynamic-qr-code"),
        publicLink("QR PDF", "/pdf-qr-code"),
        publicLink("QR Menu", "/qr-code-menu"),
        publicLink("QR Analytics", "/qr-code-analytics"),
      ],
    },
    resources: {
      label: t("navResources"),
      links: [
        publicLink(t("navGuides"), "/guides"),
        publicLink("Blog", "/blog"),
        publicLink(t("about"), "/about"),
      ],
    },
    privacy: publicLink(t("privacy"), "/privacy"),
    terms: publicLink(t("terms"), "/terms"),
  };
}

function SiteLogo() {
  return (
    <>
      <Image src="/QR-STU-FAVICON.svg" width={24} height={24} alt="QR STUDIO" className={styles.mobileLogo} />
      <Image src="/QR-STU-LOGO.svg" width={120} height={25} alt="QR STUDIO" className={`${styles.desktopLogo} h-5 w-auto dark:hidden`} />
      <Image src="/QR-STU-WHITE-LOGO.svg" width={120} height={25} alt="QR STUDIO" className={`${styles.desktopLogo} hidden h-5 w-auto dark:block`} />
    </>
  );
}

export async function SiteHeader() {
  const { t, home, homeHref, signIn, products, resources, creator } = await getSiteNavigation();
  const app = await getTranslations("App");
  const vi = await getLocale() === "vi";
  const features = {
    ...products,
    label: t("features"),
    presentation: "features" as const,
    categories: [
      { label: vi ? "Mã QR" : "QR codes", icon: "link", links: [products.links[1]!, creator.links[3]!, products.links[2]!, products.links[3]!].map((link, index) => ({ ...link, image: `/social/${["pdf", "wifi", "menu", "link"][index]}-qr-code-generator-logo.webp` })) },
      { label: t("navDynamicQr"), icon: "link", links: [products.links[0]!, ...creator.links.slice(0, 3)] },
      { label: vi ? "Theo dõi và phân tích" : "Tracking and analytics", icon: "google", links: [products.links[3]!, { label: home("utmExampleGuide"), href: `${homeHref}#tinh-nang` }] },
      { label: vi ? "Liên kết và chiến dịch" : "Links and campaigns", icon: "coupon", links: [creator.links[2]!, products.links[0]!, products.links[3]!] },
      { label: vi ? "Nhóm và thương hiệu" : "Teams and branding", icon: "profile", links: [{ label: home("designTitle"), href: `${homeHref}#thiet-ke-qr` }, signIn, resources.links[0]!] },
    ],
    cards: [
      { label: vi ? "Thiết kế mã QR tùy chỉnh" : "Custom QR code design", href: `${homeHref}#thiet-ke-qr`, image: "/marketing/reference/custom-qr-code-nav.webp" },
      { label: t("navDynamicQr"), href: products.links[0]!.href, image: "/marketing/reference/qr-code-art-nav.webp" },
    ],
    aside: { label: "API", href: "/docs/api.md", body: vi ? "Khám phá tài liệu API của QR STUDIO" : "Explore QR STUDIO API documentation" },
    moreLink: { label: vi ? "Chọn loại mã QR" : "Choose a QR code type", href: `${homeHref}#loai-ma-qr` },
  };
  const templates = {
    ...resources,
    label: t("navTemplates"),
    links: [{ label: home("designTitle"), href: `${homeHref}#thiet-ke-qr` }, ...resources.links],
    presentation: "templates" as const,
    cards: [
      { label: vi ? "Tất cả thiết kế mã QR" : "All QR code designs", href: `${homeHref}#ung-dung`, image: "/marketing/reference/all-design-custom-ai-generated-qr-codes.webp" },
      { label: vi ? "Mã QR hình dạng tùy chỉnh" : "Custom QR code shapes", href: `${homeHref}#thiet-ke-qr`, image: "/marketing/reference/custom-shape-qr-codes-colorful-designs.webp" },
      { label: vi ? "Ý tưởng mã QR nghệ thuật" : "Artistic QR code inspiration", href: `${homeHref}#ung-dung`, image: "/marketing/reference/artistic-ai-qr-codes-owl-geisha-blocks.webp" },
    ],
    moreLink: { label: vi ? "Khám phá tất cả ví dụ" : "Explore all examples", href: `${homeHref}#ung-dung` },
  };
  const controls = <div className={styles.headerControls}><ThemeToggle showCurrentAppearance /><Link href="/docs/api.md" aria-label="API"><Image src="/marketing/reference/github-mark.svg" alt="" width={18} height={18} /></Link></div>;

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href={homeHref} className={styles.brand}>
          <SiteLogo />
        </Link>
        <MarketingNavigation
          label={t("mainNavigation")}
          openLabel={app("openMenu")}
          closeLabel={t("close")}
          groups={[creator, features, templates]}
          links={[{ label: "API", href: "/docs/api.md" }, { label: "Affiliate", href: "mailto:contact@qr-stu.com?subject=Affiliate" }]}
          mobileLinks={[signIn]}
          controls={<LanguageSwitcher compact />}
        />
        {controls}
        <Link
          href={signIn.href}
          className={styles.account}
        >
          {t("myAccount")}
        </Link>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const locale = (await getLocale()) as Locale;
  const { t, home, homeHref, signIn, products, resources, pricing, privacy, terms, creator } = await getSiteNavigation();
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const pathname = requestHeaders.get("x-pathname");
  const route = pathname ? getPublicRoute(pathname) : null;
  const footerLink = (vi: string, en: string, href: string) => ({ label: locale === "vi" ? vi : en, href: localizedPublicPath(locale, href) });
  const groups = [
    { ...products, links: [
      ...products.links,
      { label: locale === "vi" ? "QR tùy chỉnh" : "Custom QR codes", href: `${homeHref}#thiet-ke-qr` },
      footerLink("QR có logo", "QR codes with logos", "/guides/qr-code-with-logo"),
      { label: t("navTemplates"), href: `${homeHref}#ung-dung` },
      footerLink("Tạo QR hàng loạt", "Bulk QR codes", "/guides/bulk-qr-code-csv"),
      { label: locale === "vi" ? "Không gian làm việc" : "Workspaces", href: signIn.href },
    ] },
    { ...creator, links: [...creator.links, { label: locale === "vi" ? "Tất cả loại mã QR" : "All QR code types", href: `${homeHref}#loai-ma-qr` }] },
    { label: t("navTools"), links: [
      { label: t("features"), href: `${homeHref}#tinh-nang` }, products.links[3]!,
      footerLink("Đổi URL đích", "Change destination", "/guides/change-qr-code-destination"),
      footerLink("QR có mật khẩu", "Password protection", "/guides/password-protected-qr-code"),
      footerLink("Thời hạn mã QR", "QR code expiration", "/guides/qr-code-expiration"),
      { label: home("utmExampleGuide"), href: localizedPublicPath(locale, "/guides/qr-code-campaign-utm") },
      footerLink("Thiết kế và in QR", "Design and print", "/guides/print-qr-code"),
      { label: "API", href: "/docs/api.md" },
    ] },
    { ...resources, label: t("navCompany"), links: [...resources.links, pricing, signIn, { label: "contact@qr-stu.com", href: "mailto:contact@qr-stu.com" }] },
    { label: t("navLegal"), links: [terms, privacy] },
  ];

  return (
    <footer className={`dark ${styles.footer}`}>
      <div className={styles.footerInner}>
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <Image src="/QR-STU-WHITE-LOGO.svg" width={120} height={25} alt="QR STUDIO" className="h-5 w-auto" />
            <p>{t("siteSummary")}</p>
            <div className={styles.socials}>
              {[
                ["facebook", "/guides/facebook-page-qr-code"],
                ["youtube", "/guides/youtube-video-qr-code"],
                ["instagram", "/?type=url#tao-qr"],
                ["linkedin", "/guides/qr-code-business-card"],
                ["tiktok", "/?type=url#tao-qr"],
              ].map(([name, href]) => <Link key={name} href={localizedPublicPath(locale, href!)} aria-label={`QR ${name}`}><Image src={`/marketing/reference/footer-${name}.svg`} alt="" width={16} height={16} /></Link>)}
              <Link href="/docs/api.md" aria-label="API"><Image src="/marketing/reference/footer-github.svg" alt="" width={16} height={16} /></Link>
            </div>
            <div className={styles.footerLanguage}><LanguageSwitcher /></div>
          </div>
          <nav aria-label={t("footerNavigation")} className={styles.footerNav}>
            {groups.map(({ label, links }) => (
              <div key={label}>
                <p>{label}</p>
                <ul>
                  {links.map((link) => (
                    <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        {route?.published && route.surface === "marketing" && route.locales.length > 1 && (
          <nav aria-label={t("chooseLanguage")} className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {route.locales.map((language) => (
              <Link
                key={language}
                href={localizedPath(language, route.pathname)}
                prefetch={false}
                hrefLang={language}
                lang={language}
                aria-current={language === locale ? "page" : undefined}
                className="text-white underline underline-offset-4 focus-visible:outline focus-visible:outline-offset-4"
              >
                {LOCALE_LABELS[language]}
              </Link>
            ))}
          </nav>
        )}
        <div className={styles.footerBottom}>
          <p>© {new Date().getFullYear()} QR STUDIO. {t("rightsReserved")}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            <GoogleAnalyticsConsent nonce={nonce} privacyHref={privacy.href} />
          </div>
        </div>
      </div>
    </footer>
  );
}
