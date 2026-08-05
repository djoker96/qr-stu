import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AppWindow,
  ArrowRight,
  Check,
  ContactRound,
  Download,
  Eye,
  FileText,
  FolderPlus,
  Globe2,
  Images,
  Layers,
  LayoutTemplate,
  List,
  Lock,
  MonitorSmartphone,
  Palette,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkle,
  TicketPercent,
  UtensilsCrossed,
  UserRound,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import {
  MAX_YEARLY_DISCOUNT,
  PLANS,
  TIER_LIST,
  formatVnd,
  planBullets,
  planPricing,
} from "@/lib/plan-copy";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { HomeQrCreator } from "@/components/home-qr-creator";

const pageTitle = "Tạo mã QR miễn phí trực tuyến";
const pageDescription =
  "Tạo mã QR cho URL, PDF và danh sách liên kết miễn phí. Tùy chỉnh thiết kế, xem trước trực tuyến và quản lý QR động bằng QRStudio.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "QRStudio",
    title: `${pageTitle} | QRStudio`,
    description: pageDescription,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${pageTitle} | QRStudio`,
    description: pageDescription,
  },
};

function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="max-w-2xl">
      {eyebrow && (
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
      )}
      <h2 className="mt-2 text-[34px] font-semibold leading-tight tracking-[-0.025em] max-md:text-[28px]">
        {title}
      </h2>
      {body && <p className="measure mt-4 text-muted-foreground">{body}</p>}
    </div>
  );
}

function PricingCards({ cycle }: { cycle: "monthly" | "yearly" }) {
  const yearly = cycle === "yearly";

  return (
    <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
      {TIER_LIST.map((tier) => {
        const p = PLANS[tier];
        const featured = p.popular === true;
        const pricing = planPricing(tier);
        const price = yearly ? pricing.yearlyMonthly : formatVnd(p.priceMonthly);
        const hasPrice = yearly ? p.priceYearlyMonthly >= 0 : p.priceMonthly >= 0;
        return (
          <div
            key={tier}
            className={cn(
              "flex flex-col rounded-xl bg-card p-6 ring-1 ring-foreground/10",
              featured && "bg-primary/8 ring-2 ring-primary",
              p.comingSoon && "opacity-95",
            )}
          >
            <div className="flex h-[132px] flex-col">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold tracking-tight">{p.name}</h3>
                {featured && (
                  <span className="rounded bg-primary px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-primary-foreground">
                    Phổ biến
                  </span>
                )}
                {p.comingSoon && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Sắp ra mắt
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{p.blurb}</p>
              <div className="mt-auto">
                <div className="flex items-baseline gap-1">
                  <span className="mono text-[30px] font-semibold leading-none tracking-tight">
                    {price}
                  </span>
                  {hasPrice && (
                    <span className="text-[13px] text-muted-foreground">/tháng</span>
                  )}
                </div>
                {yearly && pricing.discountPercent > 0 && (
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    Thanh toán theo năm
                  </p>
                )}
              </div>
            </div>

            <ul className="mt-6 flex flex-col gap-2.5 text-[13.5px]">
              {planBullets(tier)
                .filter((line) => !line.includes("tên miền") && !line.includes("API"))
                .map((line) => {
                  const label = line.startsWith("Realtime") ? "Thống kê lượt quét và quốc gia" : line;
                  return (
                    <li key={label} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="leading-snug">{label}</span>
                    </li>
                  );
                })}
            </ul>

            {p.comingSoon ? (
              <span
                aria-disabled="true"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "mt-8 w-full cursor-not-allowed opacity-60",
                )}
              >
                {p.cta}
              </span>
            ) : (
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: featured ? "default" : "outline", size: "lg" }),
                  "mt-8 w-full",
                )}
              >
                {p.cta}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

const QR_TYPES: Array<{
  label: string;
  description: string;
  icon: LucideIcon;
  mode: "Tĩnh" | "Động";
  tier: "Free" | "Pro";
}> = [
  {
    label: "Trang web",
    description: "Đưa người dùng tới bất kỳ URL HTTP/HTTPS nào và có thể đổi đích của QR động sau khi đã in.",
    icon: Globe2,
    mode: "Động",
    tier: "Free",
  },
  {
    label: "PDF",
    description: "Chia sẻ tài liệu, catalogue, bảng giá hoặc brochure kèm trang giới thiệu gọn trên điện thoại.",
    icon: FileText,
    mode: "Động",
    tier: "Free",
  },
  {
    label: "Danh sách liên kết",
    description: "Gom website, blog và các kênh mạng xã hội vào một trang bio link dễ cập nhật.",
    icon: List,
    mode: "Động",
    tier: "Free",
  },
  {
    label: "BIO",
    description: "Tạo trang cá nhân có avatar, ảnh bìa, mô tả, liên kết và social trong một mã QR.",
    icon: UserRound,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Landing page",
    description: "Dựng trang đích bằng các widget nội dung, ảnh, nút bấm, gallery, video hoặc bản đồ.",
    icon: LayoutTemplate,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "vCard",
    description: "Lưu tên, công ty, chức danh, số điện thoại, email, website và mạng xã hội vào danh bạ.",
    icon: ContactRound,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Hình ảnh",
    description: "Chia sẻ bộ sưu tập tối đa 10 ảnh cho portfolio, sản phẩm, sự kiện hoặc tài liệu trực quan.",
    icon: Images,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Thực đơn",
    description: "Hiển thị món, giá, nhóm món, giờ mở cửa và thông tin liên hệ cho nhà hàng hoặc quán cà phê.",
    icon: UtensilsCrossed,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Ứng dụng",
    description: "Điều hướng tới App Store, Google Play hoặc Amazon theo thiết bị của người quét.",
    icon: AppWindow,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Phiếu giảm giá",
    description: "Tạo ưu đãi có mã, hạn dùng, điều khoản, địa chỉ và nút kêu gọi hành động.",
    icon: TicketPercent,
    mode: "Động",
    tier: "Pro",
  },
  {
    label: "Wi‑Fi",
    description: "Cho khách kết nối mạng nhanh bằng SSID, loại bảo mật và mật khẩu được lưu trực tiếp trong mã.",
    icon: Wifi,
    mode: "Tĩnh",
    tier: "Pro",
  },
  {
    label: "Mạng xã hội",
    description: "Tổng hợp nhiều tài khoản social và hình ảnh giới thiệu trong một trang QR dễ chia sẻ.",
    icon: Share2,
    mode: "Động",
    tier: "Pro",
  },
];

const STEPS: Array<{ title: string; body: string; icon: LucideIcon }> = [
  {
    title: "Chọn loại mã QR",
    body: "Chọn trang web, PDF, danh sách liên kết, Wi‑Fi hoặc loại nội dung phù hợp với mục tiêu của bạn.",
    icon: List,
  },
  {
    title: "Nhập nội dung",
    body: "Điền URL, tải tài liệu hoặc nhập thông tin mà người dùng sẽ xem sau khi quét mã.",
    icon: FileText,
  },
  {
    title: "Tùy chỉnh thiết kế",
    body: "Chọn màu, kiểu mắt, khung, lời kêu gọi hành động và logo để mã QR hợp với thương hiệu.",
    icon: Palette,
  },
  {
    title: "Kiểm tra và tải xuống",
    body: "Xem trước, quét thử trên điện thoại, sau đó đăng ký để lưu mã và tải định dạng phù hợp với gói.",
    icon: Download,
  },
];

const CUSTOMIZATION: Array<{ title: string; body: string; icon: LucideIcon }> = [
  {
    title: "Thêm logo",
    body: "Đặt logo ở trung tâm mã QR sau khi đăng nhập, đồng thời giữ vùng tương phản đủ rõ để dễ quét.",
    icon: QrCode,
  },
  {
    title: "Đổi màu và kiểu mắt",
    body: "Chọn màu nền, màu mã, kiểu chấm và mắt ngoài để khớp với bộ nhận diện mà không làm mất khả năng quét.",
    icon: Palette,
  },
  {
    title: "Khung và lời kêu gọi",
    body: "Thêm khung cùng thông điệp như “Quét để xem menu” hoặc “Quét để truy cập website”.",
    icon: Sparkle,
  },
  {
    title: "Định dạng theo mục đích",
    body: "Free tải PNG/JPEG tối đa 512px; Pro trở lên mở thêm SVG, PDF, EPS, in trực tiếp và kích thước lớn.",
    icon: Download,
  },
];

const FEATURES: Array<{ title: string; body: string; icon: LucideIcon; span?: boolean }> = [
  {
    title: "Đổi URL đích của QR động",
    body: "Với loại Trang web, bạn có thể đổi URL phía sau mà không phải in lại hình mã QR.",
    icon: RefreshCw,
    span: true,
  },
  {
    title: "Theo dõi lượt quét",
    body: "Xem tổng lượt quét, lượt duy nhất và xu hướng theo thời gian trong workspace.",
    icon: Activity,
  },
  {
    title: "Hiểu thiết bị và quốc gia",
    body: "Báo cáo hiển thị thiết bị, hệ điều hành, trình duyệt và mã quốc gia của lượt quét.",
    icon: MonitorSmartphone,
  },
  {
    title: "Quản lý nhiều mã QR",
    body: "Tìm kiếm, lọc, sắp xếp, gắn thư mục, tag, chiến dịch và quản lý trạng thái trong dashboard.",
    icon: FolderPlus,
    span: true,
  },
  {
    title: "Tạo hàng loạt từ CSV",
    body: "Gói Pro hỗ trợ nhập danh sách tối đa 200 URL mỗi lần để tạo nhiều mã theo cùng một thiết kế.",
    icon: Layers,
  },
  {
    title: "Bảo vệ mã QR động",
    body: "Có thể bật mật khẩu, ngày hết hạn và giới hạn lượt quét cho mã động.",
    icon: ShieldCheck,
  },
];

const INDUSTRIES: Array<{ title: string; body: string; icon: LucideIcon }> = [
  {
    title: "Nhà hàng và quán cà phê",
    body: "Menu không tiếp xúc, Wi‑Fi cho khách, thông tin liên hệ và ưu đãi theo mùa.",
    icon: UtensilsCrossed,
  },
  {
    title: "Bán lẻ và thương mại điện tử",
    body: "Liên kết sản phẩm, mã giảm giá, hướng dẫn sử dụng và trang đích sau bao bì.",
    icon: TicketPercent,
  },
  {
    title: "Marketing và quảng cáo",
    body: "Kết nối poster, banner, tờ rơi và bao bì với landing page có thể đo lường.",
    icon: Activity,
  },
  {
    title: "Giáo dục",
    body: "Chia sẻ PDF, gallery, video, tài liệu học tập và liên kết lớp học từ tài liệu in.",
    icon: FileText,
  },
  {
    title: "Sự kiện",
    body: "Dẫn tới lịch trình, bản đồ, thông tin diễn giả hoặc trang check-in của sự kiện.",
    icon: LayoutTemplate,
  },
  {
    title: "Bất động sản",
    body: "Đưa người xem tới gallery dự án, video tham quan, thông tin môi giới và form liên hệ.",
    icon: Images,
  },
];

const BENEFITS = [
  "Chia sẻ thông tin nhanh mà không bắt người dùng gõ lại URL.",
  "Kết nối tài liệu in với nội dung online trên mọi thiết bị hiện đại.",
  "Giảm thao tác nhập liệu cho Wi‑Fi, danh thiếp, menu và tài liệu.",
  "Cập nhật URL của QR động mà không cần in lại vật liệu.",
  "Theo dõi hiệu quả chiến dịch bằng dữ liệu lượt quét.",
  "Tùy chỉnh màu, logo và khung để QR phù hợp với thương hiệu.",
  "Xuất PNG/JPEG cho digital và SVG/PDF/EPS cho nhu cầu in ấn theo gói.",
  "Bắt đầu với gói Free, không cần cài phần mềm hay thẻ tín dụng.",
];

const TIPS = [
  "Duy trì độ tương phản rõ giữa mã QR và nền.",
  "Để khoảng trắng quanh mã và không che các điểm định vị.",
  "Không kéo méo hoặc thay đổi tỷ lệ hình vuông của mã.",
  "Không đặt mã quá nhỏ so với khoảng cách quét thực tế.",
  "Tránh nền có họa tiết phức tạp hoặc bề mặt phản sáng.",
  "Quét thử bằng nhiều điện thoại trước khi in hoặc phát hành.",
  "Dùng SVG, PDF hoặc EPS khi cần in ở kích thước lớn.",
  "Đặt lời kêu gọi hành động cạnh mã để người dùng biết cần làm gì.",
];

const TRUST_SIGNALS: Array<{ title: string; body: string; icon: LucideIcon; href?: string }> = [
  {
    title: "Xem trước trước khi lưu",
    body: "Kiểm tra hình mã và nội dung sau khi quét trước khi đăng ký hoặc tải xuống.",
    icon: Eye,
  },
  {
    title: "Không thêm watermark",
    body: "File QR được xuất theo thiết kế của bạn, không chèn watermark vào mã.",
    icon: QrCode,
  },
  {
    title: "Chính sách bảo mật rõ ràng",
    body: "Đọc cách QRStudio xử lý dữ liệu tài khoản và dữ liệu quét tại chính sách bảo mật.",
    icon: ShieldCheck,
    href: "/privacy",
  },
  {
    title: "Điều khoản và giá minh bạch",
    body: "Thời hạn QR động, gói dịch vụ và các giới hạn được công bố trước khi bạn sử dụng.",
    icon: Lock,
    href: "/terms",
  },
];

const FAQ = [
  {
    q: "Mã QR là gì?",
    a: "Mã QR là hình vuông có thể được camera điện thoại quét để mở URL hoặc hiển thị nội dung được mã hóa.",
  },
  {
    q: "Làm thế nào để tạo mã QR miễn phí?",
    a: "Chọn URL, PDF hoặc danh sách liên kết trong công cụ, nhập nội dung, tùy chỉnh, xem trước rồi đăng ký để lưu và tải mã.",
  },
  {
    q: "Gói Free hỗ trợ những gì?",
    a: "Gói Free mở Trang web, PDF và Danh sách liên kết, cùng file PNG/JPEG tối đa 512px. Các loại nội dung và định dạng khác cần gói phù hợp.",
  },
  {
    q: "Mã QR có hết hạn không?",
    a: "Wi‑Fi là QR tĩnh nên dữ liệu nằm trực tiếp trong mã. QR động phụ thuộc dịch vụ chuyển hướng và có thể đặt ngày hết hạn theo tùy chọn vận hành.",
  },
  {
    q: "Tôi có thể đổi đường link sau khi tạo QR không?",
    a: "Có, với QR động loại Trang web. Hình mã giữ nguyên, còn URL đích có thể được cập nhật trong workspace.",
  },
  {
    q: "Có thể thêm logo vào mã QR không?",
    a: "Có. Sau khi đăng nhập, bạn có thể tải logo và đặt logo vào giữa mã; hãy giữ tương phản và quét thử trước khi phát hành.",
  },
  {
    q: "Nên tải PNG hay SVG?",
    a: "PNG hoặc JPEG phù hợp với website và mạng xã hội. SVG, PDF hoặc EPS phù hợp hơn khi cần phóng lớn để thiết kế và in ấn ở các gói hỗ trợ.",
  },
  {
    q: "Mã QR nên có kích thước bao nhiêu?",
    a: "Kích thước phụ thuộc khoảng cách quét, chất liệu và môi trường. Hãy giữ vùng trắng, không kéo méo và thử ở đúng khoảng cách sử dụng.",
  },
  {
    q: "Có thể theo dõi lượt quét QR không?",
    a: "QR động có thống kê lượt quét theo thời gian, thiết bị, hệ điều hành, trình duyệt và mã quốc gia. QR tĩnh Wi‑Fi không có thống kê chuyển hướng.",
  },
  {
    q: "Có thể tạo mã QR hàng loạt không?",
    a: "Có, tính năng CSV dành cho gói Pro trở lên và hỗ trợ tối đa 200 URL mỗi lần nhập.",
  },
  {
    q: "Làm thế nào để kiểm tra mã QR?",
    a: "Dùng phần xem trước, sau đó quét thử bằng nhiều điện thoại và kiểm tra URL hoặc nội dung đích trước khi in.",
  },
  {
    q: "Dữ liệu QR có được bảo mật không?",
    a: "QRStudio có tùy chọn bảo vệ mã động bằng mật khẩu và giới hạn vận hành. Bạn có thể xem chi tiết dữ liệu được xử lý trong chính sách bảo mật.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main id="content" className="overflow-x-clip">
        <section className="mx-auto max-w-4xl px-6 pb-12 pt-12 text-center max-md:pb-8 max-md:pt-10">
          <span className="inline-flex items-center gap-2 rounded-md bg-secondary px-2.5 py-1 text-[12.5px] font-medium text-secondary-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Tạo và tùy chỉnh QR trực tuyến
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-[58px] font-semibold leading-[1.02] tracking-[-0.035em] max-md:text-[40px]">
            Tạo mã QR miễn phí trực tuyến
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-[17px] leading-relaxed text-muted-foreground">
            Tạo mã QR cho URL, PDF và danh sách liên kết miễn phí; hoặc chọn Wi‑Fi, danh thiếp, menu,
            ứng dụng và nhiều nội dung khác ở gói phù hợp. Tùy chỉnh màu sắc, logo, khung và xem trước
            trực tuyến, sau đó đăng ký để lưu và tải file.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <a href="#tao-qr" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px]") }>
              Tạo mã QR
              <ArrowRight className="size-4" />
            </a>
            <a
              href="#bang-gia"
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Xem bảng giá
            </a>
          </div>
          <ul className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
            {[
              "Không cần cài đặt",
              "Xem trước trực tiếp",
              "Hỗ trợ QR tĩnh và động theo loại nội dung",
              "PNG/JPEG ở Free, SVG/PDF/EPS ở Pro",
            ].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div className="mx-auto max-w-6xl px-6 pb-16 max-md:pb-10">
          <HomeQrCreator />
        </div>

        <section id="gioi-thieu" className="border-y bg-muted/40">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 lg:grid-cols-[1.05fr_0.95fr] max-md:py-16">
            <div>
              <SectionHeading
                eyebrow="Bắt đầu đơn giản"
                title="Trình tạo mã QR trực tuyến dễ sử dụng"
                body="Tạo mã QR mà không cần kiến thức thiết kế hoặc kỹ thuật."
              />
              <p className="measure mt-6 text-[15px] leading-relaxed text-muted-foreground">
                Công cụ tạo mã QR giúp bạn chuyển URL, tài liệu, thông tin liên hệ, mạng Wi‑Fi và nhiều nội dung
                khác thành mã có thể quét bằng điện thoại. Bạn có thể bắt đầu với URL, PDF hoặc danh sách liên kết
                trong gói Free, sau đó mở rộng sang vCard, menu, landing page, ứng dụng, social và các loại QR khác
                khi nhu cầu tăng lên. Mỗi bước đều có phần xem trước để kiểm tra nội dung và hình mã trước khi lưu.
                Giao diện chạy trên máy tính lẫn điện thoại, không cần cài phần mềm. Khi đã đăng ký, bạn có thể lưu
                mã vào workspace, chọn thiết kế phù hợp với thương hiệu và tải file theo định dạng mà gói của mình
                hỗ trợ.
              </p>
            </div>
            <div className="grid gap-3 self-end sm:grid-cols-2">
              {[
                ["12 loại nội dung", "Từ URL, PDF đến menu, app và social."],
                ["4 bước rõ ràng", "Chọn, nhập, thiết kế, kiểm tra."],
                ["Xem trước trực tiếp", "Quét thử trước khi phát hành."],
                ["Giao diện tiếng Việt", "Dùng thuận tiện trên mọi màn hình."],
              ].map(([title, body]) => (
                <div key={title} className="rounded-xl border bg-card p-5">
                  <p className="text-[15px] font-semibold tracking-tight">{title}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="loai-ma-qr" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <SectionHeading
            eyebrow="Các loại QR"
            title="Tạo mã QR cho mọi loại nội dung"
            body="Chọn đúng loại nội dung để người quét nhận được trải nghiệm phù hợp. Các thẻ dưới đây dùng cùng công cụ tạo QR phía trên, không dẫn tới landing page chưa tồn tại."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {QR_TYPES.map((type) => {
              const Icon = type.icon;
              return (
                <article key={type.label} className="flex flex-col rounded-xl bg-card p-5 ring-1 ring-foreground/10">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                      <span className="rounded bg-secondary px-1.5 py-1 text-secondary-foreground">QR {type.mode}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-1",
                          type.tier === "Free"
                            ? "bg-primary/12 text-primary"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {type.tier}
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">Mã QR {type.label}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted-foreground">{type.description}</p>
                  <a
                    href="#tao-qr"
                    className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Mở công cụ tạo {type.label}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        <section id="cach-tao-qr" className="border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-6 py-24 max-md:py-16">
            <SectionHeading
              eyebrow="Quy trình sử dụng"
              title="Cách tạo mã QR miễn phí"
              body="Bốn bước ngắn để tạo, kiểm tra và lưu mã QR sẵn sàng sử dụng."
            />
            <ol className="mt-12 grid gap-4 md:grid-cols-4">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
                    <div className="flex items-center justify-between">
                      <span className="mono text-[12px] font-semibold text-primary">0{index + 1}</span>
                      <Icon className="size-5 text-primary" aria-hidden="true" />
                    </div>
                    <h3 className="mt-8 text-[17px] font-medium tracking-tight">{step.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{step.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section id="qr-tinh-dong" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <SectionHeading
            eyebrow="Hiểu trước khi chọn"
            title="Mã QR tĩnh và mã QR động khác nhau như thế nào?"
            body="Loại nội dung quyết định cách mã hoạt động sau khi bạn phát hành."
          />
          <div className="mt-10 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[680px] border-collapse text-left text-[14px]">
              <thead className="bg-muted/50 text-[12px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-4 font-semibold">Đặc điểm</th>
                  <th scope="col" className="px-5 py-4 font-semibold">QR tĩnh</th>
                  <th scope="col" className="px-5 py-4 font-semibold">QR động</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[
                  ["Loại hiện có", "Wi‑Fi", "11 loại nội dung còn lại"],
                  ["Đổi URL đích sau khi tạo", "Không", "Có với QR Trang web"],
                  ["Theo dõi lượt quét", "Không", "Có theo gói và thời gian"],
                  ["Phụ thuộc dịch vụ chuyển hướng", "Không", "Có"],
                  ["Phù hợp", "Wi‑Fi và dữ liệu cố định", "Website, chiến dịch và nội dung hosted"],
                ].map(([label, staticValue, dynamicValue]) => (
                  <tr key={label}>
                    <th scope="row" className="px-5 py-4 font-medium">{label}</th>
                    <td className="px-5 py-4 text-muted-foreground">{staticValue}</td>
                    <td className="px-5 py-4 text-muted-foreground">{dynamicValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <article className="rounded-xl border bg-card p-5">
              <h3 className="text-[17px] font-medium tracking-tight">Chọn QR tĩnh khi dữ liệu không đổi</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                Wi‑Fi tĩnh chứa thông tin mạng trực tiếp trong hình mã, không cần internet hoặc dịch vụ redirect.
              </p>
            </article>
            <article className="rounded-xl border bg-card p-5">
              <h3 className="text-[17px] font-medium tracking-tight">Chọn QR động khi cần quản lý</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                QR động phù hợp khi cần đổi URL Trang web, theo dõi lượt quét, đặt mật khẩu hoặc giới hạn vận hành.
              </p>
            </article>
          </div>
        </section>

        <section id="thiet-ke-qr" className="border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-6 py-24 max-md:py-16">
            <SectionHeading
              eyebrow="Thiết kế"
              title="Thiết kế mã QR theo thương hiệu của bạn"
              body="Tùy chỉnh đủ để mã QR hòa vào thiết kế, nhưng vẫn giữ khả năng quét đáng tin cậy."
            />
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {CUSTOMIZATION.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="rounded-xl bg-card p-6 ring-1 ring-foreground/10">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[17px] font-medium tracking-tight">{item.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{item.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="tinh-nang" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <SectionHeading
            eyebrow="Quản lý sau khi tạo"
            title="Những tính năng giúp bạn quản lý mã QR hiệu quả"
            body="Tạo mã chỉ là bước đầu; workspace giúp bạn theo dõi và vận hành QR sau khi đã phát hành."
          />
          <div className="mt-12 grid grid-cols-3 gap-4 max-md:grid-cols-1">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className={cn(
                    "rounded-xl bg-card p-6 ring-1 ring-foreground/10 transition-shadow hover:shadow-md",
                    feature.span && "col-span-2 max-md:col-span-1",
                  )}
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">{feature.title}</h3>
                  <p className="measure mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{feature.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="bang-gia" className="scroll-mt-20 border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-6 py-24 max-md:py-16">
            <SectionHeading
              eyebrow="Gói dịch vụ"
              title="Bảng giá hiện tại"
              body={`Bắt đầu với Free, sau đó nâng cấp khi cần thêm loại nội dung, định dạng hoặc hạn mức. Trả theo năm rẻ hơn ${MAX_YEARLY_DISCOUNT}%.`}
            />

            <div className="group mt-10">
              <div className="inline-flex rounded-lg border bg-background p-1" role="radiogroup" aria-label="Chu kỳ thanh toán">
                <input
                  id="pricing-monthly"
                  name="pricing-cycle"
                  type="radio"
                  defaultChecked
                  className="peer/monthly sr-only"
                />
                <label
                  htmlFor="pricing-monthly"
                  className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors peer-checked/monthly:bg-foreground peer-checked/monthly:text-background"
                >
                  Theo tháng
                </label>
                <input id="pricing-yearly" name="pricing-cycle" type="radio" className="peer/yearly sr-only" />
                <label
                  htmlFor="pricing-yearly"
                  className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors peer-checked/yearly:bg-foreground peer-checked/yearly:text-background"
                >
                  Theo năm <span className="ml-1 text-[12px]">(-{MAX_YEARLY_DISCOUNT}%)</span>
                </label>
              </div>

              <div
                id="pricing-monthly-panel"
                className="mt-8 group-has-[#pricing-yearly:checked]:hidden"
                aria-label="Bảng giá theo tháng"
              >
                <PricingCards cycle="monthly" />
              </div>
              <div
                id="pricing-yearly-panel"
                className="mt-8 hidden group-has-[#pricing-yearly:checked]:block"
                aria-label="Bảng giá theo năm"
              >
                <PricingCards cycle="yearly" />
              </div>
            </div>
          </div>
        </section>

        <section id="ung-dung" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <SectionHeading
            eyebrow="Ứng dụng theo ngành"
            title="Mã QR được sử dụng như thế nào?"
            body="Bắt đầu từ một điểm chạm nhỏ trên vật liệu in và đưa người dùng tới nội dung phù hợp."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INDUSTRIES.map((industry) => {
              const Icon = industry.icon;
              return (
                <article key={industry.title} className="rounded-xl border bg-card p-5">
                  <span className="grid size-9 place-items-center rounded-lg bg-secondary text-foreground">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[17px] font-medium tracking-tight">{industry.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{industry.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="loi-ich" className="border-y bg-muted/40">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 lg:grid-cols-[0.8fr_1.2fr] max-md:py-16">
            <SectionHeading
              eyebrow="Giá trị thực tế"
              title="Vì sao nên sử dụng mã QR?"
              body="QR giúp rút ngắn khoảng cách giữa thông tin in trên giấy và trải nghiệm online."
            />
            <ul className="grid gap-3 sm:grid-cols-2">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-[14px] leading-relaxed">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="meo-tao-qr" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <SectionHeading
            eyebrow="Kinh nghiệm sử dụng"
            title="Mẹo tạo mã QR dễ quét và an toàn"
            body="Một vài nguyên tắc nhỏ giúp mã QR hoạt động ổn định trên cả màn hình lẫn vật liệu in."
          />
          <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TIPS.map((tip, index) => (
              <li key={tip} className="rounded-xl border bg-card p-5">
                <span className="mono text-[12px] font-semibold text-primary">{String(index + 1).padStart(2, "0")}</span>
                <p className="mt-5 text-[14px] leading-relaxed">{tip}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="an-toan" className="border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-6 py-24 max-md:py-16">
            <SectionHeading
              eyebrow="Độ tin cậy"
              title="Tạo và quản lý mã QR an toàn"
              body="Thông tin rõ ràng và khả năng kiểm tra trước khi phát hành giúp bạn chủ động hơn với từng mã QR."
            />
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TRUST_SIGNALS.map((signal) => {
                const Icon = signal.icon;
                const content = (
                  <>
                    <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[16px] font-medium tracking-tight">{signal.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{signal.body}</p>
                    {signal.href && (
                      <span className="mt-4 inline-flex text-[13px] font-medium text-primary underline-offset-4 group-hover:underline">
                        Đọc chi tiết <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </>
                );
                return signal.href ? (
                  <Link key={signal.title} href={signal.href} className="group rounded-xl bg-card p-5 ring-1 ring-foreground/10">
                    {content}
                  </Link>
                ) : (
                  <article key={signal.title} className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
                    {content}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="cau-hoi" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24 max-md:py-16">
          <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div>
              <SectionHeading
                eyebrow="FAQ"
                title="Câu hỏi thường gặp về tạo mã QR"
                body="Câu trả lời ngắn gọn cho những câu hỏi thường gặp trước khi bạn tạo và phát hành mã QR."
              />
              <p className="measure mt-6 text-[13.5px] leading-relaxed text-muted-foreground">
                Cần giải thích thêm? Gửi câu hỏi tới{" "}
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
              {FAQ.map((item) => (
                <div key={item.q} className="border-b py-5 first:pt-0 last:border-b-0">
                  <dt className="text-[15px] font-medium tracking-tight">{item.q}</dt>
                  <dd className="measure mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="bat-dau" className="border-t">
          <div className="grain relative mx-auto max-w-6xl overflow-hidden px-6 py-24 text-center max-md:py-16">
            <div className="absolute left-1/2 top-0 -z-10 h-64 w-[560px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
            <h2 className="mx-auto max-w-2xl text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[28px]">
              Tạo mã QR của bạn ngay hôm nay
            </h2>
            <p className="measure mx-auto mt-4 text-muted-foreground">
              Chọn loại nội dung, tùy chỉnh thiết kế và tạo mã QR sẵn sàng để sử dụng chỉ trong vài bước.
            </p>
            <a href="#tao-qr" className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 px-5 text-[15px]") }>
              Tạo mã QR miễn phí
              <ArrowRight className="size-4" />
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
