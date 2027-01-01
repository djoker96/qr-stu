import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { MarketingCover, marketingCoverImage } from "@/components/marketing-cover";
import { localizedPath, OG_LOCALES, publicRouteAlternates, type Locale } from "@/i18n/config.ts";
import { TERMS_SECTIONS_EN, TERMS_SECTIONS_VI } from "@/lib/legal-content.ts";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Legal");
  const title = t("termsTitle");
  const description = t("termsDescription");
  const canonical = localizedPath(locale, "/terms");
  const cover = marketingCoverImage("/terms", title);
  return {
    title,
    description,
    alternates: { canonical, languages: publicRouteAlternates("/terms") },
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

export default async function TermsPage() {
  const locale = await getLocale();
  const t = await getTranslations("Legal");
  const sections = locale === "vi" ? TERMS_SECTIONS_VI : TERMS_SECTIONS_EN;
  return (
    <article>
      <header className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <p className="text-[13px] font-medium tracking-wide text-muted-foreground">{t("label")}</p>
          <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
            {t("termsTitle")}
          </h1>
          <p className="measure mt-4 text-muted-foreground">
            {t("updated")} {t("termsScope")}
          </p>
        </div>
        <MarketingCover pathname="/terms" sizes="(min-width: 640px) 224px, calc(100vw - 48px)" />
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
