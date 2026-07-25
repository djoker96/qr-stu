export const metadata = {
  title: "Điều khoản dịch vụ",
  description: "Điều kiện sử dụng QRStudio: tài khoản, thanh toán, nội dung bị cấm và giới hạn trách nhiệm.",
};

const SECTIONS = [
  {
    h: "Tài khoản",
    p: [
      "Bạn chịu trách nhiệm giữ an toàn thông tin đăng nhập và mọi hoạt động phát sinh dưới tài khoản của mình. Chủ workspace chịu trách nhiệm cho thành viên mà họ mời vào.",
      "Tài khoản dành cho tổ chức phải do người có thẩm quyền đại diện tạo lập.",
    ],
  },
  {
    h: "Thanh toán và hạn mức",
    p: [
      "Gói trả phí tính theo chu kỳ tháng hoặc năm, thu trước. Huỷ có hiệu lực vào cuối chu kỳ đang dùng, phần đã trả không hoàn lại trừ trường hợp lỗi từ phía chúng tôi.",
      "Vượt hạn mức lượt quét không phát sinh phí. Mã QR vẫn chuyển hướng bình thường, chỉ số liệu thống kê ngừng ghi nhận cho tới kỳ tiếp theo.",
      "Giá đã bao gồm VAT. Chúng tôi báo trước tối thiểu 30 ngày nếu điều chỉnh giá.",
    ],
  },
  {
    h: "Nội dung bị cấm",
    p: [
      "Không dùng mã QR để trỏ tới phần mềm độc hại, trang lừa đảo giả mạo tổ chức khác, nội dung khiêu dâm trẻ em, hàng cấm hoặc nội dung vi phạm pháp luật Việt Nam.",
      "Chúng tôi có thể tạm dừng một mã QR ngay khi nhận được báo cáo có cơ sở, và sẽ thông báo cho chủ workspace kèm lý do.",
    ],
  },
  {
    h: "Mã QR sau khi ngừng dịch vụ",
    p: [
      "Mã QR tĩnh chứa link trực tiếp trong ảnh nên vẫn hoạt động vĩnh viễn, không phụ thuộc vào chúng tôi.",
      "Mã QR động phụ thuộc vào dịch vụ chuyển hướng. Nếu tài khoản hết hạn, các mã này chuyển sang trang thông báo sau 30 ngày. Chúng tôi khuyến nghị xuất danh sách đích đến trước khi ngừng sử dụng.",
    ],
  },
  {
    h: "Mức độ sẵn sàng",
    p: [
      "Chúng tôi hướng tới 99,9% uptime cho dịch vụ chuyển hướng. Gói Enterprise có cam kết SLA bằng văn bản kèm cơ chế bù trừ.",
      "Bảo trì có kế hoạch được thông báo trước ít nhất 48 giờ và thực hiện ngoài giờ cao điểm.",
    ],
  },
  {
    h: "Giới hạn trách nhiệm",
    p: [
      "Trách nhiệm của chúng tôi trong mọi trường hợp không vượt quá số tiền bạn đã thanh toán trong 12 tháng liền trước sự việc.",
      "Chúng tôi không chịu trách nhiệm cho thiệt hại gián tiếp như mất doanh thu hoặc chi phí in ấn lại vật liệu.",
    ],
  },
  {
    h: "Thay đổi điều khoản",
    p: [
      "Khi có thay đổi đáng kể, chúng tôi gửi email báo trước 30 ngày. Tiếp tục sử dụng dịch vụ sau thời điểm đó được xem là bạn chấp thuận.",
    ],
  },
];

export default function TermsPage() {
  return (
    <article>
      <p className="text-[13px] font-medium tracking-wide text-muted-foreground">Pháp lý</p>
      <h1 className="mt-2 text-[38px] font-semibold leading-tight tracking-[-0.03em] max-md:text-[30px]">
        Điều khoản dịch vụ
      </h1>
      <p className="measure mt-4 text-muted-foreground">
        Cập nhật lần cuối 12 tháng 6, 2026. Câu hỏi về điều khoản gửi về legal@qrstudio.vn.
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
