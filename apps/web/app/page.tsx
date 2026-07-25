import type { Metadata } from "next";
import Link from "next/link";
import {
  Repeat2,
  Activity,
  Layers,
  Globe,
  Users,
  Webhook,
  ArrowRight,
  Check,
} from "lucide-react";
import { PLANS, type Tier } from "@qr/billing-core";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

const pageTitle = "QRStudio — QR động, đổi đích đến mà không cần in lại";
const pageDescription =
  "Tạo QR động, đổi đích đến bất kỳ lúc nào và theo dõi từng lượt quét theo thời gian, thiết bị và vị trí.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "/" },
  openGraph: { title: pageTitle, description: pageDescription, url: "/" },
  twitter: { title: pageTitle, description: pageDescription },
};

const TIERS: Tier[] = ["free", "pro", "business", "enterprise"];

const TIER_COPY: Record<Tier, { name: string; blurb: string; cta: string }> = {
  free: { name: "Free", blurb: "Đủ để thử một chiến dịch nhỏ.", cta: "Bắt đầu miễn phí" },
  pro: { name: "Pro", blurb: "Cho người làm marketing một mình.", cta: "Dùng thử Pro" },
  business: { name: "Business", blurb: "Cho đội có nhiều khách hàng.", cta: "Chọn Business" },
  enterprise: { name: "Enterprise", blurb: "SLA, SSO và triển khai riêng.", cta: "Liên hệ kinh doanh" },
};

const TIER_EXTRAS: Record<Tier, string[]> = {
  free: ["QR tĩnh không giới hạn", "Thống kê 7 ngày gần nhất"],
  pro: ["Tuỳ biến màu, logo, khung", "Xuất báo cáo PDF & Excel", "Lịch sử đích đến"],
  business: ["Tên miền riêng", "Gỡ thương hiệu QRStudio", "API & webhook"],
  enterprise: ["SSO / SAML", "Cam kết SLA 99,9%", "Quản lý tài khoản riêng"],
};

function formatVnd(v: number): string {
  if (v < 0) return "Liên hệ";
  if (v === 0) return "0đ";
  return v.toLocaleString("vi-VN") + "đ";
}

function planLine(n: number, unit: string, plural: string): string {
  if (n < 0) return `${plural} tuỳ chỉnh`;
  return `${n.toLocaleString("vi-VN")} ${unit}`;
}

const FEATURES = [
  {
    icon: Repeat2,
    title: "Đổi đích đến sau khi đã in",
    body: "Một mã QR, nhiều đích. Sửa link trong 5 giây mà tờ rơi, bao bì hay standee đã in vẫn dùng được. Mỗi lần đổi đều được ghi lại kèm người thực hiện.",
    span: true,
  },
  {
    icon: Activity,
    title: "Biết ai quét, lúc nào, ở đâu",
    body: "Lượt quét theo giờ, thiết bị, hệ điều hành và tỉnh thành — không cần cắm thêm công cụ phân tích nào khác.",
    span: false,
  },
  {
    icon: Layers,
    title: "Tạo hàng loạt từ CSV",
    body: "Nạp danh sách link, nhận về bộ QR đã đặt tên và gắn nhãn sẵn, tải một lần dưới dạng ZIP.",
    span: false,
  },
  {
    icon: Globe,
    title: "Tên miền riêng của bạn",
    body: "Cho QR trỏ qua qr.tencongty.vn thay vì tên miền của chúng tôi. Xác minh bằng bản ghi DNS, chứng chỉ tự động.",
    span: true,
  },
  {
    icon: Users,
    title: "Nhóm và phân quyền",
    body: "Tách workspace theo khách hàng hoặc phòng ban. Mỗi thành viên chỉ thấy phần việc của mình.",
    span: false,
  },
  {
    icon: Webhook,
    title: "API và webhook",
    body: "Tạo QR từ hệ thống sẵn có, đẩy sự kiện quét về CRM ngay khi phát sinh.",
    span: false,
  },
];

const FAQ = [
  {
    q: "QR đã in rồi có đổi được đích không?",
    a: "Được, với QR động. Ảnh mã không đổi, chỉ đích đến phía sau thay đổi — nên vật liệu đã in vẫn dùng bình thường.",
  },
  {
    q: "Ngừng trả phí thì QR có chết không?",
    a: "QR tĩnh vẫn hoạt động vĩnh viễn vì link nằm thẳng trong mã. QR động sẽ chuyển sang trang thông báo sau 30 ngày kể từ khi hết hạn.",
  },
  {
    q: "Dữ liệu quét lưu ở đâu?",
    a: "Máy chủ đặt tại Singapore, sao lưu hằng ngày. Bạn xuất toàn bộ dữ liệu ra CSV bất cứ lúc nào, kể cả khi đang dùng gói Free.",
  },
  {
    q: "Có tính phí theo lượt quét vượt hạn mức không?",
    a: "Không. Vượt hạn mức thì QR vẫn chuyển hướng bình thường, chúng tôi chỉ ngừng ghi nhận thống kê cho tới kỳ sau.",
  },
];

