# Plan kỹ thuật: Campaigns (8H)

> Phase 2. Input: `campaigns.spec.md`. Persona: backend + frontend-ui-engineering.

## Components & dependencies
```
[C1] schema mới: campaigns table + qr_codes.campaignId
        │
        ├──────────────────┐
        ▼                  ▼
[C2] campaign CRUD      [C3] attach/detach QR
  (create/get/list/       (update qr_codes.
   update/delete)          campaignId)
        │                  │
        └────────┬─────────┘
                 ▼
        [C4] campaign report
  (aggregate scan events theo QR
   trong campaign)
                 │
                 ▼
        [C5] route handlers + UI
  (apps/web, qua requireMembership)
```

## Build order (TDD)

### Foundation (tuần tự)
- **C1 schema:** thêm bảng `campaigns` (id, workspaceId FK, name, description, startDate, endDate, status enum draft/active/ended, createdAt). Thêm cột `campaignId` (FK → campaigns.id, nullable) vào `qr_codes`. Migrate.

### Pure/core (song song sau C1)
- **C2 campaign CRUD** (DB I/O): `createCampaign`, `getCampaign`, `listCampaigns` (search tên + filter status + sort createdAt/name/startDate + paginate), `updateCampaign` (name/desc/dates/status), `deleteCampaign` (hard-delete, set `campaignId=null` trên QR).
- **C3 attach/detach QR:** `attachQrToCampaign(campaignId, qrIds)` — batch update `qr_codes.campaignId` scope workspace; `detachQrFromCampaign(qrIds)` — set null. Validate QR + campaign cùng workspace.

### Report
- **C4 campaign report:** `getCampaignReport(db, campaignId, period?)` → aggregate `qr_scan_events` qua `qr_codes.campaignId`: total scans, unique scans (visitorHash distinct), top QR (limit 10), daily trend (GROUP BY scannedAt::date). Scope workspace.

### Guard + app
- **C5 routes + UI:** route handlers `/api/workspaces/[id]/campaigns/*` (mỗi route qua `requireMembership`, map error); UI trang list, create, detail + report. Build pass.

## Risks & mitigation
| Risk | Mitigation |
|------|-----------|
| Cross-tenant campaign đọc/ghi | Mọi query kèm `workspace_id`; route qua `requireMembership` |
| Xóa campaign làm mất QR | Không xóa QR — chỉ set `campaignId=null` |
| Report chậm khi nhiều scan | Query theo month range + index `scan_qr_time_idx`; cache nếu cần sau |
| QR gắn campaign sai workspace | Validate campaign.workspaceId = qr.workspaceId trong attach |

## Verification checkpoints
- **CP1 (C1):** migrate sạch; bảng + cột mới.
- **CP2 (C2,C3):** campaign CRUD + attach/detach — integration real Postgres.
- **CP3 (C4):** campaign report aggregation test.
- **CP4 (C5):** route 401/403 + web build + cross-tenant isolation → `/ship`.

## Parallel vs sequential
- Critical path: C1 → C2 → C4 → C5.
- Song song: C3 (sau C1, trước hoặc cùng C4).

## Next: Phase 3 (Tasks)
Break ≤5 file/task. `/tasks`.