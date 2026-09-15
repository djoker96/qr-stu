# Báo cáo rà soát bảo mật — 2026-09-15

## Phạm vi và kết quả

Rà soát các luồng nhận dữ liệu, xác thực/phân quyền, QR và file công khai, HTTP outbound, OAuth/SSO, webhook thanh toán, upload, CSV, session/2FA, dependency và dữ liệu test. Sau sửa đổi, `bun audit` trả về 0 advisory; 557 test unit/integration và 30 test E2E đều qua.

## Phát hiện và cách xử lý

| Mức độ | Phát hiện / bằng chứng | Cách xử lý | Trạng thái |
| --- | --- | --- | --- |
| Critical | Next.js 16.2.9 nằm trong dải advisory của bản vá bảo mật tháng 8/2026. | Nâng Next.js và `eslint-config-next` lên 16.3.5; cập nhật lockfile. | Đã sửa |
| High | Bộ lọc outbound nhận IPv4 ánh xạ trong IPv6 như `::ffff:7f00:1` và `::ffff:a00:1`, cho phép đi tới loopback/private network. | Chuẩn hóa IPv6 và kiểm tra lại IPv4 được ánh xạ tại helper dùng chung; giữ DNS pinning, chặn redirect và giới hạn response 2 MB. | Đã sửa, có hồi quy |
| High | `/p/:qrId`, route landing cũ và asset public có thể mở trực tiếp mà chưa thực thi đầy đủ mật khẩu QR; asset từng được cache công khai một năm. | Chuyển route landing cũ về gate chung; kiểm tra status, hạn dùng và file tham chiếu; POST gate có rate limit; cookie ký HttpOnly, SameSite=Lax, Secure ở production, TTL 5 phút và ràng buộc với hash mật khẩu hiện tại; nội dung có quyền thay đổi trả `private, no-store`. | Đã sửa, có integration test |
| High | Asset public chưa thực thi mật khẩu và hạn dùng riêng của file. Endpoint kiểm tra mật khẩu file cũng chưa giới hạn số lần thử. | Bắt buộc token file ký, hạn 5 phút trên cả route authenticated và public; trả 410 khi file hết hạn; rate limit 10 lần/15 phút theo file và IP; response được bảo vệ dùng `private, no-store`. | Đã sửa, có integration test |
| High | Integration/E2E có thể dùng nhầm database ứng dụng trước lệnh `TRUNCATE`. | Bắt buộc `TEST_DATABASE_URL`, bỏ fallback, dùng `qr_saas_test`, user `qr_test` không có quyền superuser/tạo DB và upload tạm riêng; E2E chạy một worker vì các suite cùng reset test DB. | Đã sửa |
| Medium | API upload và cập nhật QR dựa vào ép kiểu ở một số trường. | Kiểm tra object, tên, MIME, base64, kích thước 10 MB, SVG, hạn dùng tương lai, URL HTTP(S), design và các trường patch tại biên API. | Đã sửa |
| Medium | Google OAuth chấp nhận profile không khẳng định rõ `email_verified=true`. | Chỉ tiếp tục khi provider trả `email_verified === true`. | Đã sửa, có test OIDC tương ứng |
| Medium | CSV report/audit chưa bảo vệ đồng nhất mọi ô và có thể kích hoạt công thức bảng tính. | Dùng một helper escape CSV, quote trường cần thiết và vô hiệu tiền tố công thức sau khoảng trắng. | Đã sửa, có unit test |
| Medium | Token file mới chỉ kiểm tra chữ ký, chưa ràng buộc chặt cấu trúc/thời gian. | Kiểm tra kiểu và cấu trúc đầy đủ, thời điểm phát hành, TTL và hết hạn; dùng so sánh chữ ký constant-time. | Đã sửa, có test hết hạn |
| Low | Guard admin lặp bước resolve user; API-key guard không có caller. | Guard admin dùng chung resolver; xóa module guard chết sau khi rà import/entrypoint. Route quản lý API key vẫn giữ nguyên. | Đã sửa |

## Các vùng đã kiểm tra

- Session có sliding expiry, revoke một phiên/toàn bộ; đổi mật khẩu thu hồi session; reset/magic-link dùng token một lần và kiểm tra hết hạn.
- 2FA có first-factor challenge ký, rate limit, TOTP và backup code dùng một lần.
- Workspace được scope bằng membership; test truy cập chéo workspace cho guard, QR, campaign, file và search đều qua.
- Webhook thanh toán kiểm tra chữ ký, số tiền/session và idempotency theo event; test chữ ký sai và gửi lặp đều qua.
- Upload production fail-closed khi thiếu cấu hình S3/R2; local upload có thư mục cấu hình riêng cho test.
- Không phát hiện secret được track trong phạm vi rà soát. Secret runtime/production thực tế không được đọc hoặc thay đổi.

## Dependency

Ban đầu có 57 advisory entries trên 15 package. Nhóm ảnh hưởng runtime trực tiếp là Next.js và đã được nâng lên bản vá. Wrangler được nâng trong redirect app; các advisory transitive của công cụ build được khóa về bản vá. CLI `shadcn` chỉ dùng lúc phát triển, không có caller/script runtime và kéo theo chuỗi advisory Hono/Ajv/Express, nên đã bỏ. Kết quả cuối: `bun audit --json` trả `{}`.

## Dọn file và cache

Đã xóa sau khi kiểm tra trạng thái Git và lock/process:

- `.next`: 7,8 GB cache cũ; build/dev tạo lại khi cần.
- `apps/web/.ua/.trash-1784369932`: 50 file, khoảng 2,4 MB.
- `.playwright-mcp`: 39 file log/snapshot, khoảng 320 KB.
- Ba file `settings.json.bak`: khoảng 12 KB.
- 14 file `.DS_Store` và kết quả Playwright cũ: vài chục KB.

Cache dev mới được tạo lại khoảng 161 MB sau khi server khởi động, nên dung lượng giải phóng ròng khoảng 7,6 GB. `.gitignore` và ESLint đã loại `.ua`, `.playwright-mcp` và `*.bak` để output công cụ không quay lại Git/lint/typecheck.

## Giới hạn còn lại

- Bản sao file public từng được trình duyệt cache với TTL một năm không thể bị thu hồi từ server; header mới chỉ áp dụng cho response mới.
- Phân quyền hiện được thực thi ở tầng ứng dụng và có test hồi quy; database chưa có Row Level Security. Chỉ nên bổ sung RLS nếu có client hoặc dịch vụ khác truy cập database trực tiếp.
- Chưa xác minh trực tiếp cấu hình secret, OAuth provider, S3/R2 và cổng thanh toán production. Các adapter, chữ ký và chế độ fail-closed đã được kiểm tra cục bộ bằng mock/test.
- Lint còn 15 warning không chặn build, chủ yếu navigation client, `<img>` và hook dependency trong code hiện hữu; không còn lint error.
