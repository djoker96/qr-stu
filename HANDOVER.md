# HANDOVER — xQRcode (QR Code SaaS)

> Tài liệu bàn giao. Cập nhật: 2026-06-19. Đọc file này trước khi code tiếp.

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
> Lịch sử chi tiết từng task/commit: **`log_quy_trinh.md`** (cập nhật sau mỗi task). Tổng test toàn repo hiện tại: **221 pass** (billing 34 + redirect 28 + web 5 + admin 16 + auth 60 + workspace 32 + qr-core 38 + các unit khác), monorepo typecheck sạch, web build pass.

| Hạng mục | Trạng thái |
|---|---|
| **Auth 8A** (`packages/auth`) 14/14 task + CP4 | ✅ 60 test — argon2id, session, 2FA, OAuth, reset, magic link, soft-delete |
| **Workspace/RBAC 8B** (`packages/workspace`) 8/8 + CP4 | ✅ 32 test — RBAC matrix, invite/role/transfer, tenant isolation, audit |
| **QR core 8D** (`packages/qr-core`) 9/9 + CP4 | ✅ 38 test — static/dynamic CRUD, quota, destination/status KV, bulk |
| **Design system + Shell + Dashboard 8C** (`apps/web`) | ✅ shadcn lime-green, app shell, `/dashboard` dữ liệu thật (verify e2e) |
| **Retrofit toàn bộ UI app sang shadcn** | ✅ auth (login/register/verify/reset/invite) + (app) workspaces/members/qr/settings — đồng bộ design system |
| **QR Wizard 8E** (`apps/web`) | ✅ 3-step wizard `/workspaces/[id]/qr/new` — type+content+design+export, live preview, build pass |
| **QR List nâng cao** (`apps/web`) | ✅ `/workspaces/[id]/qr` — search (debounce), filter status, sort, table/grid toggle, bulk bar, pagination |
| **QR Detail UI** (`apps/web`) | ✅ `/workspaces/[id]/qr/[qrId]` — stats 4 card, mini chart, scan table, destination edit, danger zone |
| **Auto-create personal workspace** | ✅ verify email → tự tạo workspace cá nhân nếu chưa có |
| **Analytics 8G** (`apps/web`) | ✅ `/workspaces/[id]/analytics` — 4 stat, area chart day/week/month, device/OS/hour, geo+map, realtime feed, QR filter chips |
| Phase 0 monorepo scaffold | ✅ web build pass |
| DB schema (14 bảng) | ✅ migrate thật vào Postgres (thêm `invoices`) |
| **Billing core (8N)** Task 1-6,10,11,12 | ✅ **34/34 test** (29 unit + 5 integration Postgres) |
| — plans + proration, state machine (grace 3d), quota | ✅ |
| — PaymentSession TTL 10', checkout service | ✅ |
| — **webhook ingest: idempotency `(gateway,event_id)` + reconciliation Q4** | ✅ integration-tested |
| — invoice (INV-YYYYMM-xxxxxx + tax §8N.6) | ✅ |
| — API routes `/api/checkout`, `/api/webhooks/[gateway]` | ✅ web build pass |
| **Billing UI** (`apps/web`) | ✅ BillingPanel + scroll-to-plans + **PDF invoice download** (per-invoice + download all) — `@react-pdf/renderer`, route `GET /api/workspaces/[id]/invoices/[invoiceId]/pdf`, content-disposition sanitized |
| **Redirect service (8F)** Task 1-8 TOÀN BỘ | ✅ **28/28 redirect + 5/5 web test** |
| — visitor hash (no raw IP) + bot filter | ✅ |
| — KV cache (hit/miss/warm/invalidate) + daily salt | ✅ |
| — origin warm API `/api/internal/qr/[slug]` | ✅ real Postgres |
| — hot path handler: 302, **0 DB call khi hit**, fallback/brand 410 | ✅ |
| — scan consumer → `qr_scan_events` + quota (bot/over-quota không tính) | ✅ real Postgres |
| — invalidation hook (updateQrDestination) + brand status page | ✅ |
| **Scan pipeline (8G phần)** edge → queue → consumer → DB | ✅ logic + test |
| docker-compose Postgres+Redis | ✅ |
| Pricing page (public site phần) | ✅ |
| Specs: billing-core + redirect (spec+plan+tasks đầy đủ cả 2) | ✅ |
| **Dashboard enhancements** (`apps/web`) | ✅ time-based greeting, period selector (7d/30d/90d), report export button — `7545f50` |
| **Report export** (`apps/web`) | ✅ CSV + Excel (SheetJS) từ scan data thật — `GET /api/workspaces/[id]/reports/export?format=csv\|xlsx`, content-disposition sanitized, toast thay alert — `d498d1d` |
| **Admin panel 8P/8Q** (`apps/web`) | ✅ 16 test — `/admin` stats, `/admin/users` suspend/toggleAdmin, `/admin/workspaces`, `/admin/billing` tier override; guard `requireAdmin()` luôn đọc DB |

