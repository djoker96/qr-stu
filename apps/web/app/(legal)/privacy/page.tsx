import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LOCALES, localizedPath, type Locale } from "@/i18n/config.ts";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Legal");
  return {
    title: t("privacyTitle"),
    description: t("privacyDescription"),
    alternates: {
      canonical: localizedPath(locale, "/privacy"),
      languages: Object.fromEntries([
        ...LOCALES.map((item) => [item, localizedPath(item, "/privacy")]),
        ["x-default", "/privacy"],
      ]),
    },
  };
}

const SECTIONS_VI = [
  {
    h: "privacyData",
    p: [
      "Khi bạn tạo tài khoản: email, tên hiển thị và mật khẩu đã băm. Chúng tôi không lưu mật khẩu ở dạng đọc được.",
      "Khi một mã QR được quét: thời điểm quét, loại thiết bị, hệ điều hành, trình duyệt, mã quốc gia và tỉnh/thành suy ra từ địa chỉ IP, cùng nguồn giới thiệu nếu có.",
      "Chúng tôi không lưu địa chỉ IP đầy đủ của người quét. IP được băm cùng khoá bí mật xoay theo ngày, chỉ để đếm lượt quét trùng.",
    ],
  },
  {
    h: "privacyUse",
    p: [
      "Chuyển hướng lượt quét tới đúng đích, dựng báo cáo thống kê trong workspace của bạn, tính hạn mức theo gói dịch vụ và phát hiện lạm dụng như phát tán mã độc hoặc lừa đảo.",
      "Chúng tôi không bán dữ liệu quét, không dùng nó để chạy quảng cáo và không chia sẻ với bên thứ ba ngoài các nhà cung cấp hạ tầng nêu bên dưới.",
    ],
  },
  {
    h: "privacyThirdParty",
    p: [
      "Hạ tầng máy chủ và cơ sở dữ liệu đặt tại Singapore. Thanh toán VND do SePay (và các gateway cũ) xử lý; thanh toán USD do Paddle xử lý — chúng tôi chỉ nhận mã giao dịch, trạng thái và thông tin thuê bao, không lưu số thẻ. Paddle có thể xử lý thuế và cung cấp chứng từ qua Customer Portal.",
      "Email giao dịch (xác minh, đặt lại mật khẩu, hoá đơn) gửi qua nhà cung cấp email của chúng tôi và chứa địa chỉ email của bạn.",
      "Biểu mẫu đăng ký có thể dùng Cloudflare Turnstile để chống lạm dụng; Turnstile nhận thông tin kỹ thuật cần thiết để xác minh yêu cầu.",
      "Google Analytics chỉ được tải sau khi bạn đồng ý cho phép phân tích trong banner consent. Khi được bật, Google có thể xử lý dữ liệu sử dụng website và đặt cookie phân tích theo chính sách của Google.",
    ],
  },
  {
    h: "privacyRetention",
    p: [
      "Bản ghi lượt quét thô lưu 24 tháng, sau đó chỉ còn số liệu tổng hợp theo ngày. Nhật ký kiểm toán workspace lưu 12 tháng.",
      "Khi bạn xoá tài khoản, dữ liệu bị xoá trong vòng 30 ngày, trừ hoá đơn phải giữ theo quy định kế toán.",
    ],
  },
  {
    h: "privacyRights",
    p: [
      "Bạn xuất toàn bộ dữ liệu quét ra CSV bất cứ lúc nào trong phần Phân tích, kể cả ở gói Free.",
      "Yêu cầu truy cập, chỉnh sửa hoặc xoá dữ liệu gửi về privacy@qrstudio.vn. Chúng tôi phản hồi trong 30 ngày.",
    ],
  },
  {
    h: "privacyCookies",
    p: [
      "Chúng tôi dùng một cookie phiên để giữ đăng nhập, một mục localStorage để nhớ lựa chọn giao diện sáng/tối và một mục localStorage tạm thời để giữ bản nháp QR trên cùng thiết bị tối đa 7 ngày. Khi chuyển sang ứng dụng, bản nháp được lưu tạm trên máy chủ tối đa 120 giây để chuyển an toàn giữa hai tên miền. Bản nháp không lưu mật khẩu, mật khẩu Wi‑Fi hoặc danh tính WPA‑EAP.",
      "Google Analytics chỉ được tải sau khi bạn chọn Cho phép phân tích; khi đó Google có thể đặt cookie phân tích để đo lượt truy cập và cách sử dụng website. Nếu bạn chọn Từ chối, mã Google Analytics không được tải. Chúng tôi không dùng cookie quảng cáo.",
    ],
  },
];

const SECTIONS_EN = [
  { h: "privacyData", p: [
    "When you create an account: your email, display name and hashed password. We never store passwords in readable form.",
    "When a QR code is scanned: scan time, device type, operating system, browser, country and province/city inferred from the IP address, and referrer when available.",
    "We do not store the scanner’s full IP address. We hash it with a daily rotating secret only to count duplicate scans.",
  ] },
  { h: "privacyUse", p: [
    "We redirect scans to the right destination, build analytics in your workspace, calculate plan limits and detect abuse such as malware or phishing.",
    "We do not sell scan data, use it for advertising or share it with third parties beyond the infrastructure providers described below.",
  ] },
  { h: "privacyThirdParty", p: [
    "Our servers and database are hosted in Singapore. VND payments are processed by SePay (and legacy gateways); USD payments are processed by Paddle. We receive transaction and subscription metadata, never card numbers. Paddle may process applicable taxes and provides documents through its Customer Portal.",
    "Transactional email (verification, password reset and invoices) is sent through our email provider and contains your email address.",
    "Registration may use Cloudflare Turnstile to prevent abuse. Turnstile receives the technical information needed to verify the request.",
    "Google Analytics loads only after you allow analytics in the consent banner. When enabled, Google may process website usage data and set analytics cookies under Google's policies.",
  ] },
  { h: "privacyRetention", p: [
    "Raw scan records are stored for 24 months, after which only daily aggregate data remains. Workspace audit logs are stored for 12 months.",
    "When you delete your account, data is deleted within 30 days, except invoices that must be retained for accounting requirements.",
  ] },
  { h: "privacyRights", p: [
    "You can export all scan data to CSV at any time from Analytics, including on the Free plan.",
    "Send access, correction or deletion requests to privacy@qrstudio.vn. We respond within 30 days.",
  ] },
  { h: "privacyCookies", p: [
    "We use a session cookie to keep you signed in, local storage to remember light/dark mode and temporary local storage for QR drafts on the same device for up to 7 days. When opening the app, a draft is temporarily stored on our server for up to 120 seconds to transfer it securely between our domains. Drafts do not store passwords, Wi‑Fi passwords or WPA‑EAP identities.",
    "Google Analytics only loads after you choose Allow analytics; Google may then set analytics cookies to measure visits and website usage. If you choose Decline, the Google Analytics code is not loaded. We do not use advertising cookies.",
  ] },
];

export default async function PrivacyPage() {
  const locale = await getLocale();
  const t = await getTranslations("Legal");
  const sections = locale === "vi" ? SECTIONS_VI : SECTIONS_EN;
  return (
    <article>
      <p className="text-[13px] font-medium tracking-wide text-muted-foreground">{t("label")}</p>
      <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
        {t("privacyTitle")}
      </h1>
      <p className="measure mt-4 text-muted-foreground">
        {t("privacyUpdated")} {t("privacyScope")}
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
