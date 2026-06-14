# Spec: Billing Core

> Module 8N + §12.2 + §15 + §16 PRD. Quyết định số: `docs/04_decisions.md`.

## Objective
Xây lớp billing độc lập gateway cho QR SaaS: quản lý plan, subscription lifecycle, thanh toán đa cổng VN (VNPAY/MoMo/ZaloPay), webhook/IPN idempotent, và quota enforcement gắn với tier.

> **Phương thức MVP:** chỉ VNPAY, MoMo, ZaloPay. Stripe (thẻ quốc tế) **out-of-scope hiện tại** — thêm sau qua adapter, không sửa core.

### Checkout flow (chốt)
```
Chọn plan + chu kỳ (tháng/năm)
      │
      ▼
Chọn cổng (VNPAY / MoMo / ZaloPay)
      │
      ▼
Tạo PaymentSession (status=pending, expires_at = now + 10 phút)
      │
      ▼
Hiện màn thanh toán: số tài khoản / nội dung CK / mã QR thanh toán
      │
      ├─ User thanh toán trong 10 phút → IPN/webhook về → verify → session=paid → subscription active
      │
      └─ Quá 10 phút chưa trả → session=expired → user tạo lại
```
- PaymentSession có TTL 10 phút (`expires_at`); job/check hết hạn → `expired`.
- Hoàn tất thanh toán **chỉ** khi IPN/webhook hợp lệ về (không tin client "đã trả").
- UI poll trạng thái session hoặc realtime push để chuyển màn "hoàn thành".

**User & success:**
- Billing Manager xem plan, đổi phương thức, tải invoice.
- User nâng/hạ gói → feature mở/khóa đúng sau thanh toán.
- System: **không double-charge**, webhook = source of truth, mọi transaction có internal record.

**Success criteria (testable):**
1. Webhook trùng `(gateway, event_id)` xử lý đúng 1 lần (idempotent), lần 2+ return 200 no-op.
2. Subscription chỉ chuyển state hợp lệ theo state machine; nhảy bậc bị reject.
3. Thêm gateway mới (vd Stripe sau) = thêm 1 adapter, **không sửa** billing core.
3b. PaymentSession quá 10 phút chưa paid → tự động `expired`; IPN về sau khi expired vẫn xử lý đúng (kích hoạt sub nếu tiền thật về, hoặc flag để admin xử lý) — không mất tiền user.
4. Nâng gói thành công → quota mới áp ngay; hạ gói → giữ data, khóa phần vượt quota.
5. Quota check chặn create QR khi vượt; scan vượt vẫn redirect, không tính analytics.
6. Tiền lưu integer (đồng VND / cents), không float.

## Tech Stack
- TypeScript, package `packages/billing-core` (pure domain, không import Next).
- Postgres + Drizzle ORM (`packages/db`).
- Gateway adapters: VNPAY/MoMo/ZaloPay (HTTP + HMAC signature). Stripe sau.
- IPN/webhook ingest: route handler `apps/web/app/api/webhooks/[gateway]/route.ts` → delegate billing-core.
- QR thanh toán render server-side (tái dùng `packages/qr`).
- Test: Vitest + Postgres test DB (Testcontainers) cho integration; mock chỉ ở HTTP boundary gateway.

## Commands
```
Install:  bun install
Test:     bun test packages/billing-core
Test cov: bun test packages/billing-core --coverage
Lint:     bun run lint
Migrate:  bun run db:migrate
Typecheck: bun run typecheck
```

## Project Structure
```
packages/billing-core/
  src/
    plans.ts              → định nghĩa tier + quota (docs/04_decisions §1)
    subscription/
      state-machine.ts    → Trialing→Active→Past due→Grace→Cancelled→Expired
      lifecycle.ts        → upgrade/downgrade/cancel/renew
    payment/
      gateway.ts          → interface PaymentGateway (abstraction)
      session.ts          → PaymentSession + TTL 10 phút + expire
      adapters/
        vnpay.ts | momo.ts | zalopay.ts   (stripe.ts: sau)
    webhook/
      ingest.ts           → verify signature + idempotency + dispatch
    quota/
      enforce.ts          → check trước create QR / scan ingest
    invoice/
      generate.ts         → invoice record + PDF data
  tests/                  → unit + integration (DAMP, state-based)
packages/db/
  schema.ts               → plans, subscriptions, payment_sessions, payments,
                            invoices, coupons, webhook_logs, usage_counters
apps/web/app/api/webhooks/[gateway]/route.ts
docs/adr/0003-billing-core.md
```

