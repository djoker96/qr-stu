import type { LandingPageContent } from "./marketing-content";

export const VI_QR_LANDINGS = {
  "/tao-ma-qr-hinh-anh": {
    vi: {
      kind: "landing", task: "QR hình ảnh", eyebrow: "Bộ sưu tập ảnh",
      title: "Tạo mã QR cho hình ảnh",
      description: "Chia sẻ một ảnh qua liên kết hoặc tạo bộ sưu tập tối đa 10 ảnh trong QR STUDIO. Người quét mở ảnh trên điện thoại bằng cùng một mã QR.",
      lead: "Nếu ảnh đã có đường link, bạn có thể tạo QR cho link đó bằng gói Free. Nếu muốn tải nhiều ảnh lên và chọn thứ tự hiển thị, hãy mở bộ sưu tập trong workspace từ gói Pro.",
      primaryCta: { label: "Tạo bộ sưu tập trong workspace", href: "/workspaces?createQr=gallery" },
      secondaryCta: { label: "Tạo QR từ link ảnh", href: "/?type=url#tao-qr" },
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
