# Implementation Tasks: Redirect Service

> Phase 3. Input: `redirect-service.{spec,plan}.md` + ADR 0002.
> Test: Vitest + `@cloudflare/vitest-pool-workers` (Miniflare). 1 e2e real Postgres. TDD.

## Architecture decisions (nhắc lại)
- Hot path KV-only, KHÔNG chạm DB. Scan fire-and-forget qua Queue.
- Bot → vẫn redirect, flag is_bot, không tính quota.
- visitor_hash = hash(IP+UA+daily salt UTC); KHÔNG lưu IP thô.
- QR không-active → fallback URL / trang brand, không link chính.
- Cache invalidate = ghi đè KV ngay khi edit destination.

---

## Phase A: Pure (song song)

### Task 1: visitor hash
**Description:** `visitorHash(ip, ua, salt)` deterministic (SHA-256 hex), `getDailySalt(env, ymd)` đọc/sinh KV `salt:YYYYMMDD`.
**Acceptance:**
- [ ] Cùng input → cùng hash; khác salt → khác hash.
- [ ] Không trả/ghi IP thô.
**Verify:** `bun test` unit (salt cố định).
**Dependencies:** None
**Files:** `apps/redirect/src/visitor.ts`, `tests/visitor.test.ts`
**Scope:** S

### Task 2: bot filter
**Description:** `isBot(req)` — HEAD, `Sec-Purpose: prefetch`, known bot UA, (option) datacenter IP.
**Acceptance:**
- [ ] HEAD/prefetch/bot-UA → true; trình duyệt thật → false.
**Verify:** unit fixtures.
**Dependencies:** None
**Files:** `apps/redirect/src/bot.ts`, `tests/bot.test.ts`
**Scope:** S

> **CP1 (sau 1-2):** ✅ hash deterministic + bot fixtures pass — **10/10 test, typecheck sạch** (2026-06-14).

---

## Phase B: Cache + origin

### Task 3: KV cache module
**Description:** `getCachedQr(env, slug)` (hit→parse; miss→warm origin→put), `putQr`, `invalidate`. Type `CachedQr {qrId,destination,status,fallback}`.
**Acceptance:**
- [ ] Hit trả từ KV không gọi origin.
- [ ] Miss gọi origin 1 lần rồi put; lần sau hit.
- [ ] `invalidate(slug)` xóa/ghi đè.
**Verify:** ✅ test FakeKV + mock fetch origin (đếm call) — hit 0-call, miss warm-once, invalidate re-warm, salt ổn định/ngày. **5/5 pass**.
**Dependencies:** None (interface origin từ Task 5)
**Files:** `apps/redirect/src/cache.ts`, `tests/cache.test.ts`
**Scope:** M — ✅ **done**
> Ghi chú: test bằng FakeKV (CF KV không chạy local không Miniflare); logic hit/miss/warm/invalidate/salt verify đủ. Integration KV thật = deploy concern.

### Task 4: origin warm API (apps/web)
**Description:** `GET /api/internal/qr/[slug]` trả `{qrId,destination,status,fallback}` (join qr_codes + current qr_destinations). Bảo vệ internal secret header.
**Acceptance:**
- [ ] Slug tồn tại → JSON đúng; không có → 404.
- [ ] Thiếu/sai secret → 401.
**Verify:** ✅ integration test real Postgres — secret OK→200 (destination/status/fallback), thiếu/sai secret→401, slug không có→404. **3/3 pass**. Web build pass.
**Dependencies:** None
**Files:** `apps/web/app/api/internal/qr/[slug]/route.ts`, `apps/web/tests/internal-qr.integration.test.ts`
**Scope:** S — ✅ **done**

---

## Phase C: Hot path + pipeline

### Task 5: fetch handler (hot path)
**Description:** `index.ts`: parse slug → `getCachedQr` → nếu !active: fallback/brand → bot check → 302 → `ctx.waitUntil(SCAN_QUEUE.send(event))`.
**Acceptance:**
- [ ] active → 302 destination; not found → 404.
- [ ] paused/expired → fallback URL nếu có, else trang brand 410.
- [ ] bot → vẫn 302 nhưng event.is_bot=true.
- [ ] **cache hit → 0 DB/origin call** (assert).
- [ ] scan enqueue không chặn response.
**Verify:** ✅ test fake env (KV/queue/ctx/fetcher) — hit→302+**0 origin call**, miss→warm 302, 404, paused→fallback, expired→brand 410, bot HEAD→302+is_bot. **6/6 pass**. Scan hash+enqueue trong `waitUntil` (redirect không chờ). p95 thật = đo khi deploy CF (web-performance-auditor, CP3).
**Dependencies:** Task 1, 2, 3
**Files:** `apps/redirect/src/index.ts`, `src/status-page.ts` (Task 8 placeholder), `tests/handler.test.ts`
**Scope:** M — ✅ **done**

