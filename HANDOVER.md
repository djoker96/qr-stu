# HANDOVER — xQRcode (QR Code SaaS)

> Tài liệu bàn giao. Cập nhật: 2026-06-26. Đọc file này trước khi code tiếp.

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
- `specs/*.{spec,plan,tasks}.md` cho 8 module

---

## 3. Stack (chốt — `docs/01_stack.md` + ADR 0001)
- Monorepo **Bun workspaces**: `apps/*` + `packages/*`.
- **Next.js 16** (App Router) fullstack — `apps/web`.
- **Cloudflare Workers** edge redirect — `apps/redirect`.
- **Postgres + Drizzle ORM** — `packages/db` (18 bảng, 9 migrations, tiền = integer minor unit VND).
- **Redis** cache/queue. Payment: **VNPAY/MoMo/ZaloPay** (Stripe out-of-scope MVP).
- QR render: `packages/qr` (`qrcode`).

### Repo structure
```
apps/web/            Next 16 (pricing page + /api/checkout + /api/webhooks/[gateway])
apps/redirect/       CF Worker edge (redirect, KV cache, scan consumer)
packages/db/         Drizzle schema (15 tables) + migrations + getDb()
packages/billing-core/  plans, state-machine, quota, payment, webhook, invoice, coupon, lifecycle
packages/auth/       Custom auth (argon2id, session, 2FA, OAuth, rate-limit)
packages/workspace/  RBAC, permissions, members, invites, audit log
packages/qr/         render PNG/SVG
packages/qr-core/    QR CRUD, campaign, bulk, content encoding
docs/                phân tích, stack, roster, roadmap, decisions, ADR
specs/               spec/plan/tasks per module (8 modules)
UI/                  Claude Design HTML prototypes (dashboard, analytics, wizard, etc.)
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

# 4. Test (cần DB chạy cho integration)
DATABASE_URL="postgres://qr:qr@localhost:5432/qr_saas" bun test   # ~202+ pass

# 5. Build web
cd apps/web && bun run build

# 6. Dev
cd apps/web && bun run dev      # http://localhost:4000 (cần .env, xem .env.example)
```
Env: copy `.env.example` → `.env`, điền `DATABASE_URL`, gateway creds khi có.

---

## 5. Đã xong (code + test chạy thật)
> Lịch sử chi tiết từng task/commit: **`log_quy_trinh.md`** (cập nhật sau mỗi task). Tổng test toàn repo hiện tại: **202+ pass** (auth 60 + workspace 32 + qr-core 38 + billing-core 34 + redirect 28 + admin 16 + web các unit khác), monorepo typecheck sạch, web build pass.

