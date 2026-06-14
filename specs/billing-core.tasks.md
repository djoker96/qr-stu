# Implementation Tasks: Billing Core

> Phase 3 spec-driven. Input: `billing-core.spec.md` + `billing-core.plan.md` + `docs/04_decisions.md`.
> Mỗi task ≤5 file, TDD (test RED trước). Test cmd: `bun test packages/billing-core`.

## Architecture decisions (nhắc lại)
- Tiền = integer minor unit (đồng VND), không float.
- PaymentGateway interface trước adapter (C4 trước C6).
- Webhook idempotency = unique `(gateway, event_id)`, insert-first.
- State machine pure, reject nhảy bậc.
- Gateway MVP: VNPAY/MoMo/ZaloPay. Stripe out-of-scope.

---

## Phase A: Foundation (tuần tự)

### Task 1: DB schema billing
**Description:** Định nghĩa schema Drizzle 8 bảng billing + migration.
**Acceptance:**
- [ ] Bảng `plans, subscriptions, payment_sessions, payments, invoices, coupons, webhook_logs, usage_counters`.
- [ ] `webhook_logs` unique `(gateway, event_id)`; tiền cột integer; mọi bảng có `workspace_id`.
- [ ] `payment_sessions` có `status, expires_at`.
**Verify:** `bun run db:migrate` sạch; test unique constraint reject duplicate `(gateway,event_id)`.
**Dependencies:** None
**Files:** `packages/db/schema.ts`, `packages/db/migrations/*`, `packages/db/tests/schema.test.ts`
**Scope:** M

### Task 2: PaymentGateway interface + fake gateway
**Description:** Abstraction `PaymentGateway` (`createCheckout`, `verifyWebhook`, `parseEvent`) + fake impl để test contract.
**Acceptance:**
- [ ] Interface không import gateway cụ thể nào.
- [ ] FakeGateway implement đủ interface.
**Verify:** Unit test contract trên FakeGateway pass.
**Dependencies:** None (song song Task 1)
**Files:** `packages/billing-core/src/payment/gateway.ts`, `tests/payment/gateway.test.ts`
**Scope:** S

> **Checkpoint CP1 (sau Task 1-2):** migrate sạch + interface contract pass. Review schema trước khi đi tiếp (Ask-first nếu đổi schema).

---

## Phase B: Pure domain (song song được — batch A)

### Task 3: Plans & pricing + proration
**Description:** Hardcode tier (`04_decisions §1`), `getLimits(tier)`, `calcProration(old, new, daysLeft)`.
**Acceptance:**
- [ ] `getLimits` trả đúng quota Free/Pro/Business/Enterprise.
- [ ] Proration áp ngay + theo ngày; nâng = credit phần chưa dùng.
**Verify:** Unit test limits + proration math (integer, không float).
**Dependencies:** None
**Files:** `src/plans.ts`, `tests/plans.test.ts`
**Scope:** S

### Task 4: Subscription state machine
**Description:** `TRANSITIONS` map + `transition(from,to)` reject nhảy bậc. Grace 3 ngày, lifecycle states PRD §8N.4.
**Acceptance:**
- [ ] Mọi transition hợp lệ pass; mọi transition sai throw.
- [ ] Coverage 100% transition.
**Verify:** Unit test bảng transition đầy đủ (valid + invalid).
**Dependencies:** None
**Files:** `src/subscription/state-machine.ts`, `tests/subscription/state-machine.test.ts`
**Scope:** S

### Task 5: Quota enforce
**Description:** `canCreateQr(usage, limits)`, scan-vượt-vẫn-redirect-không-tính.
**Acceptance:**
- [ ] Create QR vượt limit → chặn; scan vượt → allow redirect, flag không tính.
**Verify:** Unit test biên quota.
**Dependencies:** Task 3
**Files:** `src/quota/enforce.ts`, `tests/quota/enforce.test.ts`
**Scope:** S

> **Checkpoint CP2 (sau Task 3-5):** pure domain coverage ≥90%, mọi test pass.

---

## Phase C: Payment session + adapters (song song — batch B)

### Task 6: PaymentSession + TTL 10 phút
**Description:** Tạo session, `expires_at = now+10'`, `expire()`, sinh data màn thanh toán (STK/nội dung CK/QR payload). QR render gọi `packages/qr`.
**Acceptance:**
- [ ] Session mới status=pending, TTL 10 phút.
- [ ] Quá hạn → expired; sinh đủ data hiển thị.
**Verify:** Unit test TTL (inject clock, không dùng Date.now thật trong test), expire logic.
**Dependencies:** Task 1, Task 2
**Files:** `src/payment/session.ts`, `tests/payment/session.test.ts`
**Scope:** M

### Task 7: Adapter VNPAY
**Description:** HMAC signature build/verify theo docs VNPAY (source-driven). Map response→WebhookEvent.
**Acceptance:**
- [ ] Sign + verify round-trip đúng theo spec VNPAY.
- [ ] Sai chữ ký → reject.
**Verify:** Unit test signature với fixture từ docs; mock HTTP boundary.
**Dependencies:** Task 2
**Files:** `src/payment/adapters/vnpay.ts`, `tests/payment/adapters/vnpay.test.ts`
**Scope:** M

### Task 8: Adapter MoMo
**Description:** Như Task 7 cho MoMo.
**Acceptance/Verify:** signature round-trip + reject sai chữ ký (fixture MoMo).
**Dependencies:** Task 2
**Files:** `src/payment/adapters/momo.ts`, `tests/.../momo.test.ts`
**Scope:** M