### Task 6: scan queue consumer
**Description:** `scan-consumer.ts`: queue batch → insert `qr_scan_events` (qrId, visitor_hash, is_bot, country, device/os/browser). Bot không tính quota (chỉ lưu cờ).
**Acceptance:**
- [ ] Event → 1 row qr_scan_events đúng field.
- [ ] is_bot=true: lưu nhưng usage_counters.scan KHÔNG tăng.
**Verify:** ✅ e2e real Postgres — non-bot→lưu event+quota+1 (parse UA device/os), bot→lưu nhưng quota giữ nguyên, vượt quota free(1000)→capped, QR không tồn tại→bỏ qua. **4/4 pass**.
**Dependencies:** Task 5
**Files:** `apps/redirect/src/scan-consumer.ts`, `tests/consumer.integration.test.ts`
**Scope:** M — ✅ **done** (dùng `@qr/billing-core` shouldCountScan/getLimits)

> **CP3 (sau 5):** Miniflare hot path pass + 0-DB-call assert → web-performance-auditor p95.
> **CP4 (sau 6):** scan tới Postgres + bot không tính quota.

---

## Phase D: Write-side + UX

### Task 7: cache invalidation hook
**Description:** Khi dynamic QR đổi destination (apps/web edit) → ghi đè KV (`putQr`) + `invalidate` cũ. Lần quét sau trỏ link mới.
**Acceptance:**
- [ ] Edit destination → KV cập nhật → lookup trả link mới.
**Verify:** ✅ integration real Postgres — đổi destination → current mới (history giữ, 1 current) + `cache.put(slug, {destination mới})`; QR không có → QrNotFoundError. **2/2 pass**.
**Dependencies:** Task 3
**Files:** `apps/web/lib/qr-destination.ts`, `apps/web/tests/qr-destination.integration.test.ts`
**Scope:** S — ✅ **done** (CacheSync interface; route edit thuộc 8D, impl CF KV REST sau)

### Task 8: trang brand "QR hết hạn"
**Description:** Response HTML brand cho paused/expired (thay 410 plain).
**Acceptance:**
- [ ] QR expired không có fallback → trang brand (status 410, có nội dung).
**Verify:** ✅ test response body — expired/paused/archived/draft copy riêng, 410 HTML, có brand "QR-stu.com". **3/3 pass**.
**Dependencies:** Task 5
**Files:** `apps/redirect/src/status-page.ts`, `tests/status-page.test.ts`
**Scope:** S — ✅ **done**

> **CP5 (sau 7):** edit → link mới end-to-end → `/ship` trước deploy CF Worker.

---

## Trạng thái build (2026-06-14)
**Task 1-8 ✅ TẤT CẢ DONE.** Test: redirect 28/28 (visitor/bot/cache/handler/consumer/status-page) + web 5/5 (origin API + qr-destination), typecheck sạch, web build pass.
Còn lại = deploy concern: CF KV/Queue thật, CacheSync impl gọi CF KV REST, web-performance-auditor đo p95 thật (CP3), `/ship` (CP5). Advanced rules (geo/device/A·B) = Phase 3.

## Tổng kết thứ tự
```
[1∥2] → CP1 → [3, 4] → 5 → CP3 → 6 → CP4 → [7, 8] → CP5
```
- 8 task, S/M, ≤5 file/task.
- Critical path: 3 → 5 → 6.
- Song song: (1,2); (7,8).
- Không cần gateway creds → build được ngay.

## Deps cài thêm
- `@cloudflare/vitest-pool-workers`, `vitest` (test Miniflare).
- KV namespace + Queue thật khi deploy (`wrangler.toml` REPLACE_WITH_KV_ID).

## Next: Phase 4 (Implement)
`/build` theo thứ tự, TDD. CP3 web-performance-auditor; CP5 `/ship`.
