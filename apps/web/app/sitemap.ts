import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, localizedPath, publicRouteAlternates } from "@/i18n/config.ts";
import { getMarketingContent } from "@/lib/marketing-content.ts";
import { marketingUrl } from "@/lib/seo.ts";

const PUBLISHED_MARKETING_ROUTES = PUBLIC_ROUTES.filter(
  (route) => route.surface === "marketing" && route.published,
);

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLISHED_MARKETING_ROUTES.flatMap((route) => {
    const languages = Object.fromEntries(
      Object.entries(publicRouteAlternates(route.pathname)).map(([locale, path]) => [locale, marketingUrl(path)]),
    );
    return route.locales.map((locale) => {
      const page = locale === "vi" || locale === "en" ? getMarketingContent(route.pathname, locale) : null;
      return {
        url: marketingUrl(localizedPath(locale, route.pathname)),
        ...(page?.kind === "guide" ? { lastModified: page.updatedAt } : {}),
        alternates: { languages },
        changeFrequency: route.pathname === "/" ? "weekly" as const : "yearly" as const,
        priority: route.pathname === "/" ? 1 : 0.4,
      };
    });
  });
}
