export const metadata = {
  title: "Chính sách bảo mật",
  description: "QRStudio thu thập dữ liệu gì khi một mã QR được quét, lưu bao lâu và bạn kiểm soát ra sao.",
};

const SECTIONS = [
  {
    h: "Dữ liệu chúng tôi thu thập",
    p: [
      "Khi bạn tạo tài khoản: email, tên hiển thị và mật khẩu đã băm. Chúng tôi không lưu mật khẩu ở dạng đọc được.",
      "Khi một mã QR được quét: thời điểm quét, loại thiết bị, hệ điều hành, trình duyệt, mã quốc gia và tỉnh/thành suy ra từ địa chỉ IP, cùng nguồn giới thiệu nếu có.",
      "Chúng tôi không lưu địa chỉ IP đầy đủ của người quét. IP được băm cùng khoá bí mật xoay theo ngày, chỉ để đếm lượt quét trùng.",
    ],
  },
  {
    h: "Chúng tôi dùng dữ liệu để làm gì",
    p: [
      "Chuyển hướng lượt quét tới đúng đích, dựng báo cáo thống kê trong workspace của bạn, tính hạn mức theo gói dịch vụ và phát hiện lạm dụng như phát tán mã độc hoặc lừa đảo.",
      "Chúng tôi không bán dữ liệu quét, không dùng nó để chạy quảng cáo và không chia sẻ với bên thứ ba ngoài các nhà cung cấp hạ tầng nêu bên dưới.",
    ],
  },
  {
    h: "Bên thứ ba xử lý dữ liệu",
    p: [
      "Hạ tầng máy chủ và cơ sở dữ liệu đặt tại Singapore. Thanh toán do VNPay, MoMo và ZaloPay xử lý — chúng tôi nhận về mã giao dịch và trạng thái, không nhận số thẻ.",
      "Email giao dịch (xác minh, đặt lại mật khẩu, hoá đơn) gửi qua nhà cung cấp email của chúng tôi và chứa địa chỉ email của bạn.",
      "Biểu mẫu đăng ký có thể dùng Cloudflare Turnstile để chống lạm dụng; Turnstile nhận thông tin kỹ thuật cần thiết để xác minh yêu cầu.",
    ],
  },
  {
    h: "Thời gian lưu trữ",
    p: [
      "Bản ghi lượt quét thô lưu 24 tháng, sau đó chỉ còn số liệu tổng hợp theo ngày. Nhật ký kiểm toán workspace lưu 12 tháng.",
      "Khi bạn xoá tài khoản, dữ liệu bị xoá trong vòng 30 ngày, trừ hoá đơn phải giữ theo quy định kế toán.",
    ],
  },
  {
    h: "Quyền của bạn",
    p: [
      "Bạn xuất toàn bộ dữ liệu quét ra CSV bất cứ lúc nào trong phần Phân tích, kể cả ở gói Free.",
      "Yêu cầu truy cập, chỉnh sửa hoặc xoá dữ liệu gửi về privacy@qrstudio.vn. Chúng tôi phản hồi trong 30 ngày.",
    ],
  },
  {
    h: "Cookie",
    p: [
      "Chúng tôi dùng một cookie phiên để giữ đăng nhập, một mục localStorage để nhớ lựa chọn giao diện sáng/tối và một mục localStorage tạm thời để giữ bản nháp QR trên cùng thiết bị tối đa 7 ngày. Bản nháp không lưu mật khẩu, mật khẩu Wi‑Fi hoặc danh tính WPA‑EAP.",
      "Không có cookie quảng cáo hay theo dõi xuyên trang.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <article>
      <p className="text-[13px] font-medium tracking-wide text-muted-foreground">Pháp lý</p>
      <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
        Chính sách bảo mật
      </h1>
      <p className="measure mt-4 text-muted-foreground">
        Cập nhật lần cuối 12 tháng 6, 2026. Áp dụng cho qrstudio.vn và mọi mã QR được tạo qua dịch vụ.
      </p>

      <div className="mt-12 flex flex-col gap-10">
        {SECTIONS.map((s) => (
          <section key={s.h}>
            <h2 className="text-[19px] font-medium tracking-tight">{s.h}</h2>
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
