import type { LandingPageContent } from "./marketing-content";
import { PLANS } from "./plan-copy";

const free = PLANS.free;

export const VI_QR_LANDINGS = {
  "/tao-ma-qr-mien-phi": {
    vi: {
      kind: "landing", task: "Tạo QR với gói Free", eyebrow: "Gói Free",
      title: "Tạo mã QR Code miễn phí với QR STUDIO",
      description: "Tạo mã QR cho website, PDF và danh sách liên kết bằng gói Free. Xem hạn mức, định dạng tải và các bước lưu mã trong workspace.",
      lead: `Gói Free cho phép lưu tối đa ${free.qrLimit} mã QR trong ${free.maxWorkspaces} workspace và có hạn mức ${free.scanQuotaMonthly.toLocaleString("vi-VN")} lượt quét mỗi tháng. Bạn có thể xem trước mã, rồi đăng nhập để lưu và tải PNG hoặc JPEG tới ${free.exportMaxSize} px.`,
      primaryCta: { label: "Mở công cụ tạo QR", href: "/#tao-qr" },
      secondaryCta: { label: "So sánh hạn mức các gói", href: "/pricing" },
      image: "/marketing/guides/qr-studio-getting-started-vi.png",
      imageAlt: "Công cụ tạo mã QR và khung xem trước trong QR STUDIO",
      highlights: [
        { title: "Trang web", body: "Dùng một mã cho một địa chỉ, chẳng hạn trang đặt lịch hoặc trang giới thiệu dịch vụ." },
        { title: "PDF", body: "Dùng cho bảng giá, brochure hoặc tài liệu. Bạn có thể nhập thông tin trước rồi thêm tệp sau khi đăng nhập." },
        { title: "Danh sách liên kết", body: "Dùng khi muốn khách chọn giữa nhiều đích, chẳng hạn website, trang liên hệ và kênh mạng xã hội." },
      ],
      sections: [
        { title: "Dùng gói Free cho lần in đầu tiên", steps: ["Chọn loại mã phù hợp với tài liệu sẽ chia sẻ.", "Điền nội dung và xem trước. Đăng nhập để lưu mã trong workspace.", "Tải PNG hoặc JPEG và quét thử ở kích thước dự kiến trước khi in hàng loạt."] },
        { title: "Khi nào cần so sánh gói?", paragraphs: [["Nếu cần thêm mã, thêm lượt quét hoặc SVG cho bản in, hãy xem ", { label: "bảng giá và quyền xuất tệp", href: "/pricing" }, " trước khi phát hành."]] },
      ],
      faq: [
        { question: "Tạo mã QR miễn phí có cần tài khoản không?", answer: "Bạn có thể nhập nội dung và xem trước khi chưa đăng nhập. Để lưu mã hoạt động và tải tệp, bạn cần tài khoản và workspace." },
        { question: "Gói Free có phù hợp cho tài liệu cần cập nhật?", answer: "Có. Với mã PDF đã lưu, bạn có thể thay tài liệu và giữ ảnh QR đã phát hành. Hãy mở lại mã sau khi cập nhật để xác nhận đúng phiên bản." },
      ],
      related: [{ label: "Tạo mã QR từ link", href: "/tao-ma-qr-tu-link" }, { label: "Tạo mã QR cho PDF", href: "/pdf-qr-code" }, { label: "Điều gì ảnh hưởng đến thời hạn của mã?", href: "/guides/qr-code-expiration" }],
    },
  },
  "/tao-ma-qr-tu-link": {
    vi: {
      kind: "landing", task: "Chuyển URL thành QR", eyebrow: "QR cho website",
      title: "Tạo mã QR từ link",
      description: "Dán link HTTP hoặc HTTPS để xem trước mã QR. Lưu mã trong workspace, tải ảnh và cập nhật địa chỉ đích khi cần.",
      lead: "Dán đường dẫn đầy đủ của trang mà người quét cần mở. Bạn có thể xem trước ngay trên trang này. Đăng nhập để lưu mã QR động và tải ảnh theo định dạng được hỗ trợ trong gói.",
      primaryCta: { label: "Dán link để tạo QR", href: "/tao-ma-qr-tu-link#tao-qr" },
      secondaryCta: { label: "Cách đổi link sau khi in", href: "/guides/change-qr-code-destination" },
      creatorType: "url",
      highlights: [
        { title: "Dán đúng trang đích", body: "Dùng địa chỉ HTTP hoặc HTTPS đầy đủ. Ví dụ, với mã ở quầy lễ tân, dán link đặt lịch của đúng chi nhánh." },
        { title: "Kiểm tra quyền mở", body: "Thử mở link từ thiết bị khác hoặc cửa sổ riêng tư để biết khách có gặp màn hình đăng nhập không." },
        { title: "Giữ hình đã in", body: "Khi địa chỉ thay đổi, cập nhật link đích của mã QR động đã lưu. Quét lại bản in đang dùng để kiểm tra." },
      ],
      sections: [
        { title: "Tạo QR cho một trang cụ thể", steps: ["Mở trang khách cần thấy và sao chép URL từ thanh địa chỉ.", "Dán URL vào ô bên trên. Chỉnh thiết kế nếu cần và xem lại link đích.", "Lưu mã trong workspace, tải ảnh và quét thử file đã xuất."] },
        { title: "Khi có nhiều nơi để khách bấm", paragraphs: [["Nếu muốn khách tự chọn website, mạng xã hội hoặc số liên hệ, chọn loại Danh sách liên kết ở ", { label: "trình tạo QR", href: "/#tao-qr" }, ". Nếu bạn đã có một link trên Drive, Forms hoặc kênh xã hội, xem ", { label: "cách lấy link theo nền tảng", href: "/tao-ma-qr-theo-nen-tang" }, "."]] },
      ],
      faq: [
        { question: "Có thể dán link có tham số UTM không?", answer: "Có thể dùng URL HTTP hoặc HTTPS đầy đủ kèm các tham số theo dõi. Mở link sau khi quét để kiểm tra nó vẫn vào đúng trang." },
        { question: "Mã QR có cấp quyền truy cập trang đích không?", answer: "Quyền truy cập vẫn do dịch vụ ở đích quản lý. Người quét có thể cần tài khoản hoặc quyền xem mà bạn đã cấp tại đó." },
      ],
      related: [{ label: "Tạo mã bằng gói Free", href: "/tao-ma-qr-mien-phi" }, { label: "Tạo mã QR có logo", href: "/tao-ma-qr-co-logo" }, { label: "QR tĩnh và QR động", href: "/guides/static-vs-dynamic-qr-code" }],
    },
  },
  "/tao-ma-qr-co-logo": {
    vi: {
      kind: "landing", task: "Tùy chỉnh thiết kế QR", eyebrow: "Thiết kế mã QR",
      title: "Tạo mã QR Code có logo và màu thương hiệu",
      description: "Tùy chỉnh màu, mắt mã, nền và khung QR trong QR STUDIO. Tải logo từ workspace và chọn PNG hay SVG theo nhu cầu sử dụng.",
      lead: "Bắt đầu bằng một link, mở bước Thiết kế để chọn màu, kiểu mắt và khung. Đăng nhập và chọn workspace để tải logo của bạn lên. Quét thử file đã xuất trước khi đưa mã lên bao bì, poster hoặc tài liệu.",
      primaryCta: { label: "Tạo QR có logo trong workspace", href: "/workspaces?createQr=url" },
      secondaryCta: { label: "Thử màu và khung QR", href: "/tao-ma-qr-tu-link#tao-qr" },
      image: "/marketing/guides/qr-code-with-logo-vi.png",
      imageAlt: "Bước Thiết kế của QR STUDIO với tùy chọn logo và bản xem trước mã QR",
      highlights: [
        { title: "Logo dễ nhận ra", body: "Chọn tệp PNG, JPG, WebP hoặc SVG. Ưu tiên biểu tượng gọn để người xem nhận ra thương hiệu khi mã đặt ở kích thước nhỏ." },
        { title: "Màu và nền dễ quét", body: "Chọn màu mã tương phản với nền. Nếu dùng nền trong suốt, thử trên chính nền sẽ đặt mã." },
        { title: "Định dạng đúng mục đích", body: "Dùng PNG hoặc JPEG khi cần ảnh raster ở gói Free. SVG phù hợp cho bố cục cần co giãn và có từ gói Pro." },
      ],
      sections: [
        { title: "Chuẩn bị QR trước khi đưa cho bộ phận thiết kế", steps: ["Tạo mã và kiểm tra nội dung đích trước khi chỉnh hình.", "Tải logo ở bước Thiết kế. Điều chỉnh độ tương phản và giữ vùng trống quanh mã.", "Tải ảnh theo kích thước cần dùng. Quét thử trong bố cục cuối hoặc trên bản in mẫu."] },
        { title: "Chọn PNG hay SVG?", paragraphs: [["Dùng PNG khi cần chèn ảnh vào tài liệu hoặc gửi cho người khác. Với tệp dàn trang cần phóng to, xem ", { label: "so sánh PNG và SVG", href: "/guides/qr-code-png-vs-svg" }, " và đối chiếu quyền tải theo gói."]] },
      ],
      faq: [
        { question: "Có thể thử thiết kế trước khi đăng nhập không?", answer: "Bạn có thể thử màu, kiểu mắt và khung ở trình tạo công khai. Tải logo riêng, lưu mã và xuất file thực hiện sau khi đăng nhập." },
        { question: "Nên làm gì nếu điện thoại khó quét mã có logo?", answer: "Thử giảm phần logo che mã, tăng tương phản và giữ vùng trống xung quanh. Sau khi chỉnh, hãy quét lại đúng file hoặc bản in sẽ dùng." },
      ],
      related: [{ label: "Hướng dẫn thêm logo từng bước", href: "/guides/qr-code-with-logo" }, { label: "Kiểm tra mã trước khi in", href: "/guides/print-qr-code" }, { label: "Định dạng xuất theo gói", href: "/pricing" }],
    },
  },
  "/tao-ma-qr-theo-nen-tang": {
    vi: {
      kind: "landing", task: "Tạo QR theo loại link", eyebrow: "Chia sẻ nội dung",
      title: "Tạo mã QR cho Google, Facebook, Zalo và YouTube",
      seoTitle: "Tạo mã QR theo nền tảng | QR STUDIO",
      description: "Chọn đúng link chia sẻ trên Google Drive, Google Forms, Maps, Facebook, Zalo, YouTube, TikTok hoặc Instagram rồi chuyển thành mã QR.",
      lead: "Mỗi nền tảng có nhiều loại đường dẫn. Lấy đúng link mà người quét sẽ sử dụng, chẳng hạn link trả lời Google Forms, link chỉ đường hay link của một video. Sau đó dán link vào công cụ tạo QR trên trang này.",
      primaryCta: { label: "Tìm loại link theo nền tảng", href: "/tao-ma-qr-theo-nen-tang#chon-link" },
      secondaryCta: { label: "Dán link đã có", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      creatorType: "url",
      highlights: [
        { title: "Tài liệu và biểu mẫu", body: "Kiểm tra quyền xem tệp Drive hoặc quyền trả lời Forms theo đối tượng sẽ nhận QR." },
        { title: "Địa điểm và chỉ đường", body: "Chọn đúng địa điểm trong Maps, nhất là khi doanh nghiệp có nhiều chi nhánh." },
        { title: "Video và mạng xã hội", body: "Chọn link của nội dung cụ thể nếu muốn người quét mở thẳng video, bài đăng hoặc hồ sơ." },
      ],
      sections: [
        { id: "chon-link", title: "Chọn link người quét cần mở", table: { headers: ["Nền tảng", "Link nên dùng", "Kiểm tra trước khi phát hành"], rows: [
          ["Google Drive", "Link chia sẻ của tệp hoặc thư mục", "Mở bằng tài khoản có quyền tương đương người nhận."],
          ["Google Forms", "Link trả lời của biểu mẫu đã xuất bản", "Mở tới màn hình điền câu trả lời."],
          ["Google Maps", "Link chia sẻ địa điểm hoặc tuyến đường", "Đối chiếu tên chi nhánh và địa chỉ trên bản đồ."],
          ["Facebook", "Link công khai của fanpage hoặc bài đăng", "Thử mở bài bằng thiết bị chưa đăng nhập."],
          ["Zalo", "Link Official Account để khách mở trang OA", "Quét bằng điện thoại có Zalo và đối chiếu tên OA."],
          ["YouTube", "Link chia sẻ video hoặc playlist", "Kiểm tra chế độ hiển thị và xem được đúng video."],
          ["TikTok và Instagram", "Link hồ sơ hoặc nội dung lấy từ nút chia sẻ", "Thử mở bằng trình duyệt di động để kiểm tra quyền xem."],
        ] } },
        { title: "Hướng dẫn theo kênh", paragraphs: [
          [{ label: "Google Drive", href: "/guides/google-drive-qr-code" }, " · ", { label: "Google Forms", href: "/guides/google-forms-qr-code" }, " · ", { label: "Google Maps", href: "/guides/google-maps-location-qr-code" }],
          [{ label: "Facebook", href: "/guides/facebook-page-qr-code" }, " · ", { label: "Zalo OA", href: "/guides/zalo-oa-qr-code" }, " · ", { label: "YouTube", href: "/guides/youtube-video-qr-code" }],
        ] },
      ],
      faq: [
        { question: "Có cần kết nối tài khoản nền tảng với QR STUDIO không?", answer: "Để tạo QR từ URL, bạn chỉ cần link HTTP hoặc HTTPS đã sao chép. Tài khoản ở dịch vụ đích vẫn quản lý quyền truy cập nội dung." },
        { question: "Có thể để khách chọn nhiều kênh khi quét một mã không?", answer: "Có. Chọn Danh sách liên kết để tạo một trang có nhiều nút, chẳng hạn Facebook, Zalo và YouTube. Loại Trang web mở một địa chỉ đích." },
      ],
      related: [{ label: "Chuyển một URL thành mã QR", href: "/tao-ma-qr-tu-link" }, { label: "Gộp nhiều link vào một mã QR", href: "/guides/qr-code-link-page" }, { label: "Tạo QR mời đánh giá Google", href: "/guides/google-review-qr-code" }],
    },
  },
  "/tao-ma-qr-hinh-anh": {
    vi: {
      kind: "landing", task: "QR hình ảnh", eyebrow: "Bộ sưu tập ảnh",
      title: "Tạo mã QR cho hình ảnh",
      description: "Chia sẻ một ảnh qua liên kết hoặc tạo bộ sưu tập tối đa 10 ảnh trong QR STUDIO. Người quét mở ảnh trên điện thoại bằng cùng một mã QR.",
      lead: "Nếu ảnh đã có đường link, bạn có thể tạo QR cho link đó bằng gói Free. Nếu muốn tải nhiều ảnh lên và chọn thứ tự hiển thị, hãy mở bộ sưu tập trong workspace từ gói Pro.",
      primaryCta: { label: "Tạo bộ sưu tập trong workspace", href: "/workspaces?createQr=gallery" },
      secondaryCta: { label: "Tạo QR từ link ảnh", href: "/tao-ma-qr-tu-link#tao-qr" },
      image: "/marketing/guides/qr-code-image-gallery-vi.png",
      imageAlt: "Biểu mẫu bộ sưu tập với tiêu đề và các ảnh sản phẩm đã tải lên",
      highlights: [
        { title: "Một ảnh đã có link", body: "Mở link trong cửa sổ riêng tư. Nếu thấy yêu cầu đăng nhập, hãy kiểm tra lại quyền chia sẻ ở nơi lưu ảnh." },
        { title: "Nhiều góc chụp", body: "Tải tối đa 10 ảnh vào bộ sưu tập. Đặt ảnh toàn cảnh lên đầu để khách nhận ra sản phẩm ngay khi quét." },
        { title: "Xem trên điện thoại", body: "Quét bản mã đã lưu và lướt tới ảnh cuối để kiểm tra thứ tự, hướng ảnh và tốc độ tải." },
      ],
      sections: [
        { title: "Chia sẻ album tại quầy", steps: ["Mở bộ sưu tập trong workspace và nhập tên album mà khách sẽ nhìn thấy.", "Thêm ảnh theo thứ tự muốn kể, chẳng hạn toàn cảnh, chi tiết rồi đến các màu.", "Lưu mã QR, tải hình mã và quét thử bằng điện thoại trước khi dán lên kệ."] },
      ],
      faq: [
        { question: "Ảnh trong điện thoại có dùng ngay làm đường link được không?", answer: "Ảnh cần có địa chỉ mà điện thoại của người quét truy cập được. Hãy tải ảnh lên bộ sưu tập hoặc lấy link chia sẻ từ nơi bạn lưu ảnh." },
        { question: "Người xem cần quyền gì để mở ảnh Drive?", answer: "Quyền xem do Google Drive quản lý. Hãy thử bằng một tài khoản có cùng quyền với khách trước khi phát hành mã." },
      ],
      related: [{ label: "Cách sắp xếp và kiểm tra bộ sưu tập", href: "/guides/qr-code-image-gallery" }, { label: "Chia sẻ ảnh và thư mục Google Drive", href: "/guides/google-drive-qr-code" }, { label: "So sánh gói", href: "/pricing" }],
    },
  },
  "/tao-ma-qr-wifi": {
    vi: {
      kind: "landing", task: "QR Wi-Fi", eyebrow: "Wi-Fi cho khách",
      title: "Tạo mã QR Wi-Fi cho mạng khách",
      description: "Tạo mã QR Wi-Fi từ tên mạng, kiểu bảo mật và mật khẩu trong workspace Pro. In mã để khách quét tại bàn hoặc quầy và kết nối bằng điện thoại.",
      lead: "Mở biểu mẫu Wi-Fi trong workspace từ gói Pro, nhập tên và mật khẩu của mạng khách. Khi quét mã, điện thoại hỗ trợ sẽ hiện tên mạng để khách xác nhận kết nối.",
      primaryCta: { label: "Mở biểu mẫu Wi-Fi trong workspace", href: "/workspaces?createQr=wifi" },
      secondaryCta: { label: "Xem gói hỗ trợ Wi-Fi", href: "/pricing" },
      image: "/marketing/guides/wifi-qr-code-vi.png",
      imageAlt: "Biểu mẫu Wi-Fi với tên mạng khách, kiểu bảo mật và ô mật khẩu",
      highlights: [
        { title: "Tên mạng", body: "Nhập đúng SSID, kể cả chữ hoa, chữ thường và khoảng trắng. Chọn mạng khách mà bạn muốn chia sẻ." },
        { title: "Kiểu bảo mật", body: "Đối chiếu với cấu hình router trước khi nhập mật khẩu. Chỉ bật tùy chọn mạng ẩn nếu router đang ẩn SSID." },
        { title: "Vị trí đặt mã", body: "Ai có hình mã đều có thể đọc thông tin mạng. Đặt mã ở nơi dành cho khách được phép kết nối." },
      ],
      sections: [
        { title: "Thử trước khi in cho cả cửa hàng", steps: ["Lưu mã Wi-Fi trong workspace rồi tải hình mã.", "Dùng điện thoại chưa lưu mạng để quét và đối chiếu đúng tên Wi-Fi.", "Xác nhận kết nối và mở một trang web. Nếu đổi tên mạng hoặc mật khẩu, tạo mã mới và thay bản đã dán."] },
      ],
      faq: [
        { question: "Tạo mã QR khi mạng khách đang mở được không?", answer: "Có. Chọn kiểu mạng mở nếu router cho phép kết nối mà không cần mật khẩu." },
        { question: "Có xem được số lượt khách kết nối qua mã không?", answer: "Mã Wi-Fi chứa thông tin mạng trực tiếp. Bạn có thể xem thiết bị kết nối trong hệ thống quản trị Wi-Fi nếu router hỗ trợ." },
      ],
      related: [{ label: "Hướng dẫn kiểm tra QR Wi-Fi trên điện thoại", href: "/guides/wifi-qr-code" }, { label: "In QR cho quầy và bàn", href: "/guides/print-qr-code" }, { label: "Tạo mã QR menu nhà hàng", href: "/qr-code-menu" }],
    },
  },
} satisfies Record<string, { vi: LandingPageContent }>;
