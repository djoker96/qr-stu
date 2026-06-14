# HANDOVER — xQRcode (QR Code SaaS)

> Tài liệu bàn giao. Cập nhật: 2026-06-14. Đọc file này trước khi code tiếp.

---

## 1. Dự án là gì
SaaS tạo/quản lý/track QR Code, free-to-paid, thị trường VN. Nguồn yêu cầu gốc: **`qr_saas_prd.md`** (22 mục, 18 module 8A–8R).
Core value: **Dynamic QR** (đổi link sau khi in) + **Analytics** + **Billing**.

3 trục rủi ro cao nhất (làm trước): Redirect service (<500ms), Billing core (webhook=source of truth), Scan pipeline (gắn quota).

---

## 2. Quy trình đang áp dụng (spec-driven, bộ `agent-skills`)
Mỗi module đi qua 4 phase **gated** (duyệt từng phase trước khi sang bước sau):
```
SPECIFY → PLAN → TASKS → IMPLEMENT
(spec)   (plan)  (tasks)  (build + TDD)
```
- Skill/command nguồn: `agent-skills/` (clone, KHÔNG nằm trong git sản phẩm). Map command→skill→persona: xem **`docs/02_ai-agent-roster.md`**.
- Module rủi ro tiền bạc/bảo mật → **security-auditor** review tại checkpoint CP4; trước production → **`/ship`** (CP5).
- TDD bắt buộc: test RED trước, real Postgres > mock, mock chỉ ở HTTP gateway boundary.
- **Không tự bịa** scheme chữ ký gateway (rủi ro bảo mật) — chờ docs/creds thật.

Tài liệu output theo thứ tự đọc:
- `docs/00_analysis.md` → `01_stack.md` → `02_ai-agent-roster.md` → `03_roadmap.md` → `04_decisions.md`
- `docs/adr/0001-stack.md`, `0002-redirect-architecture.md`, `0003-billing-core.md`
- `specs/billing-core.{spec,plan,tasks}.md`, `specs/redirect-service.spec.md`

---

## 3. Stack (chốt — `docs/01_stack.md` + ADR 0001)
- Monorepo **Bun workspaces**: `apps/*` + `packages/*`.
- **Next.js 16** (App Router) fullstack — `apps/web`.
- **Cloudflare Workers** edge redirect — `apps/redirect`.
- **Postgres + Drizzle ORM** — `packages/db` (tiền = integer minor unit, đồng VND).
- **Redis** cache/queue. Payment: **VNPAY/MoMo/ZaloPay** (Stripe out-of-scope MVP).
- QR render: `packages/qr` (`qrcode`).

### Repo structure
```
apps/web/            Next 16 (pricing page + /api/checkout + /api/webhooks/[gateway])
apps/redirect/       CF Worker edge (stub + spec) — chưa build đầy đủ
packages/db/         Drizzle schema (13 bảng) + migrations + getDb()
packages/billing-core/  plans, state-machine, quota, payment, webhook ingest, invoice, adapters
packages/qr/         render PNG/SVG
docs/                phân tích, stack, roster, roadmap, decisions, ADR
specs/               spec/plan/tasks per module
docker-compose.yml   Postgres + Redis (container xqrcode-postgres / xqrcode-redis)
agent-skills/        clone bộ skill (gitignored — KHÔNG phải sản phẩm)
```

---

## 4. Chạy local
```bash
# 1. Hạ tầng
docker compose up -d            # Postgres :5432 (qr/qr/qr_saas) + Redis :6379

# 2. Deps
bun install

# 3. Migrate DB
cd packages/db && DATABASE_URL="postgres://qr:qr@localhost:5432/qr_saas" bun run migrate

# 4. Test billing core (cần DB chạy cho integration)
DATABASE_URL="postgres://qr:qr@localhost:5432/qr_saas" bun test packages/billing-core   # 34/34 pass

# 5. Build web
cd apps/web && bun run build

# Dev
cd apps/web && bun run dev      # http://localhost:3000  (cần .env, xem .env.example)
```
Env: copy `.env.example` → `.env`, điền `DATABASE_URL`, gateway creds khi có.

---

