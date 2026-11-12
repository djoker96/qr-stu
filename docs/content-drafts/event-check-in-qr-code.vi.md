---
status: draft
topic: S18
locale: vi
seoTitle: "QR check-in sự kiện khác QR đăng ký thế nào? | QR STUDIO"
description: "Phân biệt mã mở form đăng ký với mã định danh để soát vé và check-in. QR STUDIO chưa có bán vé hoặc xác nhận check-in chuyên dụng."
---

# QR check-in sự kiện: phân biệt đăng ký và xác nhận vào cửa

QR đăng ký mở biểu mẫu để khách gửi thông tin. QR check-in trong một hệ thống sự kiện có thể là mã định danh để nhân viên kiểm tra quyền vào cửa và cập nhật trạng thái. QR STUDIO hiện hỗ trợ QR Website dẫn tới biểu mẫu bên ngoài; chưa cung cấp bán vé, máy quét soát vé hoặc xác nhận check-in chuyên dụng.

## Xác định nhu cầu trước khi chọn công cụ

Nếu chỉ cần nhận đăng ký, một form và QR mở link có thể phù hợp. Nếu cần vé duy nhất, kiểm tra trùng, phân quyền nhân viên hoặc hoạt động khi mất mạng, chọn hệ thống sự kiện có tài liệu và bằng chứng cho những yêu cầu đó. Một hình QR riêng cho mỗi người vẫn chưa tạo ra hệ thống xác thực vé.

## Quy trình đăng ký hiện có

1. Chuẩn bị form trong dịch vụ được chọn và lấy link người trả lời.
2. Kiểm tra quyền truy cập cùng thông báo xử lý thông tin của ban tổ chức.
3. Tạo QR Website trên QR STUDIO, lưu mã và tải file theo gói.
4. Ghi cạnh mã “Quét để đăng ký”, mở thử trên mobile và kiểm tra phản hồi được ghi nhận tại form.
5. Để quy trình soát người tham dự cho hệ thống và người phụ trách đã chọn.

Không gắn nhãn “vé” hay “đã check-in” cho trang chỉ mở form. Quét mã không phải bằng chứng khách đã gửi form hoặc đã đến địa điểm.

## Cần kiểm tra gì ở hệ thống check-in bên ngoài?

- Người nào được tạo, thu hồi và quét vé?
- Vé chia sẻ hoặc quét lại được xử lý thế nào?
- Nhân viên đối chiếu danh tính theo quy trình nào?
- Thiết bị mất mạng hoặc không đọc được hình có phương án xử lý gì?
- Báo cáo lấy từ đâu, có thời điểm và trạng thái để đối soát không?

Các câu trả lời cần dựa vào dịch vụ đích, không suy ra từ báo cáo QR STUDIO.

## Lỗi thường gặp

Tái sử dụng một mã công khai như vé cá nhân làm sai kỳ vọng. Lấy số scan làm số người vào cửa làm sai báo cáo. Đưa dữ liệu cá nhân trực tiếp vào mã có thể khiến người nhận ngoài dự kiến đọc được. Ưu tiên mã định danh và quyền phù hợp theo thiết kế của hệ thống sự kiện đã chọn.

## Hướng dẫn có thể làm theo ngay

Xem [cách tạo QR đăng ký sự kiện](/guides/qr-code-event-registration). Bản nháp check-in chỉ được xuất bản khi đã xác định rõ phạm vi hệ thống ngoài, nguồn và quy trình thử; không tạo CTA bán vé/check-in trong QR STUDIO khi tính năng chưa tồn tại.

## Nguồn

- [Google Forms: chia sẻ form cho người trả lời](https://support.google.com/docs/answer/2839588?hl=vi).
- Cần bổ sung tài liệu chính thức của dịch vụ check-in được chọn. Chưa có kiểm thử soát vé trong đợt này.