## Code Style
```typescript
// Gateway abstraction — billing core depends on interface, NOT concrete gateway.
export interface PaymentGateway {
  readonly name: GatewayName;
  createCheckout(input: CheckoutInput): Promise<CheckoutSession>;
  verifyWebhook(req: RawWebhook): WebhookEvent;   // throws InvalidSignatureError
}

// Tiền: integer minor unit, không float.
type Money = { amountMinor: number; currency: 'VND' | 'USD' };

// State transition rõ ràng, reject nhảy bậc.
const TRANSITIONS: Record<SubStatus, SubStatus[]> = {
  trialing:    ['active', 'cancelled', 'expired'],
  active:      ['past_due', 'cancelled'],
  past_due:    ['grace', 'active', 'cancelled'],
  grace:       ['active', 'expired', 'cancelled'],
  cancelled:   ['expired'],
  expired:     [],
};
```
- Naming: domain term exact (`subscription`, `webhook_event`, `usage_counter`).
- Pure functions cho state machine + quota; I/O ở rìa.

## Testing Strategy
- **Unit (80%):** state machine transitions, quota math, money calc, plan limits — pure, ms.
- **Integration (15%):** webhook ingest idempotency với real Postgres, subscription lifecycle end-to-end.
- **E2E (5%):** checkout flow per gateway (sandbox).
- Prove-It cho mọi bug. Test state, không test interaction. Real Postgres > mock DB; mock chỉ HTTP gateway boundary.
- Coverage billing core ≥ 90% (module rủi ro tiền bạc).

## Boundaries
- **Always:** verify webhook signature trước xử lý; idempotency key trước mọi side-effect; tiền integer; log mọi transaction + webhook; test trước commit.
- **Ask first:** thêm gateway mới; đổi schema billing; đổi quota/giá plan; đổi state machine.
- **Never:** commit secret/key gateway; trust webhook payload chưa verify; double-process event; xóa/skip test thanh toán để pass suite; nhảy state bỏ qua state machine.

## Success Criteria (Definition of Done)
- [ ] 6 success criteria mục Objective pass test.
- [ ] State machine có test cho mọi transition hợp lệ + reject mọi transition sai.
- [ ] Webhook idempotency test: gửi cùng event 2 lần → 1 side-effect.
- [ ] Adapter mới mock pass interface mà không sửa core (test bằng fake gateway).
- [ ] Quota enforce: create QR vượt limit bị chặn; scan vượt vẫn redirect.
- [ ] ADR 0003 ghi quyết định kiến trúc billing.

## Open Questions
1. ~~Stripe~~ → **CHỐT:** MVP chỉ VNPAY/MoMo/ZaloPay. Stripe thêm sau qua adapter.
2. ~~Proration~~ → **CHỐT (default):** áp ngay + prorate phần còn lại theo ngày. Nâng gói = tính credit phần chưa dùng gói cũ trừ vào gói mới; hạ gói = credit áp kỳ kế.
3. ~~Grace period~~ → **CHỐT: 3 ngày.** Gia hạn fail → state `grace`, vẫn dùng premium 3 ngày + retry thanh toán. Hết 3 ngày vẫn fail → `expired`, khóa premium (giữ data, khóa phần vượt quota).
4. ~~Refund policy~~ → **CHỐT:** refund khi user **bị trừ tiền nhưng không được nâng gói** (lỗi ở bước thanh toán / reconciliation). Quy trình: phát hiện payment thành công nhưng subscription chưa active → ưu tiên **tự động kích hoạt gói** nếu tiền+nội dung khớp; nếu không khớp/không thể cấp gói → **full refund** + log + alert admin. Không có refund tự nguyện "đổi ý" ở MVP.
5. ~~IPN sau khi session expired~~ → **CHỐT (theo Q4):** tiền+nội dung khớp → tự kích hoạt gói; không khớp → full refund + alert admin.

---
**Trạng thái spec:** 5/5 Open Questions đã chốt. Sẵn sàng Phase 2 (Plan).
