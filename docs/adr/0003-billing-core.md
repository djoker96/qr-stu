# ADR 0003 — Billing Core Architecture

- **Status:** Accepted (2026-06-14)
- **Context:** Đa cổng VN, webhook = source of truth, không được double-charge. Chi tiết: `specs/billing-core.*`.

## Decision
- **PaymentGateway interface** (`payment/gateway.ts`); adapter per cổng (VNPAY/MoMo/ZaloPay). Thêm gateway = thêm adapter, không sửa core. Stripe out-of-scope MVP.
- **PaymentSession** TTL 10 phút (pending→paid/expired). Checkout hiện STK + nội dung CK + QR thanh toán.
- **Hoàn tất chỉ khi IPN/webhook verify** (không tin client).
- **Idempotency** = unique `(gateway, event_id)` ở `webhook_logs`, insert-first; trùng → no-op 200.
- **State machine** subscription pure, reject nhảy bậc. Grace **3 ngày**.
- **Proration** áp ngay + theo ngày.
- **Refund** chỉ khi trừ tiền-không-nâng-gói: khớp→tự kích hoạt, lệch→full refund + alert.
- Tiền = **integer minor unit** (đồng VND).

## Consequences
- Logic billing test được không cần gateway thật (mock HTTP boundary).
- Cần job cron expire PaymentSession + dọn dữ liệu retention.
- security-auditor review bắt buộc tại CP4 (webhook ingest).
