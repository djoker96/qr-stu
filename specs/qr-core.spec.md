# Spec: QR Management Core (8D)

> PRD §8D. Giá trị cốt lõi sản phẩm (Dynamic QR đổi link sau khi in). Phụ thuộc: Auth 8A (✅), Workspace/RBAC 8B (✅ — `requireMembership`/`qr:read`/`qr:write`), Billing quota (✅ `canCreateDynamicQr`), Redirect edge (✅ — `CacheSync`/`updateQrDestination`), `@qr/qr` render (✅). Persona: backend + security-auditor (tenant isolation, password).

## Objective
CRUD QR theo workspace: tạo Static (nội dung cố định) + Dynamic (đổi destination, qua short link redirect), list/search/filter, edit, duplicate, bulk actions. Mọi thao tác scope `workspace_id` + qua RBAC. Dynamic QR đồng bộ KV edge để redirect <500ms (8F).

**Success criteria (testable):**
1. Tạo **Static QR** (url/text/phone/sms/email/wifi/vcard...) → encode nội dung trực tiếp; render PNG/SVG (`@qr/qr`); KHÔNG sửa destination.
2. Tạo **Dynamic QR** → sinh `slug` ngắn duy nhất + bản ghi `qr_destinations` current + đẩy KV cache; tạo bị chặn nếu **vượt `dynamicQrLimit`** của plan (qua `canCreateDynamicQr` + `usage_counters`).
3. Đổi destination Dynamic (reuse `updateQrDestination`) → giữ history (`isCurrent`), ghi đè KV ngay; quét sau trỏ link mới.
4. Vòng đời status: draft→active→paused→expired→archived; **pause/resume/expire/archive** cập nhật `qr_codes.status` + đẩy KV (redirect 410/fallback theo status).
5. Dynamic features: **expire theo ngày** (`expiresAt`), **scan limit** (`scanLimit`), **password protection** (hash), **fallback URL** — redirect edge thực thi (đọc từ KV payload mở rộng).
6. **List** theo workspace: search theo tên, filter (type/status/tag/date range), sort (createdAt/name/expiresAt/scanCount), phân trang.
7. **Edit**: tên, mô tả, design, tags, expire, rule (destination/status qua hàm riêng).
8. **Duplicate**: clone cấu hình (type/design/tags) → QR mới draft, slug mới (nếu dynamic).
9. **Bulk actions**: delete / tag / pause / archive nhiều QR — chỉ trong workspace, qua `qr:write`.
10. **Isolation**: không đọc/sửa QR của workspace khác (mọi query kèm `workspace_id` + `requireMembership`).

## Tech Stack
- `packages/qr-core` (logic + DB) + route handlers `apps/web/app/api/workspaces/[id]/qr/*`. Render dùng `@qr/qr`. Cache edge dùng `CacheSync` (chuyển `apps/web/lib/qr-destination.ts` logic vào package, hoặc gọi lại).
- Slug: random base62 ~7 ký tự, unique (retry on conflict). Password hash = sha256 (redirect edge so khớp; KHÔNG argon2 vì edge cần nhanh + stateless) — **ask: sha256 đủ chưa**.
- Quota: `@qr/billing-core` (`canCreateDynamicQr`, `Usage`/`PlanLimits`) + `usage_counters`.

## Commands
```
Test:      bun test packages/qr-core
Typecheck: bun run typecheck
Migrate:   bun run db:migrate
```

## Project Structure
```
packages/qr-core/src/
  content.ts   → encodeContent(type, fields) → string (url/text/wifi/vcard/...); validate (zod)
  slug.ts      → generateSlug + ensureUnique
  qr.ts        → createStatic/createDynamic (quota), get, list (search/filter/sort/paginate),
                 update (name/desc/design/tags/expire), duplicate, archive, setStatus
  destination.ts → updateDestination (reuse) + setStatus đẩy KV (CacheSync)
  bulk.ts      → bulkDelete/bulkTag/bulkPause/bulkArchive (scope workspace)
packages/db/ (mở rộng qr_codes):
  + description, contentType, content jsonb, tags jsonb(string[]), expiresAt, scanLimit,
    passwordHash, fallbackUrl, archivedAt
  (qr_codes, qr_destinations ĐÃ có; qrType enum static/dynamic; qrStatus enum đủ 5)
apps/web/app/api/workspaces/[id]/qr/
  route.ts (POST tạo, GET list), [qrId]/route.ts (GET/PATCH/DELETE),
  [qrId]/destination/route.ts (PUT), [qrId]/status/route.ts (PUT),
  [qrId]/duplicate/route.ts (POST), bulk/route.ts (POST)
apps/web/app/(app)/workspaces/[id]/qr/  → list + create + detail/edit UI
docs/adr/0006-qr-core.md
```

## Code Style
```typescript
// Tạo Dynamic QR: quota gate → slug → insert qr + destination → KV put. Tất cả trong txn.
export async function createDynamicQr(db, cache, input, deps): Promise<QrCode> {
  const usage = await getUsage(db, input.workspaceId);
  if (!canCreateDynamicQr(usage, limits)) throw new QuotaExceededError();
  // ... slug unique, insert, qr_destinations current, cache.put
}
```
- Mọi mutation scope `workspace_id`; route qua `requireMembership(userId, wsId, 'qr:write'|'qr:read')`.
- Validate input zod (url hợp lệ, wifi/vcard field). Tiền/limit integer.
- Password QR: lưu **hash**, không plaintext.

## Testing Strategy
- **Unit:** encodeContent mỗi loại (url/wifi/vcard/sms...), slug uniqueness/format, quota gate math.
- **Integration (real Postgres):** create static+dynamic (quota chặn khi đầy), update destination giữ history + cache.put gọi, setStatus đẩy KV, list filter/sort/paginate, duplicate, bulk, **cross-workspace deny**.
- **Edge contract:** KV payload (destination/status/expiresAt/scanLimit/passwordHash/fallback) khớp `apps/redirect/src/cache.ts` (`CachedQr`).
- Prove-It cho bug. Cache = fake trong test (như `updateQrDestination` hiện tại).

## Boundaries
- **Always:** scope `workspace_id` + RBAC trước mọi thao tác; quota gate khi tạo dynamic; đẩy KV khi đổi destination/status; giữ history destination; hash password QR; validate nội dung.
- **Ask first:** thêm content type mới; đổi scheme slug; password hash sha256↔argon2; thêm bảng folder/campaign (module riêng).
- **Never:** sửa/đọc QR workspace khác; lưu password plaintext; để Dynamic QR active mà KV chưa sync; hard-delete mất history khi còn ràng buộc analytics (cân nhắc soft).

## Success Criteria (Definition of Done)
- [ ] 10 success criteria pass test (unit + integration real Postgres).
- [ ] Quota gate test (tạo dynamic vượt limit bị chặn).
- [ ] Update destination giữ history + cache.put test.
- [ ] setStatus (pause/expire/archive) đẩy KV test.
- [ ] List filter/sort/paginate + cross-workspace isolation test.
- [ ] Bulk actions scope-workspace test.
- [ ] KV payload khớp contract redirect edge.
- [ ] ADR 0006 ghi quyết định.
- [ ] security-auditor audit (tenant isolation/IDOR, password QR, quota bypass).

## Open Questions — đề xuất CHỐT default (2026-06-14)
1. **Content type MVP:** url, text, phone, sms, email, wifi, vcard (7 loại). App download/file/event/social/form/mini-landing = sau. → default 7 loại.
2. ✅ **Password QR hash = sha256** (edge so khớp nhanh, stateless; không phải credential đăng nhập). Salt per-QR. → CHỐT sha256.
3. **Slug** base62 7 ký tự, retry khi trùng. → YES.
4. **Folder & Campaign**: tách module riêng (8 sau); 8D chỉ làm **tags** (jsonb string[]). Filter folder/campaign nối sau. → defer.
5. ✅ **Delete QR**: dynamic đã active → **archive** (status=archived, redirect 410), KHÔNG hard-delete; draft/static → hard-delete OK. → CHỐT archive-dynamic / hard-delete-draft-static.
6. **Static QR đổi loại sau khi tạo?** Không (đúng PRD 8D.2). → NO.
7. **Scan count trên list:** đọc từ `usage`/aggregate `qr_scan_events` (có thể tốn) — MVP đọc count đơn giản hoặc cột cache. → đọc aggregate có index `scan_qr_time_idx`, phân trang giới hạn.

**Trạng thái spec:** 7/7 chốt (#2 sha256, #5 archive-dynamic — user xác nhận 2026-06-14) → sẵn sàng Phase 2 (PLAN).
