# Spec: Campaigns (8H)

> PRD §8H. Giúp marketer/agency nhóm QR theo chiến dịch marketing, đo hiệu quả tổng hợp. Phụ thuộc: QR core 8D (✅ — `qr_codes` có `campaignId` mới), Workspace/RBAC 8B (✅), Analytics 8G (✅ — scan data). Persona: backend + frontend-ui-engineering.

## Objective
CRUD campaign theo workspace: tạo campaign, gắn/ngắt QR, xem report tổng hợp scan theo campaign. Mọi thao tác scope `workspace_id` + qua RBAC.

**Success criteria (testable):**
1. Tạo **campaign** → `name`, `description`, `startDate`, `endDate`, trạng thái draft/active/ended.
2. Gắn QR vào campaign (update `qr_codes.campaignId`) — 1 QR chỉ thuộc 1 campaign tại 1 thời điểm; có thể ngắt gắn (set null).
3. List campaign theo workspace: search tên, filter trạng thái/ngày, sort, phân trang.
4. Campaign detail: thông tin campaign + danh sách QR trong campaign (đọc từ `qr_codes.campaignId`, paginate).
5. **Campaign reporting**: tổng scan của campaign (aggregate `qr_scan_events` theo `qrId` trong campaign), top QR, scan trend theo ngày.
6. Sửa campaign (name/description/dates/status), xóa campaign (chỉ xóa campaign, KHÔNG xóa QR — set `campaignId` = null).
7. **Isolation**: không đọc/sửa campaign của workspace khác.

## Tech Stack
- `packages/qr-core` mở rộng (thêm campaign logic) + route handlers `apps/web/app/api/workspaces/[id]/campaigns/*`.
- DB: thêm bảng `campaigns` + cột `campaignId` trên `qr_codes`.
- Analytics: tận dụng `qr_scan_events` + index `scan_qr_time_idx` cho aggregation.

## Commands
```
Test:      bun test packages/qr-core
Typecheck: bun run typecheck
Migrate:   bun run db:migrate
```

## Project Structure
```
packages/db/src/schema.ts
  + campaigns table (id, workspaceId, name, description, startDate, endDate, status, createdAt)
  modify qr_codes → + campaignId (FK → campaigns.id)

packages/qr-core/src/
  campaign.ts   → createCampaign, getCampaign, listCampaigns, updateCampaign, deleteCampaign,
                  attachQrToCampaign(detachQrFromCampaign), getCampaignQrs, getCampaignReport

apps/web/app/api/workspaces/[id]/campaigns/
  route.ts (POST tạo, GET list)
  [campaignId]/route.ts (GET/PATCH/DELETE)
  [campaignId]/qrs/route.ts (GET list QR trong campaign)
  [campaignId]/report/route.ts (GET report aggregated)
  [campaignId]/attach/route.ts (POST attach/detach QR)

apps/web/app/(app)/workspaces/[id]/campaigns/
  page.tsx (list)
  new/page.tsx (create)
  [campaignId]/page.tsx (detail + QR list + report)
  UI: client components campaign-list-client, campaign-detail-client, campaign-report
```

## Code Style
```typescript
// Campaign status enum
export type CampaignStatus = "draft" | "active" | "ended";

// Tạo campaign — scope workspace
export async function createCampaign(
  db: Db,
  input: { workspaceId: string; name: string; description?: string; startDate?: Date; endDate?: Date },
): Promise<Campaign> {
  // validate: endDate > startDate (nếu có)
  // insert campaign với status draft
}

// Gắn QR vào campaign — cập nhật qr_codes.campaignId
export async function attachQrToCampaign(
  db: Db,
  campaignId: string,
  qrIds: string[],
): Promise<void> {
  // scope: campaign thuộc workspace, qr thuộc cùng workspace
  // update qr_codes SET campaignId = ... WHERE id IN (qrIds) AND workspaceId = ...
}
```
- Mọi mutation scope `workspace_id`; route qua `requireMembership(userId, wsId, 'qr:read'|'qr:write')`.
- Validate input zod.

## Testing Strategy
- **Unit:** campaign CRUD logic, attach/detach QR validation.
- **Integration (real Postgres):** tạo campaign, gắn QR, list filter/sort, report aggregation, cross-workspace deny.
- **Report:** aggregate scan events → total scans, top QR, daily trend.

## Boundaries
- **Always:** scope `workspace_id` + RBAC; xóa campaign chỉ gỡ `campaignId` khỏi QR (không xóa QR); `endDate` > `startDate`.
- **Ask first:** thêm campaign type/category; campaign A/B testing; campaign budget.
- **Never:** đọc/sửa campaign workspace khác; xóa QR khi xóa campaign.

## Success Criteria (Definition of Done)
- [ ] 7 success criteria pass test (unit + integration real Postgres).
- [ ] Report aggregation test: scan events → total/top/trend.
- [ ] Attach/detach QR: gắn → qr_codes.campaignId set; ngắt → null.
- [ ] Cross-workspace isolation test.
- [ ] API routes + web build pass.

## Open Questions
1. **Campaign status endpoints?** Chốt: draft (đang soạn) → active (đang chạy) → ended (kết thúc). Không pause. Có thể set status thủ công (PATCH).
2. **QR có thể thuộc nhiều campaign cùng lúc?** Không. 1 QR = 1 campaign (hoặc null). Nếu cần multi-tag → dùng tags (đã có jsonb). → CHỐT: 1 QR = 1 campaign.
3. **Xóa campaign có soft-delete không?** Không cần. Hard-delete campaign (set campaignId=null trên QR). Lịch sử scan vẫn còn trong qr_scan_events.
4. **Campaign report có cache?** MVP: query real-time. Nếu chậm → thêm aggregate cache sau.

**Trạng thái spec:** 4/4 open questions cần chốt. Sẵn sàng Phase 2 (PLAN).