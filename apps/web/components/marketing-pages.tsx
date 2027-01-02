import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Clock3, FileText, QrCode, ScanLine } from "lucide-react";
import { appHref } from "@/lib/urls";
import {
  PLANS,
  currencyForLocale,
  planPricingForCurrency,
  type Tier,
} from "@/lib/plan-copy";
import {
  localizeMarketingHref,
  type ContentLocale,
  type GuidePageContent,
  type GuidesIndexContent,
  type LandingPageContent,
  type MarketingFaq,
  type MarketingLink,
  type MarketingSection,
  type PricingPageContent,
} from "@/lib/marketing-content";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccountQrCreator } from "@/components/account-qr-creator";
import { MarketingCover } from "@/components/marketing-cover";

type MarketingPageProps<T> = {
  page: T;
  locale: ContentLocale;
  pathname: string;
};

function localizedHref(locale: ContentLocale, href: string): string {
  if (href.startsWith("/workspaces?createQr=")) return appHref(href);
  const localized = localizeMarketingHref(locale, href);
  return href === "/register" || href.startsWith("/register#") ? appHref(localized) : localized;
}

function ActionLink({ link, locale, secondary = false }: { link: MarketingLink; locale: ContentLocale; secondary?: boolean }) {
  return (
    <Link
      href={localizedHref(locale, link.href)}
      className={cn(buttonVariants({ variant: secondary ? "outline" : "default", size: "lg" }), "group")}
    >
      {link.label}
      <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}

function PageHero({ page, locale, pathname }: MarketingPageProps<LandingPageContent | GuidePageContent | GuidesIndexContent>) {
  return (
    <section className="border-b bg-muted/25">
      <div className="site-container grid grid-cols-1 gap-10 py-16 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:py-24">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast">{page.eyebrow}</p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
            {page.title}
          </h1>
          <p className="mt-6 max-w-[65ch] text-base leading-7 text-muted-foreground sm:text-lg">{page.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ActionLink link={page.primaryCta} locale={locale} />
            {page.secondaryCta && <ActionLink link={page.secondaryCta} locale={locale} secondary />}
          </div>
          {page.kind === "guide" && (
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span>{locale === "vi" ? "Biên tập: QR STUDIO" : "Edited by QR STUDIO"}</span>{" "}
              <span className="inline-flex items-center gap-1.5"><Clock3 className="size-4" aria-hidden="true" />{page.readingTime}</span>{" "}
              <time dateTime={page.updatedAt}>{locale === "vi" ? "Cập nhật" : "Updated"} {new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(page.updatedAt))}</time>
            </div>
          )}
        </div>
        <MarketingCover pathname={pathname} />
      </div>
    </section>
  );
}

function ContentSection({ section, index, locale, example }: {
  section: MarketingSection;
  index: number;
  locale: ContentLocale;
  example?: LandingPageContent | GuidePageContent;
}) {
  return (
    <section id={section.id ?? `section-${index + 1}`} className="scroll-mt-24 border-t py-10 first:border-t-0 first:pt-0 [overflow-wrap:anywhere]">
      <h2 className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">{section.title}</h2>
      {section.paragraphs?.map((paragraph, paragraphIndex) => (
        <p key={paragraphIndex} className="mt-4 max-w-[72ch] leading-7 text-muted-foreground">
          {typeof paragraph === "string" ? paragraph : paragraph.map((part, partIndex) => typeof part === "string" ? part : (
            <Link key={partIndex} href={localizedHref(locale, part.href)} className="text-primary-contrast underline underline-offset-4">{part.label}</Link>
          ))}
        </p>
      ))}
      {section.bullets && (
        <ul className="mt-5 grid gap-3">
          {section.bullets.map((bullet) => (
            <li key={bullet} className="flex max-w-[76ch] items-start gap-3 leading-7 text-muted-foreground">
              <Check className="mt-1 size-4 shrink-0 text-primary-contrast" aria-hidden="true" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}
      {section.steps && (
        <ol className="mt-6 grid gap-5">
          {section.steps.map((step, stepIndex) => (
            <li key={step} className="grid max-w-[76ch] grid-cols-[2.25rem_1fr] gap-4 leading-7 text-muted-foreground">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{stepIndex + 1}</span>
              <span className="pt-1">{step}</span>
            </li>
          ))}
        </ol>
      )}
      {section.table && (<>
        {/* Up to three columns fit a phone. Wider tables scroll, so say so. */}
        {section.table.headers.length > 3 && <p className="mt-6 -mb-3 text-sm text-muted-foreground sm:hidden">{locale === "vi" ? "Vuốt ngang để xem hết bảng." : "Swipe sideways to see the whole table."}</p>}
        <div role="region" aria-label={section.title} tabIndex={0} className="mt-6 overflow-x-auto rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <table className={cn("w-full border-collapse text-left text-sm [overflow-wrap:break-word] sm:min-w-[560px]", section.table.headers.length > 3 && "min-w-[560px]")}>
            <thead className="bg-muted/70">
              <tr>{section.table.headers.map((header) => <th key={header} className="border-b px-3 py-3 font-semibold sm:px-4">{header}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {section.table.rows.map((row) => (
                <tr key={row.join("|")} className="bg-card">
                  {row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`} className={cn("px-3 py-3 align-top text-muted-foreground sm:px-4", cellIndex === 0 && "font-medium text-foreground")}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>)}
      {example?.image && (
        <figure className="mt-8 overflow-hidden rounded-2xl border bg-card">
          <Image src={example.image} alt={example.imageAlt ?? ""} width={1440} height={960} sizes="(min-width: 1024px) 984px, calc(100vw - 40px)" className="h-auto w-full" />
          {example.imageCaption && <figcaption className="border-t px-4 py-3 text-xs leading-5 text-muted-foreground">{example.imageCaption}</figcaption>}
        </figure>
      )}
    </section>
  );
}

/** Same chevron as the homepage FAQ, so every list reads as something that opens. */
function FaqList({ items }: { items: readonly MarketingFaq[] }) {
  return (
    <div className="mt-6 divide-y border-y">
      {items.map((item) => (
        <details key={item.question} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {item.question}
            <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="max-w-[72ch] pb-5 leading-7 text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

function RelatedLinks({ links, locale }: { links: readonly MarketingLink[]; locale: ContentLocale }) {
  return (
    <nav aria-label={locale === "vi" ? "Nội dung liên quan" : "Related content"} className="border-t py-10">
      <h2 className="text-xl font-semibold">{locale === "vi" ? "Đọc tiếp" : "Continue reading"}</h2>
      <div className="mt-5 flex flex-wrap gap-3">
        {links.map((link) => (
          <Link key={link.href} href={localizedHref(locale, link.href)} className="group inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary-contrast">
            {link.label}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function LandingPage({ page, locale, pathname }: MarketingPageProps<LandingPageContent>) {
  return (
    <>
      <PageHero page={page} locale={locale} pathname={pathname} />
      {page.creatorType && (
        <div className="site-container py-8" data-markdown-exclude>
          <AccountQrCreator initialType={page.creatorType} />
        </div>
      )}
      <section aria-label={locale === "vi" ? "Điểm chính" : "Key points"} className="mx-auto grid max-w-[calc(var(--site-width)-2*var(--site-gutter))] gap-px border-x bg-border sm:grid-cols-3">
        {page.highlights.map((item, index) => (
          <article key={item.title} className={cn("bg-background p-6 sm:p-8", index === 1 && "sm:bg-muted/25")}>
            <p className="font-mono text-xs text-primary-contrast">0{index + 1}</p>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">{item.title}</h2>
            <p className="mt-2 text-sm leading-6 text-foreground/80">{item.body}</p>
          </article>
        ))}
      </section>
      <div className="mx-auto max-w-5xl px-(--site-gutter) py-16 sm:py-24">
        {page.sections.map((section, index) => <ContentSection key={section.title} section={section} index={index} locale={locale} example={index === 0 ? page : undefined} />)}
        <section className="border-t py-10">
          <h2 className="text-2xl font-semibold tracking-tight">{locale === "vi" ? "Câu hỏi thường gặp" : "Frequently asked questions"}</h2>
          <FaqList items={page.faq} />
        </section>
        <RelatedLinks links={page.related} locale={locale} />
      </div>
    </>
  );
}

export function GuidePage({ page, locale, pathname }: MarketingPageProps<GuidePageContent>) {
  return (
    <article>
      <PageHero page={page} locale={locale} pathname={pathname} />
      <div className="site-container grid gap-12 py-16 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-24">
        <aside className="self-start lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{locale === "vi" ? "Trong bài" : "In this guide"}</p>
          <nav className="mt-2 grid text-sm lg:mt-3">
            {page.sections.map((section, index) => <a key={section.title} href={`#${section.id ?? `section-${index + 1}`}`} className="flex min-h-11 items-center py-1.5 text-muted-foreground transition-colors hover:text-foreground lg:min-h-8">{section.title}</a>)}
          </nav>
        </aside>
        <div className="min-w-0">
          {page.sections.map((section, index) => <ContentSection key={section.title} section={section} index={index} locale={locale} example={index === 0 ? page : undefined} />)}
          <section className="border-t py-10">
            <h2 className="text-xl font-semibold">{locale === "vi" ? "Nguồn tham khảo" : "Sources"}</h2>
            <ul className="mt-2 grid text-sm">
              {page.sources.map((source) => <li key={source.href}><a href={source.href} rel="noreferrer" className="inline-flex min-h-11 items-center text-primary-contrast underline underline-offset-4">{source.label}</a></li>)}
            </ul>
          </section>
          <RelatedLinks links={page.related} locale={locale} />
        </div>
      </div>
    </article>
  );
}

export function GuidesIndexPage({ page, locale, pathname }: MarketingPageProps<GuidesIndexContent>) {
  const icons = [QrCode, FileText, ScanLine];
  return (
    <>
      <PageHero page={page} locale={locale} pathname={pathname} />
      <div className="site-container py-16 sm:py-24">
        <div className="grid gap-14">
          {page.groups.map((group, index) => {
            const Icon = icons[index] ?? FileText;
            return (
              <section key={group.title} className="grid gap-6 border-t pt-8 lg:grid-cols-[0.72fr_1.28fr]">
                <div>
                  <Icon className="size-6 text-primary-contrast" aria-hidden="true" />
                  <h2 className="mt-4 text-2xl font-semibold tracking-tight">{group.title}</h2>
                  <p className="mt-2 max-w-[38ch] leading-7 text-muted-foreground">{group.description}</p>
                </div>
                <div className="divide-y border-y">
                  {group.links.map((link) => (
                    <Link key={link.href} href={localizedHref(locale, link.href)} className="group flex items-center justify-between gap-6 py-5 text-lg font-medium">
                      <span>{link.label}</span><ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

const PUBLIC_TIERS = ["free", "pro", "premium"] as const;

function limitLabel(value: number, singular: string, locale: ContentLocale): string {
  if (value < 0) return locale === "vi" ? `Không giới hạn ${singular}` : `Unlimited ${singular}`;
  return `${value.toLocaleString(locale === "vi" ? "vi-VN" : "en-US")} ${singular}`;
}

function pricingBullets(tier: Tier, locale: ContentLocale): string[] {
  const plan = PLANS[tier];
  if (locale === "vi") return [
    limitLabel(plan.qrLimit, "mã QR", locale),
    limitLabel(plan.scanQuotaMonthly, "lượt quét/tháng", locale),
    limitLabel(plan.maxWorkspaces, "workspace", locale),
    plan.qrContentTypes === "all" ? "Đủ 11 loại nội dung" : "Website, PDF và Danh sách liên kết",
    plan.analyticsPeriods === "all" ? "Mọi kỳ phân tích" : "Phân tích 7 ngày gần nhất",
    ...(plan.features.bulk_create ? ["Tạo hàng loạt từ CSV"] : []),
  ];
  return [
    limitLabel(plan.qrLimit, "QR codes", locale),
    limitLabel(plan.scanQuotaMonthly, "scans/month", locale),
    limitLabel(plan.maxWorkspaces, "workspaces", locale),
    plan.qrContentTypes === "all" ? "All 11 content types" : "Website, PDF and Link list",
    plan.analyticsPeriods === "all" ? "Every analytics period" : "Latest 7 days of analytics",
    ...(plan.features.bulk_create ? ["Bulk creation from CSV"] : []),
  ];
}

export function PricingPage({ page, locale, pathname }: MarketingPageProps<PricingPageContent>) {
  return (
    <>
      <section className="border-b bg-muted/25">
        <div className="site-container py-16 sm:py-24">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.28fr_0.72fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast">{page.eyebrow}</p>
              <h1 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] sm:text-6xl">{page.title}</h1>
              <p className="mt-6 max-w-[65ch] text-lg leading-8 text-muted-foreground">{page.lead}</p>
            </div>
            <MarketingCover pathname={pathname} sizes="(min-width: 1280px) 432px, (min-width: 1024px) calc(36vw - 29px), calc(100vw - 40px)" />
          </div>
          <div className="group/pricing mt-12">
            <div className="flex w-fit rounded-lg border bg-card p-1">
              <input id="marketing-pricing-monthly" name="marketing-pricing-cycle" type="radio" defaultChecked className="peer/monthly sr-only" />
              <label htmlFor="marketing-pricing-monthly" className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground peer-checked/monthly:bg-foreground peer-checked/monthly:text-background peer-focus-visible/monthly:ring-2 peer-focus-visible/monthly:ring-ring">{page.monthly}</label>
              <input id="marketing-pricing-yearly" name="marketing-pricing-cycle" type="radio" className="peer/yearly sr-only" />
              <label htmlFor="marketing-pricing-yearly" className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground peer-checked/yearly:bg-foreground peer-checked/yearly:text-background peer-focus-visible/yearly:ring-2 peer-focus-visible/yearly:ring-ring">{page.yearly}</label>
            </div>
            {(["monthly", "yearly"] as const).map((cycle) => (
              <div key={cycle} id={`marketing-pricing-${cycle}-panel`} className={cn("mt-8 grid gap-4 lg:grid-cols-3", cycle === "yearly" ? "hidden group-has-[#marketing-pricing-yearly:checked]/pricing:grid" : "group-has-[#marketing-pricing-yearly:checked]/pricing:hidden")}>
                {PUBLIC_TIERS.map((tier) => {
                  const pricing = planPricingForCurrency(tier, currencyForLocale(locale), locale === "vi" ? "vi-VN" : "en-US");
                  const price = cycle === "yearly" ? pricing.yearlyMonthly : pricing.monthly;
                  return (
                    <article key={tier} className={cn("flex flex-col rounded-2xl border bg-card p-6", tier === "pro" && "border-primary ring-1 ring-primary")}>
                      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{page.planNames[tier]}</h2>{tier === "pro" && <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">{page.popular}</span>}</div>
                      <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{page.planBlurbs[tier]}</p>
                      <p className="mt-6"><span className="font-mono text-4xl font-semibold tracking-tight">{price}</span><span className="ml-1 text-sm text-muted-foreground">{page.perMonth}</span></p>
                      {cycle === "yearly" && <p className="mt-1 text-xs text-muted-foreground">{page.billedYearly}{pricing.discountPercent > 0 ? ` · -${pricing.discountPercent}%` : ""}</p>}
                      <ul className="mt-7 grid flex-1 content-start gap-3 text-sm">
                        {pricingBullets(tier, locale).map((bullet) => <li key={bullet} className="flex items-start gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary-contrast" aria-hidden="true" /><span>{bullet}</span></li>)}
                      </ul>
                      <Link href={tier === "pro" && page.trialCta ? appHref("/dashboard") : appHref(localizeMarketingHref(locale, "/register"))} className={cn(buttonVariants({ variant: tier === "pro" ? "default" : "outline", size: "lg" }), "mt-8 w-full")}>{tier === "pro" && page.trialCta ? page.trialCta : `${page.choose} ${page.planNames[tier]}`}</Link>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-(--site-gutter) py-16 sm:py-24">
        <h2 className="text-3xl font-semibold tracking-tight">{locale === "vi" ? "Câu hỏi về gói" : "Plan questions"}</h2>
        <FaqList items={page.faq} />
        <div className="mt-10 flex flex-wrap gap-3"><ActionLink link={page.primaryCta} locale={locale} />{page.secondaryCta && <ActionLink link={page.secondaryCta} locale={locale} secondary />}</div>
      </section>
    </>
  );
}
