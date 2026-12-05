import type { Locale } from "./config.ts";

export const messagesByLocale: Record<Locale, () => Promise<{ default: Record<string, unknown> }>> = {
  vi: () => import("../messages/vi.json"),
  en: () => import("../messages/en.json"),
  fr: () => import("../messages/fr.json"),
  es: () => import("../messages/es.json"),
  de: () => import("../messages/de.json"),
  ja: () => import("../messages/ja.json"),
  ko: () => import("../messages/ko.json"),
  ru: () => import("../messages/ru.json"),
};