// Hoạ tiết QR trang trí — toạ độ cố định để server và client render giống hệt nhau.
const FINDER_PATTERNS: [number, number][] = [
  [0, 0],
  [22, 0],
  [0, 22],
];

const DATA_MODULES: [number, number][] = [
  [9, 1], [11, 1], [14, 1], [17, 2], [19, 1], [9, 3], [12, 3], [15, 4], [18, 4], [20, 3],
  [10, 5], [13, 5], [16, 6], [19, 6], [1, 9], [3, 10], [5, 9], [9, 9], [11, 10], [13, 9],
  [15, 10], [17, 9], [20, 10], [22, 9], [24, 10], [26, 9], [2, 12], [4, 13], [10, 12],
  [12, 13], [14, 12], [16, 13], [19, 12], [21, 13], [23, 12], [25, 13], [1, 15], [3, 16],
  [5, 15], [9, 15], [11, 16], [14, 15], [17, 16], [20, 15], [22, 16], [25, 15], [2, 18],
  [10, 18], [12, 19], [15, 18], [18, 19], [21, 18], [24, 19], [26, 18], [9, 21], [11, 22],
  [13, 21], [16, 22], [19, 21], [22, 22], [25, 21], [10, 24], [12, 25], [15, 24], [18, 25],
  [21, 24], [23, 25], [26, 24], [9, 27], [13, 27], [17, 27], [20, 27], [24, 27],
];