---

## 6. Blocker (cần input bên ngoài)
1. **Billing Task 7-9** adapter VNPAY/MoMo/ZaloPay → cần **sandbox creds + docs chữ ký** từng cổng. Hiện dùng `StubAdapter` (`packages/billing-core/src/payment/adapters/registry.ts`) → route webhook trả **501 `adapter_not_implemented`**. Thay stub bằng impl HMAC thật khi có creds. **KHÔNG tự chế scheme chữ ký.**
2. **Redirect deploy (CF)** — logic+test xong, còn: tạo KV namespace + Queue thật (`wrangler.toml` REPLACE_WITH_KV_ID); impl `CacheSync` gọi CF KV REST API (hiện interface + fake test); deploy worker + consumer; **web-performance-auditor đo p95 <500ms thật** (CP3); `/ship` (CP5).

---

## 7. Việc tiếp theo (ưu tiên)
> 2 trục rủi ro cao nhất (Billing + Redirect) đã xong logic+test. Còn lại là module app thường + deploy.

### Ngay (không cần creds) — CHƯA có spec/plan/tasks, phải `/spec` trước
1. ~~**8A Auth — XONG TOÀN BỘ 14 task (Phase A-D + CP4)**~~ `packages/auth` (12 module, 60 test) + `apps/web` (17 route auth, 5 page vi, auth-guard, 4 guard test). ADR `docs/adr/0004-auth.md`. **Repo: 139 test pass, typecheck sạch, web build pass.** Còn lại CP5 `/ship` chặn bởi **creds** (Resend key, Turnstile key, Google OAuth creds, Redis thật cho rate-limit) + impl `ResendEmailSender` (hiện Noop). Nợ low: Turnstile fetch timeout, register/reset timing-enum (đã giảm nhờ Turnstile/email async). **auth-guard** (`apps/web/lib/auth-guard.ts`) dùng cho mọi module sau: `await requireUser()` trong server component / `getCurrentUser()` trong route.
2. ~~**8B Workspace/Team RBAC — XONG TOÀN BỘ 8 task (Phase A-D + CP4)**~~ `packages/workspace` (permissions/workspace/members/audit, 32 test) + `apps/web` (8 route, guard, 3 page vi). Schema thêm `workspace_invites` + `audit_logs`. ADR `docs/adr/0005-workspace-rbac.md`. Spec/plan/tasks `specs/workspace-rbac.*`. **Guard cho module sau:** `requireMembership(userId, wsId, action)` (IDOR-safe) trong `apps/web/lib/workspace-guard.ts` + `assertMember`/`checkPermission` từ `@qr/workspace`. Nợ: auto-tạo workspace cá nhân khi đăng ký (hook 8A — chưa nối); RLS để khi scale; CP5 `/ship` cần Resend cho invite email (giờ Noop).
3. ~~**8D QR core — XONG TOÀN BỘ 9 task (Phase A-D + CP4)**~~ `packages/qr-core` (content/slug/password/cache/qr/destination/bulk, 38 test) + `apps/web` (7 route, list+create UI). Schema qr_codes +10 cột. ADR `docs/adr/0006-qr-core.md`. Spec/plan/tasks `specs/qr-core.*`. Nợ: KV thật + enforce expire/scan/password ở edge (8F deploy; web hiện NoopCacheSync); scanCount sort (defer 8G); folder/campaign (module riêng). `@qr/qr-core` API: `createStatic/createDynamic/getQr/listQr/updateQr/duplicateQr/updateDestination/setStatus/bulk*`, `toPublicQr` (redact password).
4. ~~**8E QR Wizard UI — XONG**~~ `/workspaces/[id]/qr/new` — 3-step wizard (type+content / design / export+summary), live QR preview panel. `apps/web/app/(app)/workspaces/[id]/qr/new/wizard.tsx`. Nợ: logo upload thật, download thật khi có `packages/qr` render.
4b. ~~**QR Detail UI — XONG**~~ `/workspaces/[id]/qr/[qrId]` — stats 4 card + mini chart + scan table + destination inline edit + archive/delete. `detail.tsx` + `lib/qr-detail.ts`.
4c. ~~**QR List nâng cao — XONG**~~ `/workspaces/[id]/qr` — search debounce + status/sort filter + table/grid toggle + bulk bar + pagination. `list-client.tsx` + `page.tsx` đọc URL params.
4d. ~~**Auto-create workspace — XONG**~~ `verify-email` route tự tạo workspace cá nhân khi user mới verify.
5. ~~**8G Analytics UI — XONG**~~ `/workspaces/[id]/analytics` — `lib/analytics.ts` + `analytics-view.tsx`. 4 stat card + area chart (day/week/month) + donut device + OS bar + hour chart + geo table + map placeholder + realtime feed + QR filter chips. Sidebar link đã nối.
6. ~~**Admin panel 8P/8Q — XONG**~~ `/admin` (stats), `/admin/users` (search/suspend/toggleAdmin), `/admin/workspaces` (search), `/admin/billing` (filter + tier override). Guard: `isAdmin` boolean trên users table, `requireAdmin()` luôn đọc DB. 16 tests pass. Sidebar "Admin Panel" hiện khi `isAdmin=true`.

