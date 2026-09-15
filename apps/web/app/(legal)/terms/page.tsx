import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LOCALES, localizedPath, type Locale } from "@/i18n/config.ts";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Legal");
  return {
    title: t("termsTitle"),
    description: t("termsDescription"),
    alternates: {
      canonical: localizedPath(locale, "/terms"),
      languages: Object.fromEntries([
        ...LOCALES.map((item) => [item, localizedPath(item, "/terms")]),
        ["x-default", "/terms"],
      ]),
    },
  };
}

const SECTIONS_VI = [
  {
    h: "termsAccount",
    p: [
      "Bạn chịu trách nhiệm giữ an toàn thông tin đăng nhập và mọi hoạt động phát sinh dưới tài khoản của mình. Chủ workspace chịu trách nhiệm cho thành viên mà họ mời vào.",
      "Tài khoản dành cho tổ chức phải do người có thẩm quyền đại diện tạo lập.",
    ],
  },
  {
    h: "termsBilling",
    p: [
      "Gói trả phí tính theo chu kỳ tháng hoặc năm, thu trước. Huỷ có hiệu lực vào cuối chu kỳ đang dùng, phần đã trả không hoàn lại trừ trường hợp lỗi từ phía chúng tôi.",
      "Vượt hạn mức lượt quét không phát sinh phí. Mã QR vẫn chuyển hướng bình thường, chỉ số liệu thống kê ngừng ghi nhận cho tới kỳ tiếp theo.",
      "Giá VND hiển thị đã bao gồm VAT theo cấu hình bán hàng trong nước. Giá USD trên Paddle chưa gồm thuế; Paddle tính thuế phù hợp tại bước thanh toán. Chúng tôi báo trước tối thiểu 30 ngày nếu điều chỉnh giá.",
    ],
  },
  {
    h: "termsProhibited",
    p: [
      "Không dùng mã QR để trỏ tới phần mềm độc hại, trang lừa đảo giả mạo tổ chức khác, nội dung khiêu dâm trẻ em, hàng cấm hoặc nội dung vi phạm pháp luật Việt Nam.",
      "Chúng tôi có thể tạm dừng một mã QR ngay khi nhận được báo cáo có cơ sở, và sẽ thông báo cho chủ workspace kèm lý do.",
    ],
  },
  {
    h: "termsAfterService",
    p: [
      "Mã QR tĩnh chứa link trực tiếp trong ảnh nên vẫn hoạt động vĩnh viễn, không phụ thuộc vào chúng tôi.",
      "Mã QR động phụ thuộc vào dịch vụ chuyển hướng. Nếu tài khoản hết hạn, các mã này chuyển sang trang thông báo sau 30 ngày. Chúng tôi khuyến nghị xuất danh sách đích đến trước khi ngừng sử dụng.",
    ],
  },
  {
    h: "termsAvailability",
    p: [
      "Chúng tôi hướng tới 99,9% uptime cho dịch vụ chuyển hướng. Gói Enterprise có cam kết SLA bằng văn bản kèm cơ chế bù trừ.",
      "Bảo trì có kế hoạch được thông báo trước ít nhất 48 giờ và thực hiện ngoài giờ cao điểm.",
    ],
  },
  {
    h: "termsLiability",
    p: [
      "Trách nhiệm của chúng tôi trong mọi trường hợp không vượt quá số tiền bạn đã thanh toán trong 12 tháng liền trước sự việc.",
      "Chúng tôi không chịu trách nhiệm cho thiệt hại gián tiếp như mất doanh thu hoặc chi phí in ấn lại vật liệu.",
    ],
  },
  {
    h: "termsChanges",
    p: [
      "Khi có thay đổi đáng kể, chúng tôi gửi email báo trước 30 ngày. Tiếp tục sử dụng dịch vụ sau thời điểm đó được xem là bạn chấp thuận.",
    ],
  },
];

const SECTIONS_EN = [
  { h: "termsAccount", p: [
    "You are responsible for keeping your sign-in details safe and for activity under your account. Workspace owners are responsible for the members they invite.",
    "An organizational account must be created by someone authorized to represent that organization.",
  ] },
  { h: "termsBilling", p: [
    "Paid plans are billed monthly or annually in advance. Cancellation takes effect at the end of the current period; payments are non-refundable except where the issue is caused by us.",
    "Exceeding the scan limit does not create extra charges. QR codes continue to redirect, while analytics pause until the next period.",
    "Displayed VND prices include VAT where applicable for domestic sales. USD prices on Paddle exclude tax; Paddle calculates applicable tax at checkout. We provide at least 30 days’ notice of a price change.",
  ] },
  { h: "termsProhibited", p: [
    "Do not use QR codes to point to malware, phishing pages impersonating another organization, child sexual abuse material, prohibited goods or content that violates Vietnamese law.",
    "We may suspend a QR code as soon as we receive a substantiated report and will notify the workspace owner with the reason.",
  ] },
  { h: "termsAfterService", p: [
    "Static QR codes contain the direct link in the image and therefore continue to work independently of us.",
    "Dynamic QR codes depend on the redirect service. If an account expires, they show a notice page after 30 days. We recommend exporting destinations before stopping service.",
  ] },
  { h: "termsAvailability", p: [
    "We target 99.9% uptime for the redirect service. Enterprise plans include a written SLA and service credits.",
    "Planned maintenance is announced at least 48 hours in advance and scheduled outside peak hours.",
  ] },
  { h: "termsLiability", p: [
    "Our total liability in any circumstance will not exceed the amount you paid in the 12 months before the event.",
    "We are not responsible for indirect losses such as lost revenue or the cost of reprinting materials.",
  ] },
  { h: "termsChanges", p: [
    "For material changes, we email notice 30 days in advance. Continuing to use the service after that date means you accept the changes.",
  ] },
];

export default async function TermsPage() {
  const locale = await getLocale();
  const t = await getTranslations("Legal");
  const sections = locale === "vi" ? SECTIONS_VI : SECTIONS_EN;
  return (
    <article>
      <p className="text-[13px] font-medium tracking-wide text-muted-foreground">{t("label")}</p>
      <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
        {t("termsTitle")}
      </h1>
      <p className="measure mt-4 text-muted-foreground">
        {t("updated")} {t("termsScope")}
      </p>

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
