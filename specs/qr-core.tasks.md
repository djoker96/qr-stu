# Implementation Tasks: QR Management Core (8D)

> Phase 3. Input: `qr-core.{spec,plan}.md`. TDD. Test: `bun test packages/qr-core` (+ integration real Postgres). Persona: backend + security-auditor.

## Architecture decisions
- Scope `workspace_id` + RBAC (`requireMembership` qr:read/write) mọi thao tác.
- Dynamic QR: quota gate (`canCreateDynamicQr`) + slug unique + KV sync — trong transaction.
- Password QR = sha256 + salt per-QR. Delete: dynamic→archive, draft/static→hard-delete.
- Cache payload chung, khớp contract `apps/redirect/src/cache.ts`.

---

## Phase A: Foundation

### Task 1: schema mở rộng qr_codes + migrate
**Acceptance:** thêm cột `description`, `contentType` (text), `content` jsonb, `tags` jsonb string[] default [], `expiresAt`, `scanLimit` int, `passwordHash`, `passwordSalt`, `fallbackUrl`, `archivedAt`.
**Verify:** `db:migrate` sạch; default đúng.
**Deps:** None | **Files:** `packages/db/src/schema.ts`, migration | **Scope:** S

> **CP1:** migrate sạch.

---

## Phase B: Pure/core (song song sau Task 1)

### Task 2: content encode + validate
**Acceptance:** `encodeContent(contentType, fields)` → string cho url/text/phone/sms/email/wifi/vcard; zod validate (url hợp lệ, wifi ssid, vcard name); loại ngoài MVP → `UnsupportedContentTypeError`.
**Verify:** unit mỗi loại (encode đúng format + reject sai). | **Deps:** None | **Files:** `packages/qr-core/src/content.ts`, test | **Scope:** M

### Task 3: slug
**Acceptance:** `generateSlug()` base62 7 ký tự; `ensureUniqueSlug(db)` retry khi trùng (giới hạn N → `SlugCollisionError`).
**Verify:** unit format + uniqueness (mock/seed dup). | **Deps:** 1 | **Files:** `packages/qr-core/src/slug.ts`, test | **Scope:** S

### Task 4: password QR (sha256 + salt)
**Acceptance:** `hashQrPassword(raw)` → {hash, salt}; `verifyQrPassword(raw, hash, salt)` true/false; salt random per-QR; không lưu plaintext.
**Verify:** unit round-trip + sai → false. | **Deps:** None | **Files:** `packages/qr-core/src/password.ts`, test | **Scope:** S

### Task 5: cache-sync (payload chung + mở rộng)
**Acceptance:** `CacheSync` interface + `CachedQrPayload` mở rộng (qrId, destination, status, fallback, expiresAt, scanLimit, passwordHash, passwordSalt); `buildCachePayload(qr, destination)`; contract khớp `apps/redirect/src/cache.ts` (`CachedQr`).
**Verify:** unit build payload + contract test (field khớp). | **Deps:** 1 | **Files:** `packages/qr-core/src/cache.ts`, test | **Scope:** S

> **CP2:** encode/slug/password/payload — unit + contract.

---

## Phase C: Core + flows

### Task 6: qr core — create/get/list/update/duplicate
**Acceptance:** `createStatic` (encode content, insert qr status=draft, no slug); `createDynamic` (**quota gate** canCreateDynamicQr + usage_counters; slug unique; insert qr + qr_destinations current; KV put — **transaction**; vượt → `QuotaExceededError`); `getQr(wsId,id)` scope; `listQr(wsId, {search,type,status,tag,dateFrom,dateTo,sort,page})` paginate; `updateQr` (name/desc/design/tags/expiresAt/scanLimit/fallbackUrl/password); `duplicateQr` → draft + slug mới nếu dynamic.
**Verify:** integration real Postgres (quota chặn; list filter/sort/paginate; scope). | **Deps:** 2,3,4,5 | **Files:** `packages/qr-core/src/qr.ts`, test | **Scope:** M

### Task 7: destination + setStatus (KV sync)
**Acceptance:** `updateDestination(db, cache, wsId, qrId, url)` (scope ws; giữ history isCurrent; KV put); `setStatus(db, cache, wsId, qrId, status)` (draft→active→paused/expired/archived; cập nhật status + archivedAt; đẩy KV; archived/paused → redirect 410/fallback).
**Verify:** integration (history + cache.put gọi; status đẩy KV). | **Deps:** 6 | **Files:** `packages/qr-core/src/destination.ts`, test | **Scope:** M

> **CP3:** create static/dynamic (quota), destination history + KV, setStatus KV, list — integration.

### Task 8: bulk actions
**Acceptance:** `bulkDelete` (dynamic active→archive + KV; draft/static→hard-delete), `bulkTag`, `bulkPause`, `bulkArchive` — nhận mảng qrId, **scope workspace_id** (bỏ qua id không thuộc ws), đẩy KV cho dynamic ảnh hưởng. Trả summary (affected/skipped).
**Verify:** integration (scope deny id ngoài ws; archive vs delete đúng). | **Deps:** 6,7 | **Files:** `packages/qr-core/src/bulk.ts`, test | **Scope:** M

---

## Phase D: Guard + app

### Task 9: route handlers + UI
**Acceptance:** routes `/api/workspaces/[id]/qr` (POST/GET), `/[qrId]` (GET/PATCH/DELETE), `/[qrId]/destination` (PUT), `/[qrId]/status` (PUT), `/[qrId]/duplicate` (POST), `/qr/bulk` (POST) — mỗi route qua auth-guard + `requireMembership` (read cho GET, write cho mutation), map error→401/403/400. Trang list + create + detail/edit build pass.
**Verify:** web build + guard integration (cross-tenant deny). | **Deps:** 7,8 | **Files:** `apps/web/app/api/workspaces/[id]/qr/**`, `apps/web/app/(app)/workspaces/[id]/qr/*`, test | **Scope:** M

> **CP4 (sau 8-9):** cross-tenant isolation + IDOR + quota bypass + password → **security-auditor audit**.
> **CP5 (sau 9):** route 401/403 + web build + KV contract e2e → `/ship`.

---

## Tổng kết thứ tự
```
1 → CP1 → [2∥3∥4∥5] → CP2 → 6 → 7 → CP3 → 8 → 9 → CP4 → CP5
```
- 9 task, S/M, ≤5 file/task.
- Critical path: 1 → 6 → 7 → 9.
- Không cần creds (KV cache = fake trong test; KV thật = deploy concern 8F).

## Next: Phase 4 (Implement)
`/build` theo thứ tự, TDD. security-auditor tại CP4. `/ship` CP5.
