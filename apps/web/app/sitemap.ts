import type { MetadataRoute } from "next";
import { LOCALES, localizedPath, type Locale } from "@/i18n/config.ts";

const PUBLIC_PATHS = ["/", "/privacy", "/terms"] as const;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:4000";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((pathname) => ({
    url: new URL(localizedPath("vi", pathname), siteUrl).toString(),
    alternates: {
      languages: Object.fromEntries([
        ...LOCALES.map((locale) => [locale, new URL(localizedPath(locale as Locale, pathname), siteUrl).toString()]),
        ["x-default", new URL(localizedPath("vi", pathname), siteUrl).toString()],
      ]),
    },
    changeFrequency: pathname === "/" ? "weekly" : "yearly",
    priority: pathname === "/" ? 1 : 0.4,
  }));
}
