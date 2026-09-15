# 04 — Quyết định chốt 5 gap PRD

> Chốt ngày 2026-06-14. Số liệu là default khởi điểm, điều chỉnh được trước GA.

## Gap #1 — Plan numbers (cập nhật 2026-07-26)

> Nguồn duy nhất: `packages/billing-core/src/plans.ts`. Bảng dưới là bản chép để đọc, code mới là chuẩn.
> **Mọi hạn mức tính theo TÀI KHOẢN** (chủ workspace — `workspaces.owner_id`), cộng dồn mọi workspace user đó sở hữu. Quota quét reset theo tháng.
> **Hạn mức QR KHÔNG phân biệt tĩnh/động** (2026-07-26): chỉ còn một con số `qrLimit`. Trước đó Free có `dynamicQrLimit: 0` trong khi route `POST /qr` mặc định tạo dynamic cho mọi loại trừ wifi — Free thực tế không tạo được QR nào. Nay Free = 3 QR bất kỳ loại, dùng được QR động.

| | Free | Pro (Phổ biến) | Premium | Enterprise (sắp ra mắt) |
|---|---|---|---|---|
| Giá / tháng | 0đ | 149.000đ | 229.000đ | Liên hệ |
| Giá / tháng khi trả năm | 0đ | 99.000đ | 159.000đ | Liên hệ |
| Workspace | 1 | 5 | 10 | tuỳ chỉnh |
| Mã QR (tĩnh hoặc động) | 3 | 50 | ∞ | ∞ |
| Chiến dịch | 1 | 5 | 20 | tuỳ chỉnh |
| Lượt quét / tháng | 1.000 | 100.000 | ∞ | ∞ |
| Thành viên | 1 | 5 | 20 | tuỳ chỉnh |
| Loại QR | url, pdf, links | tất cả | tất cả | tất cả |
| Xuất file | png, jpeg @512 | tất cả | tất cả | tất cả |
| Tạo hàng loạt | ✗ | ✓ | ✓ | ✓ |
| Thương hiệu & tên miền | ✗ | ✗ | ✗ | ✓ |
| Tích hợp & API & Webhook | ✗ | ✗ | ✗ | ✓ |
| Analytics nâng cao (realtime / geo / bản đồ) | ✗ | ✓ | ✓ | ✓ |
| Khoảng ngày thống kê | chỉ 7 ngày | tất cả | tất cả | tất cả |
| Xuất báo cáo | ✗ | ✓ | ✓ | ✓ |

- Annual = 12 × giá-tháng-trả-năm (giảm tối đa 34%).
- Vượt quota: chặn create QR mới + cảnh báo upsell; scan vượt → vẫn redirect nhưng không tính analytics + email cảnh báo (tránh hỏng QR đã in).
- Bảng `plans` trong DB không còn reader nào — mọi hạn mức đọc từ `PLANS`.

## Gap #2 — Định nghĩa "unique scan"
- **Unique scan** = distinct theo `(qr_id, visitor_hash, ngày)`.
- `visitor_hash` = hash(IP + User-Agent + salt xoay theo ngày) — không lưu IP thô lâu dài (xem gap #5).
- **Repeat scan** = scan thứ 2+ cùng visitor_hash trong ngày.
- Total scan = mọi hit redirect hợp lệ (sau bot filter).

## Gap #3 — Bot filtering (must-have, không "có thể")
- Chặn theo: known bot UA list, datacenter IP range, thiếu Accept header, prefetch (`Sec-Purpose: prefetch`), HEAD request.
- Bot hit → vẫn redirect (không hỏng UX) nhưng gắn cờ `is_bot=true`, **không tính vào quota/analytics**.
- Rate limit per IP cho redirect endpoint chống scan-flood abuse free plan.

## Gap #4 — Idempotency payment webhook
- Mỗi webhook lưu `webhook_logs` với unique key = `(gateway, event_id)`.
- Xử lý: insert key trước (unique constraint) → nếu trùng = đã xử lý, bỏ qua (return 200).
- Verify signature trước khi xử lý. State transition subscription qua state machine (Trialing→Active→Past due→Grace→Cancelled→Expired), không nhảy bậc tùy tiện.
- Mọi transaction có internal record; webhook = source of truth (PRD §15.2).

## Gap #5 — Privacy / retention (theo tier)
- **Raw scan events:** Free 30 ngày, Pro 12 tháng, Premium+ 24 tháng.
- **Aggregate** (count theo ngày/QR): giữ vĩnh viễn (không chứa PII).
- **IP:** chỉ giữ dạng hash; IP thô xóa/anonymize sau 30 ngày.
- **Consent:** banner cho geo/analytics tracking; cơ chế export + delete dữ liệu người dùng (PRD §13.5, §8Q.4).
- Job cron dọn dữ liệu quá hạn theo tier.

---

## Billing core — quyết định bổ sung (từ spec)
| # | Quyết định |
|---|---|
| **Gateway MVP** | Chỉ **VNPAY / MoMo / ZaloPay**. Stripe (thẻ quốc tế) out-of-scope, thêm sau qua adapter, không sửa core. |
| **Checkout flow** | Chọn plan+chu kỳ → chọn cổng → tạo `PaymentSession` (TTL **10 phút**) → hiện STK + nội dung CK + QR thanh toán → user trả → **IPN/webhook verify** mới hoàn tất. Không tin client. |
| **PaymentSession** | status: pending → paid / expired. Quá 10 phút chưa trả → expired, user tạo lại. |
| **Proration** | Nâng/hạ gói: áp ngay + **prorate theo ngày**. Nâng = credit phần chưa dùng trừ vào gói mới; hạ = credit áp kỳ kế. |
| **Grace period** | **3 ngày**. Gia hạn fail → state `grace`, vẫn dùng premium 3 ngày + retry. Hết 3 ngày fail → `expired`, khóa premium (giữ data). |
| **Refund** | Chỉ khi **trừ tiền nhưng không nâng gói** (lỗi thanh toán/reconciliation). Tiền+nội dung khớp → tự kích hoạt gói; không khớp → **full refund** + log + alert admin. Không refund "đổi ý" ở MVP. |
| **IPN trễ** | IPN về sau khi session expired (trả phút 11): xử theo Refund — khớp thì kích hoạt, không thì refund. |

> Thuật ngữ: **IPN** (Instant Payment Notification) = thông báo tự động cổng gửi về server khi giao dịch xong; bằng chứng thanh toán thật duy nhất (đồng nghĩa webhook trong context billing).

---
**Trạng thái:** 5/5 gap PRD + 7 quyết định billing đã chốt → spec billing core đầy đủ, sẵn sàng Plan.
