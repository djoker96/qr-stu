import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { MarketingCover, marketingCoverImage } from "@/components/marketing-cover";
import { localizedPath, OG_LOCALES, publicRouteAlternates, type Locale } from "@/i18n/config.ts";
import { PRIVACY_SECTIONS_EN, PRIVACY_SECTIONS_VI } from "@/lib/legal-content.ts";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Legal");
  const title = t("privacyTitle");
  const description = t("privacyDescription");
  const canonical = localizedPath(locale, "/privacy");
  const cover = marketingCoverImage("/privacy", title);
  return {
    title,
    description,
    alternates: { canonical, languages: publicRouteAlternates("/privacy") },
    openGraph: {
      type: "website",
      locale: OG_LOCALES[locale],
      siteName: "QR STUDIO",
      title,
      description,
      url: canonical,
      images: [cover],
    },
    twitter: { card: "summary_large_image", title, description, images: [cover.url] },
  };
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  const t = await getTranslations("Legal");
  const sections = locale === "vi" ? PRIVACY_SECTIONS_VI : PRIVACY_SECTIONS_EN;
  return (
    <article>
      <header className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <p className="text-[13px] font-medium tracking-wide text-muted-foreground">{t("label")}</p>
          <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
            {t("privacyTitle")}
          </h1>
          <p className="measure mt-4 text-muted-foreground">
            {t("privacyUpdated")} {t("privacyScope")}
          </p>
        </div>
        <MarketingCover pathname="/privacy" sizes="(min-width: 640px) 224px, calc(100vw - 48px)" />
      </header>

      <div className="mt-12 flex flex-col gap-10">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-[19px] font-medium tracking-tight">{t(s.h)}</h2>
            <div className="mt-3 flex flex-col gap-3">
              {s.p.map((line) => (
                <p key={line} className="measure text-[15px] leading-relaxed text-muted-foreground">
                  {line}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
