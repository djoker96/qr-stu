# Log Quy Trình — QR-stu.com (QR Code SaaS)

> Nhật ký toàn bộ công việc đã làm, theo thứ tự thời gian. Dùng để bàn giao: bất cứ ai đọc file này biết **đã làm đến đâu, làm thế nào, vì sao**.
>
> **Quy ước:** mỗi khi hoàn thành 1 task/module, **append 1 entry mới** vào cuối mục tương ứng (hoặc thêm dòng vào bảng commit). Template ở cuối file. Cập nhật song song `HANDOVER.md` (trạng thái hiện tại) và file này (lịch sử).

---

## 0. Quy trình áp dụng (spec-driven, TDD)

Mỗi module đi qua 4 phase **gated**:
```
SPECIFY (spec) → PLAN (plan) → TASKS (tasks) → IMPLEMENT (build + TDD)
```
- Output docs: `specs/<module>.{spec,plan,tasks}.md` + `docs/adr/000X-<module>.md`.
- **Checkpoint (CP):** CP1 migrate sạch · CP2 core coverage · CP3 integration · **CP4 security-auditor audit** · CP5 `/ship`.
- **TDD bắt buộc:** test RED trước → impl → GREEN. Integration ưu tiên Postgres thật (test tự `describe.skip` nếu DB không reachable).
- Module rủi ro tiền/bảo mật → security audit tại CP4 (OWASP).
- Stack: Bun workspaces monorepo · Next 16 (`apps/web`) · CF Workers (`apps/redirect`) · Postgres+Drizzle (`packages/db`) · Redis. Chi tiết: `docs/` + `HANDOVER.md`.

---

## 1. Nền tảng — Scaffold + Billing core (2026-06-14)

| Commit | Nội dung |
|---|---|
| `9f13e15` | Scaffold monorepo Bun workspaces + billing core (schema, ingest) |
| `a8a8969` | Billing: invoice + route checkout/webhook; đổi tên dự án → xQRcode |

- DB schema khởi tạo (Drizzle), Postgres qua docker-compose (`xqrcode-postgres`/`xqrcode-redis`).
- Billing core: plans + proration, state machine (grace 3d), quota, PaymentSession TTL 10', webhook idempotency `(gateway,event_id)`, invoice, API routes. Tiền = integer minor unit (đồng VND).
- StubAdapter cho VNPAY/MoMo/ZaloPay (chờ creds thật — KHÔNG tự chế chữ ký).

---

## 2. Redirect service 8F (2026-06-14) — edge <500ms

| Commit | Task |
|---|---|
| `7ac5ccb` | HANDOVER + spec |
| `e5d6fe8` | plan + tasks (8 task, Miniflare TDD) |
| `c04e665` | Task 1-2: visitor hash (no raw IP) + bot filter |
| `decae23` | Task 3-4: KV cache + origin warm API |
| `9a260ee` | Task 5: hot path fetch handler (302, 0 DB call khi hit) |
| `1e3a3f8` | Task 6: scan queue consumer → `qr_scan_events` |
| `9dc8b87` | Task 7-8: cache invalidation hook + brand status page |
| `c22e6ae` | HANDOVER update — 67 test |

- Edge → queue → consumer → DB. `visitor_hash`=hash(IP+UA+daily salt), KHÔNG lưu IP thô.
- Bot/over-quota: vẫn redirect, không tính quota.
- **Nợ deploy (8F):** tạo KV namespace + Queue thật, impl `CacheSync` gọi CF KV REST, đo p95 <500ms.

---

## 3. Auth & Account 8A (2026-06-14) — `packages/auth` + `apps/web`

Spec/plan/tasks: `specs/auth.*` · ADR: `docs/adr/0004-auth.md` · Persona: security-auditor.

| Commit | Task | CP |
|---|---|---|
| `fb686a4` | spec + plan + tasks | — |
| `6d73e29` | Task 1: mở rộng `users` + 7 bảng auth, migrate | CP1 |
| `f8e6f6f` | Task 2-5: password (argon2id), tokens (sha256+TTL+one-time), session (sliding 30d), ratelimit | CP2 |
| `95dcc26` | Task 6,7,10: register+verify, login+2FA gate, TOTP (RFC6238) + backup codes | — |
| `833f02d` | Task 8,9,11: reset (revoke-all), magic link, OAuth Google | — |
| `46c619e` | **CP4 fix:** atomic token consume, backup-code txn lock, 2FA + IP rate-limit | CP4 |
| `ddf4b2f` | Task 12,13: profile + session mgmt + soft delete/export | — |
| `529107e` | Task 14: routes + `auth-guard` + UI (17 route, 5 page) | — |
| `61ea812` | ADR 0004 + HANDOVER — 14/14 task |

- **Quyết định:** Custom Lucia-style; argon2id; token hash sha256; session DB-only sliding 30d cookie httpOnly+secure+SameSite; 2FA TOTP+backup; magic link + password coexist; chống user-enumeration.
- **CP4 audit:** fix thật (atomic one-time consume, 2FA brute-force limit, IP rate-limit); từ chối 2 false-positive (token `<=` expiry đúng; argon2 catch cố ý).
- **Test:** 60 (packages/auth) + guard. **Blocker prod:** Resend key, Turnstile key, Google OAuth creds, Redis thật (giờ MemoryRateStore + Noop email).

---

## 4. Workspace & Team RBAC 8B (2026-06-14) — `packages/workspace`

Spec/plan/tasks: `specs/workspace-rbac.*` · ADR: `docs/adr/0005-workspace-rbac.md` · Persona: security-auditor.

| Commit | Task | CP |
|---|---|---|
| `5564669` | spec (7/7 chốt) | — |
| `ce187b3` | plan + tasks (8 task) | — |
| `a8a3877` | Task 1: `workspace_invites` + `audit_logs`, migrate | CP1 |
| `2c79297` | Task 2-4: permissions matrix + workspace core + audit | CP2 |
| `6ce72f9` | Task 5-6: invite/accept (seat-limit, one-time) + role/remove/transfer (last-owner) | CP3 |
| `237c23c` | Task 7-8: workspace-guard (IDOR-safe) + routes + UI | — |
| `5ef5442` | **CP4 fix:** ForbiddenError→403, requireMembership tường minh, last-owner atomic (txn+FOR UPDATE) | CP4 |
| `a1d3ee4` | ADR 0005 + HANDOVER — 8/8 task |

- **Quyết định:** static permission matrix (5 role) · tenant isolation = cột `workspace_id` + app guard · 1 owner + transfer · invite token sha256 one-time · seat-limit = members+pending ≤ `plans.teamSeats` · auto-tạo workspace cá nhân (nợ hook 8A).
- **CP4 audit:** tenant isolation/IDOR clean; fix info-leak + last-owner race.
- **Test:** 32 (packages/workspace) + 3 guard. Guard tái dùng: `requireMembership(userId, wsId, action)`.

---

## 5. QR Management Core 8D (2026-06-14) — `packages/qr-core`

Spec/plan/tasks: `specs/qr-core.*` · ADR: `docs/adr/0006-qr-core.md`.

| Commit | Task | CP |
|---|---|---|
| `4a5e7f8` | spec (7/7 chốt — sha256 password, archive-dynamic delete) | — |
| `ae0570d` | plan (C1-C9) | — |
| `f290c09` | tasks (9 task) | — |
| `341ca0a` | Task 1: mở rộng `qr_codes` (+10 cột), migrate | CP1 |
| `7a0deb6` | Task 2-5: content encode (7 loại) + slug + password sha256 + cache payload | CP2 |
| `b01df7e` | Task 6-8: CRUD + quota gate + destination/status (KV) + bulk | CP3 |
| `a28f009` | Task 9: routes + UI (7 route) | — |
| `ff2557a` | **CP4 fix:** redact passwordHash/salt khỏi API (toPublicQr) | CP4 |
| `186d52f` | ADR 0006 + HANDOVER — 9/9 task |

- **Quyết định (user chốt):** password QR = **sha256+salt** (edge nhanh); delete = **archive cho dynamic / hard-delete draft+static**. Content MVP 7 loại; folder/campaign defer.
- Dynamic QR: quota gate (`canCreateDynamicQr`) + slug + KV put trong transaction. Đổi destination giữ history + đẩy KV.
- **CP4 audit:** tenant isolation/IDOR clean, quota transactional; fix info-leak password hash.
- **Test:** 38 (packages/qr-core). **Nợ:** KV thật + enforce expire/scan/password ở edge (8F deploy); scanCount sort (8G).

---

## 6. Design System + App Shell + Dashboard 8C (2026-06-15) — `apps/web`

| Commit | Nội dung |
|---|---|
| `354fa92` | Design system (shadcn lime-green) + app shell + Dashboard |
| `9e95ab1` | HANDOVER update |

- Nguồn design: bundle Claude Design (claude.ai/design) — `QR Dashboard (shadcn).html` + chat intent (đọc trong bundle tar).
- **shadcn/ui** init (base-ui primitives): button/card/badge/table/avatar/input/label/separator/dropdown-menu + `cn` + `components.json`. **Lưu ý:** Button không có `asChild` → link-button dùng `buttonVariants()` trên `<Link>`.
- **Token lime-green** (zinc base, oklch) light/dark + `@theme inline` + Geist/Geist Mono + no-flash dark mode (`app/layout.tsx`).
- **App shell** `app/(app)/layout.tsx`: `AppSidebar` (workspace switcher + nav + plan/quota) + `AppTopbar`. Mọi trang `(app)` tự có shell.
- **Dashboard** `/dashboard` (`lib/dashboard.ts`): 4 stat + AreaChart 14d + quota + top-QR + attention — **dữ liệu thật** từ active workspace.
- **Verify:** build + monorepo typecheck + 205 test; seed user+ws qua API → GET `/dashboard` render đủ section (end-to-end thật).
- **Quyết định (user chốt):** shadcn thật (không port-CSS) · design flow **hybrid** (màn phức tạp user gửi design, màn đơn giản tự code).
- **NỢ:** retrofit trang cũ (auth/workspace/qr list+create) sang shadcn components (hiện Tailwind thô, vẫn chạy trong shell).

---

## 7. Retrofit trang cũ sang shadcn (2026-06-15) — `apps/web`

| Commit | Nội dung |
|---|---|
| `<retrofit>` | Retrofit auth + (app) pages sang shadcn design system |

- **Auth** (login/register/verify/reset/invite): card giữa màn (`Card`/`Input`/`Button`/`Label`), icon brand, login redirect → `/dashboard`.
- **(app)** trong shell: workspaces list+create (card grid), members panel (`Table` + role `<select>` + invite form), qr list (`Table` + status badge) + create (tab dynamic/static), settings + actions (2FA setup/logout/delete).
- `bg-gradient-to-br` → `bg-linear-to-br` (Tailwind v4 canonical).
- **Verify:** build + monorepo typecheck + 205 test; login/register/reset render 200.
- **Kết quả:** toàn bộ UI app đồng bộ design system lime-green. Hết nợ retrofit.

---

## 8. QR Wizard UI 8E (2026-06-15) — `apps/web`

| Commit | Nội dung |
|---|---|
| `e42721c` | feat(web): QR creation wizard 3-step (8E) — APP·03 |

- Nguồn design: Claude Design bundle `QR Wizard (shadcn).html` (APP·03).
- **3 bước** hoàn chỉnh:
  - Step 1 (Nội dung): 12-type tile grid + name/URL/folder/tags + expiry/password/limit toggle.
  - Step 2 (Thiết kế): FG/BG color swatches (6+4 màu) + gradient toggle + 4 pattern QR + logo/CTA toggle + upload logo / mẫu ngành.
  - Step 3 (Xuất file): 6 định dạng (PNG/SVG/PDF/JPG/EPS/WebP) + kích thước 512/1024/2048px + tóm tắt.
- **Sticky live preview**: 7×7 QR glyph cập nhật realtime theo FG/BG/pattern/logo/CTA.
- **Stepper** click back cho bước đã qua (done step).
- Bước 3 → `POST /api/workspaces/:id/qr` (dynamic mode) → redirect danh sách.
- QR list page: thay inline `QrCreate` bằng nút "Tạo QR mới" link tới `/qr/new`.
- **Verify:** build pass, typecheck pass, `/workspaces/[id]/qr/new` trong route manifest.
- **Nợ:** step 2 logo upload thật + template picker; step 3 download thật (sau khi có `packages/qr` render).

---

## 9. QR Detail page (APP·04) (2026-06-15) — `apps/web`

| Commit | Nội dung |
|---|---|
| `4be85fc` | feat(web): QR detail page (APP·04) |

- Nguồn design: `QR Detail (shadcn).html` (user gửi trực tiếp).
- `lib/qr-detail.ts`: query stats (total/unique/today/7d/prev7d), 14-day daily chart, 20 recent scans, current destination từ `qrDestinations`.
- `/workspaces/[id]/qr/[qrId]` layout 2 cột (300px + 1fr):
  - **Trái:** real QR canvas (`qrcode.toCanvas`), download PNG/SVG, short link copy, danger zone (archive/delete), metadata kv-grid (loại/trạng thái/ngày/hết hạn/tags/slug), destination edit inline (PUT `/destination`).
  - **Phải:** 4 stat card (trend badge 7d vs prev7d), tab bar (Tổng quan / Lịch sử quét), SVG area chart 14 ngày, scan table (time/country/device/browser).
- QR list rows → link detail page.
- **Verify:** build pass, typecheck pass.
- **Nợ:** tab Redirect rules (A/B, geo), edit QR route `/qr/:id/edit`, status toggle button.

---

## Tổng test theo mốc

| Mốc | Tổng test pass |
|---|---|
| Redirect 8F xong | 67 |
| Auth 8A xong | ~127 |
| Workspace 8B xong | 167 |
| QR core 8D xong | 205 |
| Design system + Dashboard | 205 (UI verify end-to-end) |

Chạy test cần Postgres: `docker compose up -d` + `DATABASE_URL=... bun test`.

---

## Template entry (dùng cho lần sau)

```
## N. <Tên module / việc> (YYYY-MM-DD)

| Commit | Task | CP |
|---|---|---|
| `<hash>` | <mô tả> | <CPx> |

- Quyết định: ...
- CP4 audit (nếu có): ...
- Test: <số> · Nợ: ...
```

> Sau mỗi task: (1) commit, (2) thêm dòng commit vào bảng module ở trên hoặc tạo mục mới, (3) cập nhật `HANDOVER.md` mục "đã xong" + "việc tiếp theo".

## 2026-06-15 — 8E: QR List nâng cao

**Task:** Nâng cấp trang danh sách QR với search, filter, sort, view toggle, bulk actions, pagination.

**Files changed:**
- `apps/web/app/(app)/workspaces/[id]/qr/page.tsx` — server wrapper đọc search params, gọi `listQr`, pass props
- `apps/web/app/(app)/workspaces/[id]/qr/list-client.tsx` — client component mới (~350 LOC)

**Features:**
- Search input debounced 350ms → URL update
- Status filter dropdown (active/paused/expired/draft)
- Sort dropdown (createdAt desc/asc, name, expiresAt)
- View toggle: Table ↔ Grid
- Bulk bar (hiện khi chọn ≥1): tạm dừng, gắn tag, xuất, xoá
- Table: checkbox, QR thumb, loại badge, short link, status badge, lượt quét, hết hạn, actions
- Grid: auto-fill 220px cards
- Pagination với page links

**Commit:** `9f0c7ec`

## 2026-06-15 — 8G: Analytics Page

**Task:** Trang Phân tích workspace-level từ HTML design `QR Analytics (shadcn).html`.

**Files created:**
- `apps/web/lib/analytics.ts` — server query: stats 4 metric, daily/weekly/monthly series, byDevice/byOs/byCountry/byHour, recent 20 scans, QR filter
- `apps/web/app/(app)/workspaces/[id]/analytics/page.tsx` — server wrapper, đọc `?qr=id1,id2`
- `apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx` — full client UI

**Features:**
- 4 stat card (total, unique, last30 vs prev30 trend, today)
- QR filter chip row — toggle per QR, update URL `?qr=`
- Area chart (day/week/month granularity), SVG thuần
- Realtime feed (20 lượt quét gần nhất)
- Donut device chart, OS bar rows, giờ trong ngày bar chart
- Geo table (quốc gia/thành phố) + map placeholder với heat dots
- Sidebar link "Phân tích" → `/workspaces/[id]/analytics`

**Commit:** `a7dba90`

## 8P/8Q Admin Panel — 2026-06-15

**Scope:** Full admin panel (system stats + user management + workspace list + billing override)

**Files created:**
- `packages/db/src/schema.ts` — added `isAdmin: boolean` column to users table
- `packages/db/drizzle/0005_real_eternity.sql` — migration
- `apps/web/lib/admin-guard.ts` — `resolveAdminFromToken`, `requireAdmin`, `requireAdminOrThrow`
- `apps/web/lib/admin-data.ts` — Drizzle queries: getSystemStats, getSubscriptionsByTier, getTopWorkspacesByScans, listAdminUsers, listAdminWorkspaces, listAdminSubscriptions
- `apps/web/app/api/admin/users/[id]/route.ts` — PATCH suspend/activate/toggleAdmin
- `apps/web/app/api/admin/workspaces/[id]/billing/route.ts` — PATCH override planTier
- `apps/web/app/(app)/admin/page.tsx` — stats dashboard (4 stat cards + tier bar chart + top workspaces)
- `apps/web/app/(app)/admin/users/page.tsx` + `users-client.tsx` — user list with search/filter/suspend/toggleAdmin
- `apps/web/app/(app)/admin/workspaces/page.tsx` + `workspaces-client.tsx` — workspace list with search
- `apps/web/app/(app)/admin/billing/page.tsx` + `billing-client.tsx` — subscription list with tier/status filter + inline override

**Files modified:**
- `apps/web/components/AppSidebar.tsx` — added `isAdmin` prop + conditional "Admin Panel" nav item
- `apps/web/app/(app)/layout.tsx` — fetch `isAdmin` from DB, pass to sidebar

**Tests:** 16 integration tests (6 guard + 10 API), all pass.
**Build:** next build pass, no errors.

**Commits:** d3f3c4e, 422bb61, 01a4e35, 3fcfd70, 3c23142

## 2026-06-17 — Billing UI Enhancement

**Task:** Add scroll-to-plans functionality on "Đổi gói" button click in billing panel.

**Files modified:**
- `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx` — added `useRef`, scroll handler, ref attachment

**Features:**
- "Đổi gói" button now scrolls smoothly to "Các gói khả dụng" section
- `scrollIntoView` with smooth behavior (behavior: "smooth", block: "start")
- UX improvement: users don't need to manually scroll to compare plans

**Commit:** `7bea896`
- Test: TypeScript compile + dev server build pass, no console errors
- Nợ: none

## 2026-06-18 — Dashboard enhancements + Report export + Billing PDF

### Dashboard enhancements (7545f50)
- Time-based greeting (sáng/chiều/tối)
- Period selector 7d/30d/90d cho stats
- Report export button trên dashboard

### Billing PDF invoice (990f405 → ac265b0 → 95212e0)
- `InvoiceDocument` component dùng `@react-pdf/renderer`
- Route `GET /api/workspaces/[id]/invoices/[invoiceId]/pdf` stream PDF server-side
- Wire download button per-invoice + "Download All" trong BillingPanel
- Fix: content-disposition filename sanitize (loại `.`), toast thay `alert()`
- Fix TypeScript: `Buffer→Uint8Array`, mock type annotation

### Report export CSV + Excel (0d8800f → 2e23717 → d498d1d)
- Route `GET /api/workspaces/[id]/reports/export?format=csv|xlsx&period=...`
- CSV từ scan data thật (Drizzle query `qr_scan_events`)
- Excel với SheetJS (`xlsx` package)
- Wire CSV + Excel button trên analytics page
- Fix: content-disposition sanitize period string, toast thay `alert()`

**Files modified:**
- `apps/web/app/(app)/workspaces/[id]/qr/[qrId]/detail.tsx`
- `apps/web/app/api/workspaces/[id]/invoices/[invoiceId]/pdf/route.ts`
- `apps/web/app/api/workspaces/[id]/reports/export/route.ts`
- `apps/web/lib/qr-detail.ts`
- `apps/web/lib/report-export.ts`
- `apps/web/package.json` (thêm `@react-pdf/renderer`, `xlsx`)

## 2026-06-19 — Plan Change (8N.3)

**Task:** Implement subscription plan change — upgrade/downgrade trong chu kỳ hiện tại.

**Files created:**
- `packages/billing-core/src/subscription/lifecycle.ts` — `changePlan` (proration + payment_required / scheduled) + `applyTierChange`
- `packages/billing-core/tests/plan-change.test.ts` — 4 tests (guard + proration math)
- `apps/web/app/api/workspaces/[id]/billing/change-plan/route.ts` — POST endpoint (auth + billing:write guard)
- `packages/db/drizzle/0007_fuzzy_harrier.sql` — migration: billingCycle, pendingTier, pendingCycle, credit, updatedAt trên subscriptions; subscriptionId trên payment_sessions
- `specs/plan-change.spec.md`, `specs/plan-change.tasks.md`

**Files modified:**
- `packages/billing-core/src/payment/checkout.ts` — subscriptionId support (đã có sẵn)
- `packages/billing-core/src/webhook/ingest.ts` — apply tier change khi session.subscriptionId
- `packages/billing-core/src/index.ts` — export lifecycle
- `packages/db/src/schema.ts` — thêm billing columns
- `packages/auth/src/ratelimit.ts` — thêm `del` vào RateStore interface
- `packages/auth/tests/ratelimit.test.ts` — thêm `del` vào FakeRedis
- `packages/auth/tests/account.integration.test.ts` + `login.integration.test.ts` — thêm `del` vào fakeStore

**Logic:**
- Upgrade (amountDue > 0): tạo PaymentSession → UI mở checkout modal → webhook apply tier sau khi thanh toán
- Downgrade (credit cover hết hoặc hạ free): apply ngay, trả về `scheduled` + effectiveAt
- UI: billing-panel.tsx đã có full flow (đã implement session trước)

**Tests:** 49/49 billing-core (+ 4 plan-change), 180/180 tổng. Typecheck clean. Web build pass.
**Commit:** `7db8549`

## 2026-06-19 — Campaigns (8H) + Coupon xác nhận hoàn tất

### Campaigns (8H) — 2026-06-19

**Task:** Implement campaign module — CRUD, attach/detach QR, report, API routes, UI, tests.

**Files created:**
- `packages/qr-core/src/campaign.ts` — createCampaign, getCampaign, listCampaigns, updateCampaign, deleteCampaign, attachQrToCampaign, detachQrFromCampaign, getCampaignReport (dùng inArray thay ANY, isNull, gte/lte)
- `packages/qr-core/tests/campaign.test.ts` — 6 unit tests (date validation)
- `packages/qr-core/tests/campaign.integration.test.ts` — 16 integration tests (CRUD, attach/detach, report, cross-workspace)
- `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/route.ts` — GET/PATCH/DELETE
- `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/attach/route.ts` — POST attach/detach
- `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/qrs/route.ts` — GET QRs in campaign
- `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/report/route.ts` — GET report

**Files modified:**
- `packages/qr-core/src/index.ts` — export campaign.ts
- `apps/web/app/api/workspaces/[id]/campaigns/route.ts` — fix missing await
- `apps/web/components/AppSidebar.tsx` — wire "Chiến dịch" → /workspaces/[id]/campaigns

**Tests:** 202/202 pass (22 campaign mới). Build pass. Typecheck clean.
**Commit:** `c92f25d`

### Coupon (8N.7) — đã hoàn tất từ session trước
Xác nhận: billing-core/coupon/validate.ts, tests, checkout, ingest, API routes, admin UI, billing-panel UI — tất cả đã committed và pass.

## 2026-06-19 — Security fixes sau code review

### Code Review → Security Fixes

**Trigger:** `/superpowers:requesting-code-review` trên range `4b38ac9`→`c92f25d`.

**Critical fixes (f5a6b2f):**
1. `billing/lifecycle.ts`: truyền `subscriptionId` vào `prepareCheckout` — thiếu thì webhook bỏ qua tier change sau upgrade payment
2. `billing/webhook/ingest.ts`: thêm `billingCycle` vào upsert subscription (cả update + insert path)
3. `billing/change-plan/route.ts`: giới hạn `allowedTiers` = `["pro","business"]` — free/enterprise phải đi flow riêng

**Important fixes:**
4. `campaigns/route.ts`: validate status/sort bằng whitelist, cap limit=100, fix missing `await`
5. `auth/deps.ts`: lazy `getDb()` tránh top-level module init

