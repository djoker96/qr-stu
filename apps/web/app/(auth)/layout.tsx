import type { Metadata } from "next";
import GoogleAnalyticsConsent from "@/components/google-analytics-consent";
import { siteHref } from "@/lib/urls";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { LOCALES, OG_LOCALES, localizedPath, type Locale } from "@/i18n/config.ts";

const PAGE_COPY: Record<string, { title: string; description: string }> = {
  login: { title: "login", description: "loginPrompt" },
  register: { title: "registerTitle", description: "registerDescription" },
  reset: { title: "resetPassword", description: "passwordHint" },
  invite: { title: "register", description: "invitePending" },
  verify: { title: "verifySuccess", description: "verifyDescription" },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const pathname = (await headers()).get("x-pathname") ?? "/login";
  const page = pathname.split("/").filter(Boolean).at(-1) ?? "login";
  const copy = PAGE_COPY[page] ?? PAGE_COPY.login!;
  const t = await getTranslations("Auth");
  const title = t(copy.title);
  const description = t(copy.description);
  const canonical = localizedPath(locale, `/${page}`);
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:4000"),
    robots: { index: false, follow: false },
    title,
    description,
    alternates: {
      canonical,
      languages: Object.fromEntries([
        ...LOCALES.map((item) => [item, localizedPath(item, `/${page}`)]),
        ["x-default", `/${page}`],
      ]),
    },
    openGraph: {
      type: "website",
      locale: OG_LOCALES[locale],
      siteName: "QR STUDIO",
      title: `${title} | QR STUDIO`,
      description,
      url: canonical,
    },
  };
}

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const locale = (await getLocale()) as Locale;
  return <div className="flex min-h-dvh flex-col [&>main]:min-h-0 [&>main]:flex-1">{children}<div className="px-4 py-2"><GoogleAnalyticsConsent nonce={nonce} privacyHref={siteHref(localizedPath(locale === "vi" ? "vi" : "en", "/privacy"))} /></div></div>;
}
