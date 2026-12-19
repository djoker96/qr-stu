import { QR_STUDIO_GUIDES } from "./qr-studio-guides";
import { BUSINESS_QR_GUIDES } from "./business-qr-guides";
import { CHANNEL_DOCUMENT_GUIDES } from "./channel-document-guides";
import { BLOG_TOPIC_GROUPS, QR_BLOG_CONTENT } from "./qr-blog-content";
import { QR_PRINT_GUIDES } from "./qr-print-guides";
import { VI_QR_LANDINGS } from "./vi-qr-landings";

export type ContentLocale = "vi" | "en";

export type MarketingLink = Readonly<{ label: string; href: string }>;
export type MarketingFaq = Readonly<{ question: string; answer: string }>;
export type MarketingParagraph = string | readonly (string | MarketingLink)[];
export type MarketingSection = Readonly<{
  id?: string;
  title: string;
  paragraphs?: readonly MarketingParagraph[];
  bullets?: readonly string[];
  steps?: readonly string[];
  table?: Readonly<{
    headers: readonly string[];
    rows: readonly (readonly string[])[];
  }>;
}>;

type BasePage = Readonly<{
  task: string;
  title: string;
  description: string;
  eyebrow: string;
  seoTitle?: string;
  lead: string;
  primaryCta: MarketingLink;
  secondaryCta?: MarketingLink;
}>;

export type LandingPageContent = BasePage & Readonly<{
  kind: "landing";
  creatorType?: "url" | "pdf";
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  highlights: readonly Readonly<{ title: string; body: string }>[];
  sections: readonly MarketingSection[];
  faq: readonly MarketingFaq[];
  related: readonly MarketingLink[];
}>;

export type GuidePageContent = BasePage & Readonly<{
  kind: "guide";
  publishedAt: string;
  updatedAt: string;
  readingTime: string;
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  sections: readonly MarketingSection[];
  related: readonly MarketingLink[];
  sources: readonly MarketingLink[];
}>;

export type GuidesIndexContent = BasePage & Readonly<{
  kind: "guides";
  groups: readonly Readonly<{
    title: string;
    description: string;
    links: readonly MarketingLink[];
  }>[];
}>;

export type PricingPageContent = BasePage & Readonly<{
  kind: "pricing";
  trialCta?: string;
  monthly: string;
  yearly: string;
  perMonth: string;
  billedYearly: string;
  popular: string;
  choose: string;
  planNames: Record<"free" | "pro" | "premium", string>;
  planBlurbs: Record<"free" | "pro" | "premium", string>;
  faq: readonly MarketingFaq[];
}>;

export type MarketingPageContent =
  | LandingPageContent
  | GuidePageContent
  | GuidesIndexContent
  | PricingPageContent;

type LocalizedPage = Readonly<{ vi: MarketingPageContent; en?: MarketingPageContent }>;

const DENSO_GENERATE = "https://www.qrcode.com/en/howto/generate.html/1000";
const DENSO_CODE = "https://www.qrcode.com/en/howto/code.html";

function blogGroups(locale: ContentLocale): GuidesIndexContent["groups"] {
  const articles = { ...QR_BLOG_CONTENT, ...QR_PRINT_GUIDES, ...QR_STUDIO_GUIDES, ...BUSINESS_QR_GUIDES, ...CHANNEL_DOCUMENT_GUIDES };
  const olderTitles: Record<string, Record<ContentLocale, string>> = {
    "/guides/static-vs-dynamic-qr-code": { vi: "QR tĩnh và QR động khác nhau thế nào?", en: "Static vs dynamic QR codes" },
    "/guides/qr-code-expiration": { vi: "Mã QR hết hạn khi nào?", en: "When does a QR code expire?" },
  };
  return BLOG_TOPIC_GROUPS.map((group) => ({
    ...group[locale],
    links: group.paths.map((href) => ({ label: articles[href]?.[locale]?.title ?? olderTitles[href]![locale], href })),
  }));
}

const trialQuestion = { vi: "Có gói dùng thử Pro không?", en: "Is there a Pro trial?" };

