import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { PLANS } from "@/lib/plan-copy";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { GuidePage, GuidesIndexPage, LandingPage, PricingPage } from "@/components/marketing-pages";
import {
  getMarketingContent,
  localizeMarketingHref,
  type ContentLocale,
  type GuidePageContent,
  type MarketingFaq,
  type MarketingPageContent,
} from "@/lib/marketing-content";
import { OG_LOCALES, publicRouteAlternates } from "@/i18n/config";
import { marketingUrl } from "@/lib/seo";

type PageProps = { params: Promise<{ slug: string[] }> };

function pathnameFromSlug(slug: string[]): string {
  return `/${slug.join("/")}`;
}

async function pageContext(params: PageProps["params"]) {
  const [{ slug }, requestedLocale] = await Promise.all([params, getLocale()]);
  const pathname = pathnameFromSlug(slug);
  const locale: ContentLocale = requestedLocale === "en" ? "en" : "vi";
  return { pathname, locale, page: getMarketingContent(pathname, locale) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { pathname, locale, page } = await pageContext(params);
  if (!page) return { title: "Not found", robots: { index: false, follow: false } };
  const canonical = localizeMarketingHref(locale, pathname);
  const pageTitle = page.seoTitle ?? page.title;
  const title = /QR STUDIO/i.test(pageTitle) ? pageTitle : `${pageTitle} | QR STUDIO`;
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical, languages: publicRouteAlternates(pathname) },
    openGraph: {
      type: page.kind === "guide" ? "article" : "website",
      locale: OG_LOCALES[locale],
      siteName: "QR STUDIO",
      title,
      description: page.description,
      url: canonical,
      images: page.kind !== "pricing" && page.kind !== "guides" && page.image
        ? [{ url: marketingUrl(page.image), width: 1440, height: 960, alt: page.imageAlt ?? "QR STUDIO" }]
        : [{ url: marketingUrl("/opengraph-image"), width: 1200, height: 630, alt: "QR STUDIO" }],
    },
    twitter: { card: "summary_large_image", title, description: page.description },
  };
}

function faqSchema(faq: readonly MarketingFaq[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

function articleSchema(page: GuidePageContent, pathname: string, locale: ContentLocale) {
  const url = marketingUrl(localizeMarketingHref(locale, pathname));
  const hub = pathname.startsWith("/blog/") ? "/blog" : "/guides";
  return [
    {
      "@type": "Article",
      headline: page.title,
      description: page.description,
      datePublished: page.publishedAt,
      dateModified: page.updatedAt,
      inLanguage: locale,
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: "QR STUDIO", url: marketingUrl("/about") },
      editor: { "@type": "Organization", name: "QR STUDIO", url: marketingUrl("/about") },
      publisher: { "@type": "Organization", name: "QR STUDIO", url: marketingUrl("/") },
      ...(page.image ? { image: marketingUrl(page.image) } : {}),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: locale === "vi" ? "Trang chủ" : "Home", item: marketingUrl(locale === "vi" ? "/" : "/en") },
        { "@type": "ListItem", position: 2, name: hub === "/blog" ? "Blog" : locale === "vi" ? "Hướng dẫn" : "Guides", item: marketingUrl(localizeMarketingHref(locale, hub)) },
        { "@type": "ListItem", position: 3, name: page.title, item: url },
      ],
    },
  ];
}

function structuredData(pathname: string, locale: ContentLocale, page: MarketingPageContent) {
  const url = marketingUrl(localizeMarketingHref(locale, pathname));
  const graph: Record<string, unknown>[] = [{
    "@type": page.kind === "guides" ? "CollectionPage" : "WebPage",
    name: page.title,
    description: page.description,
    url,
    inLanguage: locale,
  }];
  if (page.kind === "landing") graph.push(faqSchema(page.faq));
  if (page.kind === "guide") graph.push(...articleSchema(page, pathname, locale));
  if (page.kind === "pricing") {
    graph.push(faqSchema(page.faq));
    graph.push({
      "@type": "SoftwareApplication",
      name: "QR STUDIO",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: (["free", "pro", "premium"] as const).map((tier) => ({
        "@type": "Offer",
        name: page.planNames[tier],
        price: locale === "vi" ? PLANS[tier].priceMonthly : PLANS[tier].priceUsdMonthly / 100,
        priceCurrency: locale === "vi" ? "VND" : "USD",
        url,
      })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

export default async function MarketingContentPage({ params }: PageProps) {
  const { pathname, locale, page } = await pageContext(params);
  if (!page) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const schema = structuredData(pathname, locale, page);

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <SiteHeader />
      <main id="content">
        {page.kind === "landing" && <LandingPage page={page} locale={locale} />}
        {page.kind === "guide" && <GuidePage page={page} locale={locale} />}
        {page.kind === "guides" && <GuidesIndexPage page={page} locale={locale} />}
        {page.kind === "pricing" && <PricingPage page={page} locale={locale} />}
      </main>
      <SiteFooter />
      <script
        id="marketing-structured-data"
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
