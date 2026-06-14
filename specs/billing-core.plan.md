# Plan kỹ thuật: Billing Core

> Phase 2 của spec-driven. Input: `specs/billing-core.spec.md` + `docs/04_decisions.md`.
> Persona chủ lực: **security-auditor** + api-and-interface-design + source-driven-development.

## Components & dependencies

```
[C1] db schema (billing)
        │
        ├──────────────┬───────────────┬──────────────┐
        ▼              ▼               ▼              ▼
[C2] plans &     [C3] subscription  [C4] payment    [C7] quota
     pricing          state machine      gateway          enforce
        │              │                  interface        │
        │              │                  │                │
        │              │            ┌─────┴─────┐          │
        │              │            ▼           ▼          │
        │              │      [C5] payment  [C6] adapters  │
        │              │           session       vnpay/    │
        │              │           (TTL 10')     momo/zalo  │
        │              │            │           │          │
        └──────────────┴────────────┴───────────┘          │
                       ▼                                    │
              [C8] webhook/IPN ingest ◄────────────────────┘
              (verify + idempotency + dispatch)
                       │
                       ▼
              [C9] invoice generate
                       │
                       ▼
              [C10] api route handlers (apps/web)
```

## Build order (theo dependency, TDD mỗi bước)

### Sequential (nền tảng — phải có trước)
1. **C1 — DB schema** (`packages/db/schema.ts`)
   - Bảng: `plans`, `subscriptions`, `payment_sessions`, `payments`, `invoices`, `coupons`, `webhook_logs`, `usage_counters`.
   - `webhook_logs` unique `(gateway, event_id)`. Tiền integer minor unit. Mọi bảng có `workspace_id`.
   - Verify: migration chạy sạch, unique constraint test.

2. **C4 — PaymentGateway interface** (`payment/gateway.ts`)
   - Định nghĩa abstraction trước adapter. `createCheckout`, `verifyWebhook`, `parseEvent`.
   - Verify: fake gateway implement interface, unit test contract.

### Parallel batch A (sau C1+C4 — độc lập nhau)
3. **C2 — plans & pricing** (`plans.ts`) — hardcode tier từ `04_decisions §1`, hàm `getLimits(tier)`, prorate calc. Pure → unit test.
4. **C3 — subscription state machine** (`subscription/state-machine.ts`) — `TRANSITIONS` map, reject nhảy bậc. Pure → unit test mọi transition.
5. **C7 — quota enforce** (`quota/enforce.ts`) — `canCreateQr(usage, limits)`, scan-vượt-vẫn-redirect. Pure → unit test.

### Parallel batch B (sau C4)
6. **C5 — PaymentSession** (`payment/session.ts`) — tạo session, TTL 10 phút, `expire()`, sinh data màn thanh toán (STK/nội dung/QR payload). QR render gọi `packages/qr`.
7. **C6 — adapters** (`adapters/vnpay|momo|zalopay.ts`) — HMAC signature build/verify per cổng. **Bám docs chính thức từng cổng** (source-driven). Mock HTTP boundary.

### Sequential (tích hợp — sau batch A+B)
8. **C8 — webhook/IPN ingest** (`webhook/ingest.ts`) — verify signature → insert idempotency key (unique, trùng=no-op 200) → map event → drive C3 state machine → activate/expire sub. **Core rủi ro tiền bạc.**
9. **C9 — invoice** (`invoice/generate.ts`) — tạo record + data PDF (tax info §8N.6).
10. **C10 — route handlers** (`apps/web/.../webhooks/[gateway]/route.ts` + checkout/billing endpoints) — mỏng, delegate billing-core.

## Risks & mitigation
| Risk | Mitigation |
|---|---|
| Double-charge / double-activate | Idempotency key `(gateway,event_id)` insert-first; test gửi event 2 lần = 1 side-effect. |
| Signature giả mạo webhook | Verify HMAC trước mọi xử lý; reject + log nếu sai. security-auditor review C6+C8. |
| IPN trễ sau session expired | C8 xử reconciliation theo Q4: khớp→activate, lệch→refund+alert. |
| State nhảy bậc (vd expired→active sai) | State machine pure, reject transition ngoài `TRANSITIONS`; coverage 100% transition. |
| Sai số tiền (float) | Money = integer minor unit; lint cấm float cho tiền; test prorate. |
| Adapter cổng đổi API | Bám docs chính thức (source-driven), adapter cô lập sau interface C4. |
| Race: nhiều IPN/đồng thời 1 sub | DB transaction + idempotency; test concurrent. |

## Verification checkpoints
- **CP1 (sau C1+C4):** schema migrate sạch + interface contract test pass. → review schema (Ask-first nếu đổi).
- **CP2 (sau batch A):** state machine + quota + plans 100% unit pass, coverage ≥90%.
- **CP3 (sau batch B):** session TTL test (expire đúng 10'), adapter signature round-trip test per cổng (sandbox).
- **CP4 (sau C8):** idempotency integration test (real Postgres) — cùng event 2 lần = 1 side-effect; reconciliation Q4 test. → **security-auditor audit** (OWASP + payment).
- **CP5 (sau C10):** end-to-end checkout flow per cổng (sandbox) + `/ship` gate trước production.

## Parallel vs sequential summary
- Tuần tự bắt buộc: C1 → C4 → [batch A∥B] → C8 → C9 → C10.
- Song song được: (C2,C3,C7) cùng lúc; (C5,C6) cùng lúc.
- Critical path: C1 → C4 → C6 → C8 → C10 (adapter + ingest là nút thắt rủi ro nhất).

## Next: Phase 3 (Tasks)
Break mỗi component thành task ≤5 file, acceptance + verify rõ. Chạy `/plan` (planning-and-task-breakdown) để sinh backlog có thứ tự + dependency graph.
