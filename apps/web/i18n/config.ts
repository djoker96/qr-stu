export const LOCALES = ["vi", "en", "fr", "es", "de", "ja", "ko", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "vi";
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const LOCALE_LABELS: Record<Locale, string> = {
  vi: "Tiếng Việt",
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
  ja: "日本語",
  ko: "한국어",
  ru: "Русский",
};

export const LOCALE_CODES: Record<Locale, string> = {
  vi: "VI",
  en: "EN",
  fr: "FR",
  es: "ES",
  de: "DE",
  ja: "JA",
  ko: "KO",
  ru: "RU",
};

export const LOCALE_FLAGS: Record<Locale, string> = {
  vi: "VN",
  en: "US",
  fr: "FR",
  es: "ES",
  de: "DE",
  ja: "JP",
  ko: "KR",
  ru: "RU",
};

export const INTL_LOCALES: Record<Locale, string> = {
  vi: "vi-VN",
  en: "en-US",
  fr: "fr-FR",
  es: "es-ES",
  de: "de-DE",
  ja: "ja-JP",
  ko: "ko-KR",
  ru: "ru-RU",
};

export const OG_LOCALES: Record<Locale, string> = {
  vi: "vi_VN",
  en: "en_US",
  fr: "fr_FR",
  es: "es_ES",
  de: "de_DE",
  ja: "ja_JP",
  ko: "ko_KR",
  ru: "ru_RU",
};

const LOCALE_SET = new Set<string>(LOCALES);

export function isLocale(value: string | null | undefined): value is Locale {
  return Boolean(value && LOCALE_SET.has(value));
}

export function localeFromLanguageTag(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) return null;
  if (isLocale(normalized)) return normalized;
  const base = normalized.split("-", 1)[0];
  return isLocale(base) ? base : null;
}

/** Pick the first supported language from a browser Accept-Language header. */
export function negotiateLocale(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const candidates = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((param) => param.trim().startsWith("q="));
      const quality = q ? Number.parseFloat(q.trim().slice(2)) : 1;
      return { tag: tag ?? "", quality: Number.isFinite(quality) ? quality : 0, index };
    })
    .filter((candidate) => candidate.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const candidate of candidates) {
    const locale = localeFromLanguageTag(candidate.tag);
    if (locale) return locale;
  }
  return DEFAULT_LOCALE;
}

export function resolveAppLocale(
  userLocale: string | null | undefined,
  cookieLocale: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  return (
    localeFromLanguageTag(userLocale) ??
    localeFromLanguageTag(cookieLocale) ??
    negotiateLocale(acceptLanguage)
  );
}

