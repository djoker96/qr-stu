import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ArrowRight, CircleCheck, Mail } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { MarketingCover, marketingCoverImage } from "@/components/marketing-cover";
import { buttonVariants } from "@/components/ui/button";
import { localizedPath, localizedPublicPath, publicRouteAlternates, type Locale } from "@/i18n/config";
import { ABOUT_COPY } from "@/lib/about-copy.ts";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const copy = locale === "vi" ? ABOUT_COPY.vi : ABOUT_COPY.en;
  const canonical = localizedPath(locale, "/about");
  const cover = marketingCoverImage("/about", copy.title);
  return {
    title: { absolute: copy.title },
    description: copy.description,
    alternates: { canonical, languages: publicRouteAlternates("/about") },
    openGraph: {
      type: "website",
      siteName: "QR STUDIO",
      title: copy.title,
      description: copy.description,
      url: canonical,
      images: [cover],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: [cover.url],
    },
  };
}

export default async function AboutPage() {
  const locale = (await getLocale()) as Locale;
  const copy = locale === "vi" ? ABOUT_COPY.vi : ABOUT_COPY.en;
  const home = localizedPath(locale, "/");

  return (
    <>
      <SiteHeader />
      <main id="content">
        <article className="site-container py-20 max-md:py-14">
          <header className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-primary-contrast">{copy.eyebrow}</p>
              <h1 className="mt-3 text-[46px] font-semibold leading-tight tracking-[-0.035em] max-md:text-[34px]">{copy.title}</h1>
              <p className="measure mt-5 text-[17px] leading-relaxed text-muted-foreground">{copy.intro}</p>
            </div>
            <MarketingCover pathname="/about" sizes="(min-width: 1024px) 584px, calc(100vw - 40px)" />
          </header>

          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border bg-card p-7">
              <h2 className="text-[22px] font-semibold tracking-tight">{copy.productTitle}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{copy.productBody}</p>
              <Link href={localizedPublicPath(locale, "/pricing")} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{copy.pricing}</Link>
              <ul className="mt-1 text-sm">
                {copy.guides.map((guide) => (
                  <li key={guide.href}>
                    <Link href={localizedPublicPath(locale, guide.href)} className="inline-flex min-h-11 items-center underline underline-offset-4">{guide.label}</Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border bg-card p-7">
              <h2 className="text-[22px] font-semibold tracking-tight">{copy.operationTitle}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{copy.operationBody}</p>
              <a href="mailto:contact@qr-stu.com" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4">
                <Mail className="size-4" aria-hidden="true" />
                contact@qr-stu.com
              </a>
            </section>
          </div>

          <section className="mt-5 rounded-2xl bg-muted/50 p-7">
            <h2 className="text-[22px] font-semibold tracking-tight">{copy.accuracyTitle}</h2>
            <ul className="mt-5 grid gap-3 md:grid-cols-3">
              {copy.accuracyItems.map((item) => (
                <li key={item} className="flex gap-3 text-[14px] leading-relaxed text-muted-foreground">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary-contrast" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-5 rounded-2xl border bg-card p-7">
            <h2 className="text-[22px] font-semibold tracking-tight">{copy.policiesTitle}</h2>
            <p className="measure mt-3 text-[15px] leading-relaxed text-muted-foreground">{copy.policiesBody}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 text-sm font-medium">
              <a href="mailto:contact@qr-stu.com" className="inline-flex min-h-11 items-center underline underline-offset-4">{copy.email}</a>
              <Link href={localizedPublicPath(locale, "/privacy")} className="inline-flex min-h-11 items-center underline underline-offset-4">{copy.privacy}</Link>
              <Link href={localizedPublicPath(locale, "/terms")} className="inline-flex min-h-11 items-center underline underline-offset-4">{copy.terms}</Link>
            </div>
          </section>

          <Link href={`${home}#tao-qr`} className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 px-5")}>
            {copy.cta}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
