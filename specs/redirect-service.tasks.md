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
**Verify:** Miniflare test (KV thật giả lập + mock fetch origin, đếm call).
**Dependencies:** None (interface origin từ Task 5)
**Files:** `apps/redirect/src/cache.ts`, `tests/cache.test.ts`
**Scope:** M

### Task 4: origin warm API (apps/web)
**Description:** `GET /api/internal/qr/[slug]` trả `{qrId,destination,status,fallback}` (join qr_codes + current qr_destinations). Bảo vệ internal secret header.
**Acceptance:**
- [ ] Slug tồn tại → JSON đúng; không có → 404.
- [ ] Thiếu/sai secret → 401.
**Verify:** integration test route → DB (real Postgres).
**Dependencies:** None
**Files:** `apps/web/app/api/internal/qr/[slug]/route.ts`, test
**Scope:** S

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
**Verify:** Miniflare integration (KV seed + mock queue). **web-performance-auditor đo p95 <500ms**.
**Dependencies:** Task 1, 2, 3
**Files:** `apps/redirect/src/index.ts`, `tests/handler.test.ts`
**Scope:** M

### Task 6: scan queue consumer
**Description:** `scan-consumer.ts`: queue batch → insert `qr_scan_events` (qrId, visitor_hash, is_bot, country, device/os/browser). Bot không tính quota (chỉ lưu cờ).
**Acceptance:**
- [ ] Event → 1 row qr_scan_events đúng field.
- [ ] is_bot=true: lưu nhưng usage_counters.scan KHÔNG tăng.
**Verify:** e2e real Postgres (gửi event giả → query bảng).
**Dependencies:** Task 5
**Files:** `apps/redirect/src/scan-consumer.ts`, `tests/consumer.integration.test.ts`
**Scope:** M

> **CP3 (sau 5):** Miniflare hot path pass + 0-DB-call assert → web-performance-auditor p95.
> **CP4 (sau 6):** scan tới Postgres + bot không tính quota.

---

## Phase D: Write-side + UX

### Task 7: cache invalidation hook
**Description:** Khi dynamic QR đổi destination (apps/web edit) → ghi đè KV (`putQr`) + `invalidate` cũ. Lần quét sau trỏ link mới.
**Acceptance:**
- [ ] Edit destination → KV cập nhật → lookup trả link mới.
**Verify:** integration: edit → getCachedQr trả mới.
**Dependencies:** Task 3
**Files:** `apps/web/app/.../qr edit handler`, test
**Scope:** S

### Task 8: trang brand "QR hết hạn"
**Description:** Response HTML brand cho paused/expired (thay 410 plain).
**Acceptance:**
- [ ] QR expired không có fallback → trang brand (status 410, có nội dung).
**Verify:** Miniflare test response body.
**Dependencies:** Task 5
**Files:** `apps/redirect/src/status-page.ts` (hoặc asset), test
**Scope:** S

> **CP5 (sau 7):** edit → link mới end-to-end → `/ship` trước deploy CF Worker.

---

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