### Task 9: Adapter ZaloPay
**Description:** Như Task 7 cho ZaloPay.
**Acceptance/Verify:** signature round-trip + reject sai chữ ký (fixture ZaloPay).
**Dependencies:** Task 2
**Files:** `src/payment/adapters/zalopay.ts`, `tests/.../zalopay.test.ts`
**Scope:** M

> **Checkpoint CP3 (sau Task 6-9):** session TTL test pass; 3 adapter signature round-trip pass (sandbox). **source-driven review** docs cổng.

---

## Phase D: Integration (tuần tự — rủi ro cao nhất)

### Task 10: Webhook/IPN ingest + idempotency
**Description:** verify signature → insert idempotency key (trùng=no-op 200) → map event → drive state machine → activate/expire sub. **Core tiền bạc.**
**Acceptance:**
- [ ] Cùng `(gateway,event_id)` gửi 2 lần → đúng 1 side-effect, lần 2 return 200 no-op.
- [ ] Sai signature → reject + log.
- [ ] IPN trễ sau expired: khớp→activate, lệch→refund+alert (Q4).
**Verify:** Integration test real Postgres (Testcontainers); concurrent same-event test.
**Dependencies:** Task 1, 4, 6, 7, 8, 9
**Files:** `src/webhook/ingest.ts`, `tests/webhook/ingest.integration.test.ts`
**Scope:** M

### Task 11: Invoice generate
**Description:** Tạo record invoice + data PDF (tax info §8N.6: tên cty, MST, địa chỉ, email).
**Acceptance:**
- [ ] Invoice gắn payment thành công; có đủ tax field.
**Verify:** Unit test invoice data; snapshot PDF data (review).
**Dependencies:** Task 1, Task 10
**Files:** `src/invoice/generate.ts`, `tests/invoice/generate.test.ts`
**Scope:** S

### Task 12: API route handlers (apps/web)
**Description:** Route mỏng delegate billing-core: checkout (tạo session), webhook `[gateway]`, billing page data, đổi gói.
**Acceptance:**
- [ ] `POST /api/checkout` → trả data màn thanh toán.
- [ ] `POST /api/webhooks/[gateway]` → gọi ingest, đúng idempotent.
- [ ] Nâng/hạ gói gọi proration.
**Verify:** Integration test route → billing-core; e2e checkout sandbox per cổng.
**Dependencies:** Task 6, 10, 11
**Files:** `apps/web/app/api/checkout/route.ts`, `apps/web/app/api/webhooks/[gateway]/route.ts`, `apps/web/app/api/billing/*`, tests
**Scope:** M

> **Checkpoint CP4 (sau Task 10):** idempotency integration pass + reconciliation Q4 test → **security-auditor audit** (OWASP + payment + signature).
> **Checkpoint CP5 (sau Task 12):** e2e checkout per cổng (sandbox) → **`/ship` GO/NO-GO** + rollback trước production.

---

## Tổng kết thứ tự
```
[1,2] → CP1 → [3∥4∥5] → CP2 → [6, 7∥8∥9] → CP3 → 10 → CP4 → 11 → 12 → CP5
```
- 12 task, đa số S/M, ≤5 file/task.
- High-risk sớm trong Phase D (Task 10) sau khi nền vững — fail fast ở idempotency.
- Song song: (3,4,5) và (7,8,9); Task 6 song song với adapter sau khi có C1+C2.

## Trạng thái build (2026-06-14)
| Task | Status | Ghi chú |
|---|---|---|
| 1 schema | ✅ **done** | migrate thật vào Postgres (docker-compose); 12 bảng; idempotency unique `(gateway,event_id)` verify reject duplicate. |
| 2 gateway interface + fake | ✅ done | contract test pass |
| 3 plans + proration | ✅ done | `prorationCredit`/`upgradeAmountDue` + test |
| 4 state machine | ✅ done | reject nhảy bậc, grace 3d |
| 5 quota enforce | ✅ done | canCreateDynamicQr / shouldCountScan |
| 6 PaymentSession TTL | ✅ done | TTL 10' + isExpired (clock inject) + `prepareCheckout` persist DB (integration test) |
| 7 adapter VNPAY | ⛔ blocked | cần spec chữ ký + sandbox creds VNPAY |
| 8 adapter MoMo | ⛔ blocked | cần creds MoMo |
| 9 adapter ZaloPay | ⛔ blocked | cần creds ZaloPay |
| 10 webhook ingest | ✅ **done** | idempotency insert-first + reconciliation Q4; **integration test real Postgres 5/5 pass** (duplicate→1 side-effect, amount mismatch→refund, fail→ignore) |
| 11 invoice | ✅ **done** | `createInvoice` + `invoiceNumber` (INV-YYYYMM-xxxxxx) + tax info §8N.6; integration test |
| 12 routes | ✅ **done** | `POST /api/checkout` (tạo session + render QR), `POST /api/webhooks/[gateway]` (verify→ingest, idempotent 200, sig sai→400). Adapter registry + stub (501 cho chưa-impl). Web build pass. |

**Test:** 34/34 pass (29 unit + 5 integration real Postgres), typecheck sạch (db, billing-core, qr, redirect), **web build pass** (routes `/api/checkout`, `/api/webhooks/[gateway]`). Postgres+Redis qua `docker-compose.yml`.

## Blocker còn lại
1. **Sandbox creds + docs chữ ký** VNPAY/MoMo/ZaloPay → Task 7-9 adapter (KHÔNG tự bịa scheme HMAC). Route webhook trả 501 `adapter_not_implemented` cho tới khi có adapter thật.

## Next
- Task 7-9 adapter khi có creds (thay StubAdapter trong `payment/adapters/registry.ts`).
- CP4 **security-auditor audit** webhook ingest (OWASP + payment + signature).
- CP5 `/ship` GO/NO-GO trước production.