export function localizedPath(locale: Locale, pathname: string): string {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (locale === DEFAULT_LOCALE) return path || "/";
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

export function stripLocalePrefix(pathname: string): { locale: Locale; pathname: string } | null {
  const match = pathname.match(/^\/([^/]+)(\/.*)?$/);
  if (!match || !isLocale(match[1])) return null;
  return { locale: match[1], pathname: match[2] || "/" };
}

export type PublicRoute = Readonly<{
  pathname: string;
  surface: "marketing" | "app";
  locales: readonly Locale[];
  published: boolean;
  fallbackLocale?: Locale;
}>;

export const CONTENT_LOCALES = ["vi", "en"] as const satisfies readonly Locale[];

export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  { pathname: "/", surface: "marketing", locales: LOCALES, published: true },
  { pathname: "/privacy", surface: "marketing", locales: CONTENT_LOCALES, published: true, fallbackLocale: "en" },
  { pathname: "/terms", surface: "marketing", locales: CONTENT_LOCALES, published: true, fallbackLocale: "en" },
  { pathname: "/about", surface: "marketing", locales: CONTENT_LOCALES, published: true, fallbackLocale: "en" },
  { pathname: "/login", surface: "app", locales: LOCALES, published: true },
  { pathname: "/register", surface: "app", locales: LOCALES, published: true },
  { pathname: "/invite", surface: "app", locales: LOCALES, published: true },
  { pathname: "/reset", surface: "app", locales: LOCALES, published: true },
  { pathname: "/verify", surface: "app", locales: LOCALES, published: true },
  ...[
    "/pricing",
    "/dynamic-qr-code",
    "/pdf-qr-code",
    "/guides",
    "/qr-code-menu",
    "/qr-code-analytics",
    "/guides/static-vs-dynamic-qr-code",
    "/guides/change-qr-code-destination",
    "/guides/update-pdf-qr-code",
    "/guides/qr-code-expiration",
    "/guides/qr-code-scan-tracking",
    "/guides/bulk-qr-code-csv",
    "/guides/qr-studio-getting-started",
    "/guides/qr-code-with-logo",
    "/guides/qr-code-campaign-utm",
    "/guides/qr-code-link-page",
    "/guides/qr-code-business-card",
    "/guides/qr-code-menu-setup",
    "/guides/qr-code-image-gallery",
    "/guides/qr-code-coupon",
    "/guides/qr-code-app-download",
    "/guides/qr-code-product-packaging",
    "/guides/qr-code-event-registration",
    "/guides/wifi-qr-code",
    "/guides/google-drive-qr-code",
    "/guides/google-forms-qr-code",
    "/guides/password-protected-qr-code",
    "/guides/youtube-video-qr-code",
    "/guides/qr-code-png-vs-svg",
    "/guides/zalo-oa-qr-code",
    "/guides/google-maps-location-qr-code",
    "/guides/facebook-page-qr-code",
    "/guides/office-document-qr-code",
    "/guides/print-qr-code",
    "/guides/qr-code-not-scanning",
    "/blog",
    "/blog/what-is-a-qr-code",
    "/blog/how-to-create-a-qr-code",
    "/blog/do-qr-codes-need-internet",
    "/blog/qr-code-creation-mistakes",
    "/blog/create-pdf-qr-code",
    "/blog/qr-code-business-marketing-uses",
    "/blog/qr-code-for-business",
    "/blog/wedding-invitation-qr-code",
    "/blog/qr-code-color-contrast",
    "/blog/qr-code-size-guide",
    "/blog/check-qr-code-before-printing",
  ].map((pathname) => ({
    pathname,
    surface: "marketing" as const,
    locales: CONTENT_LOCALES,
    published: true,
    fallbackLocale: "en" as const,
  })),
  ...[
    "/guides/google-review-qr-code",
    "/tao-ma-qr-wifi",
    "/tao-ma-qr-hinh-anh",
    "/tao-ma-qr-mien-phi",
    "/tao-ma-qr-tu-link",
    "/tao-ma-qr-co-logo",
    "/tao-ma-qr-theo-nen-tang",
  ].map((pathname) => ({
    pathname,
    surface: "marketing" as const,
    locales: ["vi"] as const,
    published: true,
  })),
  ...[
    "/blog/bank-transfer-qr-code",
    "/blog/qr-code-without-sign-up",
    "/blog/attendance-qr-code",
    "/blog/event-check-in-qr-code",
  ].map((pathname) => ({
    pathname,
    surface: "marketing" as const,
    locales: CONTENT_LOCALES,
    published: false,
  })),
];

const PUBLIC_ROUTE_MAP = new Map(PUBLIC_ROUTES.map((route) => [route.pathname, route]));

export function getPublicRoute(pathname: string): PublicRoute | null {
  const normalized = pathname === "/" ? pathname : pathname.replace(/\/+$/, "") || "/";
  const routePath = stripLocalePrefix(normalized)?.pathname ?? normalized;
  return PUBLIC_ROUTE_MAP.get(routePath) ?? null;
}

export function publicRouteAlternates(pathname: string): Record<string, string> {
  const route = getPublicRoute(pathname);
  if (!route?.published) return {};
  return Object.fromEntries([
    ...route.locales.map((locale) => [locale, localizedPath(locale, route.pathname)]),
    ["x-default", localizedPath(DEFAULT_LOCALE, route.pathname)],
  ]);
}

export function localizedPublicPath(locale: Locale, pathname: string): string {
  const route = getPublicRoute(pathname);
  const resolvedLocale = route?.locales.includes(locale) ? locale : route?.fallbackLocale ?? locale;
  return localizedPath(resolvedLocale, route?.pathname ?? pathname);
}