export const MARKETING_CONTENT: Readonly<Record<string, LocalizedPage>> = {
  "/pricing": {
    vi: {
      kind: "pricing", task: "T17", eyebrow: "Bảng giá",
      title: "Chọn gói QR STUDIO theo số mã và lượt quét",
      description: "So sánh gói Free, Pro và Premium của QR STUDIO theo giá, số mã QR, lượt quét, workspace, định dạng xuất và kỳ phân tích.",
      lead: "Giá và hạn mức bên dưới được đọc từ cùng nguồn cấu hình đang dùng để kiểm tra quota trong sản phẩm. Bạn có thể bắt đầu với Free và đổi gói khi nhu cầu tăng.",
      primaryCta: { label: "Tạo tài khoản", href: "/register" },
      secondaryCta: { label: "Xem cách QR động hoạt động", href: "/dynamic-qr-code" },
      monthly: "Theo tháng", yearly: "Theo năm", perMonth: "/tháng", billedYearly: "Thanh toán theo năm", popular: "Phổ biến", choose: "Chọn",
      planNames: { free: "Free", pro: "Pro", premium: "Premium" },
      planBlurbs: {
        free: "Cho nhu cầu nhỏ với URL, PDF và trang liên kết.",
        pro: "Cho marketer và đội nhỏ cần tạo hàng loạt, báo cáo và nhiều loại nội dung.",
        premium: "Cho khối lượng lớn, nhiều workspace và nhiều thành viên hơn.",
      },
      faq: [
        { question: "Tạo QR cho Drive, Google Form hoặc link cửa hàng cần gói nào?", answer: "Các liên kết HTTP/HTTPS dùng loại Trang web, được hỗ trợ trên Free trong hạn mức hiện tại. Google và Zalo vẫn áp dụng quyền truy cập của dịch vụ đích. Xem số mã, lượt quét và định dạng xuất trong bảng trước khi chọn gói." },
        { question: trialQuestion.vi, answer: "QR STUDIO hiện công bố gói Free để bắt đầu. Trang này không hứa thời gian dùng thử Pro." },
        { question: "Gói Free có QR động không?", answer: "Có. Free hỗ trợ nội dung Website, PDF và Danh sách liên kết, với hạn mức mã và lượt quét hiển thị trong bảng giá." },
        { question: "Giá theo năm được hiển thị thế nào?", answer: "Mức theo năm được trình bày dưới dạng chi phí trung bình mỗi tháng và được thanh toán theo chu kỳ năm." },
        { question: "Có thể đổi gói sau không?", answer: "Có thể mở trang Billing trong workspace để chọn gói đang được cung cấp cho tài khoản." },
      ],
    },
    en: {
      kind: "pricing", task: "T17", eyebrow: "Pricing",
      title: "Choose a QR STUDIO plan for your codes and scans",
      description: "Compare QR STUDIO Free, Pro and Premium pricing, QR limits, scan quotas, workspaces, export formats and analytics periods.",
      lead: "The prices and limits below come from the same plan configuration used by the product to enforce quotas. Start with Free and change plans as your needs grow.",
      primaryCta: { label: "Create an account", href: "/register" },
      secondaryCta: { label: "See how dynamic QR works", href: "/dynamic-qr-code" },
      monthly: "Monthly", yearly: "Yearly", perMonth: "/month", billedYearly: "Billed yearly", popular: "Popular", choose: "Choose",
      planNames: { free: "Free", pro: "Pro", premium: "Premium" },
      planBlurbs: {
        free: "For small projects using URLs, PDFs and link pages.",
        pro: "For marketers and small teams that need bulk creation, reports and every content type.",
        premium: "For higher volume, more workspaces and larger teams.",
      },
      faq: [
        { question: "Which plan works for Drive or Google Forms links?", answer: "HTTP/HTTPS links use Website, which is supported on Free within its current limits. The destination service still controls access. Check the table for code and scan quotas and download formats before choosing a plan." },
        { question: trialQuestion.en, answer: "QR STUDIO currently publishes a Free plan to get started. This page does not promise a Pro trial period." },
        { question: "Does Free include dynamic QR codes?", answer: "Yes. Free supports Website, PDF and Link list content, subject to the QR and scan limits shown above." },
        { question: "How is yearly pricing shown?", answer: "Yearly pricing is shown as the average monthly cost and is billed on a yearly cycle." },
        { question: "Can I change plans later?", answer: "You can open Billing in your workspace and select a plan currently available to your account." },
      ],
    },
  },
  "/dynamic-qr-code": {
    vi: {
      kind: "landing", task: "T18", eyebrow: "QR động",
      title: "Đổi đường dẫn sau khi in mà vẫn giữ nguyên mã QR",
      description: "Tạo mã QR động trên QR STUDIO, thay URL đích sau khi in, theo dõi lượt quét và hiểu các điều kiện để mã tiếp tục hoạt động.",
      lead: "QR động lưu một đường dẫn ngắn trong hình mã. Khi người có quyền cập nhật URL đích trong QR STUDIO, hình QR và đường dẫn ngắn không đổi nhưng lần quét tiếp theo được chuyển tới URL mới.",
      primaryCta: { label: "Tạo QR động", href: "/#tao-qr" }, secondaryCta: { label: "Xem bảng giá", href: "/pricing" },
      image: "/marketing/dynamic-qr-demo.png", imageAlt: "Màn hình QR STUDIO cập nhật URL đích của một mã QR động", imageCaption: "Dữ liệu demo: URL đích thay đổi, mã QR và đường dẫn ngắn được giữ nguyên.",
      highlights: [
        { title: "Không cần in lại", body: "Cập nhật đích của QR URL trong trang chi tiết khi bạn có quyền ghi vào workspace." },
        { title: "Có trên Free", body: "Website là một trong ba loại nội dung được hỗ trợ ở gói Free, trong hạn mức hiện hành." },
        { title: "Theo dõi có giới hạn rõ", body: "Free xem 7 ngày gần nhất; Pro và Premium mở mọi kỳ cùng phân tích nâng cao." },
      ],
      sections: [
        { title: "Cách đổi URL đích", steps: ["Mở mã QR động trong workspace.", "Trong phần đích đến, nhập URL HTTP hoặc HTTPS mới.", "Lưu thay đổi và quét lại cùng hình QR để xác nhận."] },
        { title: "Điều kiện để mã tiếp tục hoạt động", bullets: ["Mã phải ở trạng thái hoạt động và chưa vượt ngày hết hạn hoặc giới hạn lượt quét do bạn cấu hình.", "Tài khoản và workspace cần còn quyền truy cập để quản lý mã.", "URL mới phải còn hoạt động; QR STUDIO không kiểm soát thời gian hoạt động của website đích."] },
        { title: "Dùng cho tài liệu, khảo sát và địa điểm", paragraphs: ["Dán link chia sẻ Drive, link người trả lời Google Forms hoặc link địa điểm vào loại Trang web. Với nhiều chi nhánh hay vị trí đặt mã, đặt tên QR riêng để biết mã nào đang được dùng. Khi sửa đích, kiểm tra quyền truy cập và đúng tài liệu hoặc chi nhánh ở phiên người xem.", "Tùy chọn mật khẩu giới hạn lần truy cập qua đường dẫn QR. Nó không thay quyền trên tài liệu nguồn; nếu người xem mở URL nguồn trực tiếp, dịch vụ lưu tài liệu quyết định quyền truy cập."] },
        { title: "Khi nào nên dùng QR tĩnh", paragraphs: ["Nếu dữ liệu không bao giờ cần sửa và không cần báo cáo quét, QR tĩnh có thể phù hợp hơn. Trong QR STUDIO, Wi-Fi là loại QR tĩnh; URL và các trang nội dung được tạo theo luồng QR động."] },
      ],
      faq: [
        { question: "Đổi URL có làm thay đổi hình QR không?", answer: "Không. Với QR URL động, thao tác cập nhật thay đích phía sau đường dẫn ngắn hiện tại." },
        { question: "QR động có tự hết hạn không?", answer: "Hình QR không tự hết hạn. Mã có thể ngừng chuyển hướng nếu bị tạm dừng, lưu trữ, đạt giới hạn quét hoặc tới ngày hết hạn đã cấu hình." },
        { question: "Có thể đổi QR Wi-Fi sau khi in không?", answer: "Không theo cùng cách. Wi-Fi là QR tĩnh và thông tin mạng được mã hóa trực tiếp trong hình QR." },
      ],
      related: [{ label: "QR có mật khẩu cho tài liệu", href: "/guides/password-protected-qr-code" }, { label: "QR cho Google Drive", href: "/guides/google-drive-qr-code" }, { label: "So sánh QR tĩnh và động", href: "/guides/static-vs-dynamic-qr-code" }, { label: "Đổi đích QR từng bước", href: "/guides/change-qr-code-destination" }, { label: "QR hết hạn khi nào?", href: "/guides/qr-code-expiration" }],
    },
    en: {
      kind: "landing", task: "T18", eyebrow: "Dynamic QR",
      title: "Change the destination after printing without changing the QR code",
      description: "Create a dynamic QR code with QR STUDIO, change its destination after printing, track scans and understand what keeps it active.",
      lead: "A dynamic QR image stores a short link. When an authorized user changes its destination in QR STUDIO, the image and short link stay the same while future scans go to the new URL.",
      primaryCta: { label: "Create a dynamic QR", href: "/#tao-qr" }, secondaryCta: { label: "View pricing", href: "/pricing" },
      image: "/marketing/dynamic-qr-demo.png", imageAlt: "QR STUDIO screen updating the destination URL of a dynamic QR code", imageCaption: "Demo data: the destination changes while the QR image and short link stay the same.",
      highlights: [
        { title: "No reprint required", body: "Update a URL QR destination from its detail page when you have write access to the workspace." },
        { title: "Available on Free", body: "Website is one of the three content types included with Free, within the current limits." },
        { title: "Clear analytics limits", body: "Free covers the latest 7 days; Pro and Premium unlock every period and advanced analytics." },
      ],
      sections: [
        { title: "How to change the destination", steps: ["Open the dynamic QR code in your workspace.", "Enter a new HTTP or HTTPS URL in the destination section.", "Save, then scan the same QR image again to verify the new destination."] },
        { title: "What keeps the code working", bullets: ["The code must remain active and must not have reached a configured expiry date or scan limit.", "Your account and workspace must retain access to manage the code.", "The new destination must remain online; QR STUDIO does not control the availability of an external website."] },
        { title: "Use it for documents and surveys", paragraphs: ["Paste a Drive sharing link or Google Forms respondent link into Website. Give codes for different placements clear management names. After changing a destination, check its content and access as a viewer.", "The password option controls access through the QR link. It does not change permissions on the source document: the storage service controls a direct visit to that URL."] },
        { title: "When static QR is enough", paragraphs: ["A static QR may be a better fit when the data never needs to change and scan reporting is unnecessary. In QR STUDIO, Wi-Fi is static, while URLs and hosted content follow the dynamic flow."] },
      ],
      faq: [
        { question: "Does changing the URL alter the QR image?", answer: "No. For a dynamic URL QR code, the update changes the destination behind its existing short link." },
        { question: "Do dynamic QR codes expire automatically?", answer: "The image itself does not expire. Redirects can stop if the code is paused, archived, reaches a scan limit or reaches a configured expiry date." },
        { question: "Can I edit a Wi-Fi QR after printing?", answer: "Not in the same way. Wi-Fi is static and stores the network details directly in the QR image." },
      ],
      related: [{ label: "Password-protected document QR", href: "/guides/password-protected-qr-code" }, { label: "Google Drive QR", href: "/guides/google-drive-qr-code" }, { label: "Static vs dynamic QR", href: "/guides/static-vs-dynamic-qr-code" }, { label: "Change a QR destination", href: "/guides/change-qr-code-destination" }, { label: "Do QR codes expire?", href: "/guides/qr-code-expiration" }],
    },
  },
  "/pdf-qr-code": {
    vi: {
      kind: "landing", task: "T19", eyebrow: "QR PDF", title: "Tạo mã QR cho file PDF", creatorType: "pdf",
      description: "Tạo QR cho PDF, mở tài liệu trên mobile và thay file PDF trong QR STUDIO mà vẫn giữ nguyên mã đã phát hành.",
      lead: "QR PDF của QR STUDIO mở một trang tài liệu được lưu trong workspace. Bạn có thể thay file PDF gắn với cùng bản ghi, vì vậy mã QR đã in tiếp tục mở tài liệu mới.",
      primaryCta: { label: "Mở biểu mẫu PDF", href: "/pdf-qr-code#tao-qr" }, secondaryCta: { label: "Tải PDF mẫu", href: "/downloads/qr-stu-sample-document.pdf" },
      image: "/marketing/pdf-replacement-demo.png", imageAlt: "Màn hình QR STUDIO thay file PDF cho một mã QR hiện có", imageCaption: "Dữ liệu demo: thay tài liệu A bằng B trong cùng mã QR PDF.",
      highlights: [
        { title: "Giữ nguyên mã", body: "File được thay trên cùng file ID nên trang QR tiếp tục dùng liên kết hiện tại." },
        { title: "Giới hạn 10 MB", body: "API tải tệp của workspace từ chối file lớn hơn 10 MB." },
        { title: "Quyền theo workspace", body: "Chỉ thành viên có quyền ghi QR trong workspace mới có thể thay tài liệu." },
      ],
      sections: [
        { title: "Tạo QR PDF", steps: ["Nhập tiêu đề và mô tả trong biểu mẫu PDF bên trên.", "Đăng nhập vào workspace, khôi phục bản nháp và thêm tệp PDF của bạn ở bước Nội dung.", "Kiểm tra bản xem trước, lưu mã rồi tải hình QR theo định dạng gói hỗ trợ."] },
        { title: "Cập nhật tài liệu", steps: ["Mở trang chi tiết QR PDF.", "Chọn Thay PDF và tải file mới không quá 10 MB.", "Lưu, mở liên kết công khai ở phiên chưa đăng nhập và xác nhận tài liệu mới."] },
        { title: "Tải PDF lên hay dùng liên kết Drive?", paragraphs: ["Chọn PDF khi muốn lưu một tài liệu trong workspace và thay file ở cùng mã. Chọn Trang web với link Drive khi muốn giữ tài liệu hoặc thư mục tại Google Drive. Với link Drive, người quét phải có quyền đọc tại Drive; việc tạo QR không tự cấp quyền cho file."] },
        { title: "Lưu ý quyền truy cập", bullets: ["Không dùng tài liệu chứa dữ liệu khách hàng làm ví dụ công khai.", "Nếu PDF có quyền truy cập riêng, hãy kiểm tra ở trình duyệt hoặc thiết bị không đăng nhập.", "Việc thay PDF không thay cho kiểm soát phiên bản hoặc quy trình phê duyệt tài liệu của tổ chức."] },
      ],
      faq: [
        { question: "Thay PDF có cần in lại QR không?", answer: "Không, khi dùng thao tác Thay PDF trên mã PDF hiện có. File ID và đường dẫn QR được giữ nguyên." },
        { question: "PDF tối đa bao nhiêu?", answer: "Tệp tải lên qua workspace được giới hạn ở 10 MB." },
        { question: "Người quét có cần tài khoản không?", answer: "Trang PDF công khai có thể mở mà không cần tài khoản, trừ khi tài nguyên hoặc mã đã được cấu hình hạn chế quyền truy cập." },
      ],
      related: [{ label: "Chia sẻ file hoặc thư mục Drive", href: "/guides/google-drive-qr-code" }, { label: "Cập nhật PDF từng bước", href: "/guides/update-pdf-qr-code" }, { label: "Xem bảng giá", href: "/pricing" }, { label: "Tìm hiểu QR động", href: "/dynamic-qr-code" }],
    },
    en: {
      kind: "landing", task: "T19", eyebrow: "PDF QR", title: "Share a PDF by QR and replace the document when needed",
      description: "Create a PDF QR code, open the document on mobile and replace its file in QR STUDIO while keeping the published code.",
      lead: "A QR STUDIO PDF code opens a document page stored in your workspace. Replace the PDF on the same file record and the printed QR continues to open the new document.",
      primaryCta: { label: "Create a PDF QR", href: "/#tao-qr" }, secondaryCta: { label: "Download sample PDF", href: "/downloads/qr-stu-sample-document.pdf" },
      image: "/marketing/pdf-replacement-demo.png", imageAlt: "QR STUDIO screen replacing the PDF attached to an existing QR code", imageCaption: "Demo data: document A is replaced by B while the PDF QR stays the same.",
      highlights: [
        { title: "Keep the same code", body: "The file is replaced on the same file ID, so the QR page keeps its current link." },
        { title: "10 MB limit", body: "The workspace upload API rejects files larger than 10 MB." },
        { title: "Workspace permissions", body: "Only a member with QR write permission in the workspace can replace the document." },
      ],
      sections: [
        { title: "Create a PDF QR", steps: ["Select PDF in the QR creator.", "Upload a safe PDF, add a title and check the preview.", "Register or sign in to save the code, then download the QR in a format included in your plan."] },
        { title: "Replace the document", steps: ["Open the PDF QR detail page.", "Choose Replace PDF and upload a new file no larger than 10 MB.", "Save, open the public link in a signed-out session and confirm the new document."] },
        { title: "Upload a PDF or use a Drive link?", paragraphs: ["Choose PDF to store one document in the workspace and replace its file behind the same code. Choose Website with a Drive link to keep a file or folder in Google Drive. A Drive QR still requires the destination permissions; creating the code does not grant access to the file."] },
        { title: "Access considerations", bullets: ["Do not use customer documents in public examples.", "If the PDF has access restrictions, verify it in a signed-out browser or another device.", "Replacing a PDF is not a substitute for your organization's document review and version-control process."] },
      ],
      faq: [
        { question: "Do I need to reprint the QR after replacing the PDF?", answer: "No, when you use Replace PDF on the existing PDF QR. Its file ID and QR link remain unchanged." },
        { question: "What is the PDF size limit?", answer: "Workspace uploads are limited to 10 MB." },
        { question: "Does the scanner need an account?", answer: "A public PDF page can open without an account unless the asset or QR code has an access restriction configured." },
      ],
      related: [{ label: "Share a Drive file or folder", href: "/guides/google-drive-qr-code" }, { label: "Update a PDF step by step", href: "/guides/update-pdf-qr-code" }, { label: "View pricing", href: "/pricing" }, { label: "Learn about dynamic QR", href: "/dynamic-qr-code" }],
    },
  },
  "/qr-code-menu": {
    vi: {
      kind: "landing", task: "T21", eyebrow: "QR Menu", title: "Tạo mã QR menu cho nhà hàng",
      description: "So sánh menu PDF và QR Menu của QR STUDIO, tạo thực đơn có nhóm món và cập nhật nội dung sau khi đã đặt mã tại quán.",
      lead: "QR Menu tạo một trang thực đơn có nhóm món, tên, mô tả, giá, ảnh và giờ mở cửa. Người có quyền có thể sửa nội dung trên cùng mã; tính năng này không nhận đặt món hoặc thanh toán.",
      primaryCta: { label: "Tạo thực đơn trong workspace Pro", href: "/workspaces?createQr=menu" }, secondaryCta: { label: "Dùng thực đơn PDF với gói Free", href: "/pdf-qr-code" },
      image: "/marketing/menu-editor-demo.png", imageAlt: "Trình sửa QR Menu của QR STUDIO với dữ liệu nhà hàng demo", imageCaption: "Dữ liệu demo của một quán giả định; không phải menu hoặc đánh giá khách hàng thật.",
      highlights: [
        { title: "Sửa trực tiếp", body: "Cập nhật nhóm món và món ăn trong trang chi tiết mà vẫn giữ slug QR hiện tại." },
        { title: "Menu PDF vẫn có sẵn", body: "Free hỗ trợ PDF; QR Menu có cấu trúc thuộc nhóm loại nội dung của Pro và Premium." },
        { title: "Phạm vi rõ ràng", body: "Trang hiển thị thông tin thực đơn, không xử lý đơn hàng, đặt bàn hoặc thanh toán." },
      ],
      sections: [
        { title: "Chọn PDF hay QR Menu", table: { headers: ["Nhu cầu", "PDF", "QR Menu"], rows: [["Giữ đúng bố cục tài liệu", "Phù hợp", "Không phải mục tiêu chính"], ["Sửa từng món", "Cần thay file", "Sửa trực tiếp"], ["Gói tối thiểu", "Free", "Pro"], ["Đặt món/thanh toán", "Không", "Không"]] } },
        { title: "Cập nhật menu", steps: ["Mở mã QR Menu trong workspace.", "Chọn Sửa nội dung, thay nhóm món, giá hoặc mô tả.", "Lưu và mở trang QR công khai trên mobile để kiểm tra."] },
      ],
      faq: [
        { question: "QR Menu có nhận đơn hàng không?", answer: "Không. QR Menu hiện cung cấp trang nội dung thực đơn; không xử lý đặt món hoặc thanh toán." },
        { question: "Quán nhỏ nên dùng PDF hay QR Menu?", answer: "Dùng PDF nếu bạn đã có tài liệu hoàn chỉnh và ít sửa từng món. Chọn QR Menu nếu cần cập nhật từng nhóm món và giá thường xuyên." },
        { question: "Sửa menu có đổi mã QR không?", answer: "Không. Nội dung hosted được cập nhật trong cùng bản ghi QR, giữ nguyên slug và hình QR." },
      ],
      related: [{ label: "QR PDF", href: "/pdf-qr-code" }, { label: "Pricing", href: "/pricing" }, { label: "QR động", href: "/dynamic-qr-code" }],
    },
    en: {
      kind: "landing", task: "T21", eyebrow: "QR Menu", title: "Update your menu without replacing the QR code on the table",
      description: "Compare PDF menus with QR STUDIO QR Menu, publish structured sections and update the content after the code is placed in your venue.",
      lead: "QR Menu creates a hosted page with sections, item names, descriptions, prices, images and opening hours. Authorized users can edit it behind the same QR code; it does not take orders or payments.",
      primaryCta: { label: "Create a QR Menu", href: "/#tao-qr" }, secondaryCta: { label: "Compare plans", href: "/pricing" },
      image: "/marketing/menu-editor-demo.png", imageAlt: "QR STUDIO QR Menu editor filled with demo restaurant data", imageCaption: "Demo data for a fictional restaurant; this is not a customer menu or review.",
      highlights: [
        { title: "Edit directly", body: "Update sections and items from the detail page while keeping the current QR slug." },
        { title: "PDF remains an option", body: "Free supports PDFs; the structured QR Menu content type is included with Pro and Premium." },
        { title: "Clear scope", body: "The page displays menu information and does not process orders, bookings or payments." },
      ],
      sections: [
        { title: "Choose PDF or QR Menu", table: { headers: ["Need", "PDF", "QR Menu"], rows: [["Preserve a document layout", "Good fit", "Not the main goal"], ["Edit one item", "Replace the file", "Edit directly"], ["Minimum plan", "Free", "Pro"], ["Orders/payments", "No", "No"]] } },
        { title: "Update the menu", steps: ["Open the QR Menu code in your workspace.", "Choose Edit content and change sections, prices or descriptions.", "Save and open the public QR page on mobile to verify it."] },
      ],
      faq: [
        { question: "Can QR Menu take orders?", answer: "No. QR Menu currently provides a hosted menu page and does not process orders or payments." },
        { question: "Should a small venue use PDF or QR Menu?", answer: "Use PDF when you already have a finished document and rarely edit individual dishes. Use QR Menu when sections and prices change often." },
        { question: "Does editing the menu change the QR code?", answer: "No. Hosted content is updated on the same QR record, preserving its slug and image." },
      ],
      related: [{ label: "PDF QR", href: "/pdf-qr-code" }, { label: "Pricing", href: "/pricing" }, { label: "Dynamic QR", href: "/dynamic-qr-code" }],
    },
  },
  "/qr-code-analytics": {
    vi: {
      kind: "landing", task: "T22", eyebrow: "QR Analytics", title: "Đọc lượt quét theo thời gian, thiết bị và vị trí",
      description: "Theo dõi tổng lượt quét, lượt quét duy nhất, thời gian, thiết bị và vị trí trong QR STUDIO với giới hạn rõ theo từng gói.",
      lead: "QR STUDIO ghi nhận lượt quét của QR động và loại bot đã nhận diện. Báo cáo giúp so sánh thời điểm, thiết bị và vị trí gần đúng; một lượt quét không tự chứng minh một người, đơn hàng hoặc doanh thu.",
      primaryCta: { label: "Tạo QR có theo dõi", href: "/#tao-qr" }, secondaryCta: { label: "Xem Pricing", href: "/pricing" },
      image: "/marketing/analytics-dashboard-demo.png", imageAlt: "Dashboard QR STUDIO hiển thị dữ liệu quét tổng hợp của mã QR demo", imageCaption: "Dữ liệu test tổng hợp, không chứa lượt quét hoặc vị trí của khách hàng thật.",
      highlights: [
        { title: "Tổng và duy nhất", body: "Tổng scan đếm sự kiện; unique scan dựa trên visitor hash và không phải định danh người." },
        { title: "Nhiều góc nhìn", body: "Xem xu hướng theo ngày, tuần, tháng cùng thiết bị, hệ điều hành, quốc gia, thành phố và giờ." },
        { title: "Theo giới hạn gói", body: "Free xem 7 ngày; Pro/Premium mở mọi kỳ. Vị trí nâng cao và heatmap cần gói trả phí." },
      ],
      sections: [
        { title: "Các metric đang có", bullets: ["Tổng lượt quét, lượt quét duy nhất, hôm nay, 30 ngày gần nhất và trung bình mỗi ngày.", "Biểu đồ theo ngày, tuần hoặc tháng.", "Thiết bị, hệ điều hành, quốc gia, thành phố, giờ quét và danh sách lượt quét gần đây."] },
        { title: "Phân biệt lượt quét và hành động tại dịch vụ đích", table: { headers: ["Mục đích QR", "Dữ liệu cần đối chiếu"], rows: [["Khảo sát Google Forms", "Câu trả lời đã gửi trong Forms"], ["Mời đánh giá Google", "Đánh giá mới tại đúng Business Profile"], ["Dẫn tới Zalo OA", "Người quan tâm và tương tác trong công cụ OA"], ["Chỉ đường tới cửa hàng", "Trải nghiệm địa điểm và số liệu tại Maps nếu có"]] }, paragraphs: ["Một lượt quét không xác nhận những hành động này đã hoàn tất. Mỗi hệ thống có phạm vi đo và thời điểm cập nhật riêng; không tự gán một đánh giá hoặc lượt Quan tâm cho một người quét cụ thể."] },
        { title: "Cách dùng số liệu", paragraphs: ["Hãy so sánh hai vị trí đặt QR hoặc hai giai đoạn có cùng điều kiện. Nếu lượt quét tăng nhưng kết quả kinh doanh không đổi, cần đối chiếu thêm analytics của trang đích hoặc dữ liệu đơn hàng; QR STUDIO không tự gán một lượt quét thành doanh thu."] },
      ],
      faq: [
        { question: "Unique scan có phải số người không?", answer: "Không chắc chắn. Đây là phép đếm dựa trên visitor hash, hữu ích để giảm lặp nhưng không phải danh tính người dùng." },
        { question: "Gói Free xem được bao lâu?", answer: "Free hỗ trợ kỳ 7 ngày gần nhất. Pro và Premium mở mọi kỳ báo cáo hiện có." },
        { question: "QR tĩnh có analytics không?", answer: "Không theo cơ chế chuyển hướng của QR STUDIO, vì dữ liệu QR tĩnh được đọc trực tiếp từ hình mã." },
      ],
      related: [{ label: "Khảo sát Google Forms", href: "/guides/google-forms-qr-code" }, { label: "Mời đánh giá Google", href: "/guides/google-review-qr-code" }, { label: "Cách đọc báo cáo scan", href: "/guides/qr-code-scan-tracking" }, { label: "Pricing", href: "/pricing" }, { label: "QR động", href: "/dynamic-qr-code" }],
    },
    en: {
      kind: "landing", task: "T22", eyebrow: "QR Analytics", title: "Read scans by time, device and location",
      description: "Track total scans, unique scans, time, devices and locations in QR STUDIO with clear limits for each plan.",
      lead: "QR STUDIO records dynamic QR scans and filters recognized bots. Reports help compare time, devices and approximate locations; a scan does not by itself prove a person, order or revenue.",
      primaryCta: { label: "Create a trackable QR", href: "/#tao-qr" }, secondaryCta: { label: "View pricing", href: "/pricing" },
      image: "/marketing/analytics-dashboard-demo.png", imageAlt: "QR STUDIO dashboard showing aggregate scan data for a demo QR code", imageCaption: "Synthetic test data with no real customer scans or locations.",
      highlights: [
        { title: "Total and unique", body: "Total scans count events; unique scans use a visitor hash and do not identify a person." },
        { title: "Multiple views", body: "Review daily, weekly and monthly trends with devices, operating systems, countries, cities and hours." },
        { title: "Plan-based access", body: "Free covers 7 days; Pro/Premium unlock every period. Advanced locations and heatmaps require a paid plan." },
      ],
      sections: [
        { title: "Available metrics", bullets: ["Total scans, unique scans, today, latest 30 days and daily average.", "Daily, weekly or monthly chart buckets.", "Device, operating system, country, city, scan hour and recent scans."] },
        { title: "Compare scans with destination actions", paragraphs: ["For a Google Forms survey, compare scans with submitted responses in Forms. A scan does not prove that the visitor completed the survey. Use the destination service for its own action data and avoid identifying individual respondents from scan counts."] },
        { title: "Use the data carefully", paragraphs: ["Compare two placements or periods under similar conditions. If scans rise without a business result, check destination analytics or order records as well; QR STUDIO does not automatically turn a scan into revenue attribution."] },
      ],
      faq: [
        { question: "Are unique scans the number of people?", answer: "Not necessarily. It is a visitor-hash count that helps reduce repeats but does not identify an individual." },
        { question: "How much history does Free include?", answer: "Free supports the latest 7-day period. Pro and Premium unlock every reporting period currently available." },
        { question: "Do static QR codes have analytics?", answer: "Not through QR STUDIO's redirect tracking, because static QR data is read directly from the image." },
      ],
      related: [{ label: "Google Forms surveys", href: "/guides/google-forms-qr-code" }, { label: "Read a scan report", href: "/guides/qr-code-scan-tracking" }, { label: "Pricing", href: "/pricing" }, { label: "Dynamic QR", href: "/dynamic-qr-code" }],
    },
  },
  "/blog": {
    vi: {
      kind: "guides", task: "BLOG", eyebrow: "Blog QR STUDIO", title: "Kiến thức và cách dùng mã QR cho công việc",
      description: "Blog QR STUDIO: hiểu mã QR, tạo QR online, chia sẻ tài liệu và triển khai QR cho cửa hàng, marketing và in ấn.",
      lead: "Tìm câu trả lời theo việc bạn cần làm. Năm nhóm bài dưới đây kết nối kiến thức, hướng dẫn sản phẩm và công cụ tạo QR để bạn chọn đích, thiết kế và kiểm tra trước khi chia sẻ.",
      primaryCta: { label: "Tạo mã QR", href: "/#tao-qr" }, secondaryCta: { label: "Xem toàn bộ Guides", href: "/guides" },
      groups: blogGroups("vi"),
    },
    en: {
      kind: "guides", task: "BLOG", eyebrow: "QR STUDIO Blog", title: "QR code knowledge and practical uses for your work",
      description: "The QR STUDIO blog: understand QR codes, create them online, share documents and plan QR use for stores, marketing and print.",
      lead: "Start with the task you need to complete. These five collections connect QR basics, product walkthroughs and existing tools so you can choose a destination, prepare a design and check it before sharing.",
      primaryCta: { label: "Create a QR code", href: "/#tao-qr" }, secondaryCta: { label: "Browse all Guides", href: "/guides" },
      groups: blogGroups("en"),
    },
  },
  "/guides": {
    vi: {
      kind: "guides", task: "T20", eyebrow: "Hướng dẫn QR STUDIO", title: "Tạo, cập nhật và đo lường mã QR",
      description: "Hướng dẫn QR STUDIO cho marketer và doanh nghiệp nhỏ: tạo QR, thêm logo, gắn UTM, chia sẻ nội dung và quản lý mã đã phát hành.",
      lead: "Bắt đầu từ mục tiêu của bạn. Mỗi hướng dẫn phân biệt kiến thức QR nói chung với hành vi đã được kiểm tra trong QR STUDIO.",
      primaryCta: { label: "Tạo mã QR", href: "/#tao-qr" }, secondaryCta: { label: "Đọc Blog QR STUDIO", href: "/blog" },
      groups: [
        { title: "Chọn cách tạo", description: "Hiểu điểm khác nhau trước khi phát hành.", links: [{ label: "QR tĩnh và QR động khác nhau thế nào?", href: "/guides/static-vs-dynamic-qr-code" }, { label: "Tạo nhiều QR từ CSV", href: "/guides/bulk-qr-code-csv" }] },
        { title: "Thay nội dung", description: "Giữ mã đã phát hành trong khi cập nhật đích.", links: [{ label: "Đổi URL đích sau khi in", href: "/guides/change-qr-code-destination" }, { label: "Cập nhật PDF nhưng giữ QR", href: "/guides/update-pdf-qr-code" }, { label: "QR hết hạn khi nào?", href: "/guides/qr-code-expiration" }] },
        { title: "Đo lường", description: "Đọc báo cáo đúng ý nghĩa và giới hạn.", links: [{ label: "Đọc báo cáo lượt quét", href: "/guides/qr-code-scan-tracking" }] },
        { title: "Bắt đầu và thiết kế", description: "Tạo mã đầu tiên, thêm logo và chuẩn bị thông tin chia sẻ.", links: ["qr-studio-getting-started", "qr-code-with-logo", "qr-code-link-page", "qr-code-business-card"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.vi.title, href: `/guides/${slug}` })) },
        { title: "Chiến dịch và điểm chạm", description: "Gắn nguồn marketing, triển khai ưu đãi, bao bì và đăng ký sự kiện.", links: ["qr-code-campaign-utm", "qr-code-coupon", "qr-code-product-packaging", "qr-code-event-registration"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.vi.title, href: `/guides/${slug}` })) },
        { title: "Nội dung cho khách hàng", description: "Hướng dẫn thực hành menu, gallery, ứng dụng và Wi-Fi cho khách.", links: ["qr-code-menu-setup", "qr-code-image-gallery", "qr-code-app-download", "wifi-qr-code"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.vi.title, href: `/guides/${slug}` })) },
        { title: "Tài liệu và kết nối cửa hàng", description: "Chia sẻ Drive, khảo sát Forms, mời đánh giá, mở Zalo OA và chỉ đường đến đúng địa điểm.", links: Object.entries(BUSINESS_QR_GUIDES).map(([href, content]) => ({ label: content.vi.title, href })) },
        { title: "Video, mạng xã hội và file QR", description: "Chia sẻ YouTube, Fanpage, tài liệu Office và chọn định dạng PNG hoặc SVG.", links: Object.entries(CHANNEL_DOCUMENT_GUIDES).map(([href, content]) => ({ label: content.vi.title, href })) },
        { title: "In ấn và xử lý sự cố", description: "Chuẩn bị file in và phân biệt lỗi đọc hình với lỗi mở trang đích.", links: Object.entries(QR_PRINT_GUIDES).map(([href, content]) => ({ label: content.vi.title, href })) },
      ],
    },
    en: {
      kind: "guides", task: "T20", eyebrow: "QR STUDIO Guides", title: "Create, update and measure QR codes",
      description: "QR STUDIO guides for marketers and small businesses: create codes, add logos and UTMs, share customer content and manage published QR links.",
      lead: "Start with your goal. Each guide separates general QR knowledge from behavior verified in QR STUDIO.",
      primaryCta: { label: "Create a QR code", href: "/#tao-qr" }, secondaryCta: { label: "Read the QR STUDIO Blog", href: "/blog" },
      groups: [
        { title: "Choose how to create", description: "Understand the tradeoffs before publishing.", links: [{ label: "Static vs dynamic QR codes", href: "/guides/static-vs-dynamic-qr-code" }, { label: "Create QR codes from CSV", href: "/guides/bulk-qr-code-csv" }] },
        { title: "Change content", description: "Keep a published code while updating its destination.", links: [{ label: "Change a destination after printing", href: "/guides/change-qr-code-destination" }, { label: "Replace a PDF and keep the QR", href: "/guides/update-pdf-qr-code" }, { label: "Do QR codes expire?", href: "/guides/qr-code-expiration" }] },
        { title: "Measure", description: "Read reports with the right meaning and limits.", links: [{ label: "Read a QR scan report", href: "/guides/qr-code-scan-tracking" }] },
        { title: "Start and design", description: "Create a first code, add a logo and prepare information to share.", links: ["qr-studio-getting-started", "qr-code-with-logo", "qr-code-link-page", "qr-code-business-card"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.en.title, href: `/guides/${slug}` })) },
        { title: "Campaigns and touchpoints", description: "Label marketing sources and build offers, packaging links and event registration flows.", links: ["qr-code-campaign-utm", "qr-code-coupon", "qr-code-product-packaging", "qr-code-event-registration"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.en.title, href: `/guides/${slug}` })) },
        { title: "Customer content", description: "Practical menu, gallery, app and guest Wi-Fi walkthroughs.", links: ["qr-code-menu-setup", "qr-code-image-gallery", "qr-code-app-download", "wifi-qr-code"].map((slug) => ({ label: QR_STUDIO_GUIDES[`/guides/${slug}`]!.en.title, href: `/guides/${slug}` })) },
        { title: "Documents, surveys and access", description: "Share Drive folders, collect survey responses and control access through a dynamic QR link.", links: Object.entries(BUSINESS_QR_GUIDES).flatMap(([href, content]) => content.en ? [{ label: content.en.title, href }] : []) },
        { title: "Video and QR files", description: "Share a YouTube video or playlist and choose PNG or SVG for your design.", links: Object.entries(CHANNEL_DOCUMENT_GUIDES).flatMap(([href, content]) => content.en ? [{ label: content.en.title, href }] : []) },
        { title: "Print and troubleshoot", description: "Prepare print files and separate image-reading issues from destination failures.", links: Object.entries(QR_PRINT_GUIDES).map(([href, content]) => ({ label: content.en.title, href })) },
      ],
    },
  },
  "/guides/static-vs-dynamic-qr-code": {
    vi: {
      kind: "guide", task: "T23", eyebrow: "Chọn loại QR", title: "QR tĩnh và QR động khác nhau thế nào?",
      description: "So sánh QR tĩnh và QR động về khả năng sửa nội dung, phụ thuộc dịch vụ, theo dõi lượt quét và tình huống sử dụng.",
      lead: "QR tĩnh chứa dữ liệu trực tiếp trong hình mã nên không đổi được sau khi in. QR động chứa một đường dẫn trung gian, cho phép dịch vụ cập nhật đích và ghi nhận lượt quét.",
      primaryCta: { label: "Xem QR động", href: "/dynamic-qr-code" }, secondaryCta: { label: "Tạo QR", href: "/#tao-qr" }, publishedAt: "2026-09-25", updatedAt: "2026-11-12", readingTime: "5 phút đọc",
      sections: [
        { title: "So sánh nhanh", table: { headers: ["Tiêu chí", "QR tĩnh", "QR động"], rows: [["Dữ liệu trong hình", "Nội dung cuối", "Đường dẫn trung gian"], ["Sửa sau khi in", "Không", "Có, tùy quyền và trạng thái"], ["Theo dõi qua QR STUDIO", "Không", "Có"], ["Phụ thuộc dịch vụ", "Không để đọc dữ liệu", "Có để chuyển hướng"]] } },
        { title: "Nên chọn loại nào?", bullets: ["Chọn QR tĩnh cho Wi-Fi cố định hoặc dữ liệu không cần đổi.", "Chọn QR động cho URL, PDF, menu hoặc chiến dịch có thể cần cập nhật và đo lượt quét.", "Kiểm tra quota và kỳ analytics của gói trước khi phát hành số lượng lớn."] },
        { title: "Ví dụ với liên kết tài liệu", paragraphs: [["Nếu cần hiểu dữ liệu được mã hóa trước khi chọn loại, đọc ", {"label": "mã QR là gì", "href": "/blog/what-is-a-qr-code"}, ". Bài ", {"label": "QR có cần Internet không", "href": "/blog/do-qr-codes-need-internet"}, " giúp tách việc đọc hình mã khỏi việc mở nội dung trực tuyến."], "Một QR động có thể đổi từ link Drive cũ sang tài liệu mới mà giữ hình mã. Tuy nhiên, cả link mới lẫn link cũ vẫn do nơi lưu trữ quản lý quyền. Nếu bật mật khẩu cho đường dẫn QR, hãy thử riêng việc mở trực tiếp tài liệu nguồn; hai lớp quyền này cần được cấu hình theo mục đích chia sẻ."] },
        { title: "Phạm vi trong QR STUDIO", paragraphs: ["QR STUDIO cung cấp Wi-Fi dưới dạng QR tĩnh. Website, PDF, trang liên kết và các trang nội dung khác dùng luồng QR động. Điều kiện gói cụ thể thuộc sản phẩm, không phải thuộc tính chung của mọi QR tĩnh hoặc động."] },
      ],
      related: [{ label: "Mật khẩu cho QR tài liệu", href: "/guides/password-protected-qr-code" }, { label: "Wi-Fi QR cho khách", href: "/guides/wifi-qr-code" }, { label: "Đổi đích QR", href: "/guides/change-qr-code-destination" }, { label: "QR hết hạn", href: "/guides/qr-code-expiration" }],
      sources: [{ label: "DENSO Wave: QR Code basics", href: DENSO_CODE }],
    },
    en: {
      kind: "guide", task: "T23", eyebrow: "Choose a QR type", title: "What is the difference between static and dynamic QR codes?",
      description: "Compare static and dynamic QR codes by editability, service dependency, scan tracking and suitable use cases.",
      lead: "A static QR stores the final data in its image and cannot be edited after printing. A dynamic QR stores an intermediate link, allowing a service to update the destination and record scans.",
      primaryCta: { label: "Explore dynamic QR", href: "/dynamic-qr-code" }, secondaryCta: { label: "Create a QR", href: "/#tao-qr" }, publishedAt: "2026-09-25", updatedAt: "2026-11-12", readingTime: "5 min read",
      sections: [
        { title: "Quick comparison", table: { headers: ["Criterion", "Static QR", "Dynamic QR"], rows: [["Data in the image", "Final content", "Intermediate link"], ["Edit after printing", "No", "Yes, subject to access and status"], ["Tracking in QR STUDIO", "No", "Yes"], ["Service dependency", "None to read data", "Required for redirects"]] } },
        { title: "Which should you choose?", bullets: ["Use static QR for stable Wi-Fi details or data that will never change.", "Use dynamic QR for URLs, PDFs, menus or campaigns that may need updates and scan reporting.", "Check plan quotas and analytics periods before a large rollout."] },
        { title: "An example with document links", paragraphs: [["For the underlying data model, read ", {"label": "what a QR code is", "href": "/blog/what-is-a-qr-code"}, ". The guide to ", {"label": "whether QR codes need internet", "href": "/blog/do-qr-codes-need-internet"}, " separates reading the symbol from loading online content."], "A dynamic code can switch from an old Drive link to a new document without changing the image. The storage service still controls access to both resources. If you add a password to the QR link, also test a direct visit to the source document: those access settings are separate."] },
        { title: "How QR STUDIO applies this", paragraphs: ["QR STUDIO provides Wi-Fi as a static QR type. Website, PDF, link pages and other hosted content use the dynamic flow. Specific plan rules belong to the product and are not universal properties of all static or dynamic QR codes."] },
      ],
      related: [{ label: "Password-protected document QR", href: "/guides/password-protected-qr-code" }, { label: "Guest Wi-Fi QR", href: "/guides/wifi-qr-code" }, { label: "Change a QR destination", href: "/guides/change-qr-code-destination" }, { label: "QR code expiration", href: "/guides/qr-code-expiration" }],
      sources: [{ label: "DENSO Wave: QR Code basics", href: DENSO_CODE }],
    },
  },
  "/guides/change-qr-code-destination": {
    vi: {
      kind: "guide", task: "T24", eyebrow: "Hướng dẫn QR động", title: "Đổi đường dẫn QR sau khi in",
      description: "Các bước đổi URL đích của QR động trong QR STUDIO, giữ nguyên hình QR và kiểm tra đích mới trên mobile.",
      lead: "Chỉ QR động có đường dẫn trung gian mới đổi được URL sau khi in. Trong QR STUDIO, hãy sửa trường đích đến của QR URL hiện có thay vì tạo một mã mới.",
      primaryCta: { label: "Tạo QR có thể chỉnh sửa", href: "/dynamic-qr-code" }, secondaryCta: { label: "So sánh tĩnh và động", href: "/guides/static-vs-dynamic-qr-code" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "4 phút đọc",
      image: "/marketing/dynamic-qr-demo.png", imageAlt: "URL cũ và URL mới trên cùng mã QR demo trong QR STUDIO", imageCaption: "Bằng chứng từ dữ liệu demo local: cùng QR và slug, URL đích đã thay đổi.",
      sections: [
        { title: "Thực hiện", steps: ["Đăng nhập và mở workspace chứa mã.", "Mở trang chi tiết QR URL động và tìm phần Đích đến.", "Nhập URL HTTP/HTTPS mới, lưu và chờ xác nhận.", "Quét lại đúng hình QR cũ trên mobile và xác nhận host, đường dẫn và nội dung mới."] },
        { title: "Đổi link Drive, Form hoặc chi nhánh", paragraphs: ["Sao chép link mở tài liệu, link người trả lời của form hoặc link địa điểm mới vào chính mã Trang web hiện có. Giữ lại các tham số cần thiết, kiểm tra tên file, quyền điền form hoặc địa chỉ chi nhánh sau khi lưu. Việc sửa URL không tự đổi quyền trong Google Drive hoặc Forms."] },
        { title: "Nếu không sửa được", bullets: ["QR Wi-Fi là mã tĩnh nên cần tạo và in mã mới.", "QR hosted như PDF hoặc Menu dùng thao tác sửa nội dung tương ứng thay vì đổi URL tích hợp.", "Bạn cần quyền ghi QR trong workspace; URL không hợp lệ sẽ bị từ chối."] },
      ],
      related: [{ label: "QR cho Google Maps", href: "/guides/google-maps-location-qr-code" }, { label: "QR cho Google Form", href: "/guides/google-forms-qr-code" }, { label: "QR trên bao bì", href: "/guides/qr-code-product-packaging" }, { label: "QR động", href: "/dynamic-qr-code" }, { label: "QR hết hạn khi nào?", href: "/guides/qr-code-expiration" }],
      sources: [{ label: "DENSO Wave: QR Code structure", href: DENSO_CODE }],
    },
    en: {
      kind: "guide", task: "T24", eyebrow: "Dynamic QR guide", title: "Change a QR destination after printing",
      description: "Change a dynamic QR destination in QR STUDIO, keep the same QR image and verify the new target on mobile.",
      lead: "Only a dynamic QR with an intermediate link can change its URL after printing. In QR STUDIO, edit the destination of the existing URL QR instead of creating a new code.",
      primaryCta: { label: "Create an editable QR", href: "/dynamic-qr-code" }, secondaryCta: { label: "Compare static and dynamic", href: "/guides/static-vs-dynamic-qr-code" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "4 min read",
      image: "/marketing/dynamic-qr-demo.png", imageAlt: "Old and new URLs on the same demo QR code in QR STUDIO", imageCaption: "Evidence from local demo data: the QR and slug stay the same while the destination changes.",
      sections: [
        { title: "Steps", steps: ["Sign in and open the workspace that owns the code.", "Open the dynamic URL QR detail page and find Destination.", "Enter a new HTTP/HTTPS URL, save and wait for confirmation.", "Scan the original QR image on mobile and verify the new host, path and content."] },
        { title: "Switch to a new Drive file or form", paragraphs: ["Paste the new document sharing link or form respondent link into the existing Website QR. Preserve meaningful parameters and verify the file name and viewer or respondent access after saving. Changing the URL does not change permissions in Drive or Forms."] },
        { title: "When editing is unavailable", bullets: ["Wi-Fi QR is static and requires a new image.", "Hosted QR types such as PDF or Menu use their matching content editor instead of changing the integrated URL.", "You need QR write permission in the workspace; invalid URLs are rejected."] },
      ],
      related: [{ label: "Google Forms QR", href: "/guides/google-forms-qr-code" }, { label: "Packaging QR codes", href: "/guides/qr-code-product-packaging" }, { label: "Dynamic QR", href: "/dynamic-qr-code" }, { label: "QR code expiration", href: "/guides/qr-code-expiration" }],
      sources: [{ label: "DENSO Wave: QR Code structure", href: DENSO_CODE }],
    },
  },
  "/guides/update-pdf-qr-code": {
    vi: {
      kind: "guide", task: "T25", eyebrow: "Hướng dẫn QR PDF", title: "Cập nhật PDF nhưng giữ nguyên mã QR",
      description: "Thay tài liệu PDF trong QR STUDIO bằng file an toàn, giữ nguyên QR và kiểm tra tài liệu mới ở phiên chưa đăng nhập.",
      lead: "Mở mã PDF hiện có và dùng Thay PDF. QR STUDIO cập nhật nội dung trên cùng file ID, vì vậy slug và hình QR vẫn giữ nguyên.",
      primaryCta: { label: "Tạo QR cho PDF", href: "/pdf-qr-code" }, secondaryCta: { label: "Tải PDF mẫu", href: "/downloads/qr-stu-sample-document.pdf" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "4 phút đọc",
      image: "/marketing/pdf-replacement-demo.png", imageAlt: "Bằng chứng trước và sau khi thay PDF trong QR STUDIO", imageCaption: "Hai PDF mẫu QR STUDIO A/B; không chứa dữ liệu khách hàng.",
      sections: [
        { title: "Thay tài liệu", steps: ["Chuẩn bị PDF mới không quá 10 MB và không chứa dữ liệu nhạy cảm ngoài ý muốn.", "Mở trang chi tiết QR PDF, chọn Thay PDF và chọn file mới.", "Lưu; hệ thống giữ nguyên file ID rồi làm mới thumbnail nếu có.", "Mở link công khai trong cửa sổ riêng tư hoặc thiết bị khác và kiểm tra tên, nội dung, quyền truy cập."] },
        { title: "Nếu PDF đang nằm trên Google Drive", paragraphs: ["Bài này áp dụng cho PDF tải lên QR STUDIO. Nếu mã của bạn là Trang web trỏ tới Drive, hãy cập nhật tài liệu ở Drive hoặc sửa URL đích của mã đó. Kiểm tra quyền bằng người xem thực tế; không tìm nút Thay PDF trên một mã URL."] },
        { title: "Lỗi thường gặp", bullets: ["File vượt 10 MB sẽ bị từ chối.", "Người không có quyền ghi QR trong workspace không thể thay file.", "Nếu chỉ sửa bản PDF trên máy nhưng chưa tải lên, QR vẫn mở bản cũ.", "Bộ nhớ đệm trình duyệt có thể cần tải lại khi kiểm tra ngay sau khi thay."] },
      ],
      related: [{ label: "QR cho file và thư mục Drive", href: "/guides/google-drive-qr-code" }, { label: "Tạo menu cho quán", href: "/guides/qr-code-menu-setup" }, { label: "QR PDF", href: "/pdf-qr-code" }, { label: "QR động", href: "/dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: generating readable QR codes", href: DENSO_GENERATE }],
    },
    en: {
      kind: "guide", task: "T25", eyebrow: "PDF QR guide", title: "Update a PDF while keeping the same QR code",
      description: "Replace a PDF in QR STUDIO with a safe file, preserve the QR code and verify the new document in a signed-out session.",
      lead: "Open the existing PDF QR and use Replace PDF. QR STUDIO updates the content on the same file ID, preserving the slug and QR image.",
      primaryCta: { label: "Create a PDF QR", href: "/pdf-qr-code" }, secondaryCta: { label: "Download sample PDF", href: "/downloads/qr-stu-sample-document.pdf" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "4 min read",
      image: "/marketing/pdf-replacement-demo.png", imageAlt: "Evidence before and after replacing a PDF in QR STUDIO", imageCaption: "Two QR STUDIO sample PDFs, A and B, with no customer data.",
      sections: [
        { title: "Replace the document", steps: ["Prepare a new PDF no larger than 10 MB and check it for unintended sensitive data.", "Open the PDF QR detail page, choose Replace PDF and select the new file.", "Save; the system preserves the file ID and refreshes an existing thumbnail when possible.", "Open the public link in a private window or another device and verify its name, content and access."] },
        { title: "If the PDF is stored in Google Drive", paragraphs: ["This guide covers PDFs uploaded to QR STUDIO. For a Website code pointing to Drive, update the file in Drive or edit that QR destination. Test access as the intended viewer; a URL QR does not use the Replace PDF control."] },
        { title: "Common problems", bullets: ["Files over 10 MB are rejected.", "A user without QR write permission in the workspace cannot replace the file.", "Editing a local PDF without uploading it leaves the QR on the previous version.", "Your browser cache may need a reload when checking immediately after replacement."] },
      ],
      related: [{ label: "QR for Drive files and folders", href: "/guides/google-drive-qr-code" }, { label: "Set up a café menu", href: "/guides/qr-code-menu-setup" }, { label: "PDF QR", href: "/pdf-qr-code" }, { label: "Dynamic QR", href: "/dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: generating readable QR codes", href: DENSO_GENERATE }],
    },
  },
  "/guides/qr-code-expiration": {
    vi: {
      kind: "guide", task: "T26", eyebrow: "Trạng thái QR", title: "Mã QR hết hạn khi nào?",
      description: "Phân biệt hình QR, URL đích, ngày hết hạn, giới hạn lượt quét, trạng thái mã và giới hạn gói trong QR STUDIO.",
      lead: "Hình QR không có đồng hồ tự hết hạn. Khả năng mở nội dung phụ thuộc vào dữ liệu trong mã và, với QR động, trạng thái chuyển hướng, đích đến và các giới hạn được cấu hình.",
      primaryCta: { label: "Kiểm tra gói và giới hạn", href: "/pricing" }, secondaryCta: { label: "Xem QR động", href: "/dynamic-qr-code" }, publishedAt: "2026-09-25", updatedAt: "2026-11-12", readingTime: "5 phút đọc",
      sections: [
        { title: "Bốn tình huống khác nhau", table: { headers: ["Hiện tượng", "Điều cần kiểm tra"], rows: [["Camera không nhận hình", "Chất lượng, tương phản, quiet zone, kích thước"], ["Mở URL lỗi", "Website đích hoặc mạng"], ["QR STUDIO không chuyển hướng", "Trạng thái, ngày hết hạn, scan limit"], ["Không tạo thêm được mã", "Quota của gói; mã cũ không tự biến mất"]] } },
        { title: "Ngày hết hạn và giới hạn quét", paragraphs: [["Theo ", {"label": "nguyên lý hoạt động của mã QR", "href": "/blog/what-is-a-qr-code"}, ", hình mã chỉ chứa dữ liệu, không có đồng hồ tự hết hạn. Nếu chưa lưu hoặc tải được mã, kiểm tra ", {"label": "lỗi trong quy trình tạo QR", "href": "/blog/qr-code-creation-mistakes"}, " trước khi kết luận mã đã hết hạn."], "QR động có thể được cấu hình ngày hết hạn hoặc số lượt quét tối đa. Khi điều kiện đó đạt, cơ chế chuyển hướng có thể dùng fallback nếu đã thiết lập. Đây là cấu hình của từng mã, không phải ngày hết hạn vật lý của hình QR."] },
        { title: "Tài liệu bị khóa quyền khác với QR hết hạn", paragraphs: ["Nếu đường dẫn QR vẫn chuyển tới Drive nhưng Drive yêu cầu quyền, hãy kiểm tra quyền của tài liệu. Nếu Form dừng nhận câu trả lời, kiểm tra cài đặt nhận phản hồi trong Forms. Nếu gặp màn hình mật khẩu QR, thử thông tin truy cập do người quản lý cấp. Các trường hợp này cần xử lý ở đúng lớp thay vì tạo QR mới ngay."] },
        { title: "Khi gói thay đổi", paragraphs: ["Quota giới hạn việc tạo và sử dụng tính năng theo cấu hình hiện tại. Không suy diễn rằng mọi mã cũ bị xóa khi một quota thay đổi; hãy kiểm tra trạng thái mã, trang Billing và chính sách hiện hành của tài khoản."] },
      ],
      related: [{ label: "QR có mật khẩu", href: "/guides/password-protected-qr-code" }, { label: "Quyền truy cập Drive", href: "/guides/google-drive-qr-code" }, { label: "Đăng ký sự kiện bằng QR", href: "/guides/qr-code-event-registration" }, { label: "Pricing", href: "/pricing" }, { label: "QR tĩnh và QR động", href: "/guides/static-vs-dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: QR Code structure", href: DENSO_CODE }],
    },
    en: {
      kind: "guide", task: "T26", eyebrow: "QR status", title: "When does a QR code expire?",
      description: "Separate the QR image, destination URL, expiry date, scan limit, code status and plan limits in QR STUDIO.",
      lead: "A QR image has no built-in expiry clock. Whether content opens depends on the data in the code and, for a dynamic QR, its redirect status, destination and configured limits.",
      primaryCta: { label: "Check plans and limits", href: "/pricing" }, secondaryCta: { label: "Explore dynamic QR", href: "/dynamic-qr-code" }, publishedAt: "2026-09-25", updatedAt: "2026-11-12", readingTime: "5 min read",
      sections: [
        { title: "Four different situations", table: { headers: ["Symptom", "What to check"], rows: [["Camera cannot read the image", "Quality, contrast, quiet zone and size"], ["Destination fails to load", "The website or network"], ["QR STUDIO does not redirect", "Status, expiry date and scan limit"], ["You cannot create another code", "Plan quota; existing codes do not simply vanish"]] } },
        { title: "Expiry dates and scan limits", paragraphs: [["As explained in ", {"label": "how QR codes work", "href": "/blog/what-is-a-qr-code"}, ", the image encodes data rather than an expiry clock. If saving or downloading has not succeeded, check ", {"label": "creation workflow errors", "href": "/blog/qr-code-creation-mistakes"}, " before treating the code as expired."], "A dynamic QR can have an expiry date or maximum scan count. When a condition is reached, redirect logic may use a fallback if one is configured. This is a setting on the record, not a physical expiry date in the QR image."] },
        { title: "Access restrictions are different from expiry", paragraphs: ["If the QR reaches Drive but Drive asks for permission, check the document settings. If a form no longer accepts responses, check Forms. If a QR password screen appears, use the credentials provided by the code manager. Diagnose the relevant layer before replacing the QR."] },
        { title: "When a plan changes", paragraphs: ["Quotas control creation and feature access according to the current configuration. Do not assume every old code is deleted when a quota changes; check the code status, Billing page and current account policy."] },
      ],
      related: [{ label: "Password-protected QR", href: "/guides/password-protected-qr-code" }, { label: "Drive access permissions", href: "/guides/google-drive-qr-code" }, { label: "Event registration QR", href: "/guides/qr-code-event-registration" }, { label: "Pricing", href: "/pricing" }, { label: "Static and dynamic QR", href: "/guides/static-vs-dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: QR Code structure", href: DENSO_CODE }],
    },
  },
  "/guides/qr-code-scan-tracking": {
    vi: {
      kind: "guide", task: "T29", eyebrow: "Hướng dẫn Analytics", title: "Cách đọc báo cáo lượt quét QR",
      description: "Hiểu total scans, unique scans, xu hướng, thiết bị và vị trí trong QR STUDIO mà không đánh đồng scan với người hoặc doanh thu.",
      lead: "Bắt đầu bằng tổng lượt quét và xu hướng theo ngày, sau đó dùng unique scan và breakdown để đặt câu hỏi. Không dùng một metric đơn lẻ để kết luận số khách hoặc doanh thu.",
      primaryCta: { label: "Xem tính năng Analytics", href: "/qr-code-analytics" }, secondaryCta: { label: "Xem Pricing", href: "/pricing" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "6 phút đọc",
      image: "/marketing/analytics-dashboard-demo.png", imageAlt: "Báo cáo lượt quét QR STUDIO với dữ liệu test được ghi nhãn", imageCaption: "Dữ liệu tổng hợp trong môi trường test; không phải số liệu khách hàng.",
      sections: [
        { title: "Đọc theo thứ tự", steps: ["Chọn kỳ được gói hỗ trợ; Free dùng 7 ngày gần nhất.", "Xem tổng scan và biểu đồ để nhận ra ngày tăng hoặc giảm.", "So sánh unique scan để ước lượng mức lặp, không coi đó là số người tuyệt đối.", "Dùng thiết bị, hệ điều hành, vị trí và khung giờ để hình thành giả thuyết.", "Đối chiếu với analytics trang đích hoặc dữ liệu đơn hàng trước khi ra quyết định kinh doanh."] },
        { title: "Ví dụ quyết định", paragraphs: ["Nếu scan tăng vào buổi trưa nhưng trang đích không có thêm hành động, hãy kiểm tra tốc độ và nội dung trang đích trên mobile trước khi in thêm QR. Báo cáo QR chỉ chứng minh sự kiện quét mà hệ thống ghi nhận."] },
        { title: "Đối chiếu một khảo sát tại quầy", paragraphs: ["Đặt tên riêng cho QR ở từng vị trí, chọn cùng khoảng thời gian rồi đọc lượt quét từng mã. Trong Google Forms, đếm phản hồi đã gửi ở kỳ tương ứng và loại phản hồi demo khi báo cáo. Không chia phản hồi chung cho từng QR nếu biểu mẫu chưa có cách phân biệt nguồn; báo cáo quét không tự biết câu trả lời nào đến từ mã nào."] },
        { title: "Giới hạn đo lường", bullets: ["Một thiết bị có thể tạo nhiều scan; nhiều người có thể dùng chung thiết bị.", "Vị trí được suy ra gần đúng và có thể sai do mạng hoặc VPN.", "Bot đã nhận diện được lọc, nhưng không có bộ lọc nào bảo đảm hoàn hảo.", "Free chỉ truy cập kỳ 7 ngày; Pro/Premium mở mọi kỳ và breakdown nâng cao."] },
      ],
      related: [{ label: "QR khảo sát Google Forms", href: "/guides/google-forms-qr-code" }, { label: "QR Zalo OA tại quầy", href: "/guides/zalo-oa-qr-code" }, { label: "Gắn UTM cho chiến dịch", href: "/guides/qr-code-campaign-utm" }, { label: "QR Analytics", href: "/qr-code-analytics" }, { label: "Pricing", href: "/pricing" }],
      sources: [{ label: "DENSO Wave: QR Code basics", href: DENSO_CODE }],
    },
    en: {
      kind: "guide", task: "T29", eyebrow: "Analytics guide", title: "How to read a QR scan report",
      description: "Understand total scans, unique scans, trends, devices and locations in QR STUDIO without equating scans with people or revenue.",
      lead: "Start with total scans and the daily trend, then use unique scans and breakdowns to ask better questions. Do not use one metric alone to claim customer count or revenue.",
      primaryCta: { label: "Explore QR analytics", href: "/qr-code-analytics" }, secondaryCta: { label: "View pricing", href: "/pricing" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "6 min read",
      image: "/marketing/analytics-dashboard-demo.png", imageAlt: "QR STUDIO scan report with clearly labeled test data", imageCaption: "Aggregate data from a test environment, not customer analytics.",
      sections: [
        { title: "Read it in order", steps: ["Choose a period included in your plan; Free uses the latest 7 days.", "Review total scans and the chart for rises or drops.", "Compare unique scans to estimate repetition, not as an absolute person count.", "Use device, operating system, location and scan hour to form a hypothesis.", "Compare destination analytics or order records before making a business decision."] },
        { title: "Example decision", paragraphs: ["If scans rise at lunchtime but destination actions do not, check mobile performance and destination content before printing more codes. A QR report only proves scan events recorded by the system."] },
        { title: "Compare a counter survey", paragraphs: ["Name each placement code separately and compare scans over the same period. In Google Forms, count submitted responses for that period and exclude demo submissions from business reporting. Do not allocate shared-form responses to individual codes unless your form has a suitable source-identification method; scan reports cannot match each answer to its QR."] },
        { title: "Measurement limits", bullets: ["One device can create several scans, and several people can share a device.", "Location is approximate and can be distorted by networks or VPNs.", "Recognized bots are filtered, but no filter is perfect.", "Free accesses the 7-day period; Pro/Premium unlock every period and advanced breakdowns."] },
      ],
      related: [{ label: "Google Forms survey QR", href: "/guides/google-forms-qr-code" }, { label: "Add campaign UTMs", href: "/guides/qr-code-campaign-utm" }, { label: "QR analytics", href: "/qr-code-analytics" }, { label: "Pricing", href: "/pricing" }],
      sources: [{ label: "DENSO Wave: QR Code basics", href: DENSO_CODE }],
    },
  },
  "/guides/bulk-qr-code-csv": {
    vi: {
      kind: "guide", task: "T30", eyebrow: "Tạo QR hàng loạt", title: "Tạo nhiều mã QR từ file CSV",
      description: "Chuẩn bị CSV đúng định dạng QR STUDIO, nhập tối đa 200 URL mỗi lần, xử lý dòng lỗi và kiểm tra quota trước khi tạo.",
      lead: "Mỗi dòng CSV là `url` hoặc `tên,url`; file mẫu không có header. Trình nhập kiểm tra tối đa 200 dòng hợp lệ trong một lần và luồng bulk thuộc tính năng gói Pro/Premium.",
      primaryCta: { label: "Tải CSV mẫu", href: "/downloads/qr-stu-bulk-sample.csv" }, secondaryCta: { label: "Xem gói tạo hàng loạt", href: "/pricing" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "5 phút đọc",
      image: "/marketing/bulk-csv-demo.png", imageAlt: "Trình nhập QR hàng loạt của QR STUDIO với dòng hợp lệ và dòng lỗi", imageCaption: "Dữ liệu URL giả dùng để kiểm tra parser và phản hồi lỗi.",
      sections: [
        { title: "Định dạng", table: { headers: ["Dòng", "Ý nghĩa"], rows: [["https://example.com/a", "Dùng URL làm tên mặc định"], ["Chi nhánh A,https://example.com/a", "Tên và URL"], ["name,url", "Không dùng: header bị hiểu như dữ liệu"]] } },
        { title: "Nhập và kiểm tra", steps: ["Tải CSV mẫu và thay bằng URL HTTP/HTTPS của bạn, không thêm header.", "Mở Bulk Create trong workspace và chọn file.", "Sửa các dòng thiếu URL hoặc vượt 200 dòng.", "Kiểm tra quota QR còn lại của tài khoản rồi tạo.", "Tải kết quả để xem tên, URL, slug, QR URL và lỗi của từng dòng."] },
        { title: "Chuẩn bị danh sách bằng Google Sheets", paragraphs: ["Tạo hai cột tên và URL, mỗi hàng là một vị trí hoặc chi nhánh. Khi tải CSV, bỏ hàng tiêu đề và giữ tên không có dấu phẩy để phù hợp trình nhập hiện tại. Mỗi URL Drive hoặc địa điểm cần được thử độc lập trước khi nhập nhiều mã; file CSV hợp lệ chưa xác nhận đích đến có đúng quyền hay đúng chi nhánh."] },
        { title: "Lỗi thường gặp", bullets: ["Gói Free không mở tính năng bulk create.", "Số mã mới có thể vượt quota tài khoản dù file không quá 200 dòng.", "Dòng trống được bỏ qua; URL thiếu scheme được chuẩn hóa thành HTTPS khi hợp lệ.", "Dấu phẩy đầu tiên tách tên và URL, vì vậy tên chứa dấu phẩy không phù hợp với parser hiện tại."] },
      ],
      related: [{ label: "Kiểm tra địa điểm Maps", href: "/guides/google-maps-location-qr-code" }, { label: "Quy ước UTM cho nhiều vị trí", href: "/guides/qr-code-campaign-utm" }, { label: "Pricing", href: "/pricing" }, { label: "QR động", href: "/dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: generating QR codes", href: DENSO_GENERATE }],
    },
    en: {
      kind: "guide", task: "T30", eyebrow: "Bulk QR creation", title: "Create multiple QR codes from a CSV file",
      description: "Prepare a QR STUDIO CSV, import up to 200 URLs per batch, fix invalid rows and check plan quota before creation.",
      lead: "Each CSV line is either `url` or `name,url`; the sample has no header. The importer accepts up to 200 valid rows per batch, and bulk creation is a Pro/Premium feature.",
      primaryCta: { label: "Download sample CSV", href: "/downloads/qr-stu-bulk-sample.csv" }, secondaryCta: { label: "See bulk creation plans", href: "/pricing" }, publishedAt: "2026-09-25", updatedAt: "2026-11-10", readingTime: "5 min read",
      image: "/marketing/bulk-csv-demo.png", imageAlt: "QR STUDIO bulk importer showing valid and invalid rows", imageCaption: "Synthetic URLs used to verify parsing and error feedback.",
      sections: [
        { title: "Format", table: { headers: ["Line", "Meaning"], rows: [["https://example.com/a", "Use the URL as the default name"], ["Branch A,https://example.com/a", "Name and URL"], ["name,url", "Do not use: a header is treated as data"]] } },
        { title: "Import and verify", steps: ["Download the sample and replace its HTTP/HTTPS URLs without adding a header.", "Open Bulk Create in your workspace and select the file.", "Fix missing URLs or batches over 200 valid rows.", "Check the account's remaining QR quota, then create.", "Download results to review each row's name, URL, slug, QR URL and error."] },
        { title: "Prepare a list in Google Sheets", paragraphs: ["Use name and URL columns with one placement per row. Remove the header when exporting CSV and keep commas out of names for the current importer. Test each Drive link independently before bulk creation: a valid CSV does not prove that the destination permissions are correct."] },
        { title: "Common errors", bullets: ["Free does not unlock bulk creation.", "New codes can exceed account quota even when the file has no more than 200 rows.", "Blank lines are ignored; a URL without a scheme is normalized to HTTPS when valid.", "The first comma separates name and URL, so a name containing a comma does not fit the current parser."] },
      ],
      related: [{ label: "Check Drive sharing links", href: "/guides/google-drive-qr-code" }, { label: "UTM conventions for placements", href: "/guides/qr-code-campaign-utm" }, { label: "Pricing", href: "/pricing" }, { label: "Dynamic QR", href: "/dynamic-qr-code" }],
      sources: [{ label: "DENSO Wave: generating QR codes", href: DENSO_GENERATE }],
    },
  },
  ...VI_QR_LANDINGS,
  ...QR_STUDIO_GUIDES,
  ...BUSINESS_QR_GUIDES,
  ...CHANNEL_DOCUMENT_GUIDES,
  ...QR_PRINT_GUIDES,
  ...QR_BLOG_CONTENT,
};

export const PUBLISHED_MARKETING_PATHS = Object.keys(MARKETING_CONTENT);

export function getMarketingContent(pathname: string, locale: ContentLocale): MarketingPageContent | null {
  const page = MARKETING_CONTENT[pathname]?.[locale];
  if (page?.kind !== "pricing" || process.env.PRO_TRIAL_ENABLED !== "true") return page ?? null;
  const vi = locale === "vi";
  const trial = vi
    ? "Tài khoản Free mới và hiện có được dùng thử Pro một lần. Sau khi xác minh email, bấm Dùng thử Pro trên bảng điều khiển để bắt đầu 14 ngày miễn phí. Không cần thẻ và không tự động gia hạn. Khi trở về Free, các mã đang hoạt động vẫn quét được. Bạn chỉ tạo thêm khi có dưới 3 mã chưa lưu trữ."
    : "New and existing Free accounts can try Pro once. Verify your email, then start your 14-day free trial on the dashboard. No card or automatic renewal. Active codes keep working when you return to Free. Create more when you have fewer than 3 unarchived codes.";
  return {
    ...page,
    trialCta: vi ? "Dùng thử Pro 14 ngày" : "Try Pro for 14 days",
    faq: page.faq.map(item => item.question === trialQuestion[locale]
      ? { ...item, answer: trial } : item),
  };
}

export function localizeMarketingHref(locale: ContentLocale, href: string): string {
  if (/^(?:https?:|mailto:|\/downloads\/)/.test(href)) return href;
  const [pathname = "/", hash = ""] = href.split("#", 2);
  const localized = locale === "en" && pathname !== "/" ? `/en${pathname}` : locale === "en" ? "/en" : pathname;
  return hash ? `${localized}#${hash}` : localized;
}