| Hạng mục | Trạng thái |
|---|---|
| **Auth 8A** (`packages/auth`) 14/14 task + CP4 | ✅ 60 test — argon2id, session, 2FA, OAuth, reset, magic link, soft-delete |
| **Workspace/RBAC 8B** (`packages/workspace`) 8/8 + CP4 | ✅ 32 test — RBAC matrix, invite/role/transfer, tenant isolation, audit |
| **QR core 8D** (`packages/qr-core`) 9/9 + CP4 | ✅ 38 test — static/dynamic CRUD, quota, destination/status KV, bulk |
| **Design system + Shell + Dashboard 8C** (`apps/web`) | ✅ shadcn lime-green, app shell, `/dashboard` dữ liệu thật |
| **Retrofit toàn bộ UI app sang shadcn** | ✅ auth + (app) workspaces/members/qr/settings — đồng bộ design system |
| **QR Wizard 8E** (`apps/web`) | ✅ 3-step wizard `/workspaces/[id]/qr/new` — type+content+design+export, live preview |
| **QR List nâng cao** (`apps/web`) | ✅ `/workspaces/[id]/qr` — search (debounce), filter, sort, table/grid, bulk, pagination |
| **QR Detail UI** (`apps/web`) | ✅ `/workspaces/[id]/qr/[qrId]` — stats 4 card, mini chart, scan table, destination edit, danger zone |
| **Auto-create personal workspace** | ✅ verify email → tự tạo workspace cá nhân nếu chưa có |
| **Analytics 8G** (`apps/web`) | ✅ `/workspaces/[id]/analytics` — 4 stat, area chart, device/OS/hour, geo+map, realtime feed, QR filter chips |
| Phase 0 monorepo scaffold | ✅ web build pass |
| DB schema (15 bảng) | ✅ migrate thật vào Postgres (8 migrations) |
| **Billing core (8N)** Task 1-6,10,11,12 | ✅ **34/34 test** (29 unit + 5 integration) |
| — plans + proration, state machine (grace 3d), quota | ✅ |
| — PaymentSession TTL 10', checkout service | ✅ |
| — **webhook ingest: idempotency (gateway,event_id) + reconciliation** | ✅ integration-tested |
| — invoice (INV-YYYYMM-xxxxxx + tax) | ✅ |
| — API routes /api/checkout, /api/webhooks/[gateway] | ✅ web build pass |
| **Plan Change (8N.3)** | ✅ 4 tests — lifecycle (changePlan/applyTierChange), checkout subscriptionId, webhook apply tier, API route, UI billing panel |
| **Coupon (8N.7)** | ✅ 9 tasks — validate, checkout, webhook ingest, API routes, admin UI, billing-panel UI |
| **Billing UI** (`apps/web`) | ✅ BillingPanel + scroll-to-plans + PDF invoice download (per-invoice) |
| **Redirect service (8F)** Task 1-8 TOÀN BỘ | ✅ **28/28 redirect + 5/5 web test** |
| — visitor hash + bot filter | ✅ |
| — KV cache (hit/miss/warm/invalidate) + daily salt | ✅ |
| — origin warm API `/api/internal/qr/[slug]` | ✅ real Postgres |
| — hot path handler: 302, 0 DB call khi hit, fallback/brand 410 | ✅ |
| — scan consumer → qr_scan_events + quota filtering | ✅ real Postgres |
| — invalidation hook + brand status page | ✅ |
| **Campaigns (8H)** (`packages/qr-core` + `apps/web`) | ✅ **22 tests** — CRUD campaign, attach/detach QR, report aggregation (total/unique/top/trend) |
| — Campaign list UI + detail page + report tab | ✅ |
| — **Campaign Create Form** (`/campaigns/new`) | ✅ **NEW** — 7 fields form, objective tiles, channels chips, KPI, QR picker, owners, sticky summary sidebar |
| **Dashboard enhancements** | ✅ time-based greeting, period selector (7d/30d/90d), report export button |
| **Report export** | ✅ CSV + Excel (SheetJS) từ scan data thật — route `GET /api/workspaces/[id]/reports/export?format=csv\|xlsx`, content-disposition sanitized, toast |
| **Admin panel 8P/8Q** (`apps/web`) | ✅ 16 test — stats, users, workspaces, billing override; guard requireAdmin() luôn đọc DB |
| **Auth UX polish** | ✅ countdown timer rate-limit, attempts remaining, password show/hide toggle, breadcrumb fix |
| **Security fixes (code review)** | ✅ critical: lifecycle subscriptionId, webhook billingCycle, allowedTiers whitelist; important: campaign validation, lazy getDb |
| **Phase 2: Folder** (`packages/qr-core` + `apps/web`) | ✅ schema folders + folderId on qr_codes, CRUD (createFolder/listFolders/getFolder/updateFolder/deleteFolder), moveQrToFolder/bulkMoveQrToFolder, API routes GET/POST/PATCH/DELETE, FolderDropdown filter in QR list, folder picker in wizard |
| **Phase 2: Bulk queue** (`packages/qr-core` + `apps/web`) | ✅ job abstraction (createJob/processJob/getJob) with DB-backed bulk_jobs, API routes POST create + GET poll, BulkBar UI with pause/archive/tag/delete, BulkProgress component |
| **Phase 2: File QR (8L)** (`packages/qr-core` + `apps/web`) | ✅ ContentType "file" support, local filesystem storage service (swap-ready for S3), POST file upload (multipart/base64 10MB), GET file serve with view count, wizard file upload UI |

### Tổng quan test toàn repo (06-2026)
```
packages/auth:         60 pass
packages/workspace:    32 pass
packages/qr-core:      38 pass (incl. campaign tests)
packages/billing-core: 34 pass
apps/redirect:         28 pass
apps/web (admin):      16 pass
apps/web (other):      5+  pass
────────────────────────────────
Tổng:                 ~213+ pass
```

---

