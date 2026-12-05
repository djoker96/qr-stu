import { getMarketingContent, localizeMarketingHref, PUBLISHED_MARKETING_PATHS, type ContentLocale } from "./marketing-content.ts";
import { siteOrigin } from "./urls.ts";

export function listPublicGuides(locale: ContentLocale) {
  const origin = siteOrigin();
  const guides = PUBLISHED_MARKETING_PATHS.flatMap((path) => {
    const page = getMarketingContent(path, locale);
    if (page?.kind !== "guide") return [];
    return [{ title: page.title, description: page.description, url: new URL(localizeMarketingHref(locale, path), origin).href }];
  });
  return { locale, guides };
}