function HeroArt() {
  return (
    <div className="relative" aria-hidden="true">
      <div className="absolute -inset-8 -z-10 rounded-full bg-primary/18 blur-3xl" />
      <div className="grain relative overflow-hidden rounded-2xl border bg-card p-7 shadow-xl">
        <svg viewBox="0 0 29 29" className="w-full" role="presentation">
          <rect width="29" height="29" fill="none" />
          <g fill="currentColor" className="text-foreground">
            {/* finder patterns */}
            {FINDER_PATTERNS.map(([x, y]) => (
              <g key={`${x}-${y}`}>
                <path
                  d={`M${x} ${y}h7v7h-7z`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.4" />
              </g>
            ))}
            {/* data modules — fixed pattern, deterministic render */}
            {DATA_MODULES.map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="1.6" height="1.6" rx="0.35" />
            ))}
          </g>
          <rect x="12" y="12" width="5" height="5" rx="1.4" className="fill-primary" />
        </svg>
      </div>

      {/* overlapping stat chip — deliberate layering, not a flat row */}
      <div className="absolute -bottom-6 -left-10 w-[210px] rounded-xl border bg-card p-4 shadow-lg max-sm:-left-2">
        <div className="text-[11px] font-medium tracking-wide text-muted-foreground">
          Lượt quét · 24 giờ qua
        </div>
        <div className="mono mt-1 text-[26px] font-semibold leading-none tracking-tight">4.812</div>
        <div className="mt-2.5 flex h-8 items-end gap-[3px]">
          {[38, 52, 31, 64, 47, 72, 58, 81, 69, 93, 74, 88].map((h, i) => (
            <span
              key={i}
              className={cn("flex-1 rounded-sm", i > 8 ? "bg-primary" : "bg-primary/35")}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main id="content">
        {/* hero — asymmetric, left-aligned, copy wider than the art */}
        <section className="mx-auto grid max-w-6xl grid-cols-[1.15fr_0.85fr] items-center gap-16 px-6 pb-28 pt-24 max-lg:grid-cols-1 max-lg:gap-24 max-lg:pb-24 max-lg:pt-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-md bg-secondary px-2.5 py-1 text-[12.5px] font-medium text-secondary-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              Tên miền riêng vừa mở cho gói Business
            </span>
            <h1 className="mt-6 text-[58px] font-semibold leading-[1.02] tracking-[-0.035em] max-md:text-[40px]">
              QR động, đổi đích đến mà không cần in lại.
            </h1>
            <p className="measure mt-6 text-[17px] leading-relaxed text-muted-foreground">
              In một lần, sửa bao nhiêu lần cũng được. Mỗi lượt quét được ghi lại kèm thời gian,
              thiết bị và tỉnh thành, để bạn biết chiến dịch nào thật sự chạy.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px]")}>
                Tạo QR đầu tiên
                <ArrowRight className="size-4" />
              </Link>
              <a
                href="#bang-gia"
                className="text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                Xem bảng giá
              </a>
            </div>
            <p className="mt-5 text-[13px] text-muted-foreground">
              Gói Free dùng vô thời hạn · Không cần thẻ tín dụng
            </p>
          </div>
          <HeroArt />
        </section>

        {/* proof strip — organic numbers, mono figures */}
        <section className="border-y bg-muted/40">
          <div className="mx-auto grid max-w-6xl grid-cols-4 gap-8 px-6 py-9 max-md:grid-cols-2">
            {[
              { v: "1.947", l: "workspace đang hoạt động" },
              { v: "3,28 triệu", l: "lượt quét trong tháng 6" },
              { v: "142 ms", l: "thời gian chuyển hướng trung vị" },
              { v: "99,94%", l: "uptime 90 ngày qua" },
            ].map((s) => (
              <div key={s.l}>
                <div className="mono text-[22px] font-semibold tracking-tight">{s.v}</div>
                <div className="mt-1 text-[13px] leading-snug text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* features — asymmetric bento, not three equal columns */}
        <section id="tinh-nang" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-28 max-md:py-20">
          <div className="max-w-xl">
            <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.025em]">
              Mọi thứ cần cho một mã QR đi vào đời thật
            </h2>
            <p className="measure mt-4 text-muted-foreground">
              Không phải trình tạo QR. Là chỗ để quản lý chúng sau khi đã in ra hàng nghìn bản.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-3 gap-4 max-md:grid-cols-1">
            {FEATURES.map((f) => (
              <article
                key={f.title}
                className={cn(
                  "rounded-xl bg-card p-6 ring-1 ring-foreground/10 transition-shadow hover:shadow-md",
                  f.span && "col-span-2 max-md:col-span-1",
                )}
              >
                <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                  <f.icon className="size-[18px]" />
                </span>
                <h3 className="mt-4 text-[17px] font-medium tracking-tight">{f.title}</h3>
                <p className="measure mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* pricing — recommended tier carries colour, all cards share a baseline */}
        <section id="bang-gia" className="scroll-mt-20 border-t bg-muted/40">
          <div className="mx-auto max-w-6xl px-6 py-28 max-md:py-20">
            <div className="max-w-xl">
              <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.025em]">Bảng giá</h2>
              <p className="measure mt-4 text-muted-foreground">
                Trả theo tháng, huỷ lúc nào cũng được. Trả theo năm rẻ hơn hai tháng.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
              {TIERS.map((tier) => {
                const p = PLANS[tier];
                const copy = TIER_COPY[tier];
                const featured = tier === "business";
                return (
                  <div
                    key={tier}
                    className={cn(
                      "flex flex-col rounded-xl bg-card p-6 ring-1 ring-foreground/10",
                      featured && "bg-primary/8 ring-2 ring-primary",
                    )}
                  >
                    {/* fixed-height head keeps every feature list starting at the same Y */}
                    <div className="flex h-[132px] flex-col">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[15px] font-semibold tracking-tight">{copy.name}</h3>
                        {featured && (
                          <span className="rounded bg-primary px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-primary-foreground">
                            Phổ biến
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{copy.blurb}</p>
                      <div className="mt-auto flex items-baseline gap-1">
                        <span className="mono text-[30px] font-semibold leading-none tracking-tight">
                          {formatVnd(p.priceMonthly)}
                        </span>
                        {p.priceMonthly >= 0 && (
                          <span className="text-[13px] text-muted-foreground">/tháng</span>
                        )}
                      </div>
                    </div>

                    <ul className="mt-6 flex flex-col gap-2.5 text-[13.5px]">
                      {[
                        planLine(p.dynamicQrLimit, "QR động", "Số QR động"),
                        planLine(p.scanQuotaMonthly, "lượt quét/tháng", "Lượt quét"),
                        planLine(p.teamSeats, "thành viên", "Số thành viên"),
                        ...TIER_EXTRAS[tier],
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <span className="leading-snug">{line}</span>
                        </li>
                      ))}
                    </ul>

                    {/* pinned to the bottom so every CTA lands on one line */}
                    <Link
                      href={tier === "enterprise" ? "/register?plan=enterprise" : "/register"}
                      className={cn(
                        buttonVariants({ variant: featured ? "default" : "outline", size: "lg" }),
                        "mt-8 w-full",
                      )}
                    >
                      {copy.cta}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* faq — side-by-side list instead of an accordion */}
        <section id="cau-hoi" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-28 max-md:py-20">
          <div className="grid grid-cols-[0.8fr_1.2fr] gap-16 max-lg:grid-cols-1 max-lg:gap-10">
            <div>
              <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.025em]">
                Câu hỏi thường gặp
              </h2>
              <p className="measure mt-4 text-muted-foreground">
                Chưa thấy câu trả lời? Viết cho chúng tôi tại{" "}
                <a
                  href="mailto:hello@qrstudio.vn"
                  className="text-foreground underline underline-offset-4 transition-colors hover:text-primary"
                >
                  hello@qrstudio.vn
                </a>
                .
              </p>
            </div>
            <dl className="flex flex-col">
              {FAQ.map((f) => (
                <div key={f.q} className="border-b py-5 first:pt-0 last:border-b-0">
                  <dt className="text-[15px] font-medium tracking-tight">{f.q}</dt>
                  <dd className="measure mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* closing cta */}
        <section className="border-t">
          <div className="grain relative mx-auto max-w-6xl overflow-hidden px-6 py-24 text-center max-md:py-16">
            <div className="absolute left-1/2 top-0 -z-10 h-64 w-[560px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
            <h2 className="mx-auto max-w-2xl text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[28px]">
              In một lần. Sửa bao nhiêu lần tuỳ bạn.
            </h2>
            <p className="measure mx-auto mt-4 text-muted-foreground">
              Tạo mã QR động đầu tiên trong khoảng một phút, không cần thẻ.
            </p>
            <Link
              href="/register"
              className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 px-5 text-[15px]")}
            >
              Bắt đầu miễn phí
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
