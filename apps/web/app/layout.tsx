import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { INTL_LOCALES, OG_LOCALES, type Locale } from "@/i18n/config.ts";
import { agentSearchMetadata } from "@/lib/agent-search-metadata.ts";
import { marketingOrigin } from "@/lib/seo.ts";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

const siteUrl = marketingOrigin();
const title = "QR STUDIO - Create. Manage. Track.";
const description = "Tạo, quản lý và theo dõi mã QR động.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s · QR STUDIO" },
  description,
  applicationName: "QR STUDIO",
  icons: { icon: "/QR-STU-FAVICON.svg" },
  openGraph: {
    type: "website",
    locale: OG_LOCALES.vi,
    url: siteUrl,
    siteName: "QR STUDIO",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await getLocale()) as Locale;
  const messages = await getMessages();
  const t = await getTranslations("Common");
  const isMarketing = (await headers()).get("x-surface") === "marketing";
  return (
    <html lang={INTL_LOCALES[locale].split("-")[0]} className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        {isMarketing && Object.entries(agentSearchMetadata()).map(([name, content]) => (
          <meta key={name} name={`agent:${name}`} content={content} />
        ))}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" />
      </head>
      <body suppressHydrationWarning>
        <a href="#content" className="skip-link">
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
