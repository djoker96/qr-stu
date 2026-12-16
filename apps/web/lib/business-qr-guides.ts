import type { GuidePageContent } from "./marketing-content";

const DATE = "2026-11-10";
const DRIVE_HELP = "https://support.google.com/drive/answer/2494822";
const FORMS_HELP = "https://support.google.com/docs/answer/2839588";
const REVIEW_HELP = "https://support.google.com/business/answer/16816815";
const MAPS_HELP = "https://support.google.com/maps/answer/144361";
const ZALO_HELP = "https://oa.zalo.me/home/resources/library/5-cong-cu-giup-tang-nguoi-quan-tam-cho-zalo-oa_4732330345424569014";

export const BUSINESS_QR_GUIDES: Readonly<Record<string, Readonly<{ vi: GuidePageContent; en?: GuidePageContent }>>> = {
  "/guides/google-drive-qr-code": {
    vi: {
      kind: "guide",
      task: "VN01",
      publishedAt: DATE,
      updatedAt: "2026-11-11",
      readingTime: "6 phút đọc",
      title: "Cách tạo mã QR cho file hoặc thư mục Google Drive",
      seoTitle: "Tạo mã QR cho Google Drive | QR STUDIO",
      description: "Tạo QR cho file hoặc thư mục Google Drive, chọn quyền xem phù hợp và xử lý lỗi yêu cầu quyền truy cập khi khách quét mã.",
      eyebrow: "Chia sẻ tài liệu",
      lead: "Sao chép liên kết chia sẻ của file hoặc thư mục Google Drive, dán vào mục Trang web trong QR STUDIO rồi lưu mã. Người quét nhận quyền truy cập theo cài đặt của Drive. Hãy thử bằng tài khoản người xem hoặc cửa sổ riêng tư trước khi đưa mã cho khách.",
      primaryCta: { label: "Tạo QR cho link Drive", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem cách tải PDF lên QR STUDIO", href: "/pdf-qr-code" },
      image: "/marketing/guides/google-drive-qr-code-vi.png",
      imageAlt: "Biểu mẫu QR Trang web trong QR STUDIO với đường dẫn thư mục Google Drive demo",
      imageCaption: "Ảnh thao tác thật trong môi trường local. DEMO_FOLDER là dữ liệu minh họa, hãy thay bằng liên kết Drive của bạn.",
      sections: [
        {
          title: "Một file hay một thư mục cho nhiều tài liệu?",
          paragraphs: [
            "Dùng link của một file khi khách cần mở đúng một bảng giá, tài liệu giới thiệu hoặc hướng dẫn. Dùng link thư mục khi khách cần chọn trong nhiều tài liệu, chẳng hạn catalogue, bảng thông số và hướng dẫn bảo quản. Đặt tên file rõ để người đọc chọn được nội dung trên màn hình nhỏ.",
            "Với bộ tài liệu cho khách hàng, nên tạo một thư mục riêng và kiểm tra từng mục bên trong. Người quản lý cần cân nhắc quyền xem của tài liệu mới khi bổ sung vào thư mục. Một file đã được chia sẻ trước đó có thể có quyền truy cập riêng.",
          ],
        },
        {
          title: "Chọn quyền Drive theo đúng người cần đọc",
          steps: [
            "Mở file hoặc thư mục thuộc quyền quản lý của bạn và xem cài đặt chia sẻ.",
            "Với tài liệu công khai cho khách, chọn quyền cho phép người có liên kết xem nếu chính sách tài khoản cho phép. Với tài liệu nội bộ, cấp quyền cho đúng người hoặc nhóm cần đọc.",
            "Chọn vai trò người xem nếu người nhận chỉ cần đọc. Kiểm tra các tài liệu trong thư mục và gỡ nội dung không dành cho đối tượng đó.",
            "Sao chép liên kết chia sẻ. Dùng liên kết mở file hoặc thư mục, tránh lấy URL của màn hình quản trị quyền.",
          ],
          paragraphs: ["Google Workspace có thể giới hạn chia sẻ ra ngoài tổ chức. Khi tùy chọn bạn cần bị khóa, hãy làm việc với quản trị viên hoặc chọn cách phân phối tài liệu đã được tổ chức chấp thuận."],
        },
        {
          title: "Tạo QR từ liên kết trong QR STUDIO",
          steps: [
            "Bắt đầu tại công cụ tạo QR trên trang chủ hoặc mở bước tạo mã trong workspace.",
            "Chọn Trang web và dán liên kết Drive vào trường URL.",
            "Đặt tên dễ nhận biết, chẳng hạn Tài liệu sản phẩm demo - quầy tư vấn. Chọn màu và giữ độ tương phản rõ.",
            "Đăng ký hoặc đăng nhập để lưu mã vào workspace, sau đó tải định dạng thuộc gói hiện tại.",
            "Đặt lời mời cạnh mã, chẳng hạn Quét để xem bộ tài liệu sản phẩm. Quét bản đã tải và kiểm tra tên tài liệu thực tế.",
          ],
          paragraphs: ["QR Trang web thuộc các loại nội dung được hỗ trợ trên Free trong hạn mức hiện hành. Nếu cần thống kê từng vị trí đặt mã, tạo một QR riêng cho từng vị trí cùng dẫn về link Drive đó."],
        },
        {
          title: "Vì sao khách quét mã vẫn phải xin quyền?",
          paragraphs: [
            "QR mở liên kết bạn đã lưu. Drive tiếp tục kiểm tra quyền của tài khoản đang xem. Việc mã hiển thị đẹp hoặc quét thành công chưa xác nhận khách đọc được tài liệu.",
            "Nếu gặp màn hình yêu cầu truy cập, đối chiếu tài khoản khách đang dùng với danh sách được cấp quyền. Với tài liệu công khai, thử link trong cửa sổ riêng tư. Với tài liệu giới hạn, đăng nhập bằng một tài khoản người xem đã được cấp quyền. Tránh dùng kết quả từ tài khoản chủ sở hữu làm kết quả thử duy nhất.",
          ],
          table: {
            headers: ["Tình huống thử", "Kết quả cần kiểm tra"],
            rows: [
              ["Người xem có quyền", "Mở đúng file hoặc danh sách tài liệu cần đọc"],
              ["Người xem chưa có quyền với tài liệu giới hạn", "Drive yêu cầu đăng nhập hoặc xin quyền phù hợp"],
              ["Khách chưa đăng nhập với tài liệu công khai", "Mở được nội dung đã chủ động chia sẻ công khai"],
            ],
          },
        },
        {
          title: "Cập nhật tài liệu sau khi mã đã phát hành",
          paragraphs: [
            "Khi thêm tài liệu vào thư mục, quét lại để kiểm tra thứ tự và quyền xem của mục mới. Nếu chuyển sang một thư mục khác, sửa đích đến của QR Trang web động hiện có rồi thử lại cùng mã đã in.",
            "Nếu nhu cầu là phát hành một PDF do QR STUDIO lưu trữ, chọn QR PDF và dùng chức năng thay file. Cách này phù hợp khi bạn muốn quản lý tài liệu trong cùng workspace. Hai lựa chọn dùng các nơi lưu trữ và quyền truy cập khác nhau, nên hãy chọn một nơi làm nguồn tài liệu chính.",
          ],
        },
        {
          title: "Những lỗi cần kiểm tra trước khi gửi cho khách",
          bullets: [
            "Link mở được với chủ sở hữu nhưng chưa được thử bằng tài khoản người xem.",
            "Thư mục công khai có lẫn tài liệu chưa sẵn sàng chia sẻ.",
            "File hoặc thư mục bị chuyển vào thùng rác sau khi mã đã được in.",
            "Tên tài liệu khó phân biệt hoặc file quá lớn để người dùng mobile tải thuận tiện.",
            "Dùng số lượt quét để báo cáo số lượt tải. Báo cáo QR ghi nhận truy cập qua mã, còn lượt mở hoặc tải tài liệu cần kiểm tra tại nơi lưu trữ nếu có dữ liệu phù hợp.",
          ],
        },
      ],
      related: [
        { label: "QR cho Word, Excel và PowerPoint", href: "/guides/office-document-qr-code" },
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "Tạo QR đầu tiên", href: "/guides/qr-studio-getting-started" },
        { label: "Cập nhật PDF giữ QR", href: "/guides/update-pdf-qr-code" },
        { label: "Đổi đích sau khi in", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [{ label: "Google Drive: chia sẻ và quản lý quyền truy cập", href: `${DRIVE_HELP}?hl=vi` }],
    },
    en: {
      kind: "guide",
      task: "VN01",
      publishedAt: DATE,
      updatedAt: DATE,
      readingTime: "5 min read",
      title: "How to create a QR code for a Google Drive file or folder",
      seoTitle: "Create a Google Drive QR code | QR STUDIO",
      description: "Create a QR code for a Google Drive file or folder, choose viewer access and troubleshoot permission requests when customers scan.",
      eyebrow: "Document sharing",
      lead: "Copy the sharing link for your Google Drive file or folder, paste it into Website in QR STUDIO and save the code. Drive still applies the destination's access settings. Test as a viewer or in a private browser before sharing the code with customers.",
      primaryCta: { label: "Create a QR for a Drive link", href: "/#tao-qr" },
      secondaryCta: { label: "Explore hosted PDF codes", href: "/pdf-qr-code" },
      image: "/marketing/guides/google-drive-qr-code-en.png",
      imageAlt: "QR STUDIO Website form containing a demo Google Drive folder URL",
      imageCaption: "Actual product screen in a local environment. DEMO_FOLDER is a placeholder to replace with your own Drive sharing link.",
      sections: [
        {
          title: "Choose a single file or a folder",
          paragraphs: [
            "Use a file link for one document, such as a price list or care guide. Use a folder when customers need to choose between several resources. A clearly named catalogue, specification sheet and care guide are easier to browse on a phone than several files with similar names.",
            "Prepare a folder specifically for the intended audience. Review its contents and access settings when adding new documents. A previously shared file can have its own permissions, so test the individual resources as well as the folder.",
          ],
        },
        {
          title: "Set access for the people who need the documents",
          steps: [
            "Open the sharing settings for a file or folder you manage.",
            "For public customer material, allow people with the link to view it if your account policy permits. For restricted material, grant access to the intended people or group.",
            "Give recipients viewer access when they only need to read. Review the files inside a shared folder before distributing its link.",
            "Copy the sharing link that opens the resource, rather than the URL of a permission-management screen.",
          ],
          paragraphs: ["A Google Workspace administrator may restrict external sharing. If the required option is unavailable, use a distribution method approved for your organization."],
        },
        {
          title: "Create the Website QR in QR STUDIO",
          steps: [
            "Start with the homepage creator or create a new code in your workspace.",
            "Choose Website and paste your Drive sharing link into URL.",
            "Name the code for its use, such as Demo product documents - consultation desk. Choose a design with clear contrast.",
            "Register or sign in to save it, then download a format available on your plan.",
            "Add a specific invitation beside it, such as Scan for product documents. Scan the downloaded image and check the destination's actual name and content.",
          ],
          paragraphs: ["Website is supported on Free within its limits. To compare placements, create a separate code for each placement and point each one to the same Drive resource."],
        },
        {
          title: "Why does scanning still ask for permission?",
          paragraphs: [
            "The QR opens a URL. Drive then checks the viewer's access. A code that scans correctly can still lead a customer to a sign-in or access-request screen.",
            "For public material, open the link in a private browser. For restricted material, test with an account that has viewer access and another that has not been granted access. The owner's successful visit alone does not test the customer's experience.",
          ],
          table: {
            headers: ["Test", "Expected check"],
            rows: [
              ["Authorized viewer", "The intended file or folder contents open"],
              ["Unauthorized viewer of restricted material", "Drive applies its sign-in or permission request"],
              ["Signed-out visitor to public material", "The material intentionally shared publicly opens"],
            ],
          },
        },
        {
          title: "Update documents after distributing the code",
          paragraphs: [
            "After adding a file to a folder, check its name, placement and permissions through the same QR. If you move to a different folder, edit the existing dynamic Website QR's destination and test the original downloaded image again.",
            "For a single PDF managed inside QR STUDIO, choose PDF and use the file-replacement workflow. Keep a clear source of truth for your document, since a Drive link and a QR STUDIO-hosted PDF have different storage and access settings.",
          ],
        },
        {
          title: "Check these common mistakes",
          bullets: [
            "Testing only while signed in as the owner.",
            "Including material intended for a different audience in a shared folder.",
            "Deleting or trashing the destination after printing the QR.",
            "Using unclear filenames or files that are inconvenient to open on mobile.",
            "Reporting scans as document downloads. QR reports record activity through the code; document views and downloads require suitable evidence from the destination service.",
          ],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "Create your first code", href: "/guides/qr-studio-getting-started" },
        { label: "Replace a PDF and keep the QR", href: "/guides/update-pdf-qr-code" },
        { label: "Change a destination after printing", href: "/guides/change-qr-code-destination" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [{ label: "Google Drive: sharing and access settings", href: `${DRIVE_HELP}?hl=en` }],
    },
  },
  "/guides/google-forms-qr-code": {
    vi: {
      kind: "guide",
      task: "VN02",
      publishedAt: DATE,
      updatedAt: "2026-11-12",
      readingTime: "6 phút đọc",
      title: "Cách tạo mã QR cho Google Form khảo sát khách hàng",
      seoTitle: "Tạo mã QR cho Google Form khảo sát | QR STUDIO",
      description: "Tạo QR Google Form bằng link dành cho người trả lời, kiểm tra quyền điền, gửi phản hồi thử và tách lượt quét khỏi kết quả khảo sát.",
      eyebrow: "Khảo sát tại cửa hàng",
      lead: "Xuất bản Google Form, sao chép liên kết dành cho người trả lời rồi tạo QR Trang web trong QR STUDIO. Trước khi đặt mã tại quầy, hãy thử điền và gửi một phản hồi demo trên điện thoại. Google Forms tiếp nhận câu trả lời, còn QR STUDIO giúp quản lý mã và xem hoạt động quét.",
      primaryCta: { label: "Tạo QR cho Google Form", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem tính năng thống kê", href: "/qr-code-analytics" },
      image: "/marketing/guides/google-forms-qr-code-vi.png",
      imageAlt: "Biểu mẫu QR Trang web trong QR STUDIO với URL người trả lời Google Forms demo",
      imageCaption: "Ảnh tạo QR trên local với mã biểu mẫu DEMO_FORM. Thay URL minh họa bằng link người trả lời của form bạn đã xuất bản.",
      sections: [
        {
          title: "Chuẩn bị một khảo sát khách có thể hoàn thành",
          paragraphs: [["Khảo sát và đăng ký qua biểu mẫu nằm trong ", {"label": "các ứng dụng QR cho doanh nghiệp", "href": "/blog/qr-code-business-marketing-uses"}, ". Nếu cần gửi thêm tài liệu tham khảo trước câu hỏi, chuẩn bị một đích riêng theo ", {"label": "hướng dẫn QR cho PDF và tài liệu", "href": "/blog/create-pdf-qr-code"}, ", rồi thử cả quyền xem tài liệu lẫn quyền gửi phản hồi."],
            "Một khảo sát tại quầy nên có mục đích rõ, chẳng hạn góp ý về lần mua hàng vừa diễn ra. Ví dụ demo có hai câu chọn mức hài lòng và một câu góp ý không bắt buộc. Tên khảo sát và lời mời cạnh QR cần cho khách biết họ sắp trả lời về việc gì.",
            "Chỉ hỏi thông tin cần cho khảo sát. Kiểm tra cài đặt thu email, yêu cầu đăng nhập và giới hạn câu trả lời để chúng phù hợp với người được mời. Các tài khoản Workspace có thể áp dụng chính sách riêng cho người trả lời bên ngoài tổ chức.",
          ],
        },
        {
          title: "Lấy link người trả lời thay cho link chỉnh sửa",
          steps: [
            "Mở form thuộc quyền quản lý của bạn và kiểm tra tiêu đề, câu hỏi bắt buộc và lời xác nhận sau khi gửi.",
            "Xuất bản biểu mẫu và đặt quyền truy cập cho đúng nhóm khách hàng.",
            "Sao chép đường liên kết dành cho người trả lời từ chức năng chia sẻ hoặc xuất bản của Forms.",
            "Mở liên kết đó trong một ngữ cảnh giống khách thật. Với khảo sát công khai, thử bằng cửa sổ riêng tư. Với khảo sát giới hạn, thử bằng tài khoản người trả lời được cấp quyền.",
          ],
          paragraphs: ["Link quản trị thường đưa chủ sở hữu tới màn hình chỉnh sửa. Nếu dùng nhầm link này, trải nghiệm của chủ form có thể khác hoàn toàn trải nghiệm của khách. Khi giới hạn mỗi người một câu trả lời được bật, Google yêu cầu người trả lời đăng nhập."],
        },
        {
          title: "Tạo và lưu QR Google Form",
          steps: [
            "Trong QR STUDIO, chọn Trang web và dán link người trả lời vào URL.",
            "Đặt tên theo vị trí, chẳng hạn Khảo sát demo - quầy thanh toán.",
            "Nếu có nhiều vị trí, tạo các QR riêng cùng dẫn về form để so sánh hoạt động quét trong báo cáo.",
            "Chọn thiết kế dễ đọc, đăng ký hoặc đăng nhập để lưu, rồi tải định dạng theo gói.",
            "Đặt lời mời cụ thể cạnh mã, chẳng hạn Góp ý về trải nghiệm hôm nay. Quét bản tải về để thử toàn bộ quy trình.",
          ],
          paragraphs: ["QR Trang web có trên Free trong hạn mức. Với form nằm ngoài website của bạn, không mặc định rằng tham số UTM sẽ xuất hiện trong từng câu trả lời. Nếu cần nhận diện nguồn của phản hồi, hãy xác minh cách form đang thu trường nguồn và thử kết quả thực tế."],
        },
        {
          title: "Thử gửi và xác nhận một phản hồi demo",
          steps: [
            "Dùng điện thoại mở QR đã lưu, kiểm tra đúng form và quyền trả lời.",
            "Điền dữ liệu thử được ghi rõ là demo, thử cả câu bắt buộc còn trống và trường hợp hợp lệ.",
            "Gửi biểu mẫu rồi kiểm tra thông báo xác nhận.",
            "Trong Forms, xác nhận phản hồi tương ứng xuất hiện ở nơi quản lý câu trả lời. Nếu dùng bảng tính liên kết, kiểm tra dữ liệu tại đó nữa.",
            "Loại phản hồi demo khỏi kết quả báo cáo và thử lại sau các lần sửa câu hỏi hoặc quyền truy cập.",
          ],
        },
        {
          title: "QR mở được nhưng khách không điền hoặc gửi được",
          bullets: [
            "Kiểm tra form đã xuất bản và đang nhận câu trả lời.",
            "Đối chiếu yêu cầu đăng nhập, quyền người trả lời và các giới hạn của tài khoản tổ chức.",
            "Xem lỗi tại câu hỏi bắt buộc hoặc quy tắc kiểm tra dữ liệu.",
            "Kiểm tra link đích của QR hiện tại sau khi bạn tạo một bản sao form mới.",
            "Khi kết thúc khảo sát, để một thông báo phù hợp ở form hoặc đổi đích QR động sang trang giải thích.",
          ],
        },
        {
          title: "Đọc riêng lượt quét và câu trả lời",
          table: {
            headers: ["Chỉ số", "Nơi đối chiếu", "Cách dùng"],
            rows: [
              ["Lượt quét theo mã", "QR STUDIO", "So sánh các vị trí đặt QR"],
              ["Phản hồi đã gửi", "Google Forms hoặc bảng tính được liên kết", "Phân tích nội dung khảo sát"],
              ["Phản hồi đến từ từng vị trí", "Trường nguồn được thiết kế và thử trong form", "Chỉ báo cáo khi nguồn được thu đúng"],
            ],
          },
          paragraphs: ["Một người có thể quét rồi bỏ qua, hoặc quét lại trước khi gửi. Dùng cùng kỳ đo và giải thích rõ cách thu dữ liệu khi báo cáo. Với form đăng ký tham dự, xem bài riêng về sự kiện để kiểm tra thêm xác nhận đăng ký và hành trình sau khi sự kiện kết thúc."],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR đăng ký sự kiện", href: "/guides/qr-code-event-registration" },
        { label: "Đọc báo cáo lượt quét", href: "/guides/qr-code-scan-tracking" },
        { label: "Đổi đích QR", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [{ label: "Google Forms: xuất bản và chia sẻ với người trả lời", href: `${FORMS_HELP}?hl=vi` }],
    },
    en: {
      kind: "guide",
      task: "VN02",
      publishedAt: DATE,
      updatedAt: "2026-11-12",
      readingTime: "5 min read",
      title: "How to create a QR code for a Google Forms survey",
      seoTitle: "Create a Google Forms survey QR | QR STUDIO",
      description: "Turn a Google Forms respondent link into a QR code, check access, submit a test response and distinguish survey results from QR scans.",
      eyebrow: "Customer surveys",
      lead: "Publish your Google Form, copy its respondent link and create a Website QR in QR STUDIO. Test a clearly labeled response on a phone before placing the code at your counter. Forms collects the responses, while QR STUDIO manages the code and reports scan activity.",
      primaryCta: { label: "Create a QR for Google Forms", href: "/#tao-qr" },
      secondaryCta: { label: "Explore scan analytics", href: "/qr-code-analytics" },
      image: "/marketing/guides/google-forms-qr-code-en.png",
      imageAlt: "QR STUDIO Website form with a demo Google Forms respondent URL",
      imageCaption: "Local product screenshot using DEMO_FORM as a placeholder. Replace it with the respondent link for your published form.",
      sections: [
        {
          title: "Prepare a survey customers can complete",
          paragraphs: [["Surveys and form registration are among the ", {"label": "business uses for QR codes", "href": "/blog/qr-code-business-marketing-uses"}, ". If respondents also need a reference document, prepare a separate destination using the ", {"label": "PDF and document QR guide", "href": "/blog/create-pdf-qr-code"}, ", then test document access as well as form submission permissions."],
            "Give the survey one clear purpose, such as feedback on today's purchase. A simple demo can use two rating questions and one optional comment. Tell visitors what the survey covers in both its title and the invitation beside the code.",
            "Review email collection, sign-in requirements and response limits for the audience you intend to reach. Workspace accounts may apply additional rules for respondents outside the organization.",
          ],
        },
        {
          title: "Copy the respondent link",
          steps: [
            "Open a form you manage and review its title, required questions and confirmation message.",
            "Publish the form and choose access settings for your intended respondents.",
            "Copy its respondent link through the publishing or sharing controls.",
            "Test public surveys in a private browser. For restricted surveys, use an authorized respondent account.",
          ],
          paragraphs: ["An editing URL can work for the owner while giving customers a different screen. Google requires sign-in when the one-response-per-person setting is enabled, so check that setting when a survey unexpectedly asks customers to sign in."],
        },
        {
          title: "Create and save the survey QR",
          steps: [
            "Choose Website in QR STUDIO and paste the respondent link into URL.",
            "Name the code for its placement, such as Demo survey - checkout counter.",
            "For multiple placements, create separate codes pointing to the form so you can compare their scans.",
            "Choose a readable design, register or sign in to save it, then download a format supported by your plan.",
            "Add a specific invitation and test the downloaded image through the full response journey.",
          ],
          paragraphs: ["Website QR codes are supported on Free within its limits. Adding UTM parameters to an external form does not establish that each response will contain those parameters. If response-level source attribution matters, configure and verify a suitable source field in the form."],
        },
        {
          title: "Submit and verify a demo response",
          steps: [
            "Open the saved QR on a phone and check the form's identity and access requirements.",
            "Use clearly labeled test data. Try an incomplete required field, then a valid submission.",
            "Check the confirmation message after sending.",
            "Verify the corresponding response in Forms and, if configured, the linked spreadsheet.",
            "Exclude the demo response from reporting. Repeat the check after changing questions or access settings.",
          ],
        },
        {
          title: "Troubleshoot a form that opens but cannot be submitted",
          bullets: [
            "Check that the form is published and accepting responses.",
            "Review respondent permissions, sign-in requirements and organization restrictions.",
            "Check required fields and input-validation messages.",
            "Verify the QR destination if you copied the form to create a new version.",
            "When the survey closes, show a suitable message or update the dynamic QR to an explanatory page.",
          ],
        },
        {
          title: "Report scans and responses separately",
          table: {
            headers: ["Metric", "Evidence source", "Use"],
            rows: [
              ["Scans by code", "QR STUDIO", "Compare placements"],
              ["Submitted responses", "Google Forms or its linked spreadsheet", "Analyze survey answers"],
              ["Responses by placement", "A configured and verified source field", "Attribute responses only when the field works"],
            ],
          },
          paragraphs: ["Visitors can scan without responding or scan several times before submitting. Use matching reporting periods and explain how each metric was collected. For attendee registrations, use the event-registration guide to check confirmation and post-event destinations as well."],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "Event registration QR", href: "/guides/qr-code-event-registration" },
        { label: "Read a scan report", href: "/guides/qr-code-scan-tracking" },
        { label: "Change a QR destination", href: "/guides/change-qr-code-destination" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [{ label: "Google Forms: publish and share with respondents", href: `${FORMS_HELP}?hl=en` }],
    },
  },
  "/guides/google-review-qr-code": {
    vi: {
      kind: "guide",
      task: "VN03",
      publishedAt: DATE,
      updatedAt: DATE,
      readingTime: "5 phút đọc",
      title: "Cách tạo mã QR đánh giá Google cho cửa hàng",
      seoTitle: "Tạo mã QR đánh giá Google cho cửa hàng | QR STUDIO",
      description: "Lấy link hoặc QR đánh giá từ Google Business Profile, đặt mã tại cửa hàng và dùng QR động riêng khi cần theo dõi từng vị trí.",
      eyebrow: "Lời mời đánh giá",
      lead: "Google Business Profile có thể cung cấp đường liên kết và mã QR mời khách viết đánh giá. Lấy link từ đúng hồ sơ doanh nghiệp của bạn. Khi cần thiết kế hoặc thống kê theo từng vị trí, dùng link đó làm đích cho QR Trang web trong QR STUDIO rồi kiểm tra lại doanh nghiệp trước khi phát hành.",
      primaryCta: { label: "Tạo QR cho link đánh giá", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Tìm hiểu thống kê lượt quét", href: "/qr-code-analytics" },
      image: "/marketing/guides/google-review-qr-code-vi.png",
      imageAlt: "QR STUDIO với đường dẫn đánh giá Google demo trong trường URL",
      imageCaption: "Ảnh thao tác local với mã địa điểm DEMO_PLACE_ID. Đây là dữ liệu demo để minh họa bước tạo QR.",
      sections: [
        {
          title: "Lấy link và QR gốc từ Google Business Profile",
          steps: [
            "Trên trình duyệt máy tính, mở Hồ sơ doanh nghiệp thuộc quyền quản lý của bạn.",
            "Vào phần đọc bài đánh giá và chọn chức năng tăng số lượng bài đánh giá.",
            "Sao chép link đánh giá hoặc tải QR Google cung cấp bằng chức năng lưu hình ảnh.",
            "Mở link và đối chiếu tên, địa chỉ cùng chi nhánh đang được mời đánh giá.",
          ],
          paragraphs: ["Theo hướng dẫn hiện tại của Google, việc tạo mã QR đánh giá trong hồ sơ được thực hiện trên trình duyệt máy tính. Nếu chỉ cần dẫn khách tới hồ sơ đó, mã do Google cấp sẵn đáp ứng được nhu cầu. Lưu lại nguồn của link để người phụ trách sau này biết cách kiểm tra."],
        },
        {
          title: "Khi cần QR riêng cho quầy và tờ rơi",
          paragraphs: [
            "Dùng QR riêng khi bạn muốn đặt tên mã theo vị trí, tùy chỉnh thiết kế hoặc so sánh hoạt động quét trong QR STUDIO. Ví dụ, QR ở quầy thanh toán và QR trên phiếu chăm sóc cùng dẫn về một link đánh giá nhưng có tên và báo cáo riêng.",
            "Một hình QR được dùng ở cả hai vị trí sẽ gom hoạt động về cùng mã. Để tách số liệu theo vị trí, tạo hai mã độc lập. Nếu đổi hồ sơ hoặc thay chi nhánh, người có quyền có thể cập nhật đích của QR động đang dùng và kiểm tra lại bản đã in.",
          ],
        },
        {
          title: "Tạo QR đánh giá trong QR STUDIO",
          steps: [
            "Chọn Trang web và dán link đánh giá đã lấy từ Google vào URL.",
            "Đặt tên gồm chi nhánh và vị trí, chẳng hạn Cửa hàng demo - quầy thu ngân.",
            "Giữ màu tương phản và khoảng trống quanh hình mã. Đăng ký hoặc đăng nhập để lưu, rồi tải định dạng thuộc gói.",
            "Thêm lời mời trung lập bên cạnh mã, chẳng hạn Chia sẻ trải nghiệm của bạn trên Google.",
            "Quét hình đã tải, kiểm tra đúng doanh nghiệp và xem hành trình của người đang đăng nhập hoặc chưa đăng nhập Google.",
          ],
          paragraphs: ["QR Trang web được hỗ trợ trên Free trong hạn mức. Chọn gói và định dạng xuất theo nhu cầu thực tế trên Pricing, đặc biệt khi cần nhiều mã cho nhiều điểm đặt."],
        },
        {
          title: "Kiểm tra lời mời và màn hình người quét",
          bullets: [
            "Mã mở đúng hồ sơ, đúng chi nhánh và đúng nơi để khách tự viết đánh giá.",
            "Khách hiểu họ đang chia sẻ trải nghiệm với doanh nghiệp nào.",
            "Lời mời áp dụng công bằng, không chỉ hướng tới khách có phản hồi tích cực.",
            "Google áp dụng quy định về trải nghiệm chân thực và cấm ưu đãi đổi lấy bài đánh giá, sửa hoặc gỡ đánh giá. Hãy kiểm tra chính sách trước khi chạy chương trình tại quầy.",
            "Khi kiểm thử, dừng ở bước xác nhận màn hình đích. Nhân viên cần hướng dẫn thao tác mà không viết hoặc gửi đánh giá thay cho khách.",
          ],
        },
        {
          title: "Lượt quét và bài đánh giá được đo thế nào?",
          table: {
            headers: ["Bạn muốn biết", "Nơi kiểm tra"],
            rows: [
              ["Mã ở quầy được truy cập bao nhiêu lần", "Báo cáo của QR tương ứng trong QR STUDIO"],
              ["Doanh nghiệp có thêm bài đánh giá nào", "Google Business Profile và Google Maps"],
              ["Khách đã gửi bài sau một lượt quét cụ thể", "Cần dữ liệu xác nhận phù hợp từ hệ thống đích"],
            ],
          },
          paragraphs: ["Một người có thể quét nhiều lần rồi quyết định gửi sau. Google cũng có cơ chế xử lý nội dung đánh giá. Khi báo cáo, ghi cùng kỳ đo và trình bày riêng số truy cập QR cùng số đánh giá được quan sát trên Google."],
        },
        {
          title: "Nếu mã mở sai trang hoặc sai chi nhánh",
          paragraphs: [
            "Đối chiếu link đã lưu với link hiện tại trong Hồ sơ doanh nghiệp. Tránh lấy nhầm link chỉ đường hoặc link tìm kiếm chung khi mục tiêu là mời đánh giá. Sửa đích của QR động hiện có nếu link cần thay đổi.",
            "Với nhiều chi nhánh, chuẩn bị danh sách tên mã, địa chỉ và link tương ứng để người kiểm tra xác nhận từng dòng. Mã chỉ đường thuộc một nhu cầu khác và có hướng dẫn riêng để kiểm tra điểm ghim trên bản đồ.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR chỉ đường đến cửa hàng", href: "/guides/google-maps-location-qr-code" },
        { label: "Đọc báo cáo lượt quét", href: "/guides/qr-code-scan-tracking" },
        { label: "Đổi đích QR sau khi in", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [
        { label: "Google: tạo link hoặc QR mời đánh giá", href: `${REVIEW_HELP}?hl=vi` },
        { label: "Google Maps: nội dung bị cấm và hạn chế", href: "https://support.google.com/contributionpolicy/answer/7400114?hl=vi" },
      ],
    },
  },
  "/guides/zalo-oa-qr-code": {
    vi: {
      kind: "guide",
      task: "VN04",
      publishedAt: DATE,
      updatedAt: "2026-11-12",
      readingTime: "5 phút đọc",
      title: "Cách lấy mã QR Zalo OA cho cửa hàng và theo dõi lượt quét tại quầy",
      seoTitle: "Mã QR Zalo OA cho cửa hàng và điểm đặt | QR STUDIO",
      description: "Lấy mã QR và link Zalo OA từ OA Manager, tạo QR riêng theo vị trí đặt và đối chiếu lượt quét với người quan tâm trong Zalo.",
      eyebrow: "Kết nối qua Zalo OA",
      lead: "Trong OA Manager, lấy mã QR hoặc đường dẫn Official Account của doanh nghiệp để khách mở đúng OA. Nếu cần báo cáo riêng cho quầy và tờ rơi, tạo các QR Trang web độc lập trong QR STUDIO cùng dẫn về link OA đó. Kiểm tra số người thực sự bấm Quan tâm tại Zalo OA.",
      primaryCta: { label: "Tạo QR cho link Zalo OA", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem cách theo dõi lượt quét", href: "/qr-code-analytics" },
      image: "/marketing/guides/zalo-oa-qr-code-vi.png",
      imageAlt: "QR STUDIO tạo QR Trang web tới một đường dẫn Zalo OA demo",
      imageCaption: "Ảnh local dùng DEMO_OA_ID để minh họa. Thay bằng link Official Account thực tế của doanh nghiệp bạn.",
      sections: [
        {
          title: "Lấy mã và đường dẫn OA ở đâu?",
          steps: [
            "Đăng nhập OA Manager bằng tài khoản có quyền quản lý đúng OA.",
            "Theo hướng dẫn của Zalo, mở Quản lý, Quản lý tài khoản rồi Thông tin tài khoản.",
            "Tải mã QR sẵn có hoặc sao chép đường dẫn Official Account.",
            "Mở thử và đối chiếu tên OA, ảnh đại diện cùng thông tin nhận diện mà doanh nghiệp đang công bố.",
          ],
          paragraphs: [["Khi chọn giữa OA, menu và khảo sát tại quầy, xem ", {"label": "15 cách dùng QR trong kinh doanh", "href": "/blog/qr-code-business-marketing-uses"}, " để đặt từng mã theo một hành động rõ ràng. Với OA, báo cáo quét và dữ liệu Quan tâm vẫn cần được đọc từ đúng hệ thống."], "Dùng mã sẵn có khi mục tiêu là giúp khách truy cập OA. Đường dẫn cá nhân, nhóm trò chuyện và ZaloPay phục vụ các mục đích riêng. Chuẩn bị đúng link OA trước khi thêm thiết kế hoặc đặt mã tại cửa hàng."],
        },
        {
          title: "Thiết kế cách đo trước khi đặt mã",
          paragraphs: [
            "Nếu cùng một ảnh QR được in ở mọi nơi, báo cáo của mã sẽ gom các truy cập. Để so sánh, tạo một QR cho quầy và một QR cho tờ rơi, giữ cùng đích OA và đặt tên rõ ràng cho từng mã.",
            "Ví dụ demo có hai mã mang tên OA - quầy tư vấn và OA - tờ rơi tháng 11. Ghi ngày bắt đầu đặt mã, số lượng ấn phẩm và các thay đổi về vị trí để diễn giải kết quả. Việc một điểm đặt có nhiều lượt quét hơn cần được xem cùng lượng người đi qua và thời gian triển khai.",
          ],
        },
        {
          title: "Tạo QR riêng trong QR STUDIO",
          steps: [
            "Chọn Trang web và dán đường dẫn OA vào trường URL.",
            "Đặt tên theo vị trí và chiến dịch để người quản lý dễ nhận ra mã.",
            "Chọn thiết kế rõ, lưu mã sau khi đăng ký hoặc đăng nhập và tải định dạng theo gói.",
            "Lặp lại để tạo mã thứ hai cho vị trí còn lại nếu cần tách báo cáo.",
            "Đặt lời mời phù hợp, chẳng hạn Mở Zalo OA của cửa hàng để xem thông tin và liên hệ.",
          ],
          paragraphs: ["QR Trang web có trên Free trong hạn mức. Khi nhiều vị trí hoặc chi nhánh cần nhiều mã, đối chiếu số QR còn lại và báo cáo được hỗ trợ trên Pricing."],
        },
        {
          title: "Thử trải nghiệm của khách trên điện thoại",
          bullets: [
            "Quét bản QR đã tải và xác nhận đúng OA doanh nghiệp.",
            "Thử trên thiết bị có Zalo và ngữ cảnh trình duyệt khác. Việc mở ứng dụng hoặc trang web có thể thay đổi theo thiết bị và trạng thái đăng nhập.",
            "Kiểm tra lời mời cạnh mã khớp với nội dung OA người dùng nhìn thấy.",
            "Thử từng mã sau khi đổi đường dẫn OA hoặc cập nhật điểm đặt.",
            "Trong kiểm thử, dừng ở bước xác nhận đúng OA. Hành động Quan tâm hoặc gửi tin nhắn do người dùng chủ động thực hiện.",
          ],
        },
        {
          title: "Báo cáo lượt quét và người quan tâm",
          table: {
            headers: ["Chỉ số", "Nguồn xác nhận"],
            rows: [
              ["Truy cập qua mã ở quầy", "QR STUDIO, mã dành riêng cho quầy"],
              ["Truy cập qua mã trên tờ rơi", "QR STUDIO, mã dành riêng cho tờ rơi"],
              ["Người quan tâm hoặc hoạt động trên OA", "Công cụ và dữ liệu Zalo OA cung cấp cho tài khoản"],
            ],
          },
          paragraphs: ["Một lượt quét chỉ ghi nhận hoạt động qua đường dẫn QR. Để báo cáo người quan tâm mới, dùng số liệu tại Zalo OA theo cùng kỳ. Chỉ gán người quan tâm cho một điểm đặt khi bạn có cơ chế nguồn được kiểm chứng trong hệ thống liên quan."],
        },
        {
          title: "Xử lý link OA thay đổi hoặc cần thêm kênh liên hệ",
          paragraphs: [
            "Nếu link OA thay đổi, cập nhật đích của QR Trang web động đang dùng rồi kiểm tra lại các ảnh đã tải. Lập danh sách mã và nơi đặt để tránh sửa thiếu một chiến dịch.",
            "Khi khách cần chọn giữa OA, website và cửa hàng, trang Danh sách liên kết có thể phù hợp hơn. Đặt hành động chính ở đầu và kiểm tra từng nút. Bài hướng dẫn một QR cho nhiều liên kết giải thích cách xây dựng trang đó.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "Một QR cho nhiều liên kết", href: "/guides/qr-code-link-page" },
        { label: "Đọc báo cáo lượt quét", href: "/guides/qr-code-scan-tracking" },
        { label: "Đổi đích QR", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [{ label: "Zalo OA: mã QR và đường dẫn Official Account", href: ZALO_HELP }],
    },
    en: {
      kind: "guide", task: "VN04", publishedAt: "2026-11-12", updatedAt: "2026-11-12", readingTime: "5 min read",
      title: "How to get a Zalo OA QR code and track scans at your store",
      seoTitle: "Zalo OA QR codes for store counters | QR STUDIO",
      description: "Get your Zalo Official Account link, create separate QR codes for each placement and compare QR scans with follower data from Zalo OA.",
      eyebrow: "Connect through Zalo OA",
      lead: "Copy your business Official Account link or download its QR code in OA Manager. To compare a store counter with a flyer, create separate Website QR codes in QR STUDIO that open the same OA link. Check actual Follow actions in Zalo OA; a QR scan alone does not confirm a new follower.",
      primaryCta: { label: "Create a QR code for your OA link", href: "/#tao-qr" },
      secondaryCta: { label: "Explore scan reporting", href: "/qr-code-analytics" },
      image: "/marketing/guides/zalo-oa-qr-code-en.png",
      imageAlt: "English QR STUDIO Website form containing a demo Zalo Official Account link",
      imageCaption: "Local product screenshot using DEMO_OA_ID. Replace it with your business Official Account link before publishing.",
      sections: [
        {
          title: "Where do you find the Official Account QR code and link?",
          steps: [
            "Sign in to OA Manager with permission to manage the correct business account.",
            "Follow Zalo's instructions to open Management, Account management and Account information; labels may appear in Vietnamese.",
            "Download the existing QR code or copy the Official Account link.",
            "Open the link and compare the OA name, profile image and business details with your published information.",
          ],
          paragraphs: [["When choosing between an OA, menu or counter survey, review ", {"label": "15 business QR use cases", "href": "/blog/qr-code-business-marketing-uses"}, " and give each placement a clear action. For an OA, scan reports and Follow data still need to be read from their respective systems."], "The built-in OA code is useful when you simply want customers to open that account. Personal profiles, group invitations and ZaloPay links serve different purposes. Confirm the OA destination before customizing a design or placing a code in your store."],
        },
        {
          title: "Plan placement reporting before printing",
          paragraphs: [
            "Using the same QR image everywhere combines visits in one code's report. Create one code for the counter and another for a flyer if you need separate reports, even when both open the same OA.",
            "For example, use demo names OA - advice counter and OA - November flyer. Record placement dates, quantities and location changes. Compare scans over the same period and consider foot traffic before deciding which placement works better.",
          ],
        },
        {
          title: "Create a separate code in QR STUDIO",
          steps: [
            "Choose Website and paste the verified OA link into the URL field.",
            "Name the code after its placement and campaign.",
            "Choose a readable design, sign up or sign in to save, then download a format supported by your plan.",
            "Repeat for the second placement when separate reporting is needed.",
            "Add a clear invitation, such as Open our Zalo Official Account for information and contact details.",
          ],
          paragraphs: ["Website QR codes are available on Free within its limits. For multiple placements or branches, check your remaining code allowance and reporting features on Pricing."],
        },
        {
          title: "Check the customer experience on a phone",
          bullets: [
            "Scan the downloaded code and confirm that it opens the intended business OA.",
            "Try a device with Zalo installed and a different browser context. App opening can depend on the device and sign-in state.",
            "Match the printed invitation to the content customers see on the OA.",
            "Retest every placement after changing an OA destination.",
            "For verification, stop after confirming the correct OA. Following or messaging remains a deliberate customer action.",
          ],
        },
        {
          title: "Keep scan reports separate from followers",
          table: {
            headers: ["Metric", "Where to confirm it"],
            rows: [
              ["Visits through the counter code", "QR STUDIO report for that placement"],
              ["Visits through the flyer code", "QR STUDIO report for the flyer"],
              ["Followers and activity on the OA", "The tools and data Zalo OA makes available to your account"],
            ],
          },
          paragraphs: ["A scan records activity through the QR link. Use Zalo OA data for new followers over the same period. Attribute a follower to a placement only when a verified source mechanism supports that conclusion in the relevant system."],
        },
        {
          title: "Update a link or offer more contact options",
          paragraphs: [
            "When your OA link changes, edit the destination of each affected dynamic Website code and test the existing downloaded images again. Maintain a placement list so that no campaign is missed.",
            "A Link List page can help customers choose between Zalo, your website and a store location. Put the main action first and test every button. The related multiple-links guide explains the setup.",
          ],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "One QR code for multiple links", href: "/guides/qr-code-link-page" },
        { label: "Read scan reports", href: "/guides/qr-code-scan-tracking" },
        { label: "Change a QR destination", href: "/guides/change-qr-code-destination" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [{ label: "Zalo OA: Official Account QR codes and links (Vietnamese)", href: ZALO_HELP }],
    },
  },
  "/guides/google-maps-location-qr-code": {
    vi: {
      kind: "guide",
      task: "VN05",
      publishedAt: DATE,
      updatedAt: "2026-11-12",
      readingTime: "5 phút đọc",
      title: "Cách tạo mã QR chỉ đường đến đúng chi nhánh trên Google Maps",
      seoTitle: "Tạo mã QR chỉ đường Google Maps | QR STUDIO",
      description: "Tạo mã QR vị trí Google Maps cho cửa hàng, kiểm tra đúng địa chỉ và điểm ghim, rồi quản lý từng chi nhánh bằng QR riêng.",
      eyebrow: "Đưa khách đến cửa hàng",
      lead: "Mở đúng địa điểm trên Google Maps, sao chép liên kết chia sẻ rồi dùng liên kết đó để tạo QR Trang web trong QR STUDIO. Sau khi lưu, quét lại và đối chiếu tên, địa chỉ cùng điểm ghim. Với nhiều chi nhánh, chuẩn bị một đích và một mã rõ ràng cho từng địa điểm.",
      primaryCta: { label: "Tạo QR cho địa điểm", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem QR động", href: "/dynamic-qr-code" },
      image: "/marketing/guides/google-maps-location-qr-code-vi.png",
      imageAlt: "QR STUDIO với URL Google Maps demo cho điểm đến Hà Nội trong biểu mẫu Trang web",
      imageCaption: "Ảnh thao tác local với địa điểm công khai dùng làm demo. Cửa hàng cần kiểm tra link và địa chỉ riêng trước khi phát hành.",
      sections: [
        {
          title: "Mã cần mở địa điểm hay một tuyến đường?",
          paragraphs: [["Trong ", {"label": "15 ứng dụng QR cho kinh doanh và marketing", "href": "/blog/qr-code-business-marketing-uses"}, ", Maps phục vụ nhu cầu đến địa điểm. Chọn lời mời chỉ đường riêng giúp khách phân biệt mã này với mã menu, khảo sát hoặc lời mời đánh giá tại cùng cửa hàng."],
            "Với khách đến cửa hàng từ nhiều nơi khác nhau, link mở địa điểm giúp họ xác nhận thông tin rồi chọn chỉ đường từ vị trí phù hợp. Nếu bạn chia sẻ một tuyến đường cụ thể, kiểm tra cả điểm xuất phát và điểm đến mà link đó đã lưu.",
            "Một tìm kiếm theo tên chuỗi có thể trả nhiều chi nhánh. Chọn đúng kết quả và kiểm tra địa chỉ, điểm ghim cùng lối vào dành cho khách. Nếu dữ liệu trên Maps cần chỉnh sửa, xử lý tại Maps hoặc Hồ sơ doanh nghiệp rồi xác nhận lại trước khi phát hành mã.",
          ],
        },
        {
          title: "Lấy liên kết chia sẻ đúng địa điểm",
          steps: [
            "Mở Google Maps và chọn địa điểm cụ thể của chi nhánh.",
            "Đối chiếu tên, số nhà, tên đường và khu vực với thông tin cửa hàng đang công bố.",
            "Dùng chức năng chia sẻ của Maps để sao chép liên kết địa điểm hoặc tuyến đường đã chọn.",
            "Mở link trong ngữ cảnh khác để kiểm tra nó vẫn đến đúng địa điểm.",
          ],
          paragraphs: ["Khi dùng link chỉ đường, kiểm tra các thành phần của tuyến đường thay vì chỉ nhìn tên cuối cùng. Một tuyến được chuẩn bị từ vị trí của nhân viên có thể không phải trải nghiệm bạn muốn đưa cho mọi khách."],
        },
        {
          title: "Tạo QR cho link Maps",
          steps: [
            "Chọn Trang web trong QR STUDIO và dán link Maps vào URL.",
            "Đặt tên gồm chi nhánh và vị trí dùng mã, chẳng hạn Chi nhánh demo A - thiệp hướng dẫn.",
            "Chọn màu tương phản, đăng ký hoặc đăng nhập để lưu và tải ảnh theo gói hiện tại.",
            "Đặt lời mời như Quét để mở địa điểm trên Google Maps, kèm địa chỉ có thể đọc trực tiếp cạnh mã.",
            "Quét bản đã tải trên điện thoại và đối chiếu lại địa điểm thực tế được hiển thị.",
          ],
          paragraphs: ["QR Trang web có trên Free trong hạn mức. Nếu cần đổi link, sửa đích của QR động hiện có và thử lại đúng hình mã đã phát hành."],
        },
        {
          title: "Checklist tránh chỉ nhầm chi nhánh",
          table: {
            headers: ["Kiểm tra", "Điều cần khớp"],
            rows: [
              ["Tên địa điểm", "Đúng thương hiệu và chi nhánh"],
              ["Địa chỉ và điểm ghim", "Đúng nơi đón khách và lối vào cần hướng dẫn"],
              ["Ngữ cảnh mobile", "Mở đúng địa điểm khi dùng ứng dụng Maps hoặc trình duyệt"],
              ["Mã trên ấn phẩm", "Đúng mã đã lưu cho chi nhánh được in trên ấn phẩm"],
            ],
          },
          paragraphs: ["Hãy thử sau khi tải ảnh và sau khi đưa ảnh vào thiết kế thực tế. Với các địa điểm cùng tên, nhờ người kiểm tra đối chiếu cả địa chỉ thay vì chỉ xác nhận rằng Maps đã mở."],
        },
        {
          title: "Quản lý nhiều chi nhánh và thay đổi địa điểm",
          paragraphs: [
            "Tạo từng mã theo chi nhánh và lưu một bảng đối chiếu tên mã, địa chỉ, link Maps và nơi đặt. QR Trang web mở đích đã cấu hình. Nếu muốn khách tự chọn địa điểm, tạo một trang Danh sách liên kết với các nút được đặt tên rõ.",
            "Khi chuyển địa điểm, cập nhật thông tin nguồn trên Maps nếu cần, sửa đích QR động và thử lại mọi mã liên quan. Kiểm tra cả địa chỉ chữ trên ấn phẩm vì việc đổi đích QR không sửa nội dung đã in bên cạnh nó.",
          ],
        },
        {
          title: "Đọc báo cáo và chọn lời mời đúng mục tiêu",
          paragraphs: [
            "Lượt truy cập qua QR giúp so sánh điểm đặt mã trong cùng kỳ. Để biết khách thực sự đến cửa hàng, cần thêm dữ liệu tại cửa hàng hoặc hệ thống liên quan. Trình bày rõ nguồn khi báo cáo kết quả chiến dịch.",
            "Link mời viết đánh giá và link chỉ đường đưa người đọc tới các bước khác nhau. Nếu mục tiêu là đánh giá doanh nghiệp, lấy link từ Google Business Profile theo hướng dẫn riêng. Một lời mời cụ thể bên cạnh mỗi mã giúp khách biết hành động tiếp theo.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR mời đánh giá Google", href: "/guides/google-review-qr-code" },
        { label: "Một QR cho nhiều liên kết", href: "/guides/qr-code-link-page" },
        { label: "Đổi đích sau khi in", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [{ label: "Google Maps: chia sẻ địa điểm và thông tin đường đi", href: `${MAPS_HELP}?hl=vi` }],
    },
    en: {
      kind: "guide", task: "VN05", publishedAt: "2026-11-12", updatedAt: "2026-11-12", readingTime: "5 min read",
      title: "How to create a Google Maps QR code for the right branch",
      seoTitle: "Create a Google Maps location QR code | QR STUDIO",
      description: "Create a Google Maps QR code for a store, verify its address and pin, and manage separate destinations for each branch.",
      eyebrow: "Help customers find your store",
      lead: "Open the correct place in Google Maps, copy its sharing link and create a Website QR code in QR STUDIO. After saving, scan the downloaded image and confirm the name, address and map pin. For several branches, use a clearly named destination and code for each location.",
      primaryCta: { label: "Create a location QR code", href: "/#tao-qr" },
      secondaryCta: { label: "Explore dynamic QR codes", href: "/dynamic-qr-code" },
      image: "/marketing/guides/google-maps-location-qr-code-en.png",
      imageAlt: "English QR STUDIO Website form with a demo Google Maps URL for a location in Hanoi",
      imageCaption: "Local product screenshot using a public location as a demo. Verify your own store link and address before publishing.",
      sections: [
        {
          title: "Should the code open a place or a route?",
          paragraphs: [["Among ", {"label": "15 business and marketing uses for QR codes", "href": "/blog/qr-code-business-marketing-uses"}, ", Maps addresses finding a location. Give this code its own directions invitation so customers can distinguish it from menu, survey and review codes at the same store."],
            "For customers starting from different locations, a place link lets them confirm the destination and choose directions from a suitable starting point. If you share a specific route, check both the saved origin and destination.",
            "A search for a chain name may show several branches. Choose the exact result, verify its address and pin, and consider the customer entrance. Correct source information in Maps or Business Profile before publishing when needed.",
          ],
        },
        {
          title: "Copy the sharing link for the correct location",
          steps: [
            "Open Google Maps and select the specific branch.",
            "Compare the business name, street number, road and area with your published store information.",
            "Use Maps sharing to copy the selected place or route link.",
            "Open the link in another context and check that it still identifies the intended location.",
          ],
          paragraphs: ["For a directions link, check the complete route rather than only its final name. A route prepared from an employee's location may not be the experience every customer needs."],
        },
        {
          title: "Create a QR code for the Maps link",
          steps: [
            "Choose Website in QR STUDIO and paste the Maps link into URL.",
            "Include the branch and placement in the code name, such as Demo branch A - directions card.",
            "Choose contrasting colors, sign up or sign in to save, then download a format supported by your plan.",
            "Add an invitation such as Scan to open our location in Google Maps and a readable address beside the code.",
            "Scan the downloaded image on a phone and verify the displayed destination again.",
          ],
          paragraphs: ["Website QR codes are available on Free within its limits. To change a link later, update the existing dynamic code and retest the same image that has already been distributed."],
        },
        {
          title: "A checklist for avoiding the wrong branch",
          table: {
            headers: ["Check", "What must match"],
            rows: [
              ["Place name", "The correct business and branch"],
              ["Address and pin", "The customer destination and appropriate entrance"],
              ["Mobile experience", "The correct place in the Maps app or browser"],
              ["Artwork", "The saved code belonging to the branch named on the print"],
            ],
          },
          paragraphs: ["Check the downloaded image and the final layout. For similarly named locations, ask the reviewer to confirm the full address, rather than simply noting that Maps opened."],
        },
        {
          title: "Manage multiple branches and moves",
          paragraphs: [
            "Keep a table of code names, addresses, Maps links and placements. Each Website code opens its configured destination. If customers should choose a branch themselves, use a Link List page with clearly named buttons.",
            "After a move, correct the Maps source information where necessary, update affected dynamic QR destinations and test each code again. A redirect change does not update the address printed beside an existing image.",
          ],
        },
        {
          title: "Measure visits and choose the right invitation",
          paragraphs: [
            "QR reports help compare code placements over the same period. Confirm actual store visits with store records or another relevant system and identify that source when reporting results.",
            "A review invitation and a directions link lead to different actions. Use a review link from Google Business Profile if reviews are your goal. Make each printed invitation specific so customers know what will open.",
          ],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "One QR code for multiple links", href: "/guides/qr-code-link-page" },
        { label: "Change a destination after printing", href: "/guides/change-qr-code-destination" },
        { label: "Read scan reports", href: "/guides/qr-code-scan-tracking" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [{ label: "Google Maps: share places and directions", href: `${MAPS_HELP}?hl=en` }],
    },
  },
  "/guides/password-protected-qr-code": {
    vi: {
      kind: "guide",
      task: "VN06",
      publishedAt: DATE,
      updatedAt: DATE,
      readingTime: "6 phút đọc",
      title: "Cách tạo mã QR có mật khẩu dẫn tới tài liệu",
      seoTitle: "Tạo mã QR có mật khẩu cho tài liệu | QR STUDIO",
      description: "Đặt mật khẩu cho QR động trong QR STUDIO, thử mật khẩu đúng và sai, đồng thời kiểm tra quyền của link tài liệu gốc trước khi chia sẻ.",
      eyebrow: "Kiểm soát bước mở liên kết",
      lead: "Tạo QR Trang web động, nhập link tài liệu và bật Bảo vệ bằng mật khẩu trong bước tùy chọn nâng cao. Khi mở qua đường dẫn QR, người đọc cần vượt qua bước kiểm tra mật khẩu trước khi chuyển tới đích. Với tài liệu bên ngoài, quyền ở nơi lưu trữ tiếp tục quyết định ai được xem file.",
      primaryCta: { label: "Tạo QR động có mật khẩu", href: "/#tao-qr" },
      secondaryCta: { label: "Xem điều kiện QR động", href: "/dynamic-qr-code" },
      image: "/marketing/guides/password-protected-qr-code-vi.png",
      imageAlt: "Tùy chọn QR động trong QR STUDIO với bảo vệ bằng mật khẩu đang bật và giá trị được che",
      imageCaption: "Ảnh thao tác thật trên local với tài liệu và mật khẩu demo. Giá trị nhập được che trên giao diện.",
      sections: [
        {
          title: "Mật khẩu QR kiểm soát bước nào?",
          paragraphs: [
            "Hướng dẫn này dùng QR Trang web trỏ tới một tài liệu được lưu bên ngoài QR STUDIO. Mật khẩu được kiểm tra khi người đọc đi qua đường dẫn QR động. Sau khi qua bước đó, trình duyệt mở URL đích và áp dụng các yêu cầu truy cập của dịch vụ lưu trữ.",
            "Nếu một người đã có link tài liệu gốc, việc mở link đó phụ thuộc quyền tại nguồn. Với tài liệu dành cho một nhóm cụ thể, thiết lập quyền cho nhóm đó ở nơi lưu trữ. Chọn cách chia sẻ mật khẩu phù hợp với người nhận và tránh đặt mật khẩu ngay cạnh hình QR.",
          ],
        },
        {
          title: "Chuẩn bị tài liệu và quyền người xem",
          steps: [
            "Lấy liên kết xem của tài liệu thuộc quyền quản lý của bạn.",
            "Kiểm tra quyền với một tài khoản người xem và một ngữ cảnh chưa được cấp quyền.",
            "Chốt ai được nhận hình QR và ai được nhận mật khẩu. Dùng dữ liệu demo khi thử quy trình.",
            "Nếu tài liệu được lưu trên Drive, kiểm tra quyền của file hoặc thư mục theo hướng dẫn chia sẻ của Google.",
          ],
        },
        {
          title: "Bật bảo vệ bằng mật khẩu trong QR STUDIO",
          steps: [
            "Trong workspace, tạo QR mới, chọn Trang web và nhập URL tài liệu.",
            "Hoàn thiện thiết kế rồi đi đến bước tùy chọn nâng cao.",
            "Trong Tuỳ chọn QR động, bật Bảo vệ bằng mật khẩu và nhập giá trị bạn sẽ cung cấp cho người nhận.",
            "Đặt tên mã dễ quản lý và hoàn tất lưu. Nếu bắt đầu từ trang chủ, đăng ký hoặc đăng nhập để lưu và quản lý mã trong workspace.",
            "Tải hình QR theo gói và mở đường dẫn đã lưu để thử màn hình yêu cầu mật khẩu.",
          ],
          paragraphs: ["Tùy chọn này áp dụng cho QR động. QR Wi-Fi trong sản phẩm là mã tĩnh chứa thông tin mạng, nên mật khẩu mạng Wi-Fi và mật khẩu trước khi chuyển tới tài liệu là hai thiết lập khác nhau."],
        },
        {
          title: "Thử mật khẩu đúng, sai và link gốc",
          table: {
            headers: ["Tình huống", "Điều cần xác nhận"],
            rows: [
              ["Mở đường dẫn QR chưa có phiên truy cập", "Xuất hiện bước yêu cầu mật khẩu"],
              ["Nhập mật khẩu sai", "Chưa được chuyển tới tài liệu"],
              ["Nhập mật khẩu đúng", "Mở đúng URL đích, sau đó áp dụng quyền xem tại nguồn"],
              ["Mở trực tiếp link tài liệu gốc", "Nơi lưu trữ áp dụng quyền riêng của tài liệu"],
            ],
          },
          paragraphs: ["Dùng cửa sổ riêng tư hoặc ngữ cảnh trình duyệt mới khi thử lại bước yêu cầu mật khẩu. Một phiên đã được cấp quyền trước đó có thể có trải nghiệm khác. Sau khi thay đổi mật khẩu hoặc đích đến, lặp lại các tình huống với đúng mã đã phát hành."],
        },
        {
          title: "Nếu đã nhập đúng nhưng vẫn không mở được file",
          bullets: [
            "Kiểm tra URL đích có hoạt động và đúng tài liệu không.",
            "Đối chiếu tài khoản người xem với quyền của tài liệu ở Drive hoặc nơi lưu trữ.",
            "Kiểm tra trạng thái QR, ngày hết hạn và giới hạn lượt quét đã cấu hình.",
            "Xác nhận người thử đang mở mã vừa lưu và nhập đúng mật khẩu đã chốt.",
            "Nếu nội dung đã chuyển sang file hoặc thư mục khác, cập nhật đích của QR hiện tại rồi thử lại.",
          ],
        },
        {
          title: "Theo dõi việc sử dụng và quản lý bản đã chia sẻ",
          paragraphs: [
            "Giữ danh sách tên mã, chủ tài liệu và nhóm được nhận để người phụ trách biết cần cập nhật mã nào. Với tài liệu có thời hạn sử dụng, kiểm tra cả tùy chọn hết hạn của QR và quyền của tài liệu tại nguồn.",
            "Báo cáo quét cho biết hoạt động qua mã. Để xác nhận ai đã đọc hết hoặc tải tài liệu, cần dữ liệu phù hợp từ nơi lưu trữ hoặc quy trình riêng. Chỉ ghi nhận các kết quả bạn đã kiểm tra khi tổng kết chiến dịch.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR cho file và thư mục Drive", href: "/guides/google-drive-qr-code" },
        { label: "QR hết hạn khi nào?", href: "/guides/qr-code-expiration" },
        { label: "Đổi đích QR", href: "/guides/change-qr-code-destination" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [
        { label: "Google Drive: quyền truy cập tài liệu", href: `${DRIVE_HELP}?hl=vi` },
        { label: "QR STUDIO: cơ chế QR động", href: "https://qr-stu.com/dynamic-qr-code" },
      ],
    },
    en: {
      kind: "guide",
      task: "VN06",
      publishedAt: DATE,
      updatedAt: DATE,
      readingTime: "5 min read",
      title: "How to create a password-protected QR code",
      seoTitle: "Create a password-protected QR code | QR STUDIO",
      description: "Add a password to a dynamic QR, test correct and incorrect passwords, and check access to the original document before sharing it.",
      eyebrow: "Access through a QR link",
      lead: "Create a dynamic Website QR, enter the document URL and enable password protection in the advanced options. Visitors opening the QR link must pass its password check before reaching the destination. For externally hosted documents, access permissions at the storage service still apply.",
      primaryCta: { label: "Create a password-protected QR", href: "/#tao-qr" },
      secondaryCta: { label: "Explore dynamic QR conditions", href: "/dynamic-qr-code" },
      image: "/marketing/guides/password-protected-qr-code-en.png",
      imageAlt: "QR STUDIO dynamic options with password protection enabled and the input value masked",
      imageCaption: "Actual local product screen using a demo document and password. The input value is masked.",
      sections: [
        {
          title: "What does the QR password control?",
          paragraphs: [
            "This guide uses a Website QR pointing to a document hosted outside QR STUDIO. The password is checked along the dynamic QR link. After that step, the browser opens the destination and the storage service applies its own access requirements.",
            "Someone who already has the original document URL is subject to the permissions at that source. If the document is for a particular group, configure that group's access in the storage service. Share the QR password through a suitable channel for recipients and keep it away from the displayed QR image.",
          ],
        },
        {
          title: "Prepare the document and viewer access",
          steps: [
            "Copy the viewing link for a document you manage.",
            "Check it with an authorized viewer and a context that has not been granted access.",
            "Decide who receives the QR and who receives the password. Use demo information to test the process.",
            "For Drive documents, review the file or folder's sharing settings using Google's guidance.",
          ],
        },
        {
          title: "Enable password protection in QR STUDIO",
          steps: [
            "Create a new code in your workspace, choose Website and enter the document URL.",
            "Complete the design and continue to the advanced options.",
            "In the dynamic QR options, enable password protection and enter the password you will share with recipients.",
            "Name and save the code. If you started on the homepage, register or sign in to save and manage it in your workspace.",
            "Download a format on your plan and open the saved link to test its password screen.",
          ],
          paragraphs: ["These options apply to dynamic QR codes. The product's Wi-Fi QR is static and contains network details, so a network password and a password before a document redirect are separate settings."],
        },
        {
          title: "Test correct passwords, incorrect passwords and the source link",
          table: {
            headers: ["Scenario", "Expected check"],
            rows: [
              ["Open the QR link without an existing access session", "A password step appears"],
              ["Enter an incorrect password", "The document has not been opened"],
              ["Enter the correct password", "The intended destination opens and applies its own viewer permissions"],
              ["Open the original document URL directly", "The storage service applies the document's access settings"],
            ],
          },
          paragraphs: ["Use a private window or a fresh browser context when repeating the password test. A previously authorized session can behave differently. After changing a password or destination, repeat these checks using the same distributed code."],
        },
        {
          title: "Troubleshoot a correct password that still cannot open the document",
          bullets: [
            "Check that the destination URL is active and points to the intended document.",
            "Compare the viewer's account with the source document's access settings.",
            "Review the QR status, configured expiration date and scan limit.",
            "Confirm that the test uses the saved code and the agreed password.",
            "If the document moved to a different resource, update the existing QR destination and test again.",
          ],
        },
        {
          title: "Manage distributed copies and interpret activity",
          paragraphs: [
            "Keep a record of code names, document owners and recipient groups so the next person managing the code can find the correct resource. For time-limited material, review both QR expiration settings and access at the document source.",
            "Scan reports show activity through the code. Confirming that someone finished reading or downloaded a file requires suitable evidence from its host or another process. Include only verified outcomes in campaign reports.",
          ],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "Drive files and folders", href: "/guides/google-drive-qr-code" },
        { label: "Do QR codes expire?", href: "/guides/qr-code-expiration" },
        { label: "Change a QR destination", href: "/guides/change-qr-code-destination" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [
        { label: "Google Drive: document access settings", href: `${DRIVE_HELP}?hl=en` },
        { label: "QR STUDIO: dynamic QR behavior", href: "https://qr-stu.com/en/dynamic-qr-code" },
      ],
    },
  },
};