## 5. Đã xong (code + test chạy thật)
| Hạng mục | Trạng thái |
|---|---|
| Phase 0 monorepo scaffold | ✅ web build pass |
| DB schema (13 bảng) | ✅ migrate thật vào Postgres |
| **Billing core (8N)** Task 1-6,10,11,12 | ✅ **34/34 test** (29 unit + 5 integration Postgres) |
| — plans + proration, state machine (grace 3d), quota | ✅ |
| — PaymentSession TTL 10', checkout service | ✅ |
| — **webhook ingest: idempotency `(gateway,event_id)` + reconciliation Q4** | ✅ integration-tested |
| — invoice (INV-YYYYMM-xxxxxx + tax §8N.6) | ✅ |
| — API routes `/api/checkout`, `/api/webhooks/[gateway]` | ✅ web build pass |
| docker-compose Postgres+Redis | ✅ |
| Pricing page (public site phần) | ✅ |
| Specs: billing-core (spec+plan+tasks), redirect (spec) | ✅ planning |

---

## 6. Blocker (cần input bên ngoài)
1. **Billing Task 7-9** adapter VNPAY/MoMo/ZaloPay → cần **sandbox creds + docs chữ ký** từng cổng. Hiện dùng `StubAdapter` (`packages/billing-core/src/payment/adapters/registry.ts`) → route webhook trả **501 `adapter_not_implemented`**. Thay stub bằng impl HMAC thật khi có creds. **KHÔNG tự chế scheme chữ ký.**

---

## 7. Việc tiếp theo (ưu tiên)
### Ngay (không cần creds)
1. **Redirect service** Phase 2 Plan + Phase 3 Tasks → build (`specs/redirect-service.spec.md` đã chốt 5/5 open question). Build được + test bằng Miniflare, không cần creds.
2. **8A Auth** — nền cho mọi module (bảng `users`/`user_sessions` cần bổ sung session table). Auth.js/Lucia: email+pass, Google, magic link, 2FA. Persona: **security-auditor**.
3. **8B Workspace/Team RBAC** — bảng `workspaces`/`workspace_members` đã có; cần logic invite/role/permission. Multi-tenant theo `workspace_id`.
4. **8D QR core** + **8C Dashboard** + **8E design**.
5. **8G Analytics** scan pipeline (gắn với Redirect queue consumer).

### Khi có creds
6. Billing Task 7-9 adapter → CP4 **security-auditor audit** webhook → CP5 **`/ship`**.

### Thứ tự dependency MVP (roadmap §03)
`Auth → Workspace/RBAC → QR core → Redirect edge → Scan pipeline → Analytics → Billing(✅) → Admin`

---

## 8. Quyết định quan trọng đã chốt (`docs/04_decisions.md` — đọc kỹ)
- **Plans:** Free(3 QR/1k scan) / Pro 199k(50/50k) / Business 599k(500/500k) / Enterprise custom. Annual = 10 tháng.
- **unique scan** = `(qr_id, visitor_hash, ngày)`; `visitor_hash`=hash(IP+UA+daily salt), KHÔNG lưu IP thô.
- **Bot filter** must-have: redirect vẫn chạy, flag is_bot, không tính quota.
- **Webhook idempotency** = unique `(gateway,event_id)` insert-first.
- **Retention** scan theo tier: Free 30d / Pro 12m / Business+ 24m; aggregate vĩnh viễn.
- **Checkout:** chọn cổng → PaymentSession TTL 10' → STK+nội dung+QR → IPN verify mới hoàn tất.
- **Grace 3 ngày**; **proration** áp ngay theo ngày; **refund** chỉ khi trừ-tiền-không-nâng-gói.

---

## 9. Git
- Repo init tại project root. `agent-skills/`, `node_modules`, `next-env.d.ts` gitignored.
- Commits gần nhất:
  - `scaffold QR SaaS monorepo + billing core (schema, ingest)`
  - `feat(billing): invoice + checkout/webhook API routes; rename project xQRcode`
- Convention: TDD, commit khi feature + test xanh.

---

## 10. Lưu ý gotcha
- `@qr/db` dùng **lazy `getDb()`** (không throw lúc import) — gọi `getDb()` trong route, đừng import eager client.
- Integration test tự skip nếu Postgres không reachable (`describe.skip`).
- Tiền **luôn integer** (đồng) — không float.
- Container tên `xqrcode-postgres`/`xqrcode-redis` (đã rename từ qr-*).
- `apps/redirect/wrangler.toml` cần KV id thật khi deploy CF.
