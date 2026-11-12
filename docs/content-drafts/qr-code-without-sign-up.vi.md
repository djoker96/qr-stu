---
status: draft
topic: S05
locale: vi
seoTitle: "Tạo QR không cần đăng ký: QR STUDIO hỗ trợ đến đâu?"
description: "Phân biệt thử bản xem trước với lưu và tải mã QR hoàn chỉnh. QR STUDIO cần tài khoản và workspace để lưu/tải mã."
---

# Tạo QR không cần đăng ký: có thể làm gì trên QR STUDIO?

Bạn có thể thử nhập nội dung và xem trước thiết kế trên công cụ trang chủ của QR STUDIO. Để lưu mã vào workspace và tải file của mã đã tạo, bạn cần đăng ký hoặc đăng nhập. Vì vậy, không nên quảng cáo QR STUDIO là công cụ tải QR hoàn chỉnh không cần tài khoản.

## Xem trước khác với mã đã lưu

Bản xem trước giúp chọn loại và kiểm tra thiết kế trong trình duyệt. Mã động đã lưu có bản ghi quản lý, đích và trạng thái riêng. Dùng ảnh chụp preview thay cho file tải từ mã đã lưu có thể khiến bước kiểm tra không đúng với đường dẫn sẽ phát hành.

## Quy trình hiện tại

1. Mở công cụ trang chủ, chọn loại nội dung và nhập dữ liệu demo hoặc URL công khai.
2. Xem trước ở bước thiết kế.
3. Khi cần lưu, đăng ký hoặc đăng nhập theo luồng xác nhận.
4. Hoàn tất tạo mã trong workspace, chờ thông báo thành công rồi tải định dạng được gói hỗ trợ.
5. Kiểm tra file đã tải và nội dung người nhận thực sự mở được.

Nếu quay lại sau đăng nhập, đối chiếu lại nội dung trước khi tạo. Không xem việc có ảnh preview là bằng chứng mã đã được lưu.

## Tài khoản Free có nghĩa là gì?

Free là một gói tài khoản có hạn mức, không đồng nghĩa dùng mọi loại QR hoặc mọi định dạng xuất. Hiện gói hỗ trợ Website, PDF và Danh sách liên kết, PNG/JPEG tới 512 px, cùng hạn mức mã và lượt quét theo Pricing. Kiểm tra [bảng giá](/pricing) tại thời điểm sử dụng.

## Những lỗi cần tránh

- Đóng trang khi chưa xác nhận lưu nhưng nghĩ mã đã có trong danh sách.
- Dùng ảnh preview cho chiến dịch cần đổi đích và báo cáo.
- Hứa không cần đăng ký khi hướng dẫn thực tế đi qua bước tạo tài khoản.
- Đưa URL quản trị hoặc dữ liệu nhạy cảm vào mã công khai để thử cho nhanh.

## Hướng dẫn phù hợp để dùng ngay

Đọc [quy trình tạo QR trên điện thoại và máy tính](/blog/how-to-create-a-qr-code) hoặc [tạo QR cho link Website](/guides/qr-studio-getting-started). Bài nháp này chỉ có thể trở thành trang công khai riêng nếu có giá trị khác rõ với hai hướng dẫn đó và vẫn mô tả đúng yêu cầu tài khoản.

## Nguồn

- Cấu hình gói `packages/billing-core/src/plans.ts`, luồng xác nhận/lưu và tải mã hiện có trong sản phẩm.
- [Pricing QR STUDIO](https://qr-stu.com/pricing). Không coi tài liệu bên ngoài về QR tĩnh là bằng chứng về luồng lưu/tải của QR STUDIO.
