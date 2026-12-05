import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { messagesByLocale } from "./messages.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  localeFromLanguageTag,
  negotiateLocale,
  resolveAppLocale,
  type Locale,
} from "./config.ts";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = localeFromLanguageTag(await requestLocale);
  const requestHeaders = await headers();
  const requestCookies = await cookies();
  const explicit = localeFromLanguageTag(requestHeaders.get("x-locale"));
  const surface = requestHeaders.get("x-surface");

  let locale: Locale | null = explicit ?? requested;
  if (!locale && surface === "app") {
    locale = resolveAppLocale(
      (await getCurrentUser())?.locale,
      requestCookies.get(LOCALE_COOKIE)?.value,
      requestHeaders.get("accept-language"),
    );
  } else {
    locale ??= localeFromLanguageTag(requestCookies.get(LOCALE_COOKIE)?.value);
    locale ??= negotiateLocale(requestHeaders.get("accept-language"));
  }
  locale ??= DEFAULT_LOCALE;

  const messages = (await messagesByLocale[locale]()).default;
  return { locale, messages };
});
