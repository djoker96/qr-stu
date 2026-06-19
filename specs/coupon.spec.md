# Spec: Coupon & Promotion (8N.7)

> PRD §8N.7. Cho phép admin tạo mã giảm giá, user áp dụng tại checkout. Phụ thuộc: Billing core 8N (✅ — `prepareCheckout`, `ingestWebhook`), Admin 8R (✅ — admin guard), `packages/db` (cần bảng `coupons`, `coupon_uses`). Persona: backend + security-auditor (không double-charge, không bypass).

## Objective
Admin tạo coupon (fixed/percent), user nhập code tại checkout → áp discount → payment session lưu discount → webhook ghi nhận use. Mọi thao tác idempotent, không double-charge.

**Success criteria (testable):**
1. **Validate coupon**: code tồn tại, chưa hết hạn, chưa exhausted (maxUses) → `{ valid: true, discountAmount, finalAmount }` hoặc error.
2. **Áp coupon tại checkout**: `prepareCheckout` nhận `couponCode?` → tính discount → lưu `couponId` + `discountAmount` trên `paymentSessions`. Nếu code không hợp lệ → checkout vẫn chạy (full price), không throw.
3. **Webhook ghi coupon use**: sau khi xử lý payment thành công → insert `couponUses` + increment `coupons.usedCount`.
4. **Admin CRUD coupon**: tạo coupon (code, discountType, discountValue, maxUses, expiresAt), list coupon.
5. **Idempotency**: cùng coupon + payment → 1 couponUses record duy nhất (unique `paymentId`).
6. **Admin validate API**: `GET /api/coupons/validate?code=X&planTier=pro&billingCycle=monthly` → preview discount.
7. **Coupon code normalization**: code luôn UPPERCASE khi lưu và tra cứu.
8. **Discount không âm**: `computeDiscount` clamp ở 0; percent floor xuống integer; fixed clamp ≤ baseAmount.

## Tech Stack
- `packages/billing-core/src/coupon/` (validate logic, pure + DB).
- `packages/db/src/schema.ts`: thêm bảng `coupons`, `coupon_uses`; thêm cột `couponId` + `discountAmount` vào `paymentSessions`.
- API routes: `apps/web/app/api/coupons/validate/route.ts`, `api/admin/coupons/route.ts`.
- Admin UI: `apps/web/app/(app)/admin/coupons/`.

## Commands
```
Test:      bun test packages/billing-core
Typecheck: bun run typecheck
Migrate:   bun run db:migrate
```

## Project Structure
```
packages/db/src/schema.ts
  + coupon_discount_type enum (fixed, percent)
  + coupons table (id, code, discountType, discountValue, maxUses, usedCount, expiresAt, createdAt)
  + coupon_uses table (id, couponId FK, workspaceId FK, paymentId FK, discountAmount, appliedAt)
  modify paymentSessions → + couponId FK, discountAmount

packages/billing-core/src/
  coupon/
    validate.ts   → computeDiscount (pure), validateCoupon (DB)
  payment/
    checkout.ts   → prepareCheckout nhận couponCode?, áp discount
  webhook/
    ingest.ts     → ghi couponUses + increment usedCount sau payment

apps/web/app/api/
  coupons/validate/route.ts      → GET preview discount (auth-gated)
  admin/coupons/route.ts         → GET list + POST create (admin-only)
  checkout/route.ts              → POST nhận couponCode? (modify)

apps/web/app/(app)/admin/coupons/
  page.tsx                       → server page
  coupons-client.tsx             → table + create form
```

## Code Style
```typescript
// Pure function — compute discount, clamp, floor
export function computeDiscount(
  baseAmount: number,
  discountType: "fixed" | "percent",
  discountValue: number,
): number {
  if (discountType === "fixed") return Math.min(discountValue, baseAmount);
  return Math.floor((baseAmount * discountValue) / 100);
}

// DB validate — check exists, expired, exhausted
export async function validateCoupon(
  db: Db, code: string, baseAmount: number, now: Date,
): Promise<CouponValidateResult> {
  const coupon = await db.query.coupons.findFirst({
    where: eq(schema.coupons.code, code.toUpperCase()),
  });
  if (!coupon) return { valid: false, error: "not_found" };
  if (coupon.expiresAt && coupon.expiresAt < now) return { valid: false, error: "expired" };
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return { valid: false, error: "exhausted" };
  // ...
}
```
- Code luôn uppercase. Tiền integer VND. Discount không âm.

## Testing Strategy
- **Unit:** `computeDiscount` fixed (clamp), percent (floor, full), zero, edge cases.
- **Integration (real Postgres):** checkout với coupon → session có discount; webhook ingest → couponUses + usedCount tăng; coupon exhausted → checkout full price; coupon hết hạn → no discount; **cross-workspace deny** (không dùng coupon sai workspace).
- **Admin API:** GET list, POST create (unique code conflict 409, validation).

## Boundaries
- **Always:** coupon code uppercase; discount clamp/floor; idempotent couponUses (unique paymentId); validate trước apply; không dùng coupon hết hạn/exhausted.
- **Ask first:** multi-coupon stacking; coupon cho free plan; coupon cho enterprise custom pricing.
- **Never:** double-use coupon; apply discount không qua validate; lưu code lowercase; trust client gửi discount amount.

## Success Criteria (Definition of Done)
- [ ] 8 success criteria pass test (unit + integration real Postgres).
- [ ] `computeDiscount` unit test: fixed clamp, percent floor, zero, full.
- [ ] Checkout với coupon → discount đúng trên session.
- [ ] Webhook ingest → couponUses + usedCount tăng.
- [ ] Coupon exhausted/expired → full price.
- [ ] Admin create/list coupon API.
- [ ] Validate API preview discount.
- [ ] Cross-workspace isolation test.

## Open Questions
1. **Coupon stacking?** Không. 1 session = 1 coupon. → CHỐT.
2. **Coupon cho annual billing?** Có. Tính discount trên `priceYearly`. → CHỐT.
3. **Coupon cho free plan?** Không. Free plan amount = 0 → không checkout được. → CHỐT.
4. **Admin có thể edit coupon sau khi tạo?** Không. Chỉ tạo mới. Nếu cần thay đổi → tạo coupon mới. → CHỐT.
5. **Export coupon uses trong admin?** MVP không. Chỉ xem usedCount. → defer.

**Trạng thái spec:** 5/5 open questions chốt default. Sẵn sàng Phase 2 (PLAN).