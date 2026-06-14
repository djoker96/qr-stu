# Plan kỹ thuật: QR Management Core (8D)

> Phase 2. Input: `qr-core.spec.md` (7/7 chốt). Persona: backend + security-auditor (tenant isolation/IDOR, password QR, quota bypass).

## Components & dependencies
```
[C1] schema mở rộng qr_codes (+9 cột)
        │
        ├──────────────┬───────────────┬───────────────┐
        ▼              ▼               ▼               ▼
[C2] content       [C3] slug       [C5] password   [C6] cache-sync
  (encode+zod)      (gen+unique)     (sha256+salt)    (CacheSync + payload)
        │              │               │               │
        └──────┬───────┴───────┬───────┴───────────────┘
               ▼               ▼
        [C4] qr core (create static/dynamic + quota, get, list, update, duplicate)
               │
        ┌──────┴───────┐
        ▼              ▼
[C7] destination     [C8] bulk actions
  + setStatus (KV)     (delete/tag/pause/archive)
        │              │
        └──────┬───────┘
               ▼
        [C9] route handlers + UI (apps/web, qua requireMembership)
```

## Build order (TDD)

### Foundation (tuần tự)
- **C1 schema:** mở rộng `qr_codes`: `description`, `contentType` (text), `content` (jsonb), `tags` (jsonb string[]), `expiresAt`, `scanLimit` (int), `passwordHash` (text), `passwordSalt` (text), `fallbackUrl`, `archivedAt`. Migrate. (`qr_destinations` giữ nguyên.)

### Pure/core (song song sau C1)
- **C2 content** (PURE): `encodeContent(contentType, fields)` → string cho 7 loại (url/text/phone/sms/email/wifi/vcard); validate zod; reject loại ngoài MVP.
- **C3 slug** (PURE + DB check): `generateSlug()` base62 7 ký tự; `ensureUniqueSlug(db)` retry khi trùng.
- **C5 password** (PURE): `hashQrPassword(raw)` → {hash sha256(salt+raw), salt}; `verifyQrPassword(raw, hash, salt)`.
- **C6 cache-sync:** chuyển `CacheSync` + payload (`apps/web/lib/qr-destination.ts`) thành nguồn chung; **mở rộng payload**: thêm `expiresAt`, `scanLimit`, `passwordHash`/`passwordSalt`, `fallback`, `status`. Khớp `apps/redirect/src/cache.ts` contract.

### Core (sau pure)
- **C4 qr core:** `createStatic` (encode content, render-ready, không slug), `createDynamic` (**quota gate** `canCreateDynamicQr` + `usage_counters`; slug unique; insert qr + `qr_destinations` current; KV put — trong txn), `getQr` (scope ws), `listQr` (search/filter type|status|tag|date, sort, paginate), `updateQr` (name/desc/design/tags/expire/scanLimit/fallback), `duplicateQr` (clone → draft, slug mới nếu dynamic).

### Flows
- **C7 destination + status:** reuse `updateQrDestination` (giữ history + KV put); `setStatus(pause/resume/expire/archive)` → cập nhật `qr_codes.status`/`archivedAt` + đẩy KV (redirect 410/fallback theo status).
- **C8 bulk:** `bulkDelete` (archive cho dynamic active, hard-delete draft/static), `bulkTag`, `bulkPause`, `bulkArchive` — tất cả scope `workspace_id`, đẩy KV cho mỗi dynamic ảnh hưởng.

### Guard + app
- **C9 routes + UI:** route handlers `/api/workspaces/[id]/qr/*` (mỗi route qua `requireMembership(userId, wsId, 'qr:read'|'qr:write')`, map error→401/403/400); trang list + create + detail/edit. Build pass.

## Risks & mitigation
| Risk | Mitigation |
|---|---|
| IDOR / cross-tenant đọc-ghi QR | Mọi query kèm `workspace_id`; route qua `requireMembership`; integration test deny chéo. |
| Quota bypass (tạo dynamic vượt limit qua race) | quota check + insert + usage tăng trong **transaction**; đọc usage_counters period hiện tại. |
| Dynamic QR active nhưng KV chưa sync → link chết | create/update/status đẩy KV **trong cùng flow**; nếu KV fail → rollback/đánh dấu (status draft tới khi sync). |
| Slug collision | unique index (đã có) + retry generate; giới hạn N lần → lỗi rõ. |
| Password QR plaintext / brute | hash sha256 + salt per-QR; redirect rate-limit thử password (8F concern). |
| Xóa dynamic QR đã in làm chết link | bulkDelete/delete: dynamic→archive, chỉ draft/static hard-delete (spec #5). |
| Scan-count list tốn query | dùng index `scan_qr_time_idx`; paginate; cân nhắc cột cache sau. |
| KV payload lệch contract redirect | test contract khớp `CachedQr` (`apps/redirect/src/cache.ts`); mở rộng có default. |

## Verification checkpoints
- **CP1 (C1):** migrate sạch; cột mới + default.
- **CP2 (C2,C3,C5,C6):** encode mỗi loại; slug unique/format; password hash/verify; cache payload khớp contract — unit + integration.
- **CP3 (C4,C7):** create static/dynamic (quota chặn); update destination giữ history + KV; setStatus đẩy KV; list filter/sort/paginate — integration real Postgres.
- **CP4 (C8,C9):** bulk scope-workspace; **cross-tenant isolation + IDOR deny** → **security-auditor audit** (tenant isolation, password QR, quota bypass).
- **CP5:** route 401/403 + web build + KV contract e2e → `/ship`.

## Parallel vs sequential
- Critical path: C1 → C4 → C7 → C9.
- Song song: (C2,C3,C5,C6) sau C1; (C7,C8) sau C4.

## Next: Phase 3 (Tasks)
Break ≤5 file/task. `/tasks`.
