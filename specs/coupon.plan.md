# Plan kỹ thuật: Coupon & Promotion (8N.7)

> Phase 2. Input: `coupon.spec.md`. Input kỹ thuật chi tiết: `docs/superpowers/plans/2026-06-18-coupon.md`. Persona: backend + security-auditor (không double-charge).

## Components & dependencies
```
[C1] schema: coupons + coupon_uses tables; paymentSessions.couponId + discountAmount
        │
        ├──────────────────┬──────────────────┐
        ▼                  ▼                  ▼
[C2] validate.ts       [C3] checkout.ts    [C4] ingest.ts
(pure compute +        (nhận couponCode?,  (ghi couponUses +
 DB validate)           lưu discount         increment usedCount)
                         trên session)
        │                  │                  │
        └──────────────────┴──────────────────┘
                           │
                           ▼
                 [C5] API routes + Admin UI
              (validate preview, admin CRUD,
               checkout modify, billing UI coupon input)
```

## Build order (TDD)

### Foundation
- **C1 schema:** thêm enum `coupon_discount_type` (fixed, percent). Thêm bảng `coupons` (id, code, discountType, discountValue, maxUses, usedCount, expiresAt, createdAt) + `coupon_uses` (id, couponId FK, workspaceId FK, paymentId FK unique, discountAmount, appliedAt). Thêm cột `couponId` FK + `discountAmount` (default 0) vào `paymentSessions`. Migrate.

### Logic layer (có thể song song sau C1)
- **C2 validate:** `computeDiscount(base, type, value)` pure function — fixed clamp, percent floor. `validateCoupon(db, code, baseAmount, now)` — check exists/expired/exhausted → `CouponValidateResult`. Export từ `index.ts`.
- **C3 checkout modify:** `prepareCheckout` nhận `couponCode?` → gọi `validateCoupon` → lưu `couponId` + `discountAmount` trên session. Nếu invalid → vẫn checkout full price (không throw).
- **C4 ingest modify:** sau khi ghi payment + activate subscription → nếu session có `couponId` → insert `couponUses` + `sql\`SET usedCount = usedCount + 1\``.

### API + UI
- **C5 API routes:** `GET /api/coupons/validate` (auth-gated preview), `GET+POST /api/admin/coupons` (admin-only list+create), modify `POST /api/checkout` (nhận `couponCode?`, trả `originalAmount` + `discountAmount`).
- **C6 Admin UI:** trang `/admin/coupons` — table danh sách + create form (code, type, value, maxUses, expiresAt).
- **C7 Billing UI:** thêm coupon input + discount preview vào `billing-panel.tsx` (modify checkout flow).

## Risks & mitigation
| Risk | Mitigation |
|------|-----------|
| Double-count coupon use | Unique `(paymentId)` trên couponUses; idempotent insert |
| Coupon code SQL injection | Drizzle ORM parameterized query |
| Race exhausted (2 checkout cùng lúc) | Check + increment trong transaction; MVP chấp nhận race nhẹ |
| Discount > amount → âm | computeDiscount clamp min(0) |
| Coupon dùng sai workspace | Coupon không scope workspace — global. Chỉ validate exists/expired/exhausted |

## Verification checkpoints
- **CP1 (C1):** migrate sạch; bảng + cột mới + enum.
- **CP2 (C2):** `computeDiscount` unit test (6 cases) pass.
- **CP3 (C3,C4):** checkout + coupon → session discount; webhook → couponUses — integration real Postgres.
- **CP4 (C5,C6,C7):** API routes + admin UI + billing UI → web build → `/ship`.

## Parallel vs sequential
- Critical path: C1 → C2 → C3 → C4 → C5 → C6 → C7.
- Song song: C5 (validate + admin API) sau C2; C6 (admin UI) sau C5; C7 (billing UI) sau C5.

## Next: Phase 3 (Tasks)
Break ≤5 file/task. `/tasks`. Tham khảo `docs/superpowers/plans/2026-06-18-coupon.md` cho task chi tiết.