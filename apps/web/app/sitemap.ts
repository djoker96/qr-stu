import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, localizedPath, publicRouteAlternates } from "@/i18n/config.ts";
import { marketingUrl } from "@/lib/seo.ts";

const PUBLISHED_MARKETING_ROUTES = PUBLIC_ROUTES.filter(
  (route) => route.surface === "marketing" && route.published,
);

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLISHED_MARKETING_ROUTES.flatMap((route) => {
    const languages = Object.fromEntries(
      Object.entries(publicRouteAlternates(route.pathname)).map(([locale, path]) => [locale, marketingUrl(path)]),
    );
    return route.locales.map((locale) => ({
      url: marketingUrl(localizedPath(locale, route.pathname)),
      alternates: { languages },
      changeFrequency: route.pathname === "/" ? "weekly" as const : "yearly" as const,
      priority: route.pathname === "/" ? 1 : 0.4,
    }));
  });
}
