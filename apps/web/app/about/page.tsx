import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ArrowRight, CircleCheck, Mail } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { localizedPath, localizedPublicPath, publicRouteAlternates, type Locale } from "@/i18n/config";
import { marketingUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";

const COPY = {
  vi: {
    title: "Giới thiệu QR STUDIO",
    description: "QR STUDIO là công cụ tạo mã QR online cho marketer và doanh nghiệp nhỏ, hỗ trợ chia sẻ website, tài liệu, biểu mẫu và theo dõi lượt quét.",
    eyebrow: "Về QR STUDIO",
    intro: "QR STUDIO, còn được gọi ngắn là QR-Stu theo tên miền qr-stu.com, giúp cá nhân và đội ngũ đưa nội dung số vào mã QR, kiểm tra trước khi phát hành và quản lý mã trong workspace.",
    productTitle: "QR STUDIO làm gì?",
    productBody: "Công cụ hỗ trợ QR tĩnh cho Wi‑Fi và QR động cho website, tài liệu, trang nội dung cùng các nhu cầu tương tự. Gói Free hỗ trợ Trang web, PDF và Danh sách liên kết; Pro và Premium mở thêm loại nội dung, định dạng xuất và hạn mức theo bảng giá hiện tại.",
    operationTitle: "Vận hành và hỗ trợ",
    operationBody: "QR STUDIO là tên thương hiệu chính; QR-Stu là tên viết gọn gắn với tên miền. Đầu mối vận hành và hỗ trợ được công bố là contact@qr-stu.com.",
    accuracyTitle: "Thông tin rõ ràng",
    accuracyItems: [
      "Giá và hạn mức hiển thị từ cùng dữ liệu đang dùng trong sản phẩm.",
      "Trang chính sách mô tả cách xử lý dữ liệu và điều kiện sử dụng.",
      "Kênh hỗ trợ dùng địa chỉ email công khai trên tên miền qr-stu.com.",
    ],
    policiesTitle: "Chính sách và liên hệ",
    policiesBody: "Bạn có thể đọc chính sách bảo mật, điều khoản dịch vụ hoặc gửi câu hỏi về tài khoản, sản phẩm và hỗ trợ vận hành.",
    email: "Gửi email hỗ trợ",
    privacy: "Chính sách bảo mật",
    terms: "Điều khoản dịch vụ",
    pricing: "Xem bảng giá",
    guides: [
      { label: "Tạo mã QR đầu tiên", href: "/guides/qr-studio-getting-started" },
      { label: "Chia sẻ tài liệu Google Drive", href: "/guides/google-drive-qr-code" },
      { label: "Khảo sát với Google Forms", href: "/guides/google-forms-qr-code" },
    ],
    cta: "Bắt đầu tạo QR",
  },
  en: {
    title: "About QR STUDIO",
    description: "QR STUDIO is an online QR code tool for marketers and small businesses to share websites, documents and surveys and track scans.",
    eyebrow: "About QR STUDIO",
    intro: "QR STUDIO, also shortened to QR-Stu after the qr-stu.com domain, helps individuals and teams turn digital content into QR codes, check them before publishing and manage codes in a workspace.",
    productTitle: "What does QR STUDIO do?",
    productBody: "The tool supports static Wi‑Fi QR codes and dynamic codes for websites, documents, hosted pages and similar needs. Free supports Website, PDF and Link list; Pro and Premium add content types, export formats and limits shown in the current pricing table.",
    operationTitle: "Operations and support",
    operationBody: "QR STUDIO is the primary brand name; QR-Stu is its domain-linked short name. The published operations and support contact is contact@qr-stu.com.",
    accuracyTitle: "Clear information",
    accuracyItems: [
      "Prices and limits come from the same data used by the product.",
      "The policy pages explain data handling and terms of use.",
      "Support uses the published email address on the qr-stu.com domain.",
    ],
    policiesTitle: "Policies and contact",
    policiesBody: "Read the privacy policy and terms of service, or send a question about your account, the product or operational support.",
    email: "Email support",
    privacy: "Privacy policy",
    terms: "Terms of service",
    pricing: "View pricing",
    guides: [
      { label: "Create your first QR code", href: "/guides/qr-studio-getting-started" },
      { label: "Share Google Drive documents", href: "/guides/google-drive-qr-code" },
      { label: "Run a Google Forms survey", href: "/guides/google-forms-qr-code" },
    ],
    cta: "Start creating QR codes",
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const copy = locale === "vi" ? COPY.vi : COPY.en;
  const canonical = localizedPath(locale, "/about");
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
      images: [{ url: marketingUrl("/opengraph-image"), width: 1200, height: 630, alt: "QR STUDIO" }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: [marketingUrl("/opengraph-image")],
    },
  };
}

export default async function AboutPage() {
  const locale = (await getLocale()) as Locale;
  const copy = locale === "vi" ? COPY.vi : COPY.en;
  const home = localizedPath(locale, "/");

  return (
    <>
      <SiteHeader />
      <main id="content">
        <article className="mx-auto max-w-5xl px-6 py-20 max-md:py-14">
          <header className="max-w-3xl">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-primary-contrast">{copy.eyebrow}</p>
            <h1 className="mt-3 text-[46px] font-semibold leading-tight tracking-[-0.035em] max-md:text-[34px]">{copy.title}</h1>
            <p className="measure mt-5 text-[17px] leading-relaxed text-muted-foreground">{copy.intro}</p>
          </header>

          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border bg-card p-7">
              <h2 className="text-[22px] font-semibold tracking-tight">{copy.productTitle}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{copy.productBody}</p>
              <Link href={localizedPublicPath(locale, "/pricing")} className="mt-5 inline-flex text-sm font-medium underline underline-offset-4">{copy.pricing}</Link>
              <ul className="mt-5 space-y-3 text-sm">
                {copy.guides.map((guide) => (
                  <li key={guide.href}>
                    <Link href={localizedPublicPath(locale, guide.href)} className="underline underline-offset-4">{guide.label}</Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border bg-card p-7">
              <h2 className="text-[22px] font-semibold tracking-tight">{copy.operationTitle}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{copy.operationBody}</p>
              <a href="mailto:contact@qr-stu.com" className="mt-5 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4">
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
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
              <a href="mailto:contact@qr-stu.com" className="underline underline-offset-4">{copy.email}</a>
              <Link href={localizedPublicPath(locale, "/privacy")} className="underline underline-offset-4">{copy.privacy}</Link>
              <Link href={localizedPublicPath(locale, "/terms")} className="underline underline-offset-4">{copy.terms}</Link>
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