## 6. Blocker (cần input bên ngoài)
1. **Billing Task 7-9** adapter VNPAY/MoMo/ZaloPay → cần **sandbox creds + docs chữ ký** từng cổng. Hiện dùng `StubAdapter` (`packages/billing-core/src/payment/adapters/registry.ts`) → route webhook trả **501 `adapter_not_implemented`**. Thay stub bằng impl HMAC thật khi có creds. **KHÔNG tự chế scheme chữ ký.**
2. **Redirect deploy (CF)** — logic+test xong, còn: tạo KV namespace + Queue thật (`wrangler.toml` REPLACE_WITH_KV_ID); impl `CacheSync` gọi CF KV REST API (hiện interface + fake test); deploy worker + consumer; **web-performance-auditor đo p95 <500ms thật** (CP3); `/ship` (CP5).
3. **CP5 `/ship`** cho toàn bộ modules — cần: Resend key (email), Turnstile key (captcha), Google OAuth creds, Redis thật cho rate-limit.

---

## 7. Việc tiếp theo (ưu tiên)

### Ngay (không cần creds)
1. **Commit seed scripts** — `scripts/seed-demo-account.ts`, `scripts/seed-demo-campaigns.ts` đang untracked, hữu ích cho demo.
2. **Process UI mock files** — `UI/qrcode/project/QR Campaign Create - standalone.html` và `QR Campaigns - standalone.html` là Claude Design handoff files — có thể commit vào `UI/` để tham khảo sau.
3. **Apply DB migration 0009** — cần Postgres chạy `cd packages/db && DATABASE_URL="..." bun run migrate` để tạo folders/files/bulk_jobs tables.
4. **Nợ UI QR Wizard** — logo upload thật, download thật (step 2 + step 3 hiện là placeholder).
5. **File QR storage: S3/R2** — thay local filesystem bằng S3-compatible storage (hiện dùng `createLocalStorage()` trong `packages/qr-core/src/storage.ts`).
6. **File QR security** — password protection, expiry date enforcement, file replacement.
7. **Bulk queue: async worker** — hiện xử lý inline, có thể tách thành background worker cho job >100 QR.

### Khi có creds / hạ tầng
8. **Billing adapters** — thay StubAdapter → CP4 security-auditor audit → CP5 `/ship`.
9. **Redirect deploy CF** — KV/Queue/CacheSync REST → đo p95 → `/ship`.
10. **CP5 `/ship` full** — ResendEmailSender, Turnstile, Google OAuth, Redis thật.

### Phase 3 (kế tiếp)
```
Landing page builder, API keys + public API, webhooks, geo/device targeting,
A/B testing, white-label, custom domain.
```

### Thứ tự dependency MVP
```
Auth(✅) → Workspace/RBAC(✅) → QR core(✅) → Redirect edge(✅ logic) → Scan pipeline(✅)
→ Analytics(✅) → Billing(✅ logic) → Admin(✅) → **Phase 2 hoàn chỉnh**
→ Còn lại: S3 storage, Billing adapter, Redirect deploy + CP5 ship (cần creds)
```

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
- **96 commits** (2026-06-14 → 2026-06-26, 1 author). Branch: `main`.
- Git history gần nhất (main → cũ):
  ```
  5f255ca feat(phase2): Bulk queue + File QR (8L) — complete remaining Phase 2 features
  a89d4e5 feat(phase2): Folder feature — schema, CRUD, API, filter UI, wizard integration
  557a95b fix(api): resolve TS type errors in report-export route
  4830ad6 refactor(billing): replace dynamic imports in change-plan route
  72baafe refactor(api): wire report-export library in export route
  f333b09 chore(eslint): migrate FlatCompat to direct configs
  a4f9431 feat(campaigns): merge campaign create form (8 commits)
  bbb2eac fix(ui): correct breadcrumb on workspace settings page
  ...
  9f13e15 chore: scaffold QR SaaS monorepo + billing core
  ```
- Convention: TDD, commit khi feature + test xanh. Co-authored-by: Claude AI.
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
- `eslint.config.mjs` dùng `eslint-config-next/core-web-vitals` + `next/typescript` trực tiếp (không FlatCompat).
- Route `POST /api/workspaces/[id]/reports/export` dùng `periodToDates` → `getExportRows` — cần scan data thật để test.
- Next.js dev server port **4000** (không phải 3000).