**Minor fixes:**
6. `campaign.ts`: escape LIKE wildcard (`%_\`) trong search param
7. `campaign.integration.test.ts`: sửa schema mismatch (`contentValue` → `content: jsonb`), thay dynamic import bằng static `eq`

**Typecheck:** tất cả 8 packages pass clean.
**Commit:** `f5a6b2f`

## 2026-06-19 — Campaign Detail + Report UI (8H hoàn tất)

**Task:** Implement campaign detail page + report UI (Task 5 + 6 của campaigns.tasks.md).

**Files created:**
- `apps/web/app/(app)/workspaces/[id]/campaigns/[campaignId]/page.tsx` — server wrapper (getMembership, canWrite)
- `apps/web/app/(app)/workspaces/[id]/campaigns/[campaignId]/detail-client.tsx` — client component:
  - Left panel: info card, inline edit form, status change (draft→active→ended), delete + confirm
  - Right panel: 2 stat cards (Tổng quét / Độc nhất)
  - Tab "Báo cáo": period selector 7/30/90N, SVG area chart (daily trend), top QRs table
  - Tab "QR Codes": list QRs in campaign, detach button, attach by id/name input

**Files modified:**
- `apps/web/app/(app)/workspaces/[id]/campaigns/campaigns-client.tsx` — thêm Link click tên → detail page

**Campaign module (8H) hoàn tất 100%:** schema, core, API, UI list, UI detail, UI report, tests.
**Commit:** `6136860`

## 2026-06-19 — Auth UX Polish

**Task:** Cải thiện UX cho auth pages — rate-limit countdown, attempts remaining, password visibility toggle.

| Commit | Nội dung |
|---|---|
| `1346fa8` | Countdown timer on rate-limited login |
| `86587d3` | Format rate-limit countdown as mm:ss |
| `47ea765` | Show attempts remaining + password show/hide toggle |
| `bbb2eac` | Fix breadcrumb on workspace settings page |

- **Files:** Auth UI components (login page), AppSidebar breadcrumb
- **Tests:** TypeScript compile + dev server build pass

## 2026-06-21 — Campaign Create Form (branch feat/campaign-create-form)

**Task:** Build "Tạo chiến dịch" (Create Campaign) page — multi-section form with sticky summary sidebar.

**SDD tracking:** `.superpowers/sdd/progress.md` — 7 tasks, ALL COMPLETE.

| Commit | Task | Nội dung |
|---|---|---|
| `332f533` | Task 1 | DB: thêm objective, channels, kpi, owners vào campaigns + campaign_owners table |
| `c1bb851` | Task 2 | qr-core: extend createCampaign với objective, channels, kpi, ownerIds |
| `ee6d94b` | Task 3 | API: extend POST /campaigns nhận fields mới + attachQrIds |
| `42e9234` | Task 4 | UI: Switch toggle component (apps/web/components/ui/switch.tsx) |
| `84d448e` | Task 5 | Page: /campaigns/new server shell (auth guard) |
| `0e92ba6` | Task 6 | Form: CreateCampaignForm (683 dòng) — 7 sections + sticky summary sidebar |
| `e3e9c8b` | Task 7 | Link "Tạo chiến dịch" button → /new page |
| `0475bb8` | Fix | Transaction wrappers, channels allowlist, owner membership validation |

**Form sections:**
1. Thông tin cơ bản (name + description)
2. Mục tiêu (4 objective tiles: Nhận diện/Lead/Phản hồi/Bán hàng)
3. Thời gian chạy (start/end date + no-limit toggle)
4. Kênh phân phối (6 channel chips: In ấn/Tại quầy/Mạng XH/Email/Bao bì/Sự kiện)
5. Chỉ tiêu KPI (metric selector + target number)
6. Gắn mã QR (popover picker từ API data thật)
7. Người phụ trách (owner chips + lead indicator + picker)

**Files created:** 4 files (+ migration), **Files modified:** 3 files
**Design reference:** `UI/qrcode/project/QR Campaign Create - standalone.html` (Claude Design handoff)
**Branch:** feat/campaign-create-form (8 commits ahead of main)

## 2026-06-25 — Merge campaign-create-form + WIP commits

**Task:** Merge feat/campaign-create-form vào main + commit WIP changes (code quality).

| Commit | Nội dung |
|---|---|
| `a4f9431` | **Merge** feat/campaign-create-form (8 commits, 0 conflicts, 9 files changed, +876/−64) |
| `f333b09` | ESLint: migrate FlatCompat → direct next/core-web-vitals + typescript configs |
| `72baafe` | Report export: wire report-export library thay placeholder, fix xlsx return type |
| `4830ad6` | Change-plan: dynamic import() → top-level, MembershipError handling |
| `557a95b` | Fix TS errors: getExportRows args, Blob type cast |

**Verification:**
- ✅ Typecheck: 8/8 packages pass
- ✅ Build: Next.js build pass (all routes bao gồm /campaigns/new)
- ✅ Tests: 202/202 pass (qr-core 38 + billing-core 34 + auth 60 + workspace 32)

**Còn lại (untracked):** seed scripts, UI mock HTML files, campaign-create-form plan doc

### Tổng test theo mốc (cập nhật)

| Mốc | Tổng test pass |
|---|---|
| Redirect 8F xong | 67 |
| Auth 8A xong | ~127 |
| Workspace 8B xong | 167 |
| QR core 8D xong | 205 |
| Design system + Dashboard | 205 |
| Campaigns 8H + Plan Change + Coupon xong | ~213+ |

---

## Color picker — QR create wizard step 3 (2026-07-24)

**Task:** Sửa bộ chọn màu ở Bước 3 (Thiết kế) của "Tạo mã QR mới" cho giống ảnh thiết kế (saturation square + hue slider + hex/format/reset + Brand colors + màu gần đây).

| Commit | Nội dung |
|---|---|
| `2139752` | Popover HSV color picker (zero-dep) thay `<input type=color>`; brand colors persist workspace |

**Chi tiết:**
- Component mới `apps/web/components/ui/color-picker.tsx`: HSV↔hex, kéo pointer trên ô saturation/value + thanh hue dọc, ô nhập hex + tag HEX (tĩnh) + nút reset về màu ban đầu, mục "Màu thương hiệu" (lưu/xoá) + "Màu đã dùng gần đây".
- Wizard: `ColorControl` → `ColorField` bọc `ColorPicker`; `DesignStep` fetch/lưu brand colors qua `PATCH /api/workspaces/[id]/branding`.
- Backend: thêm cột `workspaces.brand_colors` jsonb (migration `0010_brand_colors.sql`), thread `brandColors` qua `BrandConfig`/`BrandUpdate` + route branding.

**Verification:**
- ✅ Typecheck: qr-core + apps/web pass
- ✅ ESLint: color-picker.tsx + wizard.tsx pass
- ✅ Tests: qr-core 191/191 pass (sau khi apply migration vào DB test); color-math unit test 4/4 pass
- ⚠️ Migration `0010` mới — cần chạy trên DB dev/prod trước khi deploy (`ALTER TABLE workspaces ADD COLUMN brand_colors jsonb DEFAULT '[]' NOT NULL`).

---

## Reset DB → 1 tài khoản demo dữ liệu thật (2026-07-24)

**Task:** Xoá tất cả account hiện có, tạo 1 tài khoản demo có dữ liệu thật.

**Thao tác (DB dev local `qr_saas`):**
- `TRUNCATE TABLE users, workspaces CASCADE` — xoá 2 user cũ (`o@x.vn`, `datjoker96` cũ) + toàn bộ dữ liệu phụ thuộc. Giữ `plans`/`coupons` (reference data). Lý do dùng TRUNCATE: `workspaces.owner_id` FK **không** cascade → `DELETE FROM users` sẽ fail.
- `bun scripts/seed-demo-account.ts` (DEMO_PASSWORD=Demo@2026) → user `datjoker96@gmail.com` (argon2 pw) + collaborator `an.nguyen@demo.local` (no pw) + workspace "9chum Demo" (business) + QR `9chum-tet26` + scan events.
- `bun scripts/seed-demo-campaigns.ts` → campaign "Tet 2026" + coupon `WELCOME50K` + scan events 30 ngày.

**Kết quả:** 2 dòng users (1 login), 1 workspace, 1 QR, 5329 scan events, 1 campaign.

**Bug fix trong seed-demo-campaigns.ts:**
- Hardcoded `wsId`/`qrId` (UUID cũ) → fail mọi lần reseed vì UUID random. Đổi sang dynamic lookup (workspace theo owner email + QR theo slug) + guard idempotent.
- Import `postgres` sai (`"postgres"` không resolve từ scripts/) → `../packages/db/node_modules/postgres/src/index.js`.

**Login demo:** `datjoker96@gmail.com` / `Demo@2026`

**Verification:** ✅ counts xác nhận qua psql (users=2, ws=1, qr=1, scans=5329, campaigns=1).

---

## Map Bubble — Bản đồ lượt quét (Analytics) (2026-07-24)

**Task:** Sửa UI "Bản đồ lượt quét" trang phân tích → Map Bubble kiểu Highcharts `mapbubble-series`.

| Commit | Nội dung |
|---|---|
| `1146422` | `MapBox` heat-dot → map bubble SVG zero-dep |

**Quyết định:** KHÔNG cài Highcharts Maps (dep ~400KB + cần license thương mại, ngược convention — cả trang analytics tự vẽ SVG). Restyle component sẵn có thay vì thêm lib.

**Chi tiết** (`apps/web/app/(app)/workspaces/[id]/analytics/analytics-view.tsx`):
- Equirectangular projection (`x=lon+180, y=90-lat`, viewBox 360×180) → bubble đặt đúng lon/lat thật; thay bảng toạ độ pixel bịa cũ bằng `GEO_LL` lon/lat.
- Scale theo **diện tích** `r = minR + (maxR-minR)·√(v/maxV)` — khớp Highcharts `sizeBy:'area'` (trước là scale radius tuyến tính, sai tỉ lệ thị giác).
- Backdrop: 6 continent silhouette + graticule (`fill/stroke-muted-foreground`), thay 7 ellipse blob.
- Tooltip hover custom (name + value), dim bubble không hover; legend đổi gradient-nhiệt → 2 vòng size.
- Dùng token/util sẵn (`fill-primary`, `bg-popover`, `cn`, `fmt`). Không thêm import ngoài.

**Verification:**
- ✅ Typecheck `tsc --noEmit -p apps/web/tsconfig.json`: 0 lỗi ở file.
- ⚠️ Chưa render dev thực tế (chỉ typecheck). Bubble chỉ hiện cho country có trong `GEO_LL` (15 nước phổ biến) — country ngoài danh sách không có toạ độ → ẩn (như bản cũ).

**Nợ:** country map `GEO_LL` hardcode 15 nước; muốn full cần dataset lon/lat theo ISO code.

---

## Trang Tạo QR hàng loạt — Bulk create (2026-07-24)

**Task:** Thêm trang tạo hàng loạt dynamic QR loại URL, áp một thiết kế/folder/tags dùng chung.

**Phạm vi (chốt với user):** chỉ loại URL; nhập bằng dán textarea + upload CSV (parse client); xử lý đồng bộ ≤200 dòng/lần (không job queue).

**Thay đổi:**
- `packages/qr-core/src/qr.ts` — thêm `getDynamicQuota(db, ws)` (reuse `workspaceTier`+`liveDynamicCount`+`getLimits`) cho check quota upfront. Auto re-export qua `index.ts`.
- `apps/web/app/api/workspaces/[id]/qr/bulk-create/route.ts` (mới) — POST: auth `qr:write`, validate ≤200 dòng + folder + design, quota upfront (402 nếu vượt, không tạo dở), loop **tuần tự** `createDynamic` (mỗi QR 1 transaction → slug unique an toàn), trả `{created, failed, results[]}`, audit tổng + webhook per-row async.
- `apps/web/app/(app)/workspaces/[id]/qr/bulk/{page.tsx,bulk-client.tsx}` (mới) — 3 bước: dán/CSV → preview bảng; `DesignStep` chung + `QrCodeRenderer` preview; folder/tags + hiện quota → bảng kết quả + export CSV.
- `apps/web/app/(app)/workspaces/[id]/qr/new/wizard.tsx` — export `DesignStep` để reuse.
- `apps/web/app/(app)/workspaces/[id]/qr/page.tsx` — nút "Tạo hàng loạt".
- `apps/web/components/AppSidebar.tsx` — **fix bug**: link sidebar "Tạo hàng loạt" từ `href="#"` (chết) → `/workspaces/{ws}/qr/bulk`. Đây là nguyên nhân thật user báo "crash không nhảy tới trang".

**Verification:**
- ✅ Typecheck `@qr/qr-core` + `@qr/web`: 0 lỗi.
- ✅ `next build`: cả 2 route (`/qr/bulk`, `/api/.../qr/bulk-create`) đăng ký OK.
- ✅ Test tích hợp `apps/web/tests/qr-bulk-create-api.integration.test.ts` 4/4 (DB thật): tạo 3 slug riêng / 402 chặn cả batch khi vượt free=3 / 1 dòng lỗi không chặn còn lại / reject rỗng & >200.
- ✅ Playwright trên dev server (port 4000): load trực tiếp + click sidebar → nhảy đúng `/qr/bulk`, render OK, **0 console/page error**.

**Nợ:** chỉ hỗ trợ loại URL (chưa vcard/menu/gallery…); slug sinh tuần tự (đúng nhưng chậm với batch lớn) — nếu cần batch nghìn thì chuyển sang job queue (`job.ts`/`worker.ts` đã có, thêm `JobType "create"`).

---

## Tạo lại tài khoản demo (2026-07-25)

**Task:** DB dev mất dữ liệu demo — tạo lại tài khoản + dataset demo.

**Chẩn đoán trước khi xoá:** DB `qr_saas` còn 5 users (4 rác từ test: `qr-bulk@x.vn`, `repro-1784887421448@x.vn`, `pw-1784892061710@x.vn`, `pw-1784892130834@x.vn` + `datjoker96@gmail.com` mất `name`/`password_hash`), 6 workspaces rỗng, **0 qr_codes / 0 qr_scan_events / 0 campaigns**. Migration `0010_brand_colors` đã có trên DB (verify trước khi seed vì thiếu cột = lỗi `42703`).

**Thực hiện** (theo quy trình reset ở `HANDOVER.md`):
1. `TRUNCATE TABLE users, workspaces CASCADE` — cascade sang 33 bảng. Dùng TRUNCATE chứ không `DELETE FROM users` (FK `workspaces.owner_id` không cascade → fail).
2. `DATABASE_URL=postgres://qr:qr@localhost:5432/qr_saas DEMO_PASSWORD=Demo@2026 bun scripts/seed-demo-account.ts`
3. `DATABASE_URL=... bun scripts/seed-demo-campaigns.ts`

**Kết quả (verify bằng psql):**
- users: `datjoker96@gmail.com` (name `Dat Joker`, có password_hash argon2id, verified) + `an.nguyen@demo.local` (collaborator, không password).
- workspace: `9chum Demo` `d6ed4168-3456-4c5f-9c8b-f6466bf502e4`, subscription tier `business`.
- QR: slug `9chum-tet26`, status `active`, gắn campaign, **5235 scan events** (4621 từ seed-demo-qr trải 91 ngày + ~614 từ seed campaign trải 30 ngày).
- campaign: `Tet 2026` active 2026-01-25 → 2026-02-15. Coupon `WELCOME50K` đã tồn tại (không bị TRUNCATE vì `coupons` không FK tới users/workspaces).

**Login:** `datjoker96@gmail.com` / `Demo@2026` (dev server port 4000).

**Nợ / lưu ý:**
- Số scan **random mỗi lần reseed** — test không được assert con số cứng.
- Cả 2 seed đều idempotent kiểu skip (có scan → bỏ qua sinh scan; có campaign `Tet 2026` → bỏ qua) nên chạy lại không làm sạch dữ liệu; muốn sạch phải TRUNCATE trước.
- `seed-demo-qr.ts:111` chọn workspace của owner bằng `.limit(1)` **không có `orderBy`** — nếu owner có nhiều ws (như trạng thái rác vừa rồi) sẽ chọn ngẫu nhiên. Chưa sửa; TRUNCATE trước là đủ tránh.
- `coupons` không bị cascade → reseed nhiều lần vẫn giữ coupon cũ.

---

## Tổng quan — Chart "Lượt quét theo thời gian" date-based + hover tooltip (2026-07-25)

**Task:** Trang Tổng quan (`/dashboard`), biểu đồ "Lượt quét theo thời gian": trục X = ngày trong khoảng đang chọn, trục Y = số lượt quét, hover vào vị trí ngày → hiện số lượt quét ngày đó (theo ảnh tham khảo).

**Hiện trạng trước khi sửa:** `components/AreaChart.tsx` là server component "câm" nhận `points: number[]` — không trục, không tooltip. Nhãn ngày render riêng ở `dashboard/page.tsx` bằng `flex justify-between` nên **không khớp toạ độ điểm dữ liệu** (nhãn dàn đều, điểm thì theo index).

**Quyết định:** giữ SVG zero-dep (đúng tiền lệ map bubble — dự án không cài chart lib). Không đụng `AreaChart` cục bộ trong `analytics-view.tsx` (ngoài scope, khác data shape total/unique).

**Thay đổi:**
- `apps/web/lib/dashboard.ts` — `daily` đổi `{ label: string; value }` → `{ date: string; value }` với `date` = `YYYY-MM-DD` (UTC, khớp `date_trunc` + `toISOString().slice(0,10)` sẵn có). Chart tự format nhãn, không truyền label tiền-format nữa. `daily` chỉ dùng ở dashboard nên đổi an toàn.
- `apps/web/components/AreaChart.tsx` — viết lại thành `"use client"`:
  - Trục Y: gridline + nhãn qua `niceTicks()` (bước 1/2/2.5/5/10 × 10^n; 2.5 chỉ khi mag ≥ 10 để vạch luôn nguyên; `Math.max(1, step)` chặn bước lẻ khi max nhỏ).
  - Trục X: ~6 nhãn ngày `dd thg M` (vi-VN, `timeZone: "UTC"` → SSR/CSR không lệch), neo đúng toạ độ điểm.
  - Hover (mouse + touch): `indexFromRatio()` map tỉ lệ chuột → index gần nhất, vẽ crosshair đứt nét + chấm nhấn, tooltip HTML hiện `Thứ 7, 11/07/2026` + `73 lượt quét`.
  - Marker chấm chỉ vẽ khi ≤ 45 điểm (dày hơn thì chồng thành vệt).
  - Rỗng → empty state, không crash.
- `apps/web/app/(app)/dashboard/page.tsx` — `<AreaChart data={d.daily} />`, xoá hàng nhãn ngày lệch + biến `labelStep`.

**Verification:**
- ✅ Unit `apps/web/components/AreaChart.test.tsx` 8/8: `niceTicks` quét max 0→200 + [999, 4621, 12345, 987654] (bắt đầu 0, phủ hết max, **mọi vạch số nguyên**, bước đều); `indexFromRatio` (kẹp biên, đơn điệu, n=1); render SSR (nhãn ngày, empty state).
- ✅ `tsc --noEmit` + `eslint`: 0 lỗi.
- ✅ `next build`: pass.
- ✅ Playwright trên dev server 4000 (tài khoản demo, 30 ngày qua): chart render, hover 2 vị trí khác nhau ra 2 ngày/2 giá trị khác nhau (`Thứ 7, 11/07/2026 → 73`, `Thứ 4, 01/07/2026 → 82`), trục Y 0/20/40/60/80/100. **0 console error** ngoài 1 lỗi 404 favicon — đã đối chứng trên `/login` (trang không đụng tới) cũng có, tức là có sẵn toàn site, không do thay đổi này.

**Nợ:**
- 404 favicon toàn site chưa xử lý (ngoài scope).
- `analytics-view.tsx` vẫn dùng AreaChart cục bộ không tooltip — nếu muốn đồng bộ thì gộp về component chung, phải mở rộng cho 2 series (Tổng/Duy nhất) + granularity tuần/tháng.
- Chưa có gridline dọc như ảnh tham khảo (chỉ có crosshair khi hover).

---

## Thanh tìm kiếm header không hoạt động (2026-07-25)

**Task:** Kiểm tra tại sao thanh tìm kiếm trên header không hoạt động → fix.

**Nguyên nhân:** không phải bug logic — chưa bao giờ implement. `components/AppTopbar.tsx` render search bar bằng `<div>` + `<span>Tìm QR, chiến dịch, link…</span>` (markup tĩnh, mockup UI). Không có `<input>`, không handler submit, không listener `⌘K`, không command palette (`cmdk`/`CommandDialog`) trong repo, không có `/api/search` toàn cục. `<kbd>⌘K</kbd>` chỉ là hình vẽ.

**Quyết định:** dùng lại param `search` đã có ở `/api/workspaces/[id]/qr` và server page `qr/page.tsx:31` (`sp.search` → `listQr`). Không thêm dependency, không thêm API, không dựng command palette đa nguồn.

**Thay đổi:**
- `apps/web/components/AppTopbar.tsx` — `div` → `<form role="search">` + `<input type="search" name="search">` (uncontrolled, `useRef`). Submit → `router.push(searchHref(wsId, query))`. Export helper `searchHref(workspaceId, query)` = `/workspaces/{id}/qr?search={encodeURIComponent(q)}` để test được. Thêm `useEffect` listener `⌘K`/`Ctrl+K` → `input.select()` (chỉ `preventDefault` khi có workspace, tránh chặn shortcut trình duyệt vô ích). Màu `text-muted-foreground` chuyển từ wrapper sang icon + `<kbd>` + placeholder để chữ người dùng gõ dùng màu `foreground`.
- `apps/web/app/(app)/layout.tsx` — truyền prop mới `defaultWorkspaceId={workspaces[0]?.id}`. Cần vì `wsId` parse từ pathname là `null` ở các trang ngoài `/workspaces/:id/...` (vd `/settings`, `/workspaces`) → không có fallback thì search lại chết ở đúng những trang đó. Không có workspace nào → input `disabled`.

**Verification:**
- ✅ Unit `apps/web/components/AppTopbar.test.tsx` 3/3: render ra `<input type="search">` thật (regression guard chống quay lại text tĩnh); `disabled` khi user chưa có workspace; `searchHref` encode đúng query tiếng Việt + `&`.
- ✅ `eslint` trên 3 file thay đổi: 0 lỗi.
- ⚠️ `tsc --noEmit` toàn app còn 1 lỗi **có sẵn, không liên quan**: `analytics-view.tsx(773,14): Cannot find name 'AreaChart'` — đến từ thay đổi chưa commit trong `analytics-view.tsx` + `lib/analytics.ts` (không do task này, không đụng tới).
- ⏭️ Chưa test browser thật (dev server + login demo) — luồng đã được chứng minh bằng code: page `qr/page.tsx` đọc `sp.search` sẵn.

**Nợ / lưu ý:**
- Search chỉ nhắm trang QR, dù placeholder nói "QR, chiến dịch, link". Muốn đúng placeholder thì cần command palette đa nguồn (QR + campaign + link) hoặc `/api/search` chung.
- Không prefill giá trị search hiện tại vào input (trang QR đã có ô search riêng qua `currentSearch`).
- Không debounce/dropdown gợi ý — submit-để-tìm.

---

## Trang Phân tích — 5 hạng mục (2026-07-25)

**Task (user):** (1) kiểm tra nút Làm mới; (2) đổi chart "Tổng lượt quét theo thời gian" sang bar 2 cột liền kề + kiểm tra số liệu ngày/tuần/tháng; (3) Realtime hiện 10 item, nhiều hơn thì "Xem thêm"; (4) Thiết bị hover ra tên + số liệu; (5) Theo giờ trong ngày hover ra số liệu.

### 1. Làm mới — chức năng ĐÚNG, thiếu phản hồi
Kiểm chứng bằng Playwright trước khi sửa: chèn 1 scan vào DB → bấm Làm mới → card "Hôm nay" 29 → 30. Vậy `router.refresh()` refetch bình thường (page là `force-dynamic`). Vấn đề thật: `const [, startTransition] = useTransition()` **vứt cờ pending** → bấm xong không có dấu hiệu gì, người dùng tưởng nút chết.
→ Sửa: giữ `isPending`, icon `animate-spin`, nhãn "Đang tải...", `disabled` trong lúc chờ.

### 2. Bar chart + 3 BUG số liệu (verify bằng SQL thật trước khi sửa)

| Bug | Bằng chứng | Nguyên nhân |
|---|---|---|
| **Ngày thiếu hôm nay** | `stats.last30` = 2042 nhưng tổng 30 cột = 2013 (lệch đúng 29 = số quét hôm nay) | `d30 = today-30`, vòng lặp `i<30` render `today-30 … today-1`. Trong khi `base(d30)` (dùng cho stats) lại **bao gồm** hôm nay → 31 ngày. |
| **Tuần toàn số 0** | Postgres `date_trunc('week')` trả thứ Hai (`2026-04-27`, `05-04`…), key UI dựng là `today-84 + i*7` = thứ Bảy (`05-02`, `05-09`…) → **giao nhau = rỗng** | Mốc lặp không neo về thứ Hai. Chỉ đúng nếu hôm nay là thứ Hai. |
| **Tháng cụt** | Query `base(d90)` (90 ngày) nhưng render 12 cột tháng → 8 tháng luôn 0 | Cửa sổ query không phủ hết dải render. Dữ liệu demo chỉ trải 4 tháng nên bug bị che. |

**Sửa `lib/analytics.ts`:**
- Định nghĩa lại "30 ngày qua" = **đúng 30 bucket ngày kết thúc hôm nay** (`d30 = today - 29`), dùng chung cho stats + chart + device/os/country/hour → tổng cột == `stats.last30`.
- Thêm `startOfWeek()` (thứ Hai, `(getUTCDay()+6)%7`) khớp `date_trunc('week')`; mốc 12 tuần neo từ thứ Hai tuần hiện tại. Nhãn đổi thành khoảng `20/7–26/7` cho rõ.
- Tháng: cửa sổ query `Date.UTC(y, m-11, 1)` phủ đủ 12 tháng; vòng lặp dựng key bằng `Date.UTC` (tự tràn tháng) thay cho phép `%12` + `Math.floor` cũ.

**Chart:** thay `AreaChart` cục bộ (2 đường chồng, không tooltip) bằng `GroupedBarChart` — 2 cột liền kề Tổng (lime) | Duy nhất (xanh), trục Y gridline + nhãn, hover cả nhóm (rect trong suốt phủ full chiều cao) → làm mờ nhóm khác + tooltip 2 dòng. Dùng lại `niceTicks` export sẵn từ `components/AreaChart.tsx`, không viết lại thang đo.

### 3–5. Tương tác
- **Realtime:** hằng số `RECENT_COLLAPSED = 10`, mặc định `slice(0,10)`, nút "Xem thêm N" / "Thu gọn" (ChevronDown/Up). Header đổi từ hardcode "20 lượt quét" → `data.recent.length`.
- **Thiết bị (donut):** state hover dùng chung giữa cung tròn và dòng legend; cung được hover giữ opacity 1, còn lại 0.35; tooltip neo tại **điểm giữa cung** (tính từ `midAngle`, bù `rotate(-90deg)`); số ở tâm donut đổi từ tổng → giá trị mục đang hover. Legend thêm cột số tuyệt đối (trước chỉ có %).
- **Theo giờ:** bỏ `title` native (chậm, không style được) → state hover + tooltip `14:00 · 97 lượt`, bar khác mờ đi.
- Gom tooltip 3 chart về 1 component `ChartTip` trong cùng file (dùng 3 lần nên tách là hợp lý, không tạo file mới).

**Verification:**
- ✅ `apps/web/tests/analytics-buckets.integration.test.ts` (mới) 3/3 — **đã chứng minh test bắt được bug**: revert `analytics.ts` về bản cũ thì cả 3 fail đúng triệu chứng (`"24/7"` thay vì `"25/7"`; `"18/7"` thay vì `"20/7–26/7"`; T1/2026 = 0 thay vì 1). Test **không TRUNCATE DB** — tự tạo workspace riêng, `afterAll` chỉ xoá dữ liệu của chính nó (khác các integration test cũ, chúng truncate cả bảng users → mất tài khoản demo).
- ✅ `AreaChart.test.tsx` 8/8 vẫn xanh (dùng lại `niceTicks`).
- ✅ `tsc --noEmit` + `eslint` + `next build`: sạch.
- ✅ Playwright trên dev server 4000 (0 console error): bar hover ra `16/7 · Tổng 80 · Duy nhất 79`; Tuần 12/12 cột có dữ liệu (trước = 0); Tháng 4 cột (đúng, dữ liệu chỉ trải 4 tháng); Realtime 10 → 20 dòng khi bấm "Xem thêm 10"; donut hover ra `Mobile 1.577 (80%)`; giờ hover ra `14:00 97 lượt`; Làm mới 29 → 30.
- ✅ **Đối chiếu chart với SQL** (cột kỳ hiện tại, cả total lẫn unique): Ngày 29/29, Tuần 304/281, Tháng 1618/1215 — khớp tuyệt đối.
- ✅ Dữ liệu demo còn nguyên sau khi chạy test (2 users / 5235 scans).

**Nợ:**
- `stats.prev30` giờ là `[today-59, today-29)`; nhãn "so với 30 ngày trước" đúng nhưng chưa hiển thị khoảng ngày cụ thể.
- Tooltip donut/giờ có thể tràn ra ngoài card khi mục nằm sát mép — chưa clamp vào biên.
- `byCity` vẫn rỗng (DB không lưu city) — tab "Thành phố" luôn trống.
- Chart Phân tích và `components/AreaChart.tsx` (Tổng quan) vẫn là 2 component riêng, chỉ share `niceTicks`.

---

## Dropdown gợi ý cho thanh tìm kiếm header (2026-07-25)

**Task:** gõ đúng ký tự của QR / chiến dịch / link → hiện dropdown listing gợi ý.

**Hiện trạng trước khi sửa:** header search chỉ submit-để-tìm (task trước), và chỉ tìm được QR theo tên. Không có API nào trả gợi ý đa nguồn. Không có bảng `links` — "link" trong repo = `qr_codes.slug` (short link) + `qr_destinations.url` (URL đích hiện tại).

**Quyết định:** thêm 1 query chuyên cho gợi ý thay vì mở rộng `listQr` — shape khác hẳn (3 loại entity, limit nhỏ, không phân trang) và nếu nhét `qrDestinations` join vào `listQr` thì mọi caller phải trả giá join đó. Không dùng lib combobox (`cmdk` không có trong repo), tự dựng theo pattern dropdown + debounce đã có ở `list-client.tsx`.

**Thay đổi:**
- `packages/qr-core/src/search.ts` (mới) — `searchWorkspace(db, wsId, query, limitPerGroup=5)` chạy 3 query song song: QR theo `name`, campaign theo `name`, link theo `slug` HOẶC `qr_destinations.url` (join `is_current`). Bỏ QR `archived`. QR trùng cả 2 nhóm chỉ hiện ở nhóm QR (nhóm link `limit*2` rồi lọc → không bị rỗng oan khi trùng). Export `escapeLike()`.
- `packages/qr-core/src/qr.ts` — **bug có sẵn**: `listQr` build `ilike` pattern **không escape** `%`/`_`/`\` → gõ `%` match mọi thứ. Fix bằng `escapeLike`. Đây là đúng đường đi của header search (submit → `/qr?search=`) nên fix tại gốc.
- `packages/qr-core/src/campaign.ts` — **bug có sẵn**: `listCampaigns` dùng `like` (Postgres phân biệt hoa thường) → search "tet" không ra "Tet 2026". Đổi sang `ilike` + dùng `escapeLike` chung (bỏ bản escape copy-paste).
- `apps/web/app/api/workspaces/[id]/search/route.ts` (mới) — `GET ?q=`, auth `getCurrentUser` + `requireMembership(qr:read)` như các route workspace khác. `q` < 2 ký tự → trả rỗng, không query. Cắt `q` ở 100 ký tự.
- `apps/web/components/TopbarSearch.tsx` (mới) — tách phần search ra khỏi `AppTopbar` (giờ nó tự giữ fetch + debounce + keyboard nav + state combobox). Debounce 250ms + `AbortController` abort request cũ (chặn response cũ ghi đè response mới). Combobox a11y: `role="combobox"`/`aria-expanded`/`aria-controls`/`aria-activedescendant`, panel `role="listbox"`, item `role="option"` + `aria-selected`. ArrowDown/Up quay vòng qua hàm thuần `nextActive()`, Enter → mở item đang chọn, Enter khi chưa chọn → trang danh sách QR `?search=`, Escape → đóng, blur ra ngoài → đóng. Item dùng `onMouseDown` + `preventDefault` (click sau blur sẽ mất). Nhóm hiển thị Mã QR → Chiến dịch → Link kèm icon, status campaign dịch tiếng Việt, spinner thay `⌘K` khi đang tải, dòng cuối "Xem tất cả QR khớp …".
- `apps/web/components/AppTopbar.tsx` — thay khối form bằng `<TopbarSearch workspaceId={searchWsId} />`. `searchHref` chuyển sang `TopbarSearch.tsx`.

**Verification:**
- ✅ `packages/qr-core/tests/search.integration.test.ts` (mới) 9/9 với Postgres thật: khớp tên QR / tên campaign / URL đích; khớp theo slug; dedupe QR-trùng-link; **không rò rỉ workspace khác**; bỏ QR archived; case-insensitive; `%` người dùng gõ không match tất cả; regression `listCampaigns` "tet" → "Tet 2026" và `%` → 0.
- ✅ `apps/web/components/AppTopbar.test.tsx` 9/9: thêm test `toSuggestions` (thứ tự nhóm, href từng loại, label slug, fallback tên khi không slug, dịch status) + `nextActive` (quay vòng 2 đầu, danh sách rỗng).
- ✅ `bun run test` toàn repo: **570 pass / 0 fail**. (Chạy `bun test` trần thì 30 fail — do thiếu `--isolate --max-concurrency=1`, các integration test đạp DB của nhau. Luôn dùng `bun run test`.)
- ✅ `tsc --noEmit` (apps/web + qr-core) và `eslint`: 0 lỗi.
- ✅ Playwright thật trên dev server 4000 (tài khoản demo): panel hiện "Không tìm thấy kết quả" khi gõ rác; gõ `tet` → `MÃ QR | 9chum.vn — Tet 2026 | Dynamic | CHIẾN DỊCH | Tet 2026 | Đang chạy` (2 option, chứng minh ilike hoạt động); `⌘K` focus input; ArrowDown + Enter → `/workspaces/{ws}/qr/{id}`; Enter khi chưa chọn → `/qr?search=menu`. Console chỉ có 1 lỗi 404 favicon đã biết có sẵn toàn site.

**Nợ / lưu ý:**
- Integration test `TRUNCATE` DB dev → chạy xong đã reseed lại demo (`seed-demo-account.ts` + `seed-demo-campaigns.ts`).
- DB dev còn workspace rác `A`/`B` + QR `D0..D4` của user test `o@x.vn` (do test file chạy cuối không dọn — hành vi sẵn có của repo, không phải task này).
- Nhóm "Link" chưa được nhìn thấy trên browser vì QR duy nhất trong data demo khớp cả tên → bị dedupe; nhóm này chỉ được cover bằng integration test.
- Gợi ý không tìm folder, tag, file, thành viên.
- Không cache client-side: mỗi lần gõ (sau debounce) là 1 request.
- Chưa highlight (bold) đoạn ký tự khớp trong kết quả.

---

## Perf: index `qr_destinations` + song song hoá query đọc (2026-07-25)

**Task:** phân tích perf codebase, rồi làm 2 hạng mục đầu của danh sách đề xuất — (1) index còn thiếu, (2) `Promise.all` cho các query độc lập.

**Hiện trạng trước khi sửa:**
- `qr_destinations` **chỉ có PRIMARY KEY**, không index nào khác. Mọi lookup destination là seq scan: `currentDestination()`, `qr.ts` cache put sau update, `GET /api/internal/qr/[slug]` (path warm KV khi miss — hot path redirect), và join `is_current` của `searchWorkspace()`. Bảng còn phình theo số lần đổi destination (giữ history).
- `scan_qr_time_idx (qr_id, scanned_at)` có sẵn, nhưng **mọi** query analytics còn lọc `is_bot = false` → phải vào heap từng row chỉ để đọc cờ đó.
- 4 hàm đọc chạy query **tuần tự** dù các query độc lập nhau. `lib/dashboard.ts` vốn đã dùng `Promise.all` (77, 85) — 4 chỗ này bị bỏ sót: `lib/analytics.ts` (13 query), `lib/qr-detail.ts` (11), `getCampaignReport` (4), `api/internal/qr/[slug]` (2).

**Quyết định:**
- Unique **partial** index `(qr_id) WHERE is_current` thay vì index thường: verify `0 dupe` trên DB dev trước khi tạo, nên vừa phục vụ 100% read (mọi read đều lọc `is_current = true`) vừa chốt luôn invariant "1 destination current / QR". Không phá `updateDestination()` — nó hạ cờ row cũ rồi mới insert trong cùng transaction.
- Thêm index thường `(qr_id)` nữa vì row history (`is_current = false`) nằm ngoài partial index → FK `ON DELETE cascade` khi xoá QR sẽ seq scan nếu chỉ có partial.
- Partial index cho scan thay vì đổi `scan_qr_time_idx`: `listQr` đếm scan **không** lọc `is_bot` nên index cũ vẫn cần → thêm, không thay.
- Migration viết tay `0011_perf_indexes.sql` theo lối `0008_campaign_create_fields` / `0010_brand_colors` (journal drizzle-kit dừng ở `0009`). Đã đối chiếu: `drizzle-kit generate` render DDL **giống hệt** file viết tay → lần `db:generate` sau không sinh migration trùng.
- Chưa làm mục 3–5 của báo cáo (bỏ join fanout trong `listQr`, batch `scan-consumer`, trgm index) — tách task riêng.

**Thay đổi:**
- `packages/db/src/schema.ts` — `qrDestinations` thêm config callback: `uniqueIndex("qr_dest_current_idx").on(qrId).where(sql\`is_current\`)` + `index("qr_dest_qr_idx").on(qrId)`. `qrScanEvents` thêm `index("scan_qr_time_human_idx").on(qrId, scannedAt).where(sql\`is_bot = false\`)`. Import `sql` từ `drizzle-orm` (file trước đó chỉ import từ `drizzle-orm/pg-core`).
- `packages/db/drizzle/0011_perf_indexes.sql` (mới) — 3 `CREATE INDEX IF NOT EXISTS`. **Đã apply lên DB dev.**
- `apps/web/lib/analytics.ts` — 13 query gom vào 1 `Promise.all`; `w12`/`m12` (mốc tuần/tháng) tính trước khối query; phần map/label giữ nguyên.
- `apps/web/lib/qr-detail.ts` — 11 query gom vào 1 `Promise.all`. `total`/`pctOf` tính sau khi await (trước đây `mobileRow`/`iosRow`/`topCountryRow` await sau `total` nhưng không phụ thuộc `total`).
- `packages/qr-core/src/campaign.ts` — `getCampaignReport` 4 query song song; bỏ 2 cast `as [{...}]` (không hợp với `Promise.all`), đổi sang `totalRow?.total ?? 0` / `uniqueRow?.unique ?? 0`.
- `apps/web/app/api/internal/qr/[slug]/route.ts` — destination + scan count song song (2 query độc lập sau khi có `qr`).

**Verification:**
- ✅ `EXPLAIN (analyze, buffers)` trên DB dev: query scan 1 QR + range 7 ngày → **`Index Only Scan using scan_qr_time_human_idx`, `Heap Fetches: 0`** (trước là seq scan + filter). `qr_destinations` vẫn seq scan vì bảng có **5 row / 1 page** — planner đúng ở kích thước này, index ăn khi bảng lớn.
- ✅ **Đối chiếu output HEAD vs bản mới** trên data demo thật (`getQrDetail` 5 QR, `getWorkspaceAnalytics` 2 workspace; QR nóng 5366 scan / 2262 unique / daily30 = 2100 / mobile 76% / top VN): JSON **identical** mọi trường.
- ✅ Bench (DB local, RTT ~0, nên đây là chặn dưới của mức lợi): `getWorkspaceAnalytics` median **31.2ms → 8.8ms**; `getQrDetail` **12.6ms → 4.8ms**.
- ✅ `bun run typecheck` toàn repo: 0 lỗi. `eslint` trên 3 file web đã sửa: 0 lỗi (5 lỗi `no-require-imports` của `bun run lint` nằm ở `apps/web/.ua/.trash-*/**.cjs`, có sẵn, không liên quan).
- ✅ `bun run test`: **570 pass / 0 fail** (chạy lại 3 lần: 0 / 1 / 1 fail — lần fail luôn là `qr-bulk-create-api` với `PostgresError: deadlock detected (40P01)`, oid trong detail = `TRUNCATE audit_logs` chờ lock vs process giữ `RowShareLock` trên `workspaces`; file đó chạy riêng thì 4/4 pass. Flake của test harness, không liên quan diff này — không có `23505`/`unique_violation` nào trong log 3 lần chạy).
- ✅ Test bao phủ 3/4 hàm đã sửa: `tests/analytics-buckets.integration.test.ts`, `tests/internal-qr.integration.test.ts`, `packages/qr-core/tests/campaign.integration.test.ts` — 45 pass trên 5 file liên quan. `qr-detail.ts` không có test → dùng cách đối chiếu output ở trên.
- ✅ Reseed demo sau test (`seed-demo-account.ts` + `seed-demo-campaigns.ts`): 5 QR / 5366 scan / 1 campaign.

**Nợ / lưu ý:**
- **DB dev cạn connection lúc đang làm:** `sorry, too many clients already` (`53300`), kín cả 100 slot lẫn slot reserved của superuser → phải `docker restart xqrcode-postgres`. Nguyên nhân: `getDb()` gọi `postgres(connectionString)` **không set `max`** (default 10/instance) × 2 next-server + workerd + script. Nên set `{ max: 5, idle_timeout: 20 }` ở `packages/db/src/index.ts` — chưa làm, ngoài scope task này.
- Còn 3 mục chưa làm trong báo cáo perf: `listQr` leftJoin + groupBy khiến `LIMIT` chỉ áp **sau** khi aggregate toàn bộ scan của workspace (nên đổi sang correlated subquery, và `analytics.ts` đang gọi `listQr(pageSize: 100)` chỉ để lấy 4 cột cho chip row); `scan-consumer` N+1 (~5 query/event, tuần tự) nên batch; `ILIKE '%x%'` không dùng được btree → cần `pg_trgm` GIN khi workspace lớn.
- Unique index mới đổi hành vi khi có bug: 2 row `is_current` cùng QR giờ ra lỗi `23505` thay vì âm thầm sai. Đó là ý định, nhưng nếu prod đang có dupe thì migration sẽ **fail** — verify `select qr_id from qr_destinations where is_current group by 1 having count(*) > 1` trước khi apply lên prod.

---

## Redesign toàn app: landing page, global states, dark-mode tokens, a11y (2026-07-25)

**Task:** chạy skill `redesign-existing-projects` trên toàn bộ `apps/web` (user chọn scope rộng nhất, gồm cả dashboard). Ràng buộc tự đặt: chỉ đụng tầng presentational, không đổi logic/data/API.

**Hiện trạng trước khi sửa (audit):**
- `app/page.tsx` là stub: 4 card đều nhau, hardcode `text-gray-600`/`border-gray-200` → **vỡ dark mode**, không nav, không CTA, không footer, không link pháp lý.
- **Không có** `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx` nào. Grep `Skeleton|animate-pulse` = 0 hit toàn repo.
- **Không có favicon** (không có `public/`, không có `app/icon.*`) → 404 favicon trên mọi trang (đã ghi nhận ở log task search trước). Metadata thiếu `metadataBase`, `openGraph`, `twitter`.
- 29 class palette cứng (`blue/purple/gray/slate/yellow/orange-*`) ở 6 file. `admin/sla/client.tsx` và `admin/moderation/page.tsx` **không có biến thể dark** → chữ `text-red-800` trên nền `bg-red-100` ở dark mode.
- `alert()` 2 chỗ (`admin/moderation`, `DashboardHeader`). 3 toast thành công có dấu chấm than.
- 6 file dùng `min-h-screen` + `AppSidebar` dùng `h-screen` → nhảy layout trên iOS Safari.
- **Mobile không có điều hướng nào**: sidebar `max-md:hidden`, grid sập 1 cột, topbar không có menu thay thế.
- Sidebar 5 chỗ `href="#"` khi user chưa có workspace (link chết).
- Không có skip-link, không `<main>` trong shell `(app)`, `verify`/`invite` là ngõ cụt (không có đường quay lại), `invite` in thẳng mã trạng thái máy ra cho user (`Trạng thái: email_mismatch`).

**Quyết định:**
- Giữ nguyên stack: Tailwind v4 + base-ui + token oklch sẵn có. Không thêm dependency nào, không đổi `--primary` (lime) — chỉ **bỏ** màu lạc khỏi hệ.
- Map màu theo **ý nghĩa** thay vì mỗi trạng thái một sắc: audit log 7 hue → `success`/`primary`/`warning`/`destructive`/`secondary`. Giữ phân biệt được create vs delete, mà tự đúng ở cả 2 theme.
- Landing dựng bằng server component thuần (`buttonVariants` + `<Link>`, không import `Button` của base-ui) — không tốn JS client cho trang marketing.
- Không dùng ảnh stock/`picsum`: chiều sâu bằng ambient radial gradient + lớp grain SVG data-URI + chồng lớp (negative margin). CSP hiện tại chặn host ngoài, và tránh phụ thuộc mạng.
- `SiteHeader`/`SiteFooter` tách ra `components/site-chrome.tsx` để landing và 2 trang pháp lý dùng chung, không copy-paste.
- Điều hướng tách thành `lib/nav.ts` (một nguồn) — sidebar desktop và menu mobile cùng đọc, hết cảnh 2 nơi lệch nhau.
- `confirm()` native (10 chỗ) **cố ý chưa đổi** — cần dựng `alert-dialog` primitive + sửa 10 call site trong các file 1000+ dòng, rủi ro regression cao hơn lợi ích thẩm mỹ. Tách task riêng.

**Thay đổi:**

*Nền tảng*
- `app/globals.css` — thang `--shadow-*` (2xs→2xl) pha theo `var(--foreground)` thay vì đen thuần (một nguồn sáng, không bị ám muội trên nền zinc); `scroll-behavior: smooth`; `text-wrap: balance` cho `h1–h4`, `pretty` cho `p`; khối `prefers-reduced-motion`; `.skip-link`, `.measure` (62ch), `.grain`.
- `app/layout.tsx` — `metadataBase` từ `NEXT_PUBLIC_APP_URL`, title template `%s · QRStudio`, `openGraph`/`twitter`/`robots`, `viewport.themeColor` 2 scheme; skip-link `<a href="#content">` đầu `<body>`; themeScript hiểu thêm giá trị `system`.
- `app/icon.svg` (mới) — favicon QR lime trên nền `#0f1210`. `app/opengraph-image.tsx` (mới) — 1200×630 qua `next/og`.

*Trạng thái toàn cục*
- `components/ui/skeleton.tsx`, `components/page-skeleton.tsx` (mới) — skeleton bám đúng hình dạng trang (stat → chart → bảng), tham số `stats`/`chart`/`rows`/`maxWidth`.
- `loading.tsx` cho 7 route: `dashboard`, `admin`, `workspaces`, `workspaces/[id]/{qr,analytics,campaigns,billing}`.
- `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx` (mới). `error.tsx` hiện `error.digest` để user gửi cho support; `global-error.tsx` tự render `<html>/<body>` với style inline (token của app không có ở tầng đó).

*Landing + pháp lý*
- `app/page.tsx` — viết lại: hero bất đối xứng (copy 1.15fr / hình 0.85fr) + QR art chồng chip thống kê, proof strip số liệu lẻ (`3,28 triệu`, `142 ms`, `99,94%`), bento 3 cột với 2 ô span-2 (không phải 3 card đều), bảng giá 4 tier — tier khuyến nghị nổi bằng màu + ring, khối đầu `h-[132px]` cố định nên danh sách tính năng mọi cột bắt đầu cùng một mốc Y và nút CTA thẳng hàng, FAQ dạng 2 cột (không accordion), CTA đóng, footer có link pháp lý.
- `components/site-chrome.tsx` (mới), `app/(legal)/{layout,privacy/page,terms/page}.tsx` (mới) — nội dung soạn thật (thu thập gì, lưu bao lâu, QR tĩnh/động sau khi ngừng dịch vụ, giới hạn trách nhiệm), **là bản nháp kỹ thuật, chưa qua rà soát pháp lý**.

*Shell*
- `lib/nav.ts` (mới) — `navGroups(ws, isAdmin)` + `isNavItemActive()`.
- `components/AppSidebar.tsx` — dùng `lib/nav.ts`; `h-screen` → `h-dvh`; item thiếu workspace giờ là `disabled` (mờ 45% + `title` giải thích) trỏ `/workspaces` thay vì `href="#"`; `aria-current="page"`; bỏ gradient `from-primary to-lime-400` (accent thứ 2) → `bg-primary`; `alt` thật cho logo.
- `components/AppTopbar.tsx` — thêm menu điều hướng mobile (`md:hidden`, dùng `DropdownMenu` sẵn có, cùng `lib/nav.ts`), nhận prop `isAdmin`.
- `app/(app)/layout.tsx` — `min-h-dvh`, bọc `children` trong `<main id="content">` (đích của skip-link), truyền `isAdmin` xuống topbar.
- `components/ThemeToggle.tsx` — nút sun/moon 2 trạng thái → dropdown 3 lựa chọn Sáng/Tối/Theo hệ thống, có tick; chọn "hệ thống" thì lắng nghe `matchMedia` change, đổi theme OS lúc tab đang mở là đổi theo.

*Dark mode / màu*
- `admin/audit/client.tsx`, `admin/sla/client.tsx`, `admin/moderation/page.tsx`, `admin/billing/billing-client.tsx`, `workspaces/[id]/members.tsx` — palette cứng → token.
- `components/qr-scan-preview.tsx` — `slate-900/600` → `zinc-900/600` (vỏ máy giữ màu cố định vì là mô phỏng vật lý, nhưng khớp hệ xám zinc của app).

*Phản hồi & copy*
- `admin/moderation/page.tsx` — `alert()` → banner `role="alert"` đóng được; "Loading…" → skeleton row; "No flags found" → empty state có icon + giải thích; header/cột dịch tiếng Việt, khung trang khớp các trang khác (`max-w-[1400px]`, `h1 text-[23px]`).
- `components/DashboardHeader.tsx` — `alert()` → banner inline; thêm state `exporting` (nút disable + "Đang xuất…") vì trước đó bấm xuất PDF không có phản hồi nào.
- Bỏ chấm than: "Xác minh tên miền thành công! ✅" → "Đã xác minh tên miền"; "Thanh toán thành công!" ×2 → "Thanh toán đã hoàn tất".

*Auth*
- `login` — "Quên mật khẩu?" chuyển lên cạnh label Mật khẩu; cụm 3 link primary xếp dọc → divider "hoặc" + nút Google outline; SSO provider dùng `buttonVariants`; thêm dòng "Chưa có tài khoản? · Về trang chủ"; `role="alert"` cho lỗi.
- `register` — `minLength={8}` + hint `aria-describedby` (validate client, trước chỉ dựa server); lỗi thành banner; thêm dòng đồng ý điều khoản/bảo mật; màn "Kiểm tra email" nêu rõ email nhận và hạn 24 giờ.
- `reset` — tách `msgKind` info/error (trước dùng chung 1 style muted cho cả thành công lẫn token hỏng); `minLength={8}`; thêm link về đăng nhập.
- `verify` / `invite` — hết ngõ cụt: thêm nút quay lại. `invite` map `invalid`/`expired`/`consumed`/`email_mismatch` sang câu tiếng Việt kèm việc cần làm, thay vì in mã trạng thái.
- Cả 5 trang: `min-h-screen` → `min-h-dvh`, thêm `id="content"`.

*Empty states*
- `workspaces/list.tsx` — text trần → khối dashed có icon + giải thích workspace để làm gì. Bỏ gradient lime-400. Card hover đổi từ `border` sang `shadow-md` + `ring-primary/40` (Card dùng `ring`, không dùng `border` → hover cũ không hiện gì).
- `dashboard/page.tsx` — "Chưa có QR nào" → empty state có CTA "Tạo mã QR đầu tiên".
- `admin/page.tsx` — "No data yet" → câu giải thích khi nào bảng có dữ liệu.

**Verification:**
- ✅ `bun run typecheck` (toàn repo): 0 lỗi.
- ✅ `bun run lint`: 0 vấn đề mới. 5 error còn lại đều nằm trong `apps/web/.ua/.trash-1784369932/*.cjs` (rác tracked có sẵn) + 3 warning `no-img-element` có sẵn.
- ✅ `bun run test`: **360 pass / 212 skip / 0 fail** (572 test, 94 file). `AppTopbar.test.tsx` vẫn xanh sau khi thêm menu mobile.
- ✅ `bun run build`: compile OK, **38/38 static page**, có `/privacy`, `/terms`, `/icon.svg`, `/opengraph-image`.
- ✅ Smoke test HTTP trên bản build (`next start -p 4177`): `/` 200, `/privacy` 200, `/terms` 200, route rác → **404** (dùng `not-found.tsx` mới, body có "Không có gì ở địa chỉ này"), `/opengraph-image` 200 `image/png`, `/icon.svg` 200. Kiểm HTML: `<title>` đúng, đủ `og:title/description/url/locale/image{,:type,:width,:height,:alt}/type`, `<link rel="icon" href="/icon.svg" type="image/svg+xml">`.

**Nợ / lưu ý:**
- **`confirm()` native còn 10 chỗ** (`members.tsx` ×3, `settings-panel.tsx` ×2, `list-client.tsx` ×2, `detail.tsx` ×2, `admin/moderation` ×1) — chưa đổi, cần `alert-dialog` primitive.
- **Trang pháp lý là bản nháp kỹ thuật**, số liệu (Singapore, lưu 24 tháng, SLA 99,9%, email `privacy@`/`legal@`/`hello@qrstudio.vn`) là giả định — phải rà lại trước khi công bố.
- Số liệu proof strip ở landing là **placeholder** (`1.947 workspace`, `3,28 triệu lượt quét`, `142 ms`, `99,94%`) — nối số thật hoặc gỡ trước khi lên production.
- Menu mobile là dropdown, chưa phải drawer; workspace switcher và ô "gói hiện tại" của sidebar chưa có trên mobile.
- `next/og` render `opengraph-image` không dùng font tuỳ chỉnh (font hệ thống của satori) → chữ khác Geist của site.
- **Satori gotcha:** `<br/>` bên trong `<div>` nhiều con làm `bun run build` **đổ** (`Expected <div> to have explicit "display: flex"…`). Đã sửa thành 2 div con trong flex column.
- Thang `--shadow-*` bị ghi đè toàn cục → mọi `shadow-sm/md/lg/xl/2xl` sẵn có trong repo (39 chỗ) giờ nhạt hơn và ám hue foreground. Đây là ý định, nhưng là thay đổi diện rộng.
- `admin/*` phần lớn vẫn là tiếng Anh (chỉ `moderation` đã dịch) — hệ ngôn ngữ trong khu admin còn lẫn.

---

## Redesign preview ở wizard "Tạo mã QR mới" (2026-07-25)

**Task:** chạy skill `redesign-existing-projects` với scope hẹp: "thiết kế lại các preview ở phần Tạo mã QR mới". Diễn giải "các preview" = (a) panel Xem trước trực tiếp ở cột phải, (b) các swatch xem trước ở bước 3 Thiết kế (pattern / mắt QR / khung CTA). Không đụng logic, data, API. Commit `e9a7e49`.

**Hiện trạng trước khi sửa (audit):**
- `PreviewPanel` lồng 3 tầng khung: `Card` (nền `radial-gradient` primary) → hộp tablist có border → hộp QR có border → hộp data có border → caption. Gradient glow là dấu vết "AI design" điển hình.
- Chuỗi QR data hiển thị `line-clamp-2 break-all font-mono` — **không copy được**, chỉ để nhìn.
- Caption dưới preview là chi tiết nội bộ ("Preview, trang chi tiết và file tải xuống dùng chung renderer QR") — user không cần biết kiến trúc renderer.
- `QrCodeRenderer` lúc render chỉ `opacity-35` trên hộp rỗng → không có skeleton, khung QR co giãn khi svg xuất hiện.
- `qr-scan-preview` dùng `h-[min(64vh,620px)] min-h-[480px]`: `vh` nhảy trên iOS Safari, `min-h` 480px làm panel `lg:sticky` cao quá viewport thấp.
- **Swatch bước 3 vẽ SAI so với renderer thật** (`frameExtension` trong `lib/qr-renderer.ts`): `badge` vẽ hình tròn (thực tế là nền paper + pill accent dưới), `banner` vẽ `border-t-8` (thực tế là thanh accent trên có chữ), `speech` chỉ `rounded-xl` (thực tế có đuôi hội thoại), `caption` `border-b-8` (thực tế là nền accent bọc kín + chữ dưới).
- Swatch pattern/mắt luôn `bg-foreground` → không xem trước được màu đang chọn; pattern là grid 9 ô `<i>`, không đọc ra hình QR; `classy` mô phỏng bằng "ô chẵn bo tròn" (sai, thực tế là hình lá 2 góc đối diện).
- Nút mắt ngoài/mắt trong **thiếu `aria-pressed`** (nút pattern và khung thì có).

**Thay đổi:**

*Mới*
- `app/(app)/workspaces/[id]/qr/new/design-swatches.tsx` — `DotsSwatch`, `EyeSwatch`, `FrameSwatch` vẽ bằng SVG theo đúng hình học renderer, nhận `foreground`/`background` từ design hiện tại. `leafPath()` cho classy (2 góc đối diện bo, `r=0.5`) và classy-rounded (`r=0.32`). `FrameSwatch` dựng lại 5 silhouette theo `frameExtension` (caption: nền accent + thanh chữ dưới; badge: nền paper + pill accent; speech: nền accent + đuôi; banner: thanh accent trên; none: chỉ QR) và nhúng `MiniQr` theo pattern đang chọn.
- `lib/qr-renderer.ts` — `export` thêm `contrastText` (dùng chung để tô màu chữ CTA trong swatch, không viết lại logic tương phản).

*Panel xem trước*
- Bỏ gradient glow → `Card` phẳng + lớp `bg-[radial-gradient(...)] bg-size-[14px_14px]` mờ (lưới điểm gợi module QR), `pointer-events-none`.
- Tile QR đổi từ `bg-background/85` sang `style={{ background: design.background }}` — thấy đúng tương phản của file xuất, kể cả nền vàng/xanh nhạt hay ở dark mode.
- Hàng data: `truncate` + `title={data}` + nút icon "Sao chép dữ liệu QR" (`navigator.clipboard`, đổi icon `Check` 1.8s, có `aria-live="polite"` cho screen reader).
- Tablist rút thành mảng `tabs` (bỏ 2 khối JSX trùng nhau), giữ nguyên `role="tab"`, tên "Mã QR"/"Sau khi quét", `aria-selected`, `data-preview-mode`, điều hướng ArrowLeft/Right/Home/End (E2E phụ thuộc).
- **Tab đang chọn đổi `bg-background` → `bg-primary/15 ring-primary/30`**: ở dark mode `--background` (0.141) tối hơn cả thanh chứa `secondary/50` (0.252) nên tab active trước đó trông như bị disable (thấy trên screenshot dark, đã sửa và chụp lại).
- Badge "Có dữ liệu mẫu" (`data-testid="preview-sample-badge"`) từ khối căn phải (gây nhảy layout) → dòng note full-width nền `warning/12`, chữ "Đang hiển thị dữ liệu mẫu".
- Caption viết lại theo lợi ích user, bỏ chi tiết renderer.

*Bước 3 Thiết kế*
- 6 nút pattern, 3 nút mắt ngoài, 2 nút mắt trong, 5 nút khung → dùng swatch mới; thêm `hover:bg-secondary/40` + `active:scale-[0.98]` + `transition duration-200` cho cả 4 nhóm; nút mắt thêm `aria-pressed`.
- Mắt ngoài/mắt trong xem trước **kết hợp**: nút mắt ngoài vẽ ứng viên + mắt trong hiện tại và ngược lại.

*Renderer / vỏ máy*
- `components/qr-code-renderer.tsx` — skeleton (`Skeleton` sẵn có) chiếm đúng ô grid `aspect-square` của QR nên không nhảy layout; QR `invisible` tới khi `ready`; state lỗi render trong luồng thay vì `absolute`. Giữ `data-status`, `aria-label="Xem trước mã QR"` (E2E dùng).
- `components/qr-scan-preview.tsx` — `h-[min(58dvh,540px)] min-h-90` (vh → dvh, 480 → 360px), viền vỏ máy `ring-inset ring-white/10`, thêm thanh home indicator dưới.

**Verification:**
- ✅ `bun run typecheck` (apps/web): 0 lỗi.
- ✅ `bun run lint`: không có vấn đề mới (5 error còn lại vẫn là `.ua/.trash-1784369932/*.cjs`, 3 warning `no-img-element` có sẵn).
- ✅ `bun test` (bỏ e2e): **570 pass / 0 fail**. Lần chạy đầu có 1 fail ở `qr-bulk-create-api.integration.test.ts` — chạy lại riêng file 4/4 pass và chạy lại full suite 570/0 → **flaky do các file integration dùng chung DB và TRUNCATE lẫn nhau**, không liên quan diff này.
- ✅ Playwright MCP trên dev server `:4000` (user tạm + workspace tạm, đã xoá sau khi test): swatch đổi màu theo picker (`moduleFill` = `#be123c`, nền swatch `rgb(254,243,199)` khớp `#fef3c7`); nút copy ghi đúng `https://xqr.vn/uu-dai-he` vào clipboard; ArrowRight từ tab "Mã QR" → `aria-selected="true"` ở "Sau khi quét"; badge dữ liệu mẫu hiện khi chưa nhập và mất khi nhập URL; iframe scan render ở cả light/dark; đã chụp 16 screenshot đối chiếu (light/dark, 1440px/390px, zoom swatch).
- ⚠️ E2E `apps/web/e2e/qr-wizard.spec.ts` **chưa chạy được**: spec tự skip nếu `DATABASE_URL` không phải `qr_saas_test`, và Next 16 chặn dev server thứ hai trong cùng thư mục (`Another next dev server is already running`, PID 29643 ở :4000). Đã tạo + migrate DB `qr_saas_test` sẵn cho lần chạy sau (`next build && next start -p 4100` với DATABASE_URL test, hoặc tắt dev server :4000).

**Nợ / lưu ý:**
- **Overflow ngang trên mobile 390px vẫn còn và KHÔNG do task này**: `document.scrollWidth = 546` trên cả bản HEAD (đo bằng `git stash`) — thủ phạm là `AppTopbar.tsx:80` (`div.ml-auto flex items-center gap-2.5`, right = 546px). Assert `scrollWidth <= innerWidth` trong `qr-wizard.spec.ts` sẽ **fail** khi có ai chạy E2E cho tới khi topbar được sửa.
- Swatch dùng `design.foreground` đặc; nếu bật **gradient** thì swatch chỉ hiện màu gốc, không hiện dải màu. Preview QR chính thì đúng gradient.
- Swatch là hình vẽ mô phỏng (5×5 module), không phải QR thật — cố ý: dựng 16 instance `qr-code-styling` sẽ re-render mỗi lần kéo slider. Nếu sau này cần WYSIWYG 100% thì phải memo hoá renderer theo (dots, corner*, frame).
- `wizard.tsx` đã 1400+ dòng; lần này mới tách được phần swatch ra file riêng, `PreviewPanel` + `ConfirmStep` + `DesignStep` vẫn nằm chung.
- `min-h-90` (=360px) cho iframe scan: dưới 360px chiều cao thì nội dung trang đích bị cắt trong khung, chưa có fallback thu nhỏ.

---

## Nút "Tạo mã QR đầu tiên" ở empty state bảng QR (2026-07-25)

**Task:** trang Mã QR — nếu chưa có mã QR nào, hiện nút "Tạo mã QR đầu tiên" dưới dòng mô tả "Chưa có mã QR nào. Tạo mã đầu tiên!".

**Hiện trạng trước khi sửa:** `list-client.tsx:1255` render empty state của bảng chỉ là một dòng text — user không có đường vào wizard từ đó, phải nhìn lên nút "Tạo QR" ở header trang.

**Đã làm (`apps/web/app/(app)/workspaces/[id]/qr/list-client.tsx`):**
- Nhánh "chưa có QR nào" đổi từ string trần → `div.flex.flex-col.items-center.gap-2`: `<p>` giữ nguyên câu cũ + `Link` sang `/workspaces/{ws}/qr/new` với `buttonVariants({ size: "sm" })` + icon `Plus`.
- Reuse pattern y hệt empty state bảng "Top QR" ở `dashboard/page.tsx:285` (Link + `cn(buttonVariants(...))`), không viết component mới. `Button` của repo là base-ui primitive nên **không có `asChild`** → dùng `buttonVariants` trên `Link` là cách duy nhất đang dùng trong repo.
- Gate `canWrite` — trùng convention của header trang (`qr/page.tsx:68`) và các menu thao tác trong cùng file.
- Nhánh có filter/search vẫn chỉ là "Không có kết quả phù hợp." (không mời tạo QR khi lỗi là do bộ lọc).
- Import thêm: `Plus` từ lucide, `buttonVariants` từ `@/components/ui/button`.

**Test (`list-client.test.tsx`):** export default `QrListClient` giờ được import trong test; thêm 3 case SSR (`renderToStaticMarkup`): có quyền ghi → thấy nút + href `/workspaces/ws-1/qr/new`; chỉ đọc → thấy text, không thấy nút; có `currentSearch` → "Không có kết quả phù hợp." và không có nút.

**Verification:**
- ✅ `npx tsc --noEmit` (apps/web): 0 lỗi.
- ✅ `bun test apps/web/app/(app)/workspaces/[id]/qr/list-client.test.tsx`: **5 pass / 0 fail** (2 case cũ + 3 mới).
- ⚠️ Chưa mở trình duyệt xác nhận (không chạy dev server cho task này) — verify bằng SSR snapshot trong test.

**Nợ / lưu ý:**
- Empty state của **grid view** (`list-client.tsx`, `view === "grid"`) vẫn luôn in "Không có kết quả phù hợp." dù chưa có QR nào — chưa sửa vì user chỉ yêu cầu "trong bảng mã QR". Nếu muốn nhất quán thì tách khối empty state ra dùng chung cho cả 2 view.

---

## Nền trong suốt + logo SVG giữ vector cho mã QR (2026-07-25)

**Task:** trang tạo mã QR — (1) thêm tính năng nền trong suốt, (2) logo dùng được ảnh SVG.

**Hiện trạng trước khi sửa:**
- `design.background` bị `HEX_COLOR = /^#[0-9a-f]{6}$/i` chặn ở `packages/qr-core/src/design.ts:27` → không có cách nào biểu diễn nền trong suốt.
- Ô "Tải logo QR" dùng `accept="image/*"` nên **chọn được** file SVG, nhưng render **treo vĩnh viễn ở skeleton**: SVG serve ra `application/octet-stream` (không nằm trong `SAFE_INLINE_TYPES` của `lib/file-response.ts`), `<img>` load fail, và `qr-code-styling.loadImage()` **không có `onerror`** nên promise không bao giờ settle.

**Đọc ngược `qr-code-styling@1.9.2` (`node_modules/.bun/.../lib/qr-code-styling.common.js`) — 4 phát hiện quyết định thiết kế:**
1. `drawBackground()` chỉ vẽ rect khi `backgroundOptions.gradient || .color` truthy, và `_createColor()` nhánh phẳng làm `else color && rect.setAttribute("fill", color)` → truyền thẳng chuỗi `"transparent"` là chạy, `qrOptions()` **không cần sửa gì** cho nền trong suốt.
2. **`QRSVG` constructor set `this._imageUri = options.image`** → với `saveAsBlob: false`, `_imageUri` giữ nguyên chuỗi ta truyền vào, nên inject được data URI trực tiếp mà không cần XHR.
3. `drawQR()` tính ô logo từ `this._image.width/.height` (kích thước `<img>` đo được); `width <= 0` → trả `{width:0,height:0,hideXDots:0,hideYDots:0}`. SVG chỉ có `viewBox` cho `naturalWidth === 0` trên Chrome → **logo mất**. Bắt buộc ép width/height tường minh.
4. `applyExtension(fn)` là **một slot duy nhất** (`this._extension = fn; this.update()`) và được gọi **sau** `drawQR()`.

### F1 — Nền trong suốt

Biểu diễn bằng **sentinel string `"transparent"` trong `design.background`**: `design` là jsonb blob (`schema.ts:462`) nên **không cần migration**, row cũ không đổi, không thêm field phải normalize/backfill.

- `packages/qr-core/src/design.ts`: export `TRANSPARENT_BACKGROUND`; `color()` nhận cờ `allowTransparent`, chỉ `design.background` được bật (foreground trong suốt = QR không quét được, gradient stop trong suốt = vô nghĩa).
- `apps/web/lib/qr-renderer.ts` — **chỉ một lỗi thật**: `createVectorQrEps()` luôn vẽ `postscriptColor(design.background)` + `0 0 size size rectfill`, và `postscriptColor()` fallback về `000000` cho mọi input không phải 6-hex → `"transparent"` sẽ ra **EPS nền ĐEN**. Sửa bằng `backgroundFill` rỗng khi trong suốt (EPS chưa tô vẫn trong suốt trong InDesign/Illustrator).
- Các path còn lại xác minh là **đúng sẵn, không sửa**: `qrOptions` (`fill="transparent"`), `normalizeQrDesign` (pass-through), `rasterizeSvg` (canvas trong suốt sẵn, chỉ white-fill khi jpeg → PNG giữ alpha), `createJpegPdf`/`printSvg` (vốn không có alpha → nền trắng, đúng như UI hứa), `contrastText` (chỉ được gọi với foreground).
- `components/qr-code-renderer.tsx`: export `CHECKERBOARD` + vẽ ô caro **bên trong** `QrCodeRenderer` (component đã nhận `design`) → wizard, detail và bulk có ngay, **0 call site phải sửa**. Layer đặt trước container trong DOM nên luôn nằm dưới mã QR trong cùng ô grid.
- `wizard.tsx`: `Switch` "Nền trong suốt" + tile ô caro tĩnh thay `ColorField` khi bật (ColorPicker hex-only, `isValidHex("transparent")` false nên trigger sẽ hiện chữ `transparent` với swatch đen). Nhớ hex bằng `useState` capture lúc bật toggle — bản đầu dùng `useRef` ghi trong render, **eslint `react-hooks/refs` bắt đúng**, đã đổi.
- `PreviewPanel`: bỏ hẳn `style={{ background }}` khi trong suốt — `background` là shorthand nên `background: transparent` sẽ **reset `background-image`** và xoá luôn ô caro.

### F2 — Logo SVG giữ vector

User chọn "vector thật" (không rasterize). Cách làm: truyền logo cho library dưới dạng **SVG data URI + `saveAsBlob: false`** để nó đo kích thước / tính ô logo / che dots đúng, rồi trong `applyExtension` **thay `<image>` nó sinh ra bằng `<svg>` lồng thật** với đúng `x/y/width/height`. Vì logo thành markup trong cùng document nên **mọi định dạng ăn theo**: SVG export là vector, PNG/JPEG/PDF/in rasterize được vì `<svg>` lồng không phải external resource.

**Cố ý KHÔNG** thêm `image/svg+xml` vào `SAFE_INLINE_TYPES`: cách đó bật inline SVG cho cả route **không cần auth** `api/public/qr/[qrId]/files/[fileId]`, chỉ còn dựa vào header CSP `sandbox`; và nó không sửa được hazard `naturalWidth === 0`. Cách đang dùng không mở thêm bề mặt XSS nào (SVG trong `<img>`/canvas không chạy script) và chạy được ở trang detail nơi client **chỉ có `logoFileId`, không có mimeType**.

- **Mới** `apps/web/lib/svg-upload.ts`: `looksLikeSvg`, `rejectUnsafeSvg`, `checkSvgUpload`. Reject (không strip — sanitizer tự viết luôn rò). 7 pattern: `<script>`, `<foreignObject>`, thẻ nhúng, `<!ENTITY>` (XXE/billion-laughs), `on*=`, `javascript:`/`data:text/html`, và **tham chiếu ra ngoài** — pattern cuối vừa là bảo mật vừa là chức năng: `<image href="https://…">` sẽ không render khi rasterize (SVG-as-image chặn external resource) nên logo hỏng âm thầm. Cap 512KB.
- `api/workspaces/[id]/files/route.ts` + `.../files/[fileId]/route.ts`: gọi `checkSvgUpload` sau check size, **áp cho cả nhánh multipart và JSON+base64** (tại điểm đó cả hai đã gộp vào `buffer`/`mimeType`). Chuẩn hoá `mimeType = "image/svg+xml"` sau khi sniff xong — trước đây `mimeType` là chuỗi client tự khai, tin verbatim. **Không thêm allowlist MIME toàn cục** (route này còn phục vụ 10 field `image/*` + 1 field PDF); chỉ validate riêng nhánh SVG nên PNG/JPEG/PDF đi qua nguyên vẹn (magic byte không khớp `SVG_HEAD`).
- `apps/web/lib/qr-renderer.ts` (giữ chung file — `sizeSvgLogo` cần `normalizeQrSvgSize` + `setSvgAttribute` sẵn ở đây, tách ra thành import vòng):
  - `sizeSvgLogo()` — ép width/height tường minh; có viewBox thì reuse `normalizeQrSvgSize` (pad thành vuông), không có thì set thẳng bằng `setSvgAttribute`.
  - `namespaceSvgIds()` — id và class trong SVG là **document-global**, `<svg>` lồng **KHÔNG tạo scope mới**, nên logo dùng `id="a"` hay `.cls-1` (convention Illustrator) sẽ đè gradient/clipPath của mã QR. Prefix trên text trước khi parse nên bao được cả selector trong `<style>`. Prefix từ counter module-level `logoSequence` (giống `instanceCount` của library) để 2 QR cùng trang không đụng nhau.
  - `resolveLogoImage()` + memo **một ô** (`/api/files/:id` trả `private, no-store` nên mỗi lần kéo slider sẽ tải lại logo; hot path là cùng một `logoUrl` nên 1 ô là đủ và không phình bộ nhớ như Map không giới hạn; lỗi thì xoá cache để upload lại thử được).
  - `inlineSvgLogoExtension()` — swap `<image>` → `<svg>` lồng.
  - `qrOptions()` nhận object `ResolvedLogo` thay vì chuỗi để `saveAsBlob` đi kèm. **`saveAsBlob: true` phải giữ cho logo raster** — nó là thứ nhúng ảnh thành data URL để file SVG xuất ra tự chứa, không trỏ về `/api/files/…`.
  - `createStyledQrRenderer()` compose 2 extension vào 1 hàm; **logo swap chạy trước `frameExtension`** vì frame dồn toàn bộ child hiện có vào một `<g>`.
- **Phụ thu:** logo lỗi/404 giờ throw từ `resolveLogoImage` → rơi vào `.catch` của `QrCodeRenderer` → hiện "Không thể hiển thị mã QR", **hết bug skeleton treo vĩnh viễn** (đúng lựa chọn user: báo lỗi thay vì âm thầm bỏ logo).
- Copy section Logo: nói rõ nhận SVG và SVG giữ vector. **`accept="image/*"` giữ nguyên** — `image/*` đã match `image/svg+xml`, liệt kê tường minh sẽ thu hẹp lại và mất gif/avif.

**Verification:**
- ✅ `bun run test`: **601 pass / 0 fail** (96 file). Trước task là 570 → +31 test mới.
- ✅ `tsc --noEmit` apps/web + packages/qr-core: 0 lỗi. Bản đầu `checkSvgUpload` trả `{mimeType?, error?}` không narrow được → đổi sang discriminated union `{ok: true|false}`.
- ✅ `eslint .` apps/web: 0 lỗi mới (5 lỗi còn lại đều trong `apps/web/.ua/.trash-1784369932/tmp/*.cjs` — trash của tool understand-anything, tracked ở HEAD, không nằm trong diff này).
- ✅ **Chromium thật qua Playwright MCP, chạy đúng `qr-renderer.ts` đã bundle** (`bun build --format=iife --target=browser`, logo truyền bằng `data:` URL nên không cần server/auth/DB) — **15/15 assertion pass**:
  - logo inline thành `<svg>` lồng, **không còn `<image>`** nào, không còn `<image href="data:`;
  - `id="a"` → `id="qrl0-a"` cùng `url(#qrl0-a)`; `.cls-1` → `.qrl0-cls-1` cả trong `<style>` lẫn `class=`;
  - **giả định then chốt được xác nhận**: `<svg>` lồng **có** render khi outer SVG load qua `<img>` rồi `drawImage` lên canvas — pixel giữa logo đọc ra `[255,0,0,255]` (đúng `.cls-1` đỏ từ `<style>`) và `[0,125,129,255]` (đúng gradient `url(#a)` sau khi namespace);
  - logo SVG có width/height sẵn: `[255,0,255,255]`;
  - nền trong suốt: SVG có `fill="transparent"`, PNG góc `[0,0,0,0]` (alpha = 0), JPEG góc trắng opaque, nền đặc vẫn `alpha = 255`;
  - logo + frame `banner` cùng lúc: có `<svg>` lồng, có chữ CTA, không còn `<image>`.
- ⚠️ **Chưa test trên app thật** (không dựng dev server + login cho task này): luồng upload SVG qua UI, thông báo lỗi khi SVG bị từ chối, và `<img>` của Firefox/Safari (harness chỉ chạy Chromium).

**Nợ / lưu ý:**
- `<style>` trong logo dùng **selector theo tên phần tử** (`path{…}`, `svg{…}`) vẫn rò sang mã QR — `namespaceSvgIds` chỉ prefix id và class. Rất ít gặp; lối thoát là export lại logo không kèm `<style>` hoặc dùng PNG. Đã ghi comment trong code.
- Logo SVG chứa `<text>` trỏ **web font** sẽ không render khi rasterize sang PNG/JPEG/PDF (hạn chế của SVG-as-image). Chưa xử lý.
- `createVectorQrEps` **chưa bao giờ vẽ logo** (chỉ module + nền) → EPS không có logo là hiện trạng cũ, không phải regression của task này.
- Frame `badge`/`banner` + nền trong suốt: plate của frame biến mất (đúng nghĩa "trong suốt"), chữ CTA vẫn đọc được vì nằm trên thanh/pill màu `accent`.
- `design-swatches.tsx` khi trong suốt cho `fill="transparent"` → lộ nền `bg-card` của button. Cố ý không sửa: dots vẫn tương phản, và đọc ra là "trong suốt" đúng như thực tế.
- `PATCH /api/workspaces/[id]/qr/[qrId]` vẫn **không gọi `validateQrDesign`** (gap có sẵn, chưa UI nào dùng) — nghĩa là nền trong suốt chỉ được validate ở đường POST.
- `settings-panel.tsx` (logo workspace) đi đường khác hoàn toàn (`readAsDataURL` → chuỗi thô vào `workspaces.logo_url`, không validate gì) — **ngoài scope**, gap có sẵn, copy ở đó vốn đã hứa "PNG, JPG hoặc SVG".

---

## Cập nhật toàn bộ gói dịch vụ (Free / Pro / Business / Enterprise) (2026-07-26)

User chốt lại ma trận gói. So với code cũ, spec mới **đổi giá, đổi hạn mức, và thêm 6 chiều entitlement chưa từng tồn tại**: max workspace, max campaign, tổng số QR, loại QR cho phép, format/size xuất file, khoảng ngày thống kê. Ba quyết định chốt với user trước khi code: **enforce đầy đủ** (không chỉ sửa copy), hạn mức tính **theo tài khoản**, quota quét **reset theo tháng**.

Hiện trạng trước task: `PLANS` chỉ có 5 trường; **4 bản copy mâu thuẫn** của plan copy/limits (landing `TIER_EXTRAS`, `PLAN_DISPLAY` ở billing-panel, `qrLimitByTier` = 10/100/1000 sai so với 3/50/500, `TIER_NAMES`); **chỉ 4 gate enforce thật** trong toàn repo (dynamic QR, scan quota, seat, custom domain) — 8 mục còn lại bán mà không chặn.

### Số chốt

| | Free | Pro (Phổ biến) | Business | Enterprise (sắp ra mắt) |
|---|---|---|---|---|
| Giá tháng / (trả năm) | 0đ | 199.000 / 159.000 | 299.000 / 239.000 | Liên hệ |
| Workspace | 1 | 5 | 10 | tuỳ chỉnh |
| Tổng QR / QR động | 3 / **0** | 50 / 50 | ∞ / ∞ | ∞ / ∞ |
| Chiến dịch | 1 | 5 | 20 | tuỳ chỉnh |
| Quét / tháng | 1.000 | 100.000 | ∞ | ∞ |
| Thành viên | 1 | 5 | 20 | tuỳ chỉnh |
| Loại QR | url, pdf, links | tất cả | tất cả | tất cả |
| Xuất file | png/jpeg @512 | tất cả | tất cả | tất cả |
| Bulk / analytics nâng cao / xuất báo cáo | ✗ | ✓ | ✓ | ✓ |
| Thương hiệu & tên miền / API & webhook | ✗ | ✗ | **✗** | ✓ |
| Khoảng ngày thống kê | chỉ 7 ngày | tất cả | tất cả | tất cả |

**Breaking có chủ đích:** Business **mất** `custom_domain`/`white_label`/`integrations` (spec ghi rõ), giá 599k→299k, seats 10→20, dynamicQrLimit 500→∞. Free **mất** QR động (3→0). Annual đổi từ "10 tháng" sang 12 × giá-tháng-trả-năm (giảm 20%).

### Nguồn duy nhất
- `packages/billing-core/src/plans.ts`: `PlanLimits` mở rộng (name/blurb/cta/popular/comingSoon, `priceYearlyMonthly`, `maxWorkspaces`, `qrLimit`, `maxCampaigns`, `qrContentTypes`, `exportFormats`, `exportMaxSize`, `analyticsPeriods`, `PlanFeatures` 6 cờ). Thêm `TIERS`, `tierRank`, `isTier`, `yearlyDiscountPercent`, `minTierWithFeature`, `minTierWithContentType`, `allowsValue`.
- `quota/enforce.ts`: gom về một helper `withinLimit`; thêm `canCreateQr`, `canCreateWorkspace`, `canCreateCampaign`, `canInviteMember`, `allowsContentType`, `allowsExport{,Format,Size}`, `allowsPeriod`, `clampPeriod`, `PlanFeatureError` + `assertFeature`.
- **Mới** `quota/account.ts`: neo "tài khoản" = `workspaces.owner_id`. `accountTier` = tier **CAO NHẤT** trong các subscription của workspace user sở hữu → **không migrate schema**, không đổi `subscriptions` sang per-user. Kèm `accountQrCounts` / `accountCampaignCount` / `accountScanCount` / `accountSeatCount` / `accountUsage` / `workspaceAccountTier` / `ownerOfWorkspace`.
- Thêm subpath export `@qr/billing-core/plans` + `/enforce` để client component import `PLANS` **mà không kéo `@qr/db` vào bundle** (cùng lý do với comment sẵn có ở `qr-renderer.ts`).
- **Mới** `apps/web/lib/plan-guard.ts` (`planForUser`/`planForWorkspace`/`featureGate` → 402) và `apps/web/lib/plan-copy.ts` (`planBullets`/`planPricing`/`MAX_YEARLY_DISCOUNT` — landing và billing panel dùng **chung** một generator nên không thể lệch nhau nữa).

### 12 điểm enforce (trước: 4)
1–2. `qr-core/qr.ts`: `createStatic` **trước đây không có gate nào** → thêm `assertQrQuota`; `createDynamic` đổi sang account-scoped, đếm lại **trong transaction** để tránh race. Thêm `ContentTypeNotAvailableError` (→ 402) chặn loại QR ngoài gói ngay tại 2 hàm create — **không đổi chữ ký `encodeContent`** vì contentType chỉ set lúc tạo (đã grep hết caller: `duplicate` reuse `createDynamic`, `destination.ts` chỉ dựng url).
3. `api/workspaces/route.ts` POST — `canCreateWorkspace`. 4. `campaigns/route.ts` POST — `canCreateCampaign`.
5. `redirect/scan-consumer.ts` — quota quét account-scoped; giữ nguyên "vẫn redirect, chỉ không đếm".
6. `workspace/members.ts` — **xoá đọc bảng `plans`**, đổi sang `seatUsage()` từ `PLANS`. Sửa luôn bug cũ: bảng `plans` **chưa bao giờ được seed** nên mọi gói rơi về `DEFAULT_SEATS = 1`, khách Business/Enterprise thật không mời được ai.
7. `qr/bulk-create` — `featureGate("bulk_create")`; quota upfront kiểm **cả** tổng QR lẫn QR động. Trang `qr/bulk/page.tsx` redirect sang billing nếu gói không có.
8. `branding/route.ts` PATCH — `featureGate("white_label")` (trước đó Free PATCH được `whiteLabelEnabled: true` và gỡ được branding).
9. `qr-core/domain.ts` — gate cũ nằm trong `if (sub)` nên workspace **không có subscription row lách được**; đổi sang default-deny qua `workspaceAccountTier`.
10. `integrations` / `webhooks` / `api-keys` / `sso` POST — `featureGate("integrations")` (cả 4 trước đó chỉ check role).
11. Analytics: `analytics/page.tsx` **xoá dữ liệu geo/realtime khỏi payload server** khi thiếu `analytics_advanced` (không chỉ ẩn UI); `dashboard/page.tsx` clamp period về khoảng gói cho phép; `campaigns/[id]/report` clamp `from` về 7 ngày.
12. `reports/export` — `featureGate("report_export")`. Tải QR chạy **hoàn toàn client-side** nên không có endpoint để gate → chặn tại `allowedDownloadFormats`/`allowedDownloadSizes` trong `qr-renderer.ts`.

### UI
- Landing `page.tsx`: xoá `TIER_COPY`/`TIER_EXTRAS`/`formatVnd`/`planLine` local → dùng `plan-copy`. Badge "Phổ biến" chuyển **Business → Pro** (đúng spec), thêm badge "Sắp ra mắt" + CTA disabled cho Enterprise, "rẻ hơn hai tháng" → `{MAX_YEARLY_DISCOUNT}%`. Bỏ `/register?plan=enterprise` (param vốn bị `register/page.tsx` bỏ qua im lặng).
- `billing-panel.tsx`: xoá `PLAN_DISPLAY`, `-17%` hardcode → `MAX_YEARLY_DISCOUNT`. Thêm usage bar Workspace + Chiến dịch. `billing/page.tsx`: **xoá `qrLimitByTier`**, mọi usage đọc từ `accountUsage`.
- Wizard `TypeSelector`: loại ngoài gói render dashed + icon khoá + badge "Pro", **click vẫn xem được (mở panel mô tả + CTA nâng cấp) nhưng không chọn được** — đúng câu chữ spec. `ConfirmStep` lọc format/size theo gói + dòng gợi ý nâng cấp. `DownloadRow` ở trang chi tiết: prop `tier` **bắt buộc** (không default permissive) và clamp size mặc định 1024 → size lớn nhất còn được phép.
- `analytics-view.tsx`: `PlanLocked` overlay cho Realtime / Quốc gia-Thành phố / Bản đồ; nút CSV/Excel disable khi thiếu `report_export`. `DashboardHeader`: option ngoài gói disabled + icon khoá; nút Báo cáo khoá.
- Nút "Tạo hàng loạt" ở `qr/page.tsx` khoá → trỏ sang billing.
- Tab **Thương hiệu & Tên miền** và **Tích hợp & API** trong settings **giữ nguyên** `BlurredSection` "Coming Soon" sẵn có — vốn đã chặn UI cho mọi gói, và trùng khớp với việc Enterprise là "sắp ra mắt". Không thêm overlay thứ hai.

### Dọn trùng lặp
`plans` DB table còn nguyên nhưng **không còn reader nào** (không drop để khỏi migration). 4 mảng tier hand-rolled → `TIERS`. 3 bản `TIER_NAMES`/`PLAN_DISPLAY.name`/`TIER_COPY.name` → `PLANS[t].name`. `alerts.ts`: `usage_counters.dynamic_qr_count` **không bao giờ được ghi** (scan-consumer chỉ tăng `scanCount`) nên alert dynamic QR chết từ đầu → đổi sang đếm QR động đang sống. `docs/04_decisions.md` §Gap #1 + `qr_saas_prd.md` §16 viết lại theo số mới.

**Verification:**
- ✅ `bun run typecheck`: 9/9 package code 0.
- ✅ `bun run build`: 0 (Next build đủ route).
- ✅ `bun run test`: **626 pass / 1 fail**, lần chạy khác **0 fail** — fail duy nhất là `QR bulk-create > từ chối chạy rỗng hoặc quá giới hạn` do **deadlock TRUNCATE** giữa các file test chạy song song, **đã fail sẵn ở baseline** (xác nhận bằng `git stash` + chạy lại rồi diff danh sách fail).
- ✅ Diff fail-list trước/sau bằng `git stash`: 0 regression. 5 test cũ khẳng định số cũ đã cập nhật (`free tier limits`, `yearly price`, `proration pro→business` 499.500→199.500, `checkout invoice` 599k→299k, `quota gate free 3 dynamic`).
- ✅ Test mới: `packages/billing-core/tests/quota.test.ts` viết lại (predicate mới × 4 tier), **mới** `account-quota.integration.test.ts` (Postgres thật — tier lấy max, QR/campaign/scan cộng dồn 2 workspace cùng chủ, không lẫn tài khoản khác), `qr.integration.test.ts` (+4: workspace free hưởng tier tài khoản, hạn mức cộng dồn, Free 0 QR động / tối đa 3 QR, Free chặn loại vcard), `qr-create-api` (+2 HTTP 402), `qr-bulk-create-api` (+1 Free 402 `plan_feature_required`), `reports/export` (+1 402), `members.integration` (bỏ seed bảng `plans`, thêm case Business = 20 ghế).
- ✅ `bun run lint`: 0 lỗi/cảnh báo mới. 5 lỗi còn lại đều trong `apps/web/.ua/.trash-*/tmp/*.cjs` (trash của tool understand-anything, tracked sẵn ở HEAD) + 3 cảnh báo `<img>` có sẵn.
- ⚠️ **Chưa chạy app thật** để click qua từng gói (chưa dựng dev server + 4 tài khoản demo cho task này).

**Nợ / lưu ý:**
- **Khách hiện hữu vượt hạn mức sau khi đổi sang account-scoped**: chỉ chặn *tạo mới*, không xoá/khoá dữ liệu đã có. Chưa có banner "bạn đang vượt hạn mức" — nên thêm trước khi lên production.
- **Business đang dùng tên miền riêng** sẽ không sửa được domain nữa (redirect cũ vẫn chạy, chỉ chặn ghi). Cần thông báo khách trước khi deploy.
- `accountTier` lấy **max** tier: user có 1 workspace Pro thì **mọi** workspace họ sở hữu đều hưởng Pro. Chủ ý (khớp "gói theo tài khoản") nhưng khác mô hình billing per-workspace hiện tại — nếu sau này bán per-workspace thì phải migrate `subscriptions` sang per-user.
- `accountUsage` chạy 5 query song song mỗi lần load billing/dashboard; `accountQrCounts` kéo hết row QR về đếm trong JS. Đủ nhanh ở quy mô hiện tại, chưa tối ưu — chuyển sang `count()` + `GROUP BY` khi số QR/tài khoản lớn.
- `MAX_ROWS = 200` của bulk create vẫn **không phải hạn mức gói** (cùng cho Free lẫn Enterprise) và vẫn duplicate ở `route.ts` + `bulk-client.tsx`.
- Retention raw scan event theo tier (`docs/04_decisions.md` §Gap #5) vẫn **chưa có cron dọn**.
- `checkQuotaAlerts` vẫn admin-facing, **chưa gửi email** cho khách như §Gap #1 hứa.
- Bảng `plans` trong DB giờ là **dead schema** — không reader, không seed. Để lại chờ migration dọn.

---

## Hạn mức QR không phân biệt tĩnh/động + card "Gói hiện tại" ở sidebar (2026-07-26)

**Yêu cầu:** thêm row Static QR vào card *Gói hiện tại* ở sidebar (card đang chỉ có Dynamic QR); xem có nên hiện thêm hạn mức khác.

**Truy vết lộ 3 vấn đề:**
1. **Không có hạn mức Static riêng** — `PlanLimits` chỉ có `qrLimit` (tổng) và `dynamicQrLimit`. Row "Static n / X" không có mẫu số trung thực.
2. **Gói Free thực tế không tạo được QR nào.** `POST /qr` chọn `mode = contentType === "wifi" ? "static" : "dynamic"` ([route.ts:85]), tức mọi loại trừ wifi đều là dynamic. Free có `dynamicQrLimit: 0` và `qrContentTypes: ["url","pdf","links"]` (không có wifi) → mọi lượt tạo đều bị `assertQrQuota` chặn, trong khi bảng giá quảng cáo "3 mã QR".
3. **Sidebar lệch tầng dữ liệu.** Commit `6901545` chuyển enforce sang theo tài khoản; dashboard + billing đã theo account, riêng `layout.tsx` còn đọc tier từ `subscriptions` **theo từng workspace** và đếm QR **theo từng workspace** → số sidebar khác số thực tế chặn.

**Quyết định của user:** bỏ hẳn phân biệt QR động / QR tĩnh trong hạn mức. Chỉ còn một `qrLimit`. Free = 3 QR bất kỳ loại, **được dùng QR động**. Sidebar thêm row Lượt quét/tháng.

Phạm vi hẹp hơn tưởng: Pro/Business/Enterprise vốn có `dynamicQrLimit == qrLimit` (50/50, −1/−1, −1/−1) nên **chỉ gói Free đổi hành vi** — và đổi theo hướng sửa bug #2. Đánh đổi đã nêu rõ với user: Free có redirect + sửa nội dung sau khi in + analytics 7 ngày; động lực nâng Pro còn lại là 3→50 QR, 10 loại QR, analytics nâng cao, bulk create, export báo cáo.

### billing-core
- `plans.ts`: xoá field `dynamicQrLimit` khỏi `PlanLimits` + 4 tier.
- `enforce.ts`: xoá `canCreateDynamicQr`, xoá `Usage.dynamicQrCount` (chỉ `shouldCountScan`/`scanUsageRatio` dùng `Usage`, cả hai chỉ cần `scanCount`). `canCreateQr` là gate duy nhất còn lại.
- `quota/account.ts`: `accountQrCounts(): {total, dynamic}` → `accountQrCount(): number`. Vì không cần tách theo `type` nữa nên thay `select({type})` + `rows.filter()` bằng **`count()` aggregate** — trước đó kéo *một row mỗi QR* về app rồi đếm trong JS, mỗi lần load dashboard/billing (đúng món nợ đã ghi ở entry 2026-07-26 trước). Xoá `AccountUsage.dynamicQr`.
- `quota/alerts.ts`: alert QR động → **alert tổng QR** so `qrLimit`. Bỏ `gt(usage_counters.dynamic_qr_count, 0)` trong `or(...)` — cột đó không bao giờ được ghi nên điều kiện luôn false, `where` còn lại `scanCount > 0`.

### qr-core
- `QuotaExceededError`: chỉ còn resource `"qr"`, bỏ nhánh message `"dynamic_qr"`. `error.name` không đổi → mapping ở `lib/qr/deps.ts` vẫn chạy.
- `assertQrQuota`: **bỏ tham số `kind`**, chỉ check `canCreateQr`. Xoá `getDynamicQuota`; `getQrQuota` giữ.
- `docs/adr/0006-qr-core.md` §Quota viết lại.

### Sidebar (phần chính)
- `packages/workspace`: `listForUser` trả thêm `ownerId` (additive).
- `apps/web/app/(app)/layout.tsx`: thay 2 batch query per-workspace bằng vòng lặp theo **owner khác nhau** (thực tế gần như luôn = 1), dùng lại đúng `accountTier` / `accountQrCount` / `accountScanCount` mà billing/dashboard dùng — **không viết SQL mới** nên không có nguy cơ lệch semantics (`status != archived`, `period`). `planByWs[wsId]` giờ map sang usage của owner workspace đó, shape props không đổi.
- `AppSidebar.tsx`: tách helper local `QuotaRow({label, used, limit})` (2 row dùng chung, `-1 → ∞`, `toLocaleString("vi-VN")`). Row `Dynamic QR` → `Mã QR` + `Lượt quét / tháng`.

### Các chỗ còn hiển thị Dynamic QR
`lib/dashboard.ts` (bỏ `dynamicUsed`/`dynamicLimit` khỏi `quota`), `dashboard/page.tsx` (`dynPct` → `qrPct`, alert + card đổi label), `billing/page.tsx` + `billing-panel.tsx` (bỏ `UsageBar "Dynamic QR"`, giữ "Mã QR"), `lib/plan-copy.ts` (bỏ bullet "Chỉ QR tĩnh…"/"N QR động", bullet tổng thành "N mã QR (tĩnh hoặc động)"), `qr/bulk/page.tsx` + `bulk-create/route.ts` (`getDynamicQuota` → `getQrQuota`, vòng lặp 2 quota → 1), `wizard.tsx` (message 402), `apps/redirect/src/scan-consumer.ts` (bỏ `dynamicQrCount: 0`).

`docs/04_decisions.md` §Gap #1: xoá row "QR động", đổi row tổng thành "Mã QR (tĩnh hoặc động)", thêm ghi chú lý do + bug #2.

**Verification:**
- ✅ `bun run typecheck`: 9/9 package code 0.
- ✅ `bun run test`: **625 pass / 0 fail** (97 file). Lần chạy trước đó 41 fail rải rác mọi file — nguyên nhân là **dev server đang chạy** (`next dev -p 4000` + wrangler) giữ connection nên `TRUNCATE` trong `beforeEach` deadlock; không phải regression. `QR bulk-create > từ chối chạy rỗng hoặc quá giới hạn` fail ~1/3 lần do cùng deadlock đó, file này không nằm trong diff (`git diff HEAD --` rỗng) — flake có sẵn.
- ✅ `bun run lint`: 0 lỗi/cảnh báo mới. 5 lỗi còn lại đều trong `apps/web/.ua/.trash-*/tmp/*.cjs`, 3 cảnh báo `<img>` có sẵn (AppSidebar logo workspace).
- ✅ `grep -rn "dynamicQrLimit\|canCreateDynamicQr\|getDynamicQuota\|dynamicUsed\|accountQrCounts"` trên `apps packages` → rỗng (trừ 2 cột DB dead + 1 dòng ghi chú docs).
- ✅ Test đổi theo hành vi mới: `quota.test.ts` (bỏ 3 case `canCreateDynamicQr`, **thêm** "Free tạo được 3 QR rồi mới bị chặn"), `state-machine.test.ts` (bỏ assert `dynamicQrLimit === 0`), `account-quota.integration.test.ts` (`accountQrCount` trả number), `quota-alerts.integration.test.ts` (warning "QR usage at 100% (50/50)"), `qr.integration.test.ts` (test cũ "Free không tạo được QR động" → **"Free: 3 QR bất kỳ loại (2 động + 1 tĩnh), cái thứ 4 bị chặn"** — hồi quy end-to-end của bug #2), `qr-create-api.integration.test.ts` (HTTP: 3 lần POST mode dynamic trả 200, lần thứ 4 trả 402).
- ⚠️ **Chưa chạy app thật** để xem card sidebar và thử tạo QR bằng tài khoản Free.

**Nợ / lưu ý:**
- **Cần thông báo trước khi deploy:** gói Free từ nay dùng được QR động. Đây là đổi giá trị sản phẩm, không chỉ đổi code.
- Cột `plans.dynamic_qr_limit` và `usage_counters.dynamic_qr_count` giờ **không còn reader nào** (bảng `plans` vốn đã dead từ entry trước). Để lại, dọn ở lần migration khác.
- `layout.tsx` chạy `force-dynamic` nên mỗi lần đổi trang là 3 query account + 1 query `isAdmin`. Trước là 2 + 1. `accountQrCount` giờ dùng `count()` nên rẻ hơn hẳn bản cũ, nhưng nếu cần thì batch cả 3 vào 1 query `GROUP BY workspaces.owner_id`.
- `qr_codes.type` **vẫn** phân biệt static/dynamic về kỹ thuật (slug, redirect, cache, tab filter ở list QR) — chỉ *hạn mức* thôi là không phân biệt.
- Không thêm row Workspace / Chiến dịch / Thành viên vào sidebar (billing page đã có đủ 6 row, CTA "Nâng cấp" trỏ sang đó).
- `apps/web/lib/qr-renderer.ts` + `wizard.tsx` đang có **thay đổi chưa commit của một luồng làm việc song song** (đổi `allowedDownloadFormats` → `downloadFormatOptions`, thêm param `tier`). Đã **cố tình không commit 2 file này**; edit message 402 trong `wizard.tsx` nằm lại ở working tree.

---

## Wizard tạo QR: giải thích Động/Tĩnh + khoá kích thước & định dạng theo gói (2026-07-26)

**Yêu cầu:** (1) thêm đoạn giải thích QR động vs QR tĩnh khác nhau ra sao; (2) chỗ chọn kích thước xuất file hiện **đủ** mọi size, size ngoài gói thì khoá / nhãn PRO; (3) chỗ chọn định dạng tương tự. UI/UX tự quyết.

### Vấn đề gốc
`allowedDownloadFormats`/`allowedDownloadSizes` **lọc bỏ** option ngoài gói → Free chỉ thấy 1 size (512) và 2 định dạng (PNG/JPEG), không biết còn gì phía trên, mất sạch tín hiệu nâng cấp. Bước 1 chỉ có badge "Tĩnh" trên thẻ Wi‑Fi mà không giải thích gì.

**Bug thật phát hiện khi đọc code:** `wizard.tsx` khởi tạo `useState(1024)` cho `exportSize` trong khi Free chỉ render option 512 → `<select>` hiển thị 512 nhưng state vẫn 1024 → **Free tải được file 1024px**. `detail.tsx` đã clamp đúng, wizard thì không.

### Thay đổi
**`lib/qr-renderer.ts`** — đổi 2 hàm lọc thành 2 hàm gắn cờ (xoá hàm cũ, không tạo API song song):
- `downloadFormatOptions(tier)` / `downloadSizeOptions(tier)` → trả **đủ** option kèm `locked: boolean`. Dùng lại `allowsValue()` của `plans.ts`, không viết lại logic allowlist.
- `defaultDownloadSize(tier)` → option lớn nhất còn được phép và ≤ 1024. Cả wizard lẫn detail dùng chung → bug 1024 chết ở gốc.
- `downloadStyledQr()` nhận thêm `tier` **bắt buộc**, gọi `assertDownloadAllowed()` throw `download_format_locked` / `download_size_locked`. Chỉ 2 caller. Đây là chốt chặn chống lệch state, **không** phải rào bảo mật — tải vẫn 100% client-side, comment trong file đã ghi rõ.

**`qr/new/wizard.tsx`:**
- Bước 1: thêm `QrModeExplainer` — 2 thẻ so sánh cạnh nhau (Động: 9/10 loại · Tĩnh: chỉ Wi‑Fi), mỗi thẻ 1–3 gạch đầu dòng ✓ và ✗, dưới là dòng chốt "chỉ Wi‑Fi tạo QR tĩnh". Nội dung bám route (`mode = contentType === "wifi" ? "static" : "dynamic"`) và **cố ý không gắn nhãn Pro** — theo `docs/04_decisions.md` (2026-07-26) Free dùng được QR động.
- Bước 4: bỏ `<select>` size (thẻ `<option>` không render được icon khoá), đổi thành lưới nút 4 ô + lưới 6 nút định dạng. Option bị khoá: `aria-disabled` (không phải `disabled`, để còn bấm được mà hiện lý do) + viền đứt + `Lock` + `<ProBadge>PRO`. Bấm → callout + CTA "Nâng cấp gói".
- Tách `UpgradeCallout` dùng chung cho bước 1 và bước 4 (trước đó markup callout nằm inline ở bước 1).
- `exportLimited` suy từ `option.locked` thay vì `PLANS[tier].exportFormats !== "all"` — đúng cả khi một gói chỉ giới hạn size mà không giới hạn định dạng.
- Lưới size/định dạng bọc `role="group" aria-label="Kích thước tải xuống"` / `"Định dạng tải xuống"` — giữ nhãn a11y cũ của `<select>` mà không để `<label>` mồ côi.

**`qr/[qrId]/detail.tsx`:** đồng bộ y hệt (bắt buộc — đổi chữ ký helper). Prop `workspaceId` **optional** để không phá `detail.test.ts` sẵn có. Sidebar hẹp nên dùng dòng nâng cấp gọn thay callout.

**`e2e/qr-wizard.spec.ts`:** kịch bản này khẳng định đủ 6 định dạng + 4 size + default 1024, nhưng `beforeAll` không seed subscription → user là **free** → test đã đỏ từ commit trước (`exportMaxSize: 512`). Seed `subscriptions.planTier = "pro"`, và đổi assert `<select>`/`option` sang `getByRole("group")` + `aria-pressed`.

### Verification
- ✅ `bun run typecheck`: 9/9 package code 0.
- ✅ `bun run lint`: 0 lỗi/cảnh báo mới ở 5 file đã sửa. 5 lỗi còn lại vẫn là `apps/web/.ua/.trash-*/tmp/*.cjs`, 3 cảnh báo `<img>` có sẵn.
- ✅ `bun run test`: **625–626 pass / 0 fail**. `QR bulk-create > từ chối chạy rỗng hoặc quá giới hạn` fail ~1/3 lần — chạy riêng 3 lần ra 0/1/0, log lỗi là deadlock Postgres `40P01` ngay trong `TRUNCATE` ở `beforeEach`, đúng flake đã ghi ở entry trước, không nằm trong diff.
  - ⚠️ Có lúc thấy 25 fail: do **tự chạy 2 suite song song** cùng lúc trên một Postgres. Nhắc lại luật ở HANDOVER: chỉ chạy `bun run test` một lần, không song song.
- ✅ Test mới: `detail.test.ts` thêm case gói Free — assert đủ 6 định dạng + 4 size vẫn render, đếm đúng **7 nhãn PRO** (3 size + 4 định dạng bị khoá), `512×512` được `aria-pressed`, có link `/workspaces/ws-1/billing`. Case Pro cũ thêm `expect(html).not.toContain("PRO")`.
- ⚠️ **Chưa chạy app thật / chưa chạy Playwright** — chưa xem tận mắt khối giải thích và lưới khoá bằng tài khoản Free lẫn Pro.

### Nợ / lưu ý
- E2e đã seed Pro nên **không còn phủ** đường Free ở wizard; ranh giới khoá chỉ được phủ bằng unit test render `DownloadRow`. Muốn phủ e2e thì cần một spec riêng chạy tài khoản Free.
- Nhãn `PRO` hardcode: Free là tier duy nhất bị giới hạn export, Pro trở lên đã `exportFormats: "all"` + `exportMaxSize: -1`. Thêm tier trung gian giới hạn export thì phải suy nhãn từ `PLANS` (đã có sẵn pattern `minTierWithContentType`).
- `downloadStyledQr()` vẫn giữ default `size = 1024`; caller nào quên truyền size trên gói Free sẽ **throw** thay vì âm thầm hạ size. Cố ý fail to.
- Commit này mang theo 1 dòng của luồng song song còn sót trong `wizard.tsx`: message 402 `"Workspace đã đạt giới hạn QR động"` → `"Tài khoản đã đạt giới hạn số mã QR"`. Entry trước cố ý để lại ở working tree; nay khớp với hành vi đã commit nên gộp vào.

---

## Wizard bước 1: loại QR bị khoá vẫn xem được "Sau khi quét" + gom card Động/Tĩnh xuống cuối (2026-07-26)

### Vấn đề
Bấm một loại QR ngoài gói ở bước 1 chỉ hiện callout "cần gói Pro" — khung xem trước vẫn đứng ở loại đang chọn, nên user **không thấy được trang sau khi quét** của thứ mình đang cân nhắc mua. Ngoài ra 2 thẻ so sánh Động/Tĩnh nằm ngay dưới tiêu đề, đẩy lưới 10 loại xuống dưới màn hình đầu.

### Thay đổi (`qr/new/wizard.tsx`, chỉ 1 file)
- `lockedPeek` **lift** từ `TypeSelector` lên `QrWizard` (`TypeSelector` giờ nhận `lockedPeek` + `onLockedPeek`) — panel xem trước cũng cần biết. Thêm `previewType = lockedPeek ?? state.type`; `getPreviewQrData` và `buildPreviewContent` chạy trên `previewType`.
- **Cố ý KHÔNG ghi loại bị khoá vào `state.type`.** Đây là điểm mấu chốt: `validateWizardContent`, `buildContentPayload`, `submit()` và cả `goTo`/stepper vẫn chạy trên loại thật, nên không phải rào thêm guard nào ở bước 2–4 (viết vào `state.type` rồi chặn "Tiếp tục" sẽ hở đường stepper nhảy tới khi `maxStep` đã là 4).
- `peekLockedType()` đặt `previewMode = "scan"` + `previewOpen = true` — giá trị của việc xem thử nằm ở trang đích, không phải ảnh mã; mở luôn panel cho mobile (`lg:hidden` toggle).
- Xoá peek khi `selectType`, `goTo`, `nextStep` → rời bước 1 là preview quay về loại thật.
- `PreviewPanel` thêm prop `locked` → dải nhắc "Xem thử loại X — cần gói Pro để tạo"; `name` truyền `""` khi peek để tiêu đề rơi về `TYPE_LABELS[previewType]` thay vì tên QR user đang soạn cho loại khác.
- Dữ liệu preview: `buildPreviewContent` đã tự trộn `SAMPLE_CONTENT[type]` cho **mọi** loại, nên loại bị khoá hiện đủ bản mẫu (badge "Đang hiển thị dữ liệu mẫu" ăn theo). Không phải thêm sample nào.
- `QrModeExplainer` chuyển xuống **cuối** bước 1 (sau lưới loại + callout), đổi `<div className="mb-5">` → `<section className="mt-8 border-t pt-6">` có tiêu đề "QR động và QR tĩnh khác gì nhau?"; đoạn chốt "chỉ Wi‑Fi tạo QR tĩnh" đưa lên làm mô tả section thay vì nằm dưới 2 thẻ.

### Verification
- ✅ `bun run typecheck`: 9/9 package code 0.
- ✅ `bun run lint`: 0 phát hiện mới ở `wizard.tsx` (5 lỗi còn lại vẫn là `.ua/.trash-*/tmp/*.cjs` có sẵn).
- ✅ `bun test packages/qr-core/tests/wizard-folder.test.ts`: 3 pass.
- ⚠️ **Chưa chạy app thật / chưa Playwright** — chưa xem tận mắt bằng tài khoản Free. `e2e/qr-wizard.spec.ts` seed Pro nên không có loại nào bị khoá, kịch bản này không phủ đường peek.

### Nợ / lưu ý
- Không có test tự động nào phủ luồng peek (cần e2e chạy tài khoản Free — cùng khoảng trống đã ghi ở entry trước).
- Rời bước 1 rồi quay lại thì `previewMode` vẫn giữ `"scan"` do peek đặt. Cố ý không khôi phục: user vừa chủ động xem trang đích thì giữ nguyên tab hợp lý hơn là bật lại "Mã QR".

---

## Thiết kế lại khung iframe "Sau khi quét" thành mô phỏng thiết bị thật (2026-07-26)

### Vấn đề
`QrScanPreview` gọi là "mô phỏng sau khi quét" nhưng vỏ máy chỉ gồm 2 thanh xám (`h-1.5 w-14` và `h-1 w-20`) kẹp một iframe trắng. Ba điểm hỏng:
- **Không có ngữ cảnh mở nội dung.** Quét QR thật thì hoặc trình duyệt mở lên (url + 8 loại hosted), hoặc hệ điều hành hiện hộp thoại (Wi‑Fi). Khung cũ hiện nội dung trần, user không biết đích thật là gì — lời hứa "mô phỏng" không được trả.
- **Vỏ máy `bg-zinc-900` cứng + `shadow-xl` đen thuần.** Dark mode vỏ máy chìm vào `--card`, không còn ranh giới thiết bị.
- **Không có `max-width`.** `w-full` trong `<aside>` khiến "điện thoại" giãn thành hình chữ nhật bè, mất hẳn tỉ lệ thiết bị.

### Thay đổi
**`components/qr-scan-preview.tsx`** (viết lại):
- `mx-auto w-full max-w-80` — chốt bề ngang 320px để tỉ lệ luôn ra dáng máy dù sidebar rộng bao nhiêu.
- Vỏ máy: `bg-[linear-gradient(160deg,…zinc-700→zinc-950)]` + gờ sáng `ring-inset ring-white/12`. **Cố ý giữ tông tối cố định** — đây là vật thể vật lý, không đổi theo theme. Thứ đổi theo theme là ranh giới: `ring-foreground/12` + `shadow-[…color-mix(in oklab,var(--foreground) 45%…)]`, nên dark mode vỏ máy nổi lên như quầng sáng thay vì chìm.
- Chrome thiết bị (`bg-zinc-100`, **cố định sáng** vì trang được mô phỏng luôn nền sáng): thanh trạng thái giờ + `SignalHigh`/`WifiHigh`/`BatteryFull`, dynamic island ở giữa.
- Thanh địa chỉ có `Lock` + host thật, dựng từ prop `data` mới (chuỗi mã hoá trong QR) qua `browserAddress()` — chỉ nhận `http:`/`https:`, cắt scheme, `truncate` khi dài.
- Loại `wifi` **không** hiện thanh địa chỉ mà hiện dòng "Hộp thoại hệ thống, không mở trình duyệt" — quét Wi‑Fi không mở trình duyệt, đây là kiến thức sản phẩm user cần biết.
- Prop `label` mới: nhãn trợ năng của iframe từ `TYPE_LABELS[type]` thay vì slug thô (`"Mô phỏng sau khi quét - url"` → `"… - Trang web"`).
- Thêm `referrerPolicy="no-referrer"`. Giữ nguyên `sandbox="allow-same-origin"` và `data-testid="scan-preview-frame"` (e2e bám vào cả hai).
- Vạch home có **dải riêng** (`bg-zinc-100`) chứ không `absolute` đè lên trang: nội dung mô phỏng cao hơn khung nên vạch nổi cắt ngang chữ ở đáy — screenshot bản đầu thấy nó nằm đúng trên dòng "BẢO MẬT / WPA", trông như lỗi render.
- Chiều cao iframe `min(52dvh,470px)`, `min-h-80` (cũ: `min(58dvh,540px)`, `min-h-90`) — nhường chỗ cho ~76px chrome mà tổng khung không cao thêm.

**`qr/new/wizard.tsx`**: truyền `data={data}` + `label={TYPE_LABELS[type]}` vào `QrScanPreview` (2 dòng).

**Không đụng** `lib/qr-scan-preview.ts` và `qr-core/hosted-page.ts` — nội dung *bên trong* iframe là trang public thật, sửa nó là đổi sản phẩm chứ không phải đổi khung xem trước.

### Verification
- ✅ `bun run --filter @qr/web typecheck`: code 0.
- ✅ `bun test apps/web/lib/qr-scan-preview.test.ts apps/web/lib/svg-upload.test.ts`: 20 pass.
- ✅ Lint: 0 phát hiện mới (5 lỗi còn lại vẫn là `.ua/.trash-*/tmp/*.cjs` có sẵn).
- ✅ **Compile Tailwind thật** (postcss + `@tailwindcss/postcss` trên `app/globals.css`) rồi grep từng class mới — `max-w-80`, `h-4.5`, `w-18`, `ring-foreground/12`, `ring-zinc-900/8`, gradient và shadow arbitrary đều sinh ra CSS, không có class chết.
- ✅ **Screenshot thật bằng Chromium**: SSR component qua `renderToStaticMarkup` với CSS vừa compile, chụp 3 loại (`url`, `wifi`, `links`) × 2 theme. Sáng và tối đều đúng; lượt chụp đầu phát hiện lỗi vạch home đè chữ, đã sửa và chụp lại xác nhận.
- ⚠️ **Chưa chạy `e2e/qr-wizard.spec.ts`.** Spec `test.skip` trừ khi `DATABASE_URL` trỏ `qr_saas_test`, mà dev server đang chạy (PID 29643, cổng 4000) dùng `qr_saas`; Next từ chối dựng server thứ hai cùng thư mục. **Cố ý không kill server của user.** Chạy được bằng: dừng dev server → `DATABASE_URL=postgres://qr:qr@localhost:5432/qr_saas_test … bunx next dev -p 4100` → `PLAYWRIGHT_BASE_URL=http://localhost:4100 bunx playwright test e2e/qr-wizard.spec.ts`.

### Nợ / lưu ý
- Selector e2e đã rà bằng mắt và giữ nguyên: `[data-testid="scan-preview-frame"]`, `sandbox="allow-same-origin"`, `frame.locator(".url")` (thuộc doc bên trong, không đụng). Assert "không có scroll ngang ở 390px" chỉ an toàn hơn vì `max-w-80` làm khung **hẹp lại** so với `w-full` cũ.
- Giờ trên thanh trạng thái là hằng `MOCK_CLOCK = "10:24"`. **Đừng đổi sang giờ thật** — `Date` lúc render sẽ lệch hydration server/client.
- Chrome thiết bị `aria-hidden` toàn bộ; nội dung thật vẫn nằm trong iframe có `title`. Nếu sau này thêm chữ có nghĩa vào chrome thì phải bỏ `aria-hidden` ở đúng node đó.
- Loại `url` và các loại hosted khi nội dung ngắn vẫn để lại nhiều khoảng trắng trong khung — đó là do doc bên trong `place-content:center` trên `100vh`, không phải do khung. Muốn sửa phải đụng `lib/qr-scan-preview.ts`, nằm ngoài phạm vi lần này.

---

## Bỏ canh giữa 100vh trong 2 doc preview + vá selector `.url` của e2e (2026-07-26)

### Vấn đề
Nối tiếp entry trên. Hai doc preview vẫn viết cho viewport điện thoại thật (`min-height:100vh` + canh giữa) trong khi khung xem trước chỉ cao ~470px:
- **Wi‑Fi tràn đáy.** Icon `.signal` 112px + `place-content:center` đẩy thẻ mạng ra ngoài khung; screenshot cho thấy hàng "MẠNG ẨN" và dòng "Mật khẩu được bảo vệ" bị cắt.
- **Website rỗng giữa khung.** Canh giữa 100vh để "Đang mở trang web…" trôi vào chính giữa, trên dưới trắng trơn.
- **Bonus, phát hiện khi rà scope:** `e2e/qr-wizard.spec.ts:367` dùng `frame.locator(".url")` cho loại `url`, nhưng `websiteRedirectDocument` render `<p>` **không có class** — class `.url` chỉ tồn tại ở nhánh non-wifi (bất khả đạt) của `outcomeDocument`. Test này hỏng sẵn, e2e bị `test.skip` nên không ai thấy.

### Thay đổi (`apps/web/lib/qr-scan-preview.ts`)
Xác nhận trước khi sửa: `websiteRedirectDocument` + `outcomeDocument` **chỉ** được `buildQrScanPreviewDocument` dùng, không route nào khác import → tự do thiết kế cho khung preview. `renderHostedQrPage` (8 loại hosted) **không đụng** — đó là trang public thật.

- **Neo nội dung từ trên** thay canh giữa: `main{padding:72px 24px 32px}` ở doc redirect, `.outcome{align-content:start;justify-content:center}` ở doc Wi‑Fi. Đây là fix gốc: sửa một kiểu bố cục cho cả hai doc thay vì chỉnh magic number từng chỗ.
- `.signal` 112px → 72px (inset/border của 2 pseudo-element scale theo: 28/48 → 18/31, border 8/7 → 5/4), shadow `0 22px 50px` → `0 14px 32px`.
- Siết nhịp dọc doc Wi‑Fi: padding `36px 22px` → `22px 22px 18px`, lede margin `14/25` → `10/16`, card margin-bottom 18 → 14, và `.secret{margin:2px 0 0}` — margin `1em` mặc định của `<p>` là thứ đẩy dòng cuối rơi khỏi khung.
- **Thanh tải trình duyệt** ở doc redirect: 3px, màu lấy `design.foreground`, chạy `transform` (không phải width), tắt dưới `prefers-reduced-motion`. Chỉ hiện khi URL hợp lệ — không có gì đang tải thì không vờ hiện thanh tải.
- **`<p class="url">`** cho đích đến ở doc redirect → e2e `.url` khớp thật.
- **Font**: `"Inter","Noto Sans","Segoe UI"` → `-apple-system,BlinkMacSystemFont,…`. Không phải đổi gu: srcDoc **không có `@font-face` hay link nào nạp Inter**, khai báo đó xưa nay chỉ rơi fallback. Doc mô phỏng trình duyệt trên máy nên stack hệ thống mới là đúng.

### Verification
- ✅ `bun test` 3 file liên quan (`qr-scan-preview`, `hosted-page`, `svg-upload`): 23 pass.
- ✅ `typecheck` code 0; lint vẫn đúng 10 vấn đề cũ, 0 cái mới.
- ✅ Test mới: thanh tải chỉ có khi URL hợp lệ + có khối `prefers-reduced-motion`; `<p class="url">` (khoá hợp đồng với e2e); `align-content:start` và `not.toContain("place-content:center")`.
- ✅ **Đo thật bằng Chromium** (`getBoundingClientRect` trong iframe), không đoán qua ảnh: doc Wi‑Fi từ `scrollHeight` 473px → **439px**, dưới trần thật 470px (`min(52dvh,470px)`) → dòng "Mật khẩu được bảo vệ" nằm trọn trong khung. Cửa sổ test 800px cho iframe 416px nên ảnh chụp vẫn cắt dòng cuối — đó là giới hạn của harness, không phải của layout.
- ⚠️ Vẫn **chưa chạy e2e** (lý do y hệt entry trước: cần DB `qr_saas_test`, dev server đang chiếm cổng dùng `qr_saas`).

### Nợ / lưu ý
- Sửa comment trong CSS cũng phải né chuỗi bị assert: comment đầu tiên tôi viết có literal `place-content:center` làm đỏ chính assertion `not.toContain` vừa thêm. Assertion đúng, comment sai — đã đổi lời comment chứ không nới assertion.
- Loại hosted (`links`, `menu`, …) nội dung ngắn **vẫn** nhiều khoảng trắng. Cố ý không đụng: đó là `packages/qr-core/src/hosted-page.ts`, trang public thật — một trang chỉ có 1 link thì trên máy thật cũng trông đúng như vậy. Sửa nó là đổi sản phẩm, không phải đổi preview.
- Nhánh non-wifi của `outcomeDocument` hiện **bất khả đạt** (`url` đã tách ra, còn lại chỉ `wifi`). Giữ làm fallback phòng khi thêm loại non-hosted mới — bỏ đi thì loại mới sẽ rơi thẳng vào `renderHostedQrPage`.

---

## Mã QR nghệ thuật: ảnh đan vào chi tiết mã mà vẫn quét được (2026-12-25)

PR #48. Tài liệu kỹ thuật của bộ mã hoá: `docs/qr-art-gallery.md`, mục "Encoder".

### Vấn đề
Trang chủ chỉ có kiểu đặt mã lên ảnh nền. User muốn mã giống ảnh demo (khỉ, T-Rex): chủ thể nhìn rõ, chi tiết QR đan vào ảnh, vẫn quét được. Bản dựng đầu đã có đủ giao diện, API và AI nhưng phần trộn ảnh chưa đạt:
- **Chủ thể mờ.** Độ giống ảnh gốc ở vùng giữa (tương quan độ sáng, tối đa 1) trung bình chỉ 0,40.
- **Ô quá nhỏ.** Mức sửa lỗi H cố định làm link từ khoảng 47 ký tự khó quét ở xa; link 380 và 445–500 ký tự bị từ chối hẳn.
- **`verify.ts` kiểm tra sai màu.** Bước làm mờ ở kích thước gốc chỉ đọc kênh đỏ thay vì độ sáng.
- **`bun.lock` bị Bun 1.3.13 viết lại toàn bộ**, âm thầm nâng `axe-core` và làm đỏ `e2e/home-tools.spec.ts`.
- **Kiểm tra kết nối Grok quá chặt.** Tài liệu xAI cho thấy máy chủ có thể trả `id` khác tên model đã hỏi, nên khoá hợp lệ có thể bị từ chối.

### Thay đổi
**Bộ mã hoá (`apps/web/lib/qr-art/`)**
- `matrix.ts` (mới): byte đệm sau dấu kết thúc dữ liệu là phần tự do. Khử Gauss trên GF(2) chọn byte đệm sao cho các ô quan trọng nhất trùng với ảnh. Mã vẫn là từ mã sạch, đúng nguyên URL, còn nguyên khả năng sửa lỗi.
- `render.ts` (viết lại): chỉ tăng tương phản ở ô mà jsQR/ZXing sẽ đọc sai, đo ở 1200/512/256/160 px. Không đạt thì thử cỡ lưới kế tiếp, rồi mới làm phẳng hoạ tiết (tối đa 3 lần sửa).
- Thanh hòa trộn: ô mã luôn ưu tiên chủ thể ở mọi mức. Trước đó kéo lên 100% lại kém rõ hơn 65%.
- `verify.ts`: làm mờ trên độ sáng.

**Mức sửa lỗi Q (đến version 6) rồi M, không phải H như kế hoạch.** Tỷ lệ quét trên cùng bộ ảnh chụp mô phỏng, đọc bằng ZXing:

| Độ dài link | Nhỏ, mờ hoặc tối: H cũ → mới | Che 12% mã: H cũ → mới |
|---|---|---|
| 19 | 86% → 84% | 92% → 99% |
| 47 | 66% → 74% | 99% → 100% |
| 60 | 51% → 69% | 98% → 100% |
| 90 | 38% → 60% | 94% → 83% |

H chỉ hơn rõ khi mã bị che 16–20%. Độ giống ảnh gốc tăng từ 0,40 lên 0,72.

**Giao diện (chỉ trang chủ, loại URL):** `components/home-qr-art.tsx`, `use-art-qr.ts`. Hai tab "Mẫu nền 3D" | "Mã QR nghệ thuật", 14 ảnh mẫu gốc, tải ảnh ≤ 8 MB có cắt/phóng/di chuyển, 6 phong cách, 8 ngôn ngữ. Xử lý trong Web Worker, không gửi ảnh đi. Nút tải chỉ mở khi giải mã ra đúng URL.

**AI (cần đăng nhập):** `lib/qr-art/{provider,config,jobs,generate,limits}.ts`, `api/qr-art`, `api/admin/ai`, trang Manager `/admin/ai` (bắt buộc 2FA). Bốn nhà cung cấp Google, OpenAI, MiniMax, Grok. Khoá API mã hoá AES-256-GCM. Hạn mức: Free và Pro dùng thử 3 lượt, Pro 20/tháng, Premium 50/tháng, Enterprise mặc định 50 và chỉnh được. Lỗi thì hoàn lượt. `proxy.ts` chỉ mở POST cùng site cho đúng `/api/qr-art`.

**DB:** migration `0018_qr_art` (bảng `qr_art_settings`, `qr_art_providers`, `qr_art_jobs`).

**Cấu hình test:** `playwright.config.ts` và `playwright.domains.config.ts` thêm cờ `--disable-updater-scheduler`. Trên macOS, Chrome mở quá 19 giây chọn ngẫu nhiên một phiên bản GoogleUpdater đã cài để chạy `--wake-all`. Tiến trình đó giữ stdout/stderr của Chrome nên Playwright không thoát, bị buộc dừng sau 300 giây và báo lỗi dù test đã đạt. Đo bằng Chrome trống, không có mã dự án: 4/8 lần bị khi chưa có cờ, 0/16 khi có. `qr-art.spec.ts`: 7/20 lần còn 0/12.

### Verification
- ✅ Toàn bộ test: 164 file, **1.083 pass, 9 skip, 0 fail** (skip: cần Inkscape hoặc cờ handoff). Lint 0 lỗi (14 cảnh báo cũ), typecheck 9/9 gói sạch, `bun run build` đạt.
- ✅ E2E: `qr-art` 3/3, `home-tools` 10/10, nhiều tên miền 9/9, `home-qr-wizard` 23/23, `marketing-content` 15/15, cookie + agent-discovery 14/14, `qr` + `dashboard` + `product-content-updates` + `theme` 10/10, `qr-export` 8 pass 1 skip.
- ⚠️ `qr-wizard` 13/14: bài "tạo Website có thiết kế, xuất SVG…" hỏng ở bước tải EPS vì máy dev **chưa cài Inkscape** (`qr_export_converter_unavailable`). Bài này có 3 bước tải PDF/EPS; bỏ tạm 3 bước đó thì đạt 14/14.
- ✅ Gộp thử với `origin/main` (`e71669e`, #46 và #47) bằng đúng biến môi trường của CI: không xung đột, 149 bài E2E và 1.092 unit test đạt, trừ 3 bước PDF/EPS nói trên.
- ✅ CI lần đầu của PR #48 đỏ 2 bài E2E, cả hai là lỗi của bài kiểm tra, đã sửa:
  - `marketing-content.spec.ts` "public menus…": phím Enter được bấm trước khi trang chạy JavaScript nên bị mất (lỗi có sẵn, từng đỏ ở nhánh khác trong cùng ngày). Nay chờ hộp cookie hiện ra rồi mới bấm. Cho script tới muộn 1,5 giây: bài cũ đỏ y như CI, bài mới xanh.
  - `qr-art.spec.ts` bài đầu: hết 30 giây vì máy CI chậm khoảng 5 lần. Nay cả file có 90 giây cho mỗi bài và 15 giây cho mỗi bước chờ. Giảm CPU 10 lần: bài cũ đỏ, bài mới xanh.
  - Trang chủ không chậm đi vì tính năng mới (CPU giảm 6 lần, 8 lượt): menu dùng được sau 1.430 ms so với 1.452 ms của `main`, tải thêm 9 KB script.
- ✅ 1.036 ảnh kết xuất (84 tổ hợp mẫu × phong cách ở 3 mức hòa trộn, ảnh khó, 120 độ dài link, 281 ảnh thật trong dự án): không ảnh nào hỏng.
- ✅ 24 PNG tải từ trang thật: ZXing, Apple Vision và Core Image đều đọc đúng 24/24.
- ✅ Định dạng yêu cầu của 4 nhà cung cấp AI đã đối chiếu tài liệu chính thức ngày 2026-12-25.
- ❌ **Chưa** gọi AI bằng khoá thật. **Chưa** quét bằng iPhone/Android thật và chưa thử bản in.

### Nợ / lưu ý
- Migration `0018_qr_art`: `deploy/release.sh` tự chạy khi phát hành; DB dev thì chạy `bun run db:migrate`.
- Muốn bật AI: đặt `QR_ART_MASTER_KEY` (`openssl rand -hex 32`, giống nhau trên mọi máy chủ) trong `/opt/qrstu/.env`, rồi nhập khoá API ở `/admin/ai`. Không có khoá thì chế độ AI báo chưa khả dụng, chế độ xử lý trên máy vẫn chạy. Xem `docs/deployment.md`, mục "Artwork QR codes".
- **Mất hoặc đổi `QR_ART_MASTER_KEY` thì phải nhập lại mọi khoá API** ở `/admin/ai`.
- Địa chỉ `https://api.grok.com/v1` là đúng: `docs.x.ai` đã chuyển hướng sang `docs.grok.com`. Đừng "sửa" về `api.x.ai`.
- Trên khung 1200 px, jsQR đếm sai số ô ở vài cỡ lưới, kể cả với mã đen trắng thường. Vì vậy bước thử lại đổi cỡ lưới trước tiên, đừng gỡ.
- Cài thư viện bằng **Bun 1.4.4**, bản cũ hơn sẽ viết lại toàn bộ `bun.lock`.
- Lên `axe-core` 4.14 thì `home-tools.spec.ts` sẽ báo `label-content-name-mismatch` ở nút ngôn ngữ: cần sửa nhãn nút đó.

---

## Chuyển động khi đổi tab ở trang chủ (2026-12-26)

Commit `b6cd094`, nhánh `djoker96/UPDATE-UI`.

### Vấn đề
Hai thanh tab (Mã QR / Liên kết thông minh / Mã vạch và Mẫu nền 3D / Mã QR nghệ thuật) đổi tức thì: gạch chân nhảy chỗ, nội dung thay ngay, không cho biết vừa đi về phía nào.

### Tham chiếu (repo `21ar/open-ui`, đo từng khung ở 60 fps)
- `1188853640` Perplexity: một dấu chọn trượt sang, tới nơi sau khoảng 130 ms, dừng hẳn ở khoảng 200 ms.
- `1912069618` Dropset: nội dung vào từ phía của tab mới, dừng ở khoảng 330 ms, không vượt. Bản ghi cho thấy gạch chân mờ chéo chứ không trượt như `DESIGN.md` của repo đó viết.

### Thay đổi
- `components/use-tab-motion.ts` (mới): hook dùng chung. Đo vị trí dấu chọn ngay trước khi đổi tab, nên bấm tab khác giữa chừng thì dấu chọn đi tiếp từ chỗ đang đứng.
- `globals.css`: token `--ease-settle`, keyframes `tab-slide` (240 ms) và `tab-enter` (320 ms, lệch 20px, bắt đầu ở độ rõ 30%).
- Chỉ cột `.public-qr-fields` chuyển động. Ô xem trước là `position: fixed` trên điện thoại, phần tử cha có `transform` sẽ kéo nó khỏi góc màn hình.
- Rê chuột lên tab ở thẻ ảnh chỉ còn đổi màu chữ, không hiện gạch chân thứ hai.

### Verification
- ✅ E2E trên bản build production: `tab-motion` 7/7 (mới), `home-tools` 10/10, `qr-art` 3/3, `marketing-content` 15/15, `home-qr-wizard` 25/25. Chạy với `axe-core` 4.13.0 đúng như lockfile.
- ✅ Unit test `components`, `app`, `lib` của web: 276 đạt, 3 bỏ qua. Typecheck và lint file đã sửa: sạch.
- ❌ Chưa thử trên iPhone/Android thật và chưa chạy Safari/Firefox; cảm ứng mới được giả lập trong Chrome.

### Nợ / lưu ý
- Giảm chuyển động phải **tắt hẳn** animation. Quy tắc chung `0.01ms` vẫn vẽ một khung ở trạng thái đầu và làm nội dung nháy.
- Hai thanh tab lồng nhau: đừng chuyển `--tab-from` lên phần tử gốc, biến CSS sẽ truyền xuống thanh bên trong.

---

## Điều hướng trên các trang công khai (2026-12-26)

Commit `081cf08`, nhánh `djoker96/UPDATE-UI`.

### Tham chiếu
Đọc `AI.md`, tra `guides/index.json` trong `21ar/open-ui`, xem từng bản ghi và đối chiếu với `DESIGN.md`. Thời gian dưới đây là ước lượng theo các khung hình có thay đổi rõ ở 60 fps.

- [Circle](https://github.com/21ar/open-ui/blob/main/guides/references/1487118317/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Circle/shots/2094-circle-menu-dropdown-morph-interaction/video.mp4)). Chạm nút chủ đề, bảng hành động mở ra từ nút đó trong khoảng 200–270 ms rồi thu về cùng vị trí trong khoảng 220 ms.
- [Dropbox Brand Guidelines](https://github.com/21ar/open-ui/blob/main/guides/references/3008428869/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Dropbox%20Brand%20Guidelines/appsites/008-dropbox-brand-guidelines-menu-interaction/video.mp4)). Chạm nút nổi, các ô điều hướng dàn ra quanh điểm chung trong khoảng 470 ms. Khi đóng, các ô thu lại trong khoảng 270 ms.

### Thay đổi
- `marketing-navigation.tsx` và CSS cùng tên dùng chung một khung Base UI cho Tạo mã QR, Tính năng và Mẫu. Mép trên giữ nguyên khi đổi nhóm. Nội dung trượt theo hướng chọn và chiều cao đổi trong 220 ms với `--ease-settle`. Khung đóng trong 130 ms. Tắt chuyển động cho cả phần tử giả khi bật giảm chuyển động.
- Cột trái trì hoãn đổi nhóm 120 ms khi con trỏ đi về phía liên kết, hủy khi rời hàng. So sánh hai tọa độ `clientX` vì WebKit có thể báo `movementX` bằng 0. Dùng ← → để chuyển cột. Khi cuộn bằng phím, con trỏ đứng yên không làm đổi mục.
- Trên điện thoại, menu mở ngay dưới thanh đầu trang và nằm trên nút cookie. Mở lại sẽ trở về đầu danh sách. Chạm ra ngoài, chuyển tiêu điểm ra ngoài hoặc nhấn Escape để đóng.
- `ui/dropdown-menu.tsx` nhận kiểu dữ liệu của nút mở, vị trí neo và thuộc tính của portal. Các menu khác giữ mặc định. `site-chrome.tsx` đưa người dùng ngoài tiếng Việt đến hướng dẫn QR ảnh đã xuất bản và ô nhập URL cho Google Reviews.

### Kiểm tra
- Bản build với Bun 1.4.4 và lockfile trong Git đạt 12/12 bài menu trên từng trình duyệt Chrome, Firefox và WebKit, cùng 62/62 bài hồi quy trên Chrome. Tám lượt quét axe khi menu mở đều sạch. Kiểm tra 106 đích liên kết trên 8 ngôn ngữ, gồm cả các mốc trong trang.
- Build, TypeScript và ESLint đạt. Unit test web đạt 276 bài, 3 bài xuất PDF/EPS bị bỏ qua vì thiếu Inkscape. Cảm ứng được giả lập, chưa kiểm tra trên điện thoại thật hoặc ứng dụng Safari.
- Bản xem trước dùng các gói sẵn có trong thư mục làm việc. Chạy lại 12 bài menu và bài đổi ngôn ngữ trên bản này đều đạt. Giữ nguyên `bun.lock` đã sửa từ trước.

---

## Biểu đồ, bộ lọc và tìm kiếm trong dashboard (2026-12-26)

Commit `044f076`, nhánh `djoker96/UPDATE-UI`.

### Tham chiếu
Đọc [AI.md](https://github.com/21ar/open-ui/blob/main/AI.md) và tra [guides/index.json](https://github.com/21ar/open-ui/blob/main/guides/index.json). Đối chiếu bản ghi với hướng dẫn của từng ứng dụng và từng tương tác.

- [Revolut](https://github.com/21ar/open-ui/blob/main/guides/references/1667894422/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Revolut/shots/1108-revolut-graph-glow-drag-interaction/video.mp4)). Kéo ngang trên đồ thị, đường dóng, chấm sáng và số liệu bám theo ngón tay. Khung biểu đồ giữ nguyên. Khi thả tay, ứng dụng trở lại chế độ xem xu hướng.
- [Harvee](https://github.com/21ar/open-ui/blob/main/guides/references/1410946995/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Harvee/shots/1681-harvee-tab-switch-graph-morph-interaction/video.mp4)). Chạm chuyển giữa 7 ngày và 4 tuần. Vùng thống kê giữ vị trí, đường biểu diễn và các nhãn chuyển dần sang dữ liệu kỳ mới rồi dừng.

### Thay đổi
- `AreaChart` đánh dấu ngày gần nhất khi rê, chạm hoặc kéo ngang. Sau khi nhấc tay, ô số liệu vẫn hiện để người dùng đọc được ngày ở hai mép. Chạm ra ngoài hoặc nhấn Esc để ẩn. Di chuyển bằng phím mũi tên, Home và End. Khi đổi kỳ, đường biểu diễn xuất hiện từ trái sang phải trong 300 ms, dùng `--chart-1` và `--ease-settle`. Lưới giữ nguyên vị trí. Thay đổi này cũng áp dụng cho biểu đồ dùng chung ở chi tiết QR.
- `DashboardHeader` đánh dấu khoảng đã áp dụng, đặt con trỏ vào ngày bắt đầu khi mở Tuỳ chỉnh ngày và bỏ lỗi cũ khi nhập lại. Khi tải, giữ vị trí cuộn, tạm khoá xuất báo cáo và nhận lần chọn cuối cùng, kể cả khi đổi 30 → 7 → 30 ngày liên tiếp. Giữ nguyên quyền theo gói.
- `AppTopbar` và `TopbarSearch` dành trọn thanh trên cùng cho ô tìm kiếm trên màn hình nhỏ. Nút quay lại trả tiêu điểm về kính lúp. Trên máy tính, dùng ⌘K hoặc Ctrl+K, ↑/↓ và Enter. Esc ẩn danh sách và giữ kết quả để phím mũi tên mở lại. Đổi từ khoá sẽ loại bỏ gợi ý cũ.
- Các hiệu ứng mới tắt khi bật giảm chuyển động. Tắt cả transition trong vùng biểu đồ vì thời lượng 0,01 ms vẫn khiến toạ độ SVG chậm một khung hình.

### Kiểm tra
- Playwright trên Chrome đạt 7/7 bài `e2e/dashboard.spec.ts`, gồm thao tác bàn phím, cảm ứng giả lập ở 320 px, giảm chuyển động, đổi ngày khi phản hồi chậm, hiển thị theo gói và tìm kiếm. Dùng PostgreSQL tạm tách biệt với dữ liệu thử cũ trên máy.
- 19/19 bài đơn vị của `AreaChart` và `AppTopbar` đạt. Build production, TypeScript và ESLint các tệp đã sửa đạt. Giữ nguyên thay đổi có sẵn ở `bun.lock`.
- Theo yêu cầu giảm số lượt kiểm tra, chỉ chạy nhóm liên quan. Chưa thử trên thiết bị thật, Safari hoặc Firefox.

---

## Quản lý mã QR (2026-12-26)

Commit `f5b16d7`, nhánh `djoker96/UPDATE-UI`.

### Tham chiếu
Theo [AI.md](https://github.com/21ar/open-ui/blob/main/AI.md), tra [guides/index.json](https://github.com/21ar/open-ui/blob/main/guides/index.json), đọc hướng dẫn ứng dụng và đối chiếu các khung hình của hai bản ghi với `DESIGN.md`.

- [JioHotstar](https://github.com/21ar/open-ui/blob/main/guides/references/1060482617/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/JioHotstar/shots/1911-jiohotstar-bottom-filter-tab-interaction/video.mp4)). Khi chọn một bộ lọc, tên và nút gỡ hiện ra trong cụm điều khiển phía dưới. Thanh điều hướng giữ vị trí. Cụm này thu lại khi gỡ và nội dung phía trên đổi dần.
- [Outlook](https://github.com/21ar/open-ui/blob/main/guides/references/1926191954/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Outlook/shots/0527-outlook-select-multiple-animation/video.mp4)). Trong minh họa chọn nhiều thư, chạm vào ảnh tròn làm dấu kiểm hiện ngay tại vị trí đó. Dấu kiểm thu nhỏ rồi nở nhẹ và dừng. Chữ và thứ tự các dòng đứng yên.

### Thay đổi
- `qr/list-filters.tsx` dùng menu có sẵn cho trạng thái, chiến dịch, thư mục, loại, tag và sắp xếp. Tên bộ lọc đang chọn có nút gỡ riêng. Khoảng ngày và Tạo thư mục dùng popover tự căn theo màn hình. Trước đây hộp tạo thư mục lệch gần 150 px ra ngoài ở màn hình 320 px. Ngày kết thúc sớm hơn ngày bắt đầu sẽ báo lỗi ngay.
- `qr/list-client.tsx` gộp từ khoá đang chờ với điều kiện mới, đồng bộ khi quay lại. Ô tìm kiếm ghi rõ tìm theo tên cho khớp với `listQr`. Có thể chọn từng mã ở cả Bảng và Lưới. Đổi cách xem giữ lựa chọn, đổi truy vấn hoặc trang sẽ bỏ chọn. Thanh thao tác và thông báo bám ở dưới, các dòng đã chọn giữ vị trí.
- `qr/list.module.css` dùng màu hiện có và `--ease-settle`. Dấu chọn chuyển trong 190 ms, nút chuyển Bảng/Lưới trong 210 ms. Tắt chuyển động mới khi người dùng bật giảm chuyển động. Bảng hẹp gom thông tin dưới tên mã để giữ nút thao tác trong tầm tay. Mở chi tiết để xem đầy đủ.
- `qr/page.tsx` trả người dùng về trang hợp lệ khi hết kết quả trên trang cuối. Chỉ người có quyền ghi mới thấy thao tác sửa. Tạm dừng chỉ bật khi toàn bộ mã đã chọn là QR động đang chạy. Nút Xuất trước đây chưa xử lý nhấp chuột, nay tải tệp CSV của các dòng đang chọn bằng `escapeCsvCell`, theo quyền `analytics:read` và tính năng `report_export`. Tài khoản phân tích đủ điều kiện có thể xuất mà không có quyền sửa. Bổ sung nhãn trong `lib/dashboard-copy.ts`.

### Kiểm tra
- 6 tình huống trong `e2e/qr-list.spec.ts` đạt trên Chrome với cơ sở dữ liệu thử riêng. Có bàn phím, quay lại, gỡ từng bộ lọc, chọn nhiều, tải CSV, quyền phân tích, trang trống, menu lồng nhau, cảm ứng giả lập 320 px và giảm chuyển động. Bài gắn tag chặn yêu cầu hàng loạt để kiểm tra danh sách ID và nội dung gửi đi. Hộp xác nhận xoá được huỷ.
- 10 bài đơn vị về danh sách và CSV đạt. Build production, TypeScript và ESLint đạt. Chỉ chạy các nhóm liên quan, chưa thử trên điện thoại thật, Firefox hoặc Safari. Giữ nguyên thay đổi có sẵn ở `bun.lock`.

---

## Tương tác trong Chiến dịch (2026-12-26)

Commit `b1cf387` trên `djoker96/UPDATE-UI`. Tập trung danh sách và chi tiết chiến dịch.

### Tham chiếu
Dùng `AI.md` và `guides/index.json` của 21ar/open-ui, đối chiếu hướng dẫn với các khung hình của hai bản ghi.

- [Perplexity](https://github.com/21ar/open-ui/blob/main/guides/references/1188853640/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Perplexity/shots/1452-perplexity-plan-tab-switcher-interaction/video.mp4)). Chạm đổi gói, dấu chọn trượt trong khung cố định và dừng ở tab mới. Áp dụng lại `useTabMotion` cho Báo cáo và Mã QR, dấu chọn trượt 240 ms và nội dung vào từ phía tab mới trong 320 ms.
- [Harvee](https://github.com/21ar/open-ui/blob/main/guides/references/1410946995/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Harvee/shots/1681-harvee-tab-switch-graph-morph-interaction/video.mp4)). Chọn kỳ, số liệu và biểu đồ cập nhật trong cùng vùng thống kê. Giữ khung và bản nháp, dùng hiệu ứng hiện dần trong 200 ms với `--ease-settle`.

### Thay đổi và kiểm tra
- Tìm theo tên có trì hoãn 250 ms và huỷ yêu cầu cũ. Kết hợp lọc trạng thái, làm mới và phân trang. Chỉ hiển thị nút tạo cho người có quyền ghi.
- Tách tải báo cáo khỏi dữ liệu chiến dịch. Tính đến cuối ngày UTC khi chọn khoảng ngày. Gói giới hạn dùng 7 ngày. Với Toàn thời gian, biểu đồ theo ngày vẫn chỉ có 30 ngày gần nhất theo API, tổng số liệu tính toàn kỳ.
- Sửa đường dẫn tìm QR, phân trang kết quả và kiểm tra danh sách sau khi gắn hoặc tách. Hộp xác nhận dùng dialog gốc. Trên điện thoại đặt vùng xoá dưới báo cáo.
- Build production, TypeScript, ESLint và 4/4 tình huống Playwright Chrome đạt trên dữ liệu thử. Đã thử cảm ứng giả lập 360 px, giảm chuyển động, bàn phím, bảo toàn bản nháp, tìm ở trang thứ hai, gắn và tách mã. Xác nhận kết thúc chỉ thử huỷ. Chưa thử trên máy thật, Firefox hay Safari.

## 2026-12-26 — Tạo chiến dịch mới

Commit `4f57048` trên `djoker96/UPDATE-UI`. Dùng AI.md và guides/index.json của 21ar/open-ui, đối chiếu DESIGN.md với khung hình hai video.

- [AllTrails](https://github.com/21ar/open-ui/blob/main/guides/references/1301484419/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/AllTrails/shots/1559-alltrails-plan-selection-interaction/video.mp4)). Chạm thẻ gói, tiêu đề và nút dưới giữ vị trí khi thẻ đổi độ cao và viền. Biểu mẫu giữ kích thước thẻ, chuyển viền và nền trong 200 ms.
- [Outlook](https://github.com/21ar/open-ui/blob/main/guides/references/1926191954/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Outlook/shots/0527-outlook-select-multiple-animation/video.mp4)). Minh hoạ chạm nhiều dòng, dấu chọn thay ảnh đại diện tại chỗ. Dành sẵn vị trí cho dấu chọn kênh, dùng 180 ms với --ease-settle. Giảm chuyển động đổi ngay.

Hộp chọn có tìm kiếm và đóng bằng Esc. Dùng email từ API thành viên, người đầu tiên phụ trách chính. QR có phân trang, khoá mã đã có chiến dịch. Chỉ người có quyền ghi được mở trang. Lỗi ở ngay ô nhập, nút đang gửi hiện tiến trình. Giữ nguyên API.

Build production, TypeScript, ESLint và 2/2 tình huống Chrome đạt. Lưu nháp bằng bàn phím với hai QR, một thành viên và bỏ ngày kết thúc. Thử chạm giả lập ở 360 px với giảm chuyển động. Chưa thử tạo ở trạng thái hoạt động, thiết bị thật, Safari hay Firefox.

## 2026-12-26 — Tạo QR hàng loạt

Commit `0dd34d9` trên `djoker96/UPDATE-UI`. Tra AI.md và guides/index.json của 21ar/open-ui, xem DESIGN.md và khung hình của hai bản ghi.

- [Pool](https://github.com/21ar/open-ui/blob/main/guides/references/1423415002/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Pool/shots/2019-pool-importing-screenshots-animation/video.mp4)). Khi xác nhận nhập, tiêu đề giữ nguyên và ảnh đi lên từ dưới. Áp dụng cho bảng mới nhập và kết quả, dịch 6 px và hiện dần trong 200 ms với --ease-settle.
- [Swiggy](https://github.com/21ar/open-ui/blob/main/guides/references/1262971527/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Swiggy/shots/1462-swiggy-juspay-auto-submit-button-progress-interaction/video.mp4)). Điền đủ mã thì nút chuyển trạng thái trước khi đổi màn. Trang QR chờ bấm tạo, giữ nút tại chỗ khi gửi, sau đó đưa tiêu điểm đến kết quả.

Có CSV mẫu, bỏ tiêu đề name,url và tên,url, đọc tên có dấu phẩy trong ngoặc kép. Xem trước từng mã và chọn vùng văn bản cần sửa. Kết quả và CSV giữ cả dòng URL không hợp lệ theo thứ tự ban đầu. Khi sửa tiếp chỉ giữ dòng lỗi, cập nhật hạn mức và giữ thiết kế chung. Nhãn bước thiết kế tuỳ theo màn.

Kiểm tra hàm đọc URL, TypeScript, ESLint và 2 tình huống Chrome đạt. Kiểm tra bàn phím tạo 2 QR trong DB thử và xuất CSV có 1 lỗi. Thử chạm 360 px, giảm chuyển động và giới hạn 200. Bản build production ban đầu thành công nhưng API tạo cần Cloudflare KV. Sau chỉnh nhãn và thứ tự hiển thị, kiểm tra trên dev với cache NoopCacheSync có sẵn. Chưa xác minh đồng bộ KV, Safari, Firefox hoặc thiết bị thật.

## 2026-12-26 — Phân tích

Commit `7527e83` trên `djoker96/UPDATE-UI`. Dùng AI.md và guides/index.json của 21ar/open-ui, đối chiếu DESIGN.md và các khung hình hai bản ghi.

- [Revolut](https://github.com/21ar/open-ui/blob/main/guides/references/1667894422/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Revolut/shots/1108-revolut-graph-glow-drag-interaction/video.mp4)). Kéo ngang, đường dóng và giá trị bám theo điểm được chọn trong khung cố định. Áp dụng cho nhóm cột, chạm giữ số liệu sau khi nhấc tay, hỗ trợ phím mũi tên, Home, End và Esc.
- [Harvee](https://github.com/21ar/open-ui/blob/main/guides/references/1410946995/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Harvee/shots/1681-harvee-tab-switch-graph-morph-interaction/video.mp4)). Đổi kỳ giữ khung và cập nhật phân bố. Cột đi lên từ chân trong 240 ms theo --ease-settle, tắt chuyển động khi có yêu cầu giảm chuyển động.

Bộ lọc phản hồi ngay và giữ vị trí cuộn. Trong lúc cập nhật, khoá xuất file. API chuyển danh sách QR đã chọn cho getExportRows. Giữ phạm vi xuất toàn thời gian. Dùng thành phố có dữ liệu trong 30 ngày và giữ giới hạn gói hiện có. Mốc thời gian lượt quét gần nhất đồng nhất khi tải trang.

TypeScript, ESLint và 2/2 tình huống Chrome trên dev đạt. Đọc CSV và Excel để xác nhận không lẫn QR khác. Kiểm tra bảng thành phố trước và sau khi bỏ lọc, chạm 360 px, giảm chuyển động và bàn phím. Chưa thử thiết bị thật, Safari, Firefox hay build production cho lần này.

## 2026-12-26 — Nhóm

Commit `8d74d4c` trên `djoker96/UPDATE-UI`. Đọc AI.md, tra guides/index.json, đối chiếu DESIGN.md và khung hình hai video từ 21ar/open-ui.

- [Superlist](https://github.com/21ar/open-ui/blob/main/guides/references/1831863737/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Superlist/shots/1193-superlist-onboarding-invite-member-animation/video.mp4)). Nhấn mời, thẻ mở rộng dưới tiêu đề và danh sách hiện lần lượt. Biểu mẫu mời hiện dưới hàng tiêu đề trong 200 ms với --ease-settle. Bốn dòng lịch sử đầu cách nhau 25 ms.
- [Fuse](https://github.com/21ar/open-ui/blob/main/guides/references/1266820628/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Fuse/shots/1634-fuse-delete-wallet-sheet-checkbox-interaction/video.mp4)). Đánh dấu xác nhận để mở nút tiếp tục, giữ hàng nút phía dưới. Chuyển quyền yêu cầu xác nhận vai trò Admin, đưa tiêu điểm vào Huỷ khi mở. Escape đóng và trả tiêu điểm.

Giữ nội dung mời khi mất mạng, chặn email trùng với thành viên hoặc lời mời đang chờ trên giao diện. Vai trò theo dữ liệu máy chủ. Admin không được cấp hoặc sửa Admin. Bảng chuyển sang bố cục dọc trên màn hẹp. Dịch vụ gửi thư hiện là NoopInviteEmail, không gửi thư thật.

TypeScript, ESLint và 2/2 tình huống Playwright Chrome trên dev đạt sau khi khởi động lại máy chủ xem trước do hết kết nối DB thử. Thử bàn phím, tạo và thu hồi lời mời thử, đổi vai trò, giả lập từ chối, quyền Admin, chạm 360 px và giảm chuyển động. Chỉ thử huỷ khi xoá và chuyển quyền. Chưa thử thiết bị thật, Safari, Firefox hoặc build production.

## 2026-12-26 — Thanh toán

Commit `b0436ed` trên `djoker96/UPDATE-UI`. Dùng AI.md và guides/index.json của 21ar/open-ui, đối chiếu DESIGN.md với các khung hình hai video.

- [Dropset](https://github.com/21ar/open-ui/blob/main/guides/references/1912069618/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Dropset/shots/1601-dropset-subscription-tabs-switch-interaction/video.mp4)). Chạm đổi kỳ, tiêu đề và vùng chọn giữ nguyên, giá chuyển nhẹ và hiện dần. Áp dụng hiệu ứng 200 ms cho giá.
- [Whistle](https://github.com/21ar/open-ui/blob/main/guides/references/1606983070/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Whistle/shots/1560-whistle-plan-selection-interaction/video.mp4)). Chọn gói, nội dung và nhấn mạnh thị giác đổi cùng nhau trong khung cố định. Dấu chọn trượt 240 ms theo --ease-settle, giữ chiều cao bảng giá và vị trí nút. Giảm chuyển động đổi ngay.

Xác nhận hạ gói trước khi gọi change-plan vì API có thể ghi pendingTier. Lỗi tạo phiên hiển thị trong dialog. Khoá tải khi chưa có biên nhận, tránh tải đồng thời. Cập nhật tóm tắt lịch chuyển gói. Giữ nguyên tính giá và API giao dịch.

TypeScript đạt. ESLint 0 lỗi, 1 cảnh báo có sẵn với img QR. 2/2 tình huống Chrome dev đạt, gồm bàn phím, huỷ hạ gói, gia hạn tháng khi xem giá năm, lỗi tạo phiên giả lập, cài đặt, chạm 360 px và giảm chuyển động. Chưa thực hiện giao dịch, xác nhận hạ gói thật, tải PDF thật, thử thiết bị thật, Safari, Firefox hay build production.


### 2026-12-26 — Cài đặt (`b1cbb25`)

- [Perplexity](https://github.com/21ar/open-ui/blob/main/guides/references/1188853640/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Perplexity/shots/1452-perplexity-plan-tab-switcher-interaction/video.mp4)) giữ khung khi chạm chọn gói. [MD Vinyl](https://github.com/21ar/open-ui/blob/main/guides/references/1435196038/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/MD%20Vinyl/shots/1418-md-vinyl-tab-switch-queue-list-transition/video.mp4)) giữ thanh điều hướng khi danh sách hiện lên.
- Chạm, click hoặc phím mũi tên, Home/End chuyển nền chọn 240 ms, nội dung đi lên 8 px trong 260 ms với --ease-settle. Giảm chuyển động đổi ngay. Khoá bàn phím ở phần đang phát triển bằng inert.
- Giữ nháp tên/logo, cập nhật mốc Huỷ sau PATCH, tránh báo thành công giả ở Thông báo và khoá Mô tả chưa hỗ trợ. Dùng danh sách múi giờ máy chủ để tránh sai lệch Casablanca khi hydrate.
- Bỏ TRUNCATE toàn bảng khỏi settings.spec.ts. Tái hiện lỗi rồi kiểm tra 4/4 ca Chrome dev gồm lưu, timezone, bàn phím và chạm 360 px giảm chuyển động. TypeScript đạt. ESLint còn 3 cảnh báo cũ về img và location.href. Chưa chạy production hoặc thiết bị thật.


### 2026-12-26 — Tài khoản (`efa643c`)

- [Honk](https://github.com/21ar/open-ui/blob/main/guides/references/1373947588/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Honk/shots/1300-honk-delete-account-sheet-stack-interaction/video.mp4)) mở bảng từ dưới khi chọn xoá. [Family](https://github.com/21ar/open-ui/blob/main/guides/references/1024169388/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Family/shots/1238-family-password-strength-interaction/video.mp4)) giữ ô nhập và cập nhật nút theo dữ liệu.
- /settings giữ trang bên dưới, mở dialog giữa màn hình hoặc sát đáy điện thoại, dịch 14 px trong 220 ms với --ease-settle. Giảm chuyển động mở ngay. Huỷ/Esc xoá dữ liệu nhập. 2FA lọc số, nhận mã dán có khoảng trắng, huỷ thiết lập và báo lỗi tại chỗ. Phiên đăng nhập mở rộng bằng details, dùng múi giờ tài khoản.
- Tái hiện lỗi rồi chạy settings.spec.ts với 2 ca Chrome dev, bật/tắt 2FA trên tài khoản thử, nhập sai, Enter/Esc, chạm 360 px giảm chuyển động và giả lập API xoá. 2/2 đạt. Tách email mẫu bằng UUID. TypeScript và ESLint đạt. Chưa thử xoá thật, thiết bị thật hay production.


### 2026-12-26 — Tạo mã QR mới (`49f6885`)

- [Google Maps](https://github.com/21ar/open-ui/blob/main/guides/references/1552942114/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Google%20Maps/shots/1126-google-maps-vehicle-customization-interaction/video.mp4)) mở bảng tuỳ chỉnh trên bản đồ. [Apple Watch](https://github.com/21ar/open-ui/blob/main/guides/references/1043914462/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Apple/shots/0068-apple-watch-face-style-picker/video.mp4)) chuyển dấu chọn và cập nhật mẫu tại chỗ.
- Chuyển bước dịch 12 px theo hướng đi trong 260 ms, giữ preview độc lập. Nền chọn tab trượt 220 ms, điện thoại mở dialog từ thanh dưới trong 240 ms. Dùng --ease-settle và bỏ chuyển động khi người dùng yêu cầu. Đổi loại đặt lại bước được phép, nhảy bước kiểm tra lại nội dung. Đưa nút cookie thu gọn về footer riêng trong luồng này để tránh che Quay lại.
- 4 ca Chrome dev đạt gồm lưu UTM vào DB thử, preview URL, bàn phím, chạm 360 px và giảm chuyển động. Kiểm tra chồng lấn bằng vị trí hai nút để tách khỏi biểu tượng Next.js dev. TypeScript và ESLint đạt. Chưa thử thiết bị thật hay production.


### 2026-12-27 — Chỉnh sửa mã QR (`f0ce25f`)

- [Edits](https://github.com/21ar/open-ui/blob/main/guides/references/1138814873/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Edits/shots/1250-edits-discard-menu-interaction/video.mp4)) mở xác nhận gần nút đóng. [Strava](https://github.com/21ar/open-ui/blob/main/guides/references/1732845544/DESIGN.md) ([video](https://github.com/21ar/open-ui/blob/main/library/by-app/Strava/shots/1843-strava-save-activity-morph-path-animation/video.mp4)) báo thành công rồi trở về chi tiết.
- Dùng chung hộp thoại QR và Menu, mở 220 ms, phản hồi 180 ms theo --ease-settle. Giữ thanh thao tác khi cuộn và xác nhận trước khi bỏ thay đổi. PATCH từng trường để tránh mất giờ hết hạn. Link đích lưu bằng Enter và khôi phục bằng Escape.
- 4 ca Playwright Chrome dev đạt gồm focus, PATCH tên trên DB thử, chạm 360 × 600 giảm chuyển động và Link đích với PUT giả lập. Loại bỏ TRUNCATE khỏi bộ test, dọn dữ liệu theo người dùng thử. TypeScript và ESLint sạch. Chưa thử thiết bị thật hoặc production.

## 2027-01-01 — Nền mã QR (629700d)

Gộp 28 khung và 24 ảnh vào một thẻ, giữ tab nghệ thuật riêng. Cập nhật 8 ngôn ngữ. Bốn test Playwright đạt (QR nghệ thuật chạy lại sau khi biên dịch), TypeScript và ESLint đạt. Kiểm tra bố cục 390 và 1440 px.

---

## Công cụ mã vạch đầy đủ cho trang chủ, dashboard và trang /tao-ma-vach (2027-01-01)

**Commit:** `644c2f0` gồm phần lõi, database, API, dashboard, bản dịch và test.

**Chưa commit:** công cụ mới ở trang chủ và trang `/tao-ma-vach`. Hai phần này dựng trên đợt làm lại giao diện trang chủ chưa commit của user (`home-tool-preview.tsx`, `home-tool-icons.tsx`, `home-content-types.tsx`, `home-tools.module.css`), nên phải đi cùng đợt đó.

### Vấn đề
Trang chủ đã có tab "Mã vạch" nhưng mọi loại dùng chung một ô nhập, lỗi chung chung, thanh đo khả năng quét chỉ là hình trang trí. Dashboard chưa có gì. Khi khảo sát còn lộ ra lỗi thật ở bản cũ:
- **Data Matrix bị bóp méo**: ép `height: 14` cho mọi loại (500 ký tự ra 432×119 thay vì 432×432).
- **Code 128 nhận chữ có dấu** rồi xuất mã sai nội dung, không cảnh báo.
- **Số dưới EAN/UPC/ISBN bị vạch bảo vệ cắt ngang** do ép `textxalign: center`.
- **PNG/PDF nhòe mép vạch** vì phóng theo tỉ lệ lẻ (286 → 1200px).

### Quyết định
- User chốt: lưu thành thư viện theo workspace; miễn phí, **không trừ hạn mức QR**, đủ 6 định dạng; trần kỹ thuật 1.000 mã/workspace; thêm trang `/tao-ma-vach`.
- Quy tắc dữ liệu nằm ở `lib/barcode-data.ts` (thuần, không import bwip-js), form và API dùng chung. Server luôn kiểm tra lại và dựng thử mã (`lib/barcode-request.ts`).
- Thanh đo **giải mã lại đúng ảnh vừa vẽ** bằng `@zxing/library` rồi mới xét tương phản và lề. Tương phản tính cả theo kênh đỏ vì máy quét ở quầy dùng ánh sáng đỏ (vạch đỏ gần như vô hình). Không chọn bản WASM: CSP production không có `wasm-unsafe-eval`.
- `@zxing/library` 0.23.0 **không đọc được UPC-E** (lỗi của thư viện), nên có bộ đọc nhỏ `lib/barcode-upce.ts`.
- "Không quét được" chỉ cảnh báo, vẫn cho tải ("Vẫn tải xuống"), vì bộ giải mã có thể báo sai.
- Nút cỡ ảnh ghi **bề rộng thật** của file, vì ảnh luôn là bội số nguyên của module.
- Logic chung ở `components/barcode/`; trang chủ (`home-barcode-tool.tsx`) và dashboard (`barcodes/barcode-form.tsx`) chỉ là lớp vỏ.

### Thay đổi chính
- DB: bảng `barcodes`, migration `0020_barcodes` **viết tay** (snapshot drizzle dừng ở 0009, `db:generate` sẽ sinh diff sai). CRUD: `packages/qr-core/src/barcode.ts`.
- API: `GET/POST /api/workspaces/[id]/barcodes`, `GET/PATCH/DELETE .../[barcodeId]`. Quyền `qr:read` / `qr:write`.
- Dashboard: mục "Mã vạch" trong `lib/nav.ts`; trang danh sách, tạo (`?from=` để nhân bản), sửa.
- Marketing: `lib/vi-barcode-landing.ts`, `creatorTool: "barcode"`; chỉ có tiếng Việt như các trang `/tao-ma-qr-*`.
- i18n: namespace `Barcode` (157 khóa) và `App.navBarcodes` cho cả 8 ngôn ngữ.
- Dependency: thêm `@zxing/library` 0.23.0 (Apache-2.0).

### Verification
- ✅ `bun run test`: 1.112 pass, 0 fail, 3 skip (Postgres tạm). Lint 0 lỗi, typecheck sạch, `next build` thành công.
- ✅ Test mới: quy tắc dữ liệu, tạo rồi đọc ngược cả 10 loại, bản nháp, API (chéo workspace, 5 vai trò, trần khi nhiều yêu cầu cùng lúc).
- ✅ Playwright trên **bản production** (CSP thật): `barcode-library`, `home-tools`, `marketing-content` đều qua, gồm axe và khổ 390px.
- ✅ Tải PNG thật từ dashboard và đọc ngược đúng dữ liệu; mỗi hàng vạch chỉ có hai mức đen/trắng.
- ⚠️ Chưa quét bằng máy quét cầm tay hoặc bản in thật.
- ⚠️ Bản dịch fr/es/de/ja/ko/ru do agent dịch, chưa có người bản ngữ soát.

### Nợ / chưa làm
- Quét mã online, tạo hàng loạt từ CSV, chuyển mã từ trang chủ vào thư viện sau khi đăng nhập.
- PDF/EPS vẫn là ảnh bitmap nét cao, chưa phải vector. Cần vector thì dùng SVG.
- Nút xóa dùng `confirm()` như các màn khác (đợi `alert-dialog` chung).

---

## Bảng chọn màu và thanh lề của công cụ mã vạch theo mẫu (2027-01-01)

**Commit:** `644c2f0` (phần dashboard; phần trang chủ đi cùng đợt làm lại giao diện trang chủ).

- **Vấn đề:** màu dùng bảng chọn mặc định của trình duyệt; thanh lề mất vạch chia vì `.creator .public-qr-block input` trên trang chủ tô nền đè lên.
- **Thay đổi:** `components/barcode/barcode-color-field.tsx` (Popover của Base UI: vòng tông màu, ô đậm nhạt, mã hex, ống hút màu, màu vừa dùng, 24 màu có sẵn) và thanh lề mới trong `barcode-appearance.tsx`. Dùng chung cho trang chủ, `/tao-ma-vach`, dashboard. Style nằm ở `barcode-color.module.css`; đã bỏ `.colors`, `.marginControl` không còn dùng trong `home-tools.module.css`.
- **Lưu ý:** HSV giữ riêng trong state vì đen/trắng/xám không mang tông màu. Vạch chia là phần tử thật và tính theo tâm nút kéo 32px: đổi bề rộng nút thì sửa cả CSS lẫn `THUMB_WIDTH`. `globals.css` có style chung cho `input[type=range]`, thanh này phải ghi đè viền rãnh và `margin-top`, `transform` của nút. Ống hút màu chỉ hiện trên trình duyệt hỗ trợ `EyeDropper` (Chrome, Edge).
- **Verification:** lint, typecheck sạch; build production; e2e `barcode-library` 3/3 và `home-tools` 10/10 trên bản production, gồm axe, 390px, chế độ tối và bàn phím.

---

## Ghi chú công dụng dưới từng loại mã vạch (2027-01-01)

**Commit:** `644c2f0` (phần dashboard; phần trang chủ đi cùng đợt làm lại giao diện trang chủ).

- Mỗi loại mã có một dòng công dụng ngắn (khóa `Barcode.note.*`, 10 loại × 8 ngôn ngữ) ở lưới chọn loại của trang chủ, `/tao-ma-vach`, bảng "Xem thêm" trên điện thoại và form dashboard. Dòng mô tả dài hơn (`Barcode.use.*`) vẫn nằm ở bước 2.
- Ô tìm trong bảng "Xem thêm" khớp cả công dụng: gõ "sach" ra ISBN.
- Tên nút cho trình đọc màn hình (và test) vẫn chỉ là tên loại mã, công dụng nằm ở `aria-describedby`.
- **Verification:** lint, typecheck sạch; build production; e2e `barcode-library` 3/3, `home-tools` 10/10; form dashboard không tràn chữ ở 8 ngôn ngữ × 2 khổ màn hình.

---

## Gộp `main` vào nhánh mã vạch để mở PR (2027-01-01)

**Nhánh:** `codex/barcode-library` (tách từ `e25ed1d`), không đụng vào thay đổi đang làm dở ở `codex/dashboard-qr-ui-fixes`.

- **Xung đột:** `HANDOVER.md`, `log_quy_trinh.md` và `packages/db/drizzle/meta/_journal.json`. Cả ba đều là hai bên cùng thêm, nên giữ đủ nội dung của cả hai. `_journal.json` xếp 0017, 0018, 0019 của `main` rồi tới `0020_barcodes`.
- **Migration:** chạy được trên database trống (21 bản) và khi nâng cấp từ trạng thái `main` (đang ở 0019).
- **Verification:** typecheck sạch, lint 0 lỗi, `bun run test` 1.178 pass / 0 fail / 3 skip, build production, `bun audit` sạch, 74 ca E2E đạt (mã vạch, phân quyền, công cụ trang chủ, chuyển tab, dashboard, trang công khai).
- **Mẹo chạy E2E song song:** mỗi tiến trình Playwright cần `PWTEST_CACHE_DIR` riêng; dùng chung cache khi cache còn trống từng làm một tiến trình báo nhầm `does not provide an export named 'schema'`.
- **Gộp `main` lần 2 (2027-01-02, sau PR #58 và #59):** chỉ xung đột ở `HANDOVER.md` và `log_quy_trinh.md`, giữ đủ cả hai; mục mã vạch trong HANDOVER đổi thành số 16 để nối tiếp dãy số của `main`. Chạy lại: 1.178 test pass, 0 fail; lint, typecheck, build, `bun audit` đạt; E2E 121/122 ca đạt. Ca còn lại (`qr-wizard.spec.ts:525`, xuất EPS) cần `inkscape`, máy local không có nên để CI kiểm tra.

---

## Sửa 20 lỗi giao diện trang công khai (2027-01-02)

**Nhánh:** `claude/sua-ui-qr-stu`, tách từ `main` (`344fd9d`), làm trong worktree riêng nên không đụng vào thay đổi đang làm dở ở `codex/dashboard-qr-ui-fixes`.

- **Trang chủ:** khung xem trước dưới 1024px đổi từ `position: fixed` sang `sticky` trong `.public-qr-editor`, nên luôn nằm trong công cụ và mặc định thu thành thanh một hàng (hình QR nhỏ, nút chính, nút mở to). Hình QR nhỏ được co bằng `transform: scale`, không giảm bề rộng: link dài cần đủ bề rộng mới vẽ được từng ô. Lỗi nhập liệu của Liên kết thông minh trước đây bị ẩn trên điện thoại, giờ đã hiện. Chữ tab dùng màu chữ chính. Nút chính dùng màu xanh của site qua `--action` vì `.creator` đổi `--primary` sang tím cho control bên trong. Điện thoại hiện 6/21 thẻ loại mã rồi mới "Xem tất cả" (HTML vẫn đủ 21 thẻ); 10 thẻ nền tảng có mô tả riêng.
- **Header, chân trang:** thêm Bảng giá, "Tài khoản của tôi" đổi thành "Đăng nhập". Bỏ icon mạng xã hội trỏ nhầm sang bài hướng dẫn; có link thật thì điền vào `SOCIAL_PROFILES`. Viền focus của nút ngôn ngữ và sáng/tối bị `box-shadow: none` của header xoá, đã thêm outline.
- **Cookie:** đã chọn xong (đồng ý hay từ chối) thì chỉ còn dòng chữ "Tùy chọn phân tích" ở chân trang, không còn nút nổi.
- **Trang nội dung:** bảng tối đa 3 cột vừa màn 375px, bảng rộng hơn có dòng nhắc vuốt ngang. Hỏi đáp dùng chung `FaqList` có mũi tên. Nút ba gói thẳng hàng. Viết lại các câu có "slug", "file ID", "quota", "nguồn cấu hình". Ngày cập nhật ghi theo ngôn ngữ.
- **Đăng nhập, đăng ký:** chung `AuthVisual` bên phải, bỏ prop `login`. Layout auth chiếm đúng một màn kể cả khi có dòng tùy chọn phân tích.
- **Nhãn loại nội dung:** chữ tăng lên 12px làm nhãn chồng nhau ở bề rộng 1024–1090px, nên từ 1024 đến 1119px nhãn được xuống hai dòng; có test đo khoảng cách ở 7 bề rộng.
- **Khác:** `.dark` có `color-scheme: dark`; 404 ưu tiên "Trang chủ"; `QR-Stu`/`QR-STU` trong giao diện và email đổi thành QR STUDIO. Giữ `QR-Stu` ở trang giới thiệu (giải thích tên gọi), `alternateName` và tài liệu cho agent.
- **Verification:** typecheck, lint 0 lỗi, build production, `bun run test` 1.178 pass / 0 fail / 3 skip (Postgres và Redis tạm trong Docker). E2E trên bản production: các suite trang công khai đạt hết, thêm `e2e/public-layout.spec.ts` 8 ca; phần dashboard đạt trừ `qr-wizard.spec.ts:525` (xuất EPS cần `inkscape`, để CI kiểm tra). Đo lại ở 375px: 57 trang tiếng Việt không tràn ngang, không còn vùng bấm dưới 24px ở 8 trang đã soi; trang chủ từ 28.040px còn 20.520px.
- **CI lần đầu (PR #61):** 229 ca E2E đạt, 1 ca lỗi ở `qr-list.spec.ts:88`. Bảng danh sách trượt vào 5px trong 180ms khi mở trang, test đo vị trí lúc bảng còn đang trượt. Test giờ chờ hiệu ứng xong mới đo, vẫn giữ mức lệch cho phép 0,5px; đã dựng lại lỗi bằng cách kéo dài hiệu ứng lên 3 giây.

---

## Logo gợi ý ở bước thiết kế mã QR (2027-01-02)

**Commit:** `588a574` trên nhánh `codex/qr-logo-presets`, tách từ `main` (`344fd9d`).

- **Yêu cầu:** thêm logo mẫu vào thẻ Logo, QR STUDIO đứng đầu, sau đó là các mạng xã hội.
- **Thay đổi:** dashboard đã có lưới logo nhưng ẩn ở trang chủ vì phải tải file vào workspace. Giờ dùng chung một lưới cho cả hai nơi, đặt trên ô tải lên. Khách ở trang chủ: logo nằm trong bản nháp trên máy (`prepareQrImage`), đăng nhập xong mới tải lên như logo riêng. Danh sách ở `lib/logo-presets.ts`, xếp theo độ phổ biến ở Việt Nam thay vì theo bảng chữ cái. Nhãn `App.qrSuggestedLogos` có đủ 8 ngôn ngữ.
- **Lưu ý:** tên logo hiện hay ẩn theo bề rộng của thẻ (`@container`), không theo màn hình: ở 1024px cột thiết kế trong dashboard chỉ còn khoảng 250px. Nền tối lót trắng dưới logo vì TikTok màu đen bị chìm.
- **Verification:** 566 test web pass, lint và typecheck sạch, build production. E2E trang chủ và wizard đạt. Cả 15 logo đọc ngược lại đúng nội dung ở 600px và 180px. Không tràn chữ ở 7 khổ từ 320 đến 1440px.
- **Chưa chạy được ở local:** ca xuất EPS (`qr-wizard.spec.ts`) cần `inkscape`, để CI kiểm tra.
- **Zalo thay WeChat (`8280caf`):** user gửi file SVG và chốt đặt ngay sau QR STUDIO. Giữ `wechat.svg` vì liên kết trong Trang Bio vẫn dùng. Mã QR có logo Zalo đọc ngược đúng ở 600px và 180px.
- **Gộp `main` sau PR #61:** chỉ xung đột ở hai file ghi chú, giữ đủ cả hai.
