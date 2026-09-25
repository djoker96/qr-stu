# T27 — Quy trình thử nghiệm QR in

Trạng thái: **BLOCKED** — đã chuẩn bị quy trình và mẫu log, chưa có kết quả in/quét vật lý. Tài liệu này không dùng ảnh tạo bởi AI hoặc kết quả quét trên màn hình làm bằng chứng.

## Mục tiêu và phạm vi

Đo khả năng đọc của cùng một payload QR trong một tập điều kiện nhỏ, có thể lặp lại. Kết quả chỉ áp dụng cho đúng máy in, vật liệu, thiết bị, ánh sáng và khoảng cách đã ghi; không suy ra một kích thước tối thiểu dùng cho mọi trường hợp.

Tham chiếu kỹ thuật: [cách tạo QR](https://www.qrcode.com/en/howto/generate.html/1000), [cấu trúc QR](https://www.qrcode.com/en/howto/code.html), [khắc phục lỗi quét](https://www.qrcode.com/en/howto/trouble.html) và [error correction](https://www.qrcode.com/en/about/error_correction.html) của DENSO Wave.

## Ma trận thử tối thiểu

- Kích thước cạnh: 15, 20, 25 và 30 mm; ghi riêng quiet zone theo số module.
- Thiết kế: đen/trắng không logo; màu thương hiệu không logo; logo chiếm 15% và 25% chiều rộng.
- Vật liệu: giấy mờ và giấy bóng nếu có; ghi máy in, chế độ in và DPI thực dùng.
- Thiết bị: ít nhất một iPhone và một Android; ghi model, hệ điều hành và ứng dụng camera.
- Điều kiện: ánh sáng ban ngày và ánh sáng yếu; khoảng cách 10, 20 và 30 cm nếu camera lấy nét được.
- Mỗi tổ hợp được thử 10 lần, đóng/mở lại camera giữa các lần. Dùng cùng payload, phiên bản QR và mức sửa lỗi khi so sánh một biến.

## Cách thực hiện

1. Tạo mẫu bằng dữ liệu demo công khai, lưu file nguồn và ghi payload, phiên bản QR, mức sửa lỗi, kích thước cùng quiet zone.
2. In ở tỷ lệ 100%; đo lại cạnh QR sau in và chụp ảnh toàn mẫu có mã định danh.
3. Với từng điều kiện, đặt thiết bị ở khoảng cách đã ghi, thử 10 lần và đo thời gian từ lúc camera nhìn rõ mẫu đến khi nhận liên kết.
4. Ghi mọi lần thất bại. Nếu đổi góc, khoảng cách, ánh sáng hoặc ứng dụng camera thì tạo dòng thử mới.
5. Mở liên kết sau khi nhận QR để tách lỗi đọc hình khỏi lỗi mạng hoặc lỗi trang đích.
6. Tổng hợp tỷ lệ thành công theo mẫu, thời gian trung vị của các lần thành công và mô tả giới hạn quan sát được. Giữ ảnh gốc tương ứng với từng `sample_id`.

## Mẫu nhật ký

| Trường | Giá trị mẫu |
|---|---|
| `sample_id` | `print-001` |
| `tested_at` | `YYYY-MM-DD HH:mm ICT` |
| `payload_or_demo_url` | URL demo, không dùng QR khách hàng |
| `qr_version` / `ecc` | Phiên bản và L/M/Q/H |
| `size_mm` / `quiet_zone_modules` | Kích thước đo sau in / số module |
| `foreground` / `background` / `logo_percent` | Màu / màu / phần trăm chiều rộng |
| `material` / `printer` / `dpi` | Vật liệu / model / DPI |
| `device` / `os` / `camera_app` | Model / phiên bản / ứng dụng |
| `lighting` / `distance_cm` | Điều kiện sáng / khoảng cách |
| `attempts` / `successes` | `10` / số lần thành công |
| `median_time_ms` | Trung vị các lần thành công |
| `destination_opened` | Có/không; ghi lỗi mạng hoặc HTTP riêng |
| `photo_paths` | Ảnh mẫu in và ảnh bố trí thử |
| `notes` | Lỗi lấy nét, lóa, méo, cắt quiet zone hoặc quan sát khác |

## Điều kiện gỡ blocker

T27 chỉ chuyển `DONE` khi ma trận đã được thực hiện trên bản in thật, log có ngày/thiết bị/ảnh đối ứng và dữ liệu không chứa QR khách hàng. T28 chỉ được soạn và xuất bản sau khi các kết quả đó được rà soát; T31 vẫn hoãn theo kế hoạch hiện tại.