### UI / Design system (MỚI)
- **Design system = shadcn/ui lime-green** (zinc base, oklch token, Geist font) — port từ Claude Design `QR Dashboard (shadcn).html`. Setup: `apps/web/components.json`, `lib/utils.ts` (cn), `components/ui/*` (base-ui primitives — **Button KHÔNG có `asChild`**, link button dùng `buttonVariants()` trên `<Link>`). Token + @theme inline ở `app/globals.css`; dark/light no-flash ở `app/layout.tsx`.
- **App shell** `app/(app)/layout.tsx`: `AppSidebar` (workspace switcher + nav + plan/quota) + `AppTopbar`. Mọi trang trong `(app)` tự có shell.
- **8C Dashboard XONG** `/dashboard` (`app/(app)/dashboard/page.tsx` + `lib/dashboard.ts`): stats + AreaChart 14d + quota + top-QR + attention, **dữ liệu thật** từ active workspace.
- **Design flow = hybrid:** màn phức tạp (Tạo QR wizard, Analytics, Danh sách QR) → user gửi HTML design từ Claude Design (claude.ai/design) → implement chính xác; màn đơn giản tự code theo design system.
- **Retrofit XONG:** toàn bộ trang (auth + workspace/members + qr list/create + settings) đã sang shadcn + token lime-green, đồng bộ shell. Wireframe gốc tham khảo: bundle Claude Design `QR SaaS Wireframes.html` (mid-fi toàn bộ màn) — dùng khi thiết kế màn mới.
- **QR Wizard XONG:** `/workspaces/[id]/qr/new` — `apps/web/app/(app)/workspaces/[id]/qr/new/wizard.tsx` (client). 3 step: type-grid + form / design swatches / export format+size. Sticky live preview. Nợ: logo upload + download thật.

### Khi có creds / hạ tầng
5. Billing Task 7-9 adapter (thay StubAdapter) → CP4 **security-auditor audit** → CP5 `/ship`.
6. Redirect deploy CF (KV/Queue/CacheSync REST) → đo p95 → `/ship`.

### Thứ tự dependency MVP (roadmap §03)
`Auth → Workspace/RBAC → QR core → Redirect edge(✅) → Scan pipeline(✅) → Analytics → Billing(✅) → Admin`
→ Auth(✅) → Workspace/RBAC(✅) → QR core(✅) → Analytics(✅) → Admin(✅) → **MVP UI hoàn chỉnh. Còn lại: Billing adapter + Redirect deploy.**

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
- Repo **local-only** (không remote) tại project root. `agent-skills/`, `node_modules`, `next-env.d.ts` gitignored.
- Lịch sử (mới → cũ): redirect Task 7-8 → Task 6 → Task 5 → Task 3-4 → Task 1-2 → redirect plan+tasks → HANDOVER+redirect spec → billing routes+rename → scaffold.
- Convention: TDD, commit khi feature + test xanh.
- Bàn giao = copy folder kèm `.git`.

---

## 10. Lưu ý gotcha
- `@qr/db` dùng **lazy `getDb()`** (không throw lúc import) — gọi `getDb()` trong route, đừng import eager client.
- Integration test tự skip nếu Postgres không reachable (`describe.skip`).
- Tiền **luôn integer** (đồng) — không float.
- Container tên `xqrcode-postgres`/`xqrcode-redis` (đã rename từ qr-*).
- `apps/redirect/wrangler.toml` cần KV id thật khi deploy CF.
- **Redirect consumer** (`scan-consumer.ts`) dùng postgres-js → deploy dạng Node worker, hoặc CF Queue consumer + Hyperdrive (Worker không chạy TCP postgres trực tiếp).
- **CF KV/Queue test:** logic test bằng FakeKv/fake queue (Miniflare không bắt buộc); integration KV thật = deploy concern.
- `CacheSync` (`apps/web/lib/qr-destination.ts`) hiện là interface — cần impl gọi CF KV REST API khi nối edge thật.
- Tổng test toàn repo: **billing 34 + redirect 28 + web 5 = 67 pass**. Chạy cần Postgres (docker compose up).
