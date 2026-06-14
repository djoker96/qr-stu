# Spec: Workspace & Team RBAC (8B)

> PRD §8B. Multi-tenant nền cho QR/Analytics/Billing (mọi resource scope theo `workspace_id`). Phụ thuộc: Auth 8A (✅ — `requireUser`/`getCurrentUser`). Persona: security-auditor (RBAC = access control, OWASP A01).

## Objective
Cho user/agency quản lý QR theo tổ chức: nhiều workspace, mời thành viên qua email, phân quyền theo role, ghi audit log. Là **lớp authorization** cho toàn app — mọi hành động trên resource phải qua kiểm tra membership + permission.

**Success criteria (testable):**
1. User tạo workspace → tự là `owner`; đổi tên/logo; chuyển đổi giữa nhiều workspace; xóa workspace (chặn nếu là workspace cuối / có ràng buộc billing active).
2. Mời thành viên qua email (token TTL); accept → tạo membership với role chỉ định; hủy lời mời; xóa thành viên.
3. Invite tới email **chưa có account** → vẫn gửi; accept sau khi user đăng ký/đăng nhập.
4. **5 role** (owner/admin/editor/analyst/billing) với ma trận quyền cố định; `checkPermission(role, action)` chặn đúng.
5. Không cho hạ/xóa **owner cuối cùng**; chuyển quyền owner (transfer ownership).
6. **Seat limit theo plan** (`plans.teamSeats`): vượt → chặn mời/accept.
7. Audit log ghi: tạo/sửa/xóa QR (sau, khi có 8D), thay đổi role/membership, thay đổi billing/plan.
8. Mọi truy vấn resource bị **isolate theo workspace_id** — user của workspace A không đọc/ghi được resource workspace B.

## Tech Stack
- `packages/workspace` (logic thuần + DB) + route handlers `apps/web/app/api/workspaces/*`.
- Drizzle (`@qr/db`), tái dùng token pattern của `@qr/auth` (`generateToken`/`checkToken`) cho invite, email abstraction (`EmailSender`).
- RBAC = **static permission matrix** (TS const), `checkPermission`/`requirePermission` guard.

## Commands
```
Test:      bun test packages/workspace
Typecheck: bun run typecheck
Migrate:   bun run db:migrate
```

## Project Structure
```
packages/workspace/src/
  permissions.ts   → PERMISSIONS matrix + checkPermission(role, action) + Action type
  workspace.ts     → create/rename/setLogo/delete/list; getMembership; assertMember
  members.ts       → invite/acceptInvite/revokeInvite/removeMember/changeRole/transferOwner; seat-limit
  audit.ts         → recordAudit + listAudit
packages/db/ (mở rộng schema):
  workspace_invites (id, workspaceId, email, role, tokenHash, invitedBy, expiresAt, consumedAt, createdAt)
  audit_logs (id, workspaceId, actorUserId, action, targetType, targetId, metadata jsonb, createdAt)
  (workspaces + workspace_members ĐÃ có; workspace_members.role enum đã có 5 role)
apps/web/
  app/api/workspaces/route.ts                (POST tạo, GET list của user)
  app/api/workspaces/[id]/route.ts           (PATCH rename/logo, DELETE)
  app/api/workspaces/[id]/members/route.ts   (GET list, POST invite, DELETE remove)
  app/api/workspaces/[id]/members/[mid]/route.ts (PATCH changeRole)
  app/api/workspaces/invites/accept/route.ts (POST {token})
  lib/workspace-guard.ts  → requireMembership(req, workspaceId, action) dùng auth-guard + checkPermission
docs/adr/0005-workspace-rbac.md
```

## Code Style
```typescript
// Ma trận quyền cố định — nguồn sự thật duy nhất cho authorization.
export const PERMISSIONS: Record<MemberRole, Action[]> = {
  owner:   ["*"],
  admin:   ["member:invite","member:remove","member:role","qr:write","qr:read","campaign:write","analytics:read","billing:read"],
  editor:  ["qr:write","qr:read","analytics:read"],
  analyst: ["qr:read","analytics:read"],
  billing: ["billing:read","billing:write"],
};
export function checkPermission(role: MemberRole, action: Action): boolean { /* owner '*' → true */ }
```
- Mọi mutation resource → **assertMember(workspaceId, userId) + requirePermission(role, action)** trước.
- Invite token: hash sha256 trước khi lưu (như 8A); accept = consume atomic (one-time).
- Email normalize lowercase. Audit metadata KHÔNG chứa secret.

## Testing Strategy
- **Unit:** permission matrix (mỗi role × action), seat-limit math, last-owner guard, transfer logic.
- **Integration (real Postgres):** create→invite→accept→role-change→remove; isolation cross-workspace (deny); audit ghi đúng; delete workspace ràng buộc.
- **E2E (thin):** route guard `requireMembership` từ chối non-member/insufficient-role (401/403).
- Prove-It cho bug.

## Boundaries
- **Always:** scope mọi query theo `workspace_id`; check membership + permission trước mutation; hash invite token; audit thay đổi role/membership/billing; chặn xóa/hạ owner cuối.
- **Ask first:** thêm role mới; đổi permission matrix; cho phép nhiều owner; đổi cách scope tenant (column vs schema-per-tenant).
- **Never:** trust `workspace_id`/`role` từ client mà không verify membership; để user đọc resource workspace khác; hard-delete workspace còn billing active không cảnh báo.

## Success Criteria (Definition of Done)
- [ ] 8 success criteria pass test (unit + integration real Postgres).
- [ ] Permission matrix test phủ mọi role × action quan trọng.
- [ ] Cross-workspace isolation test (deny đọc/ghi chéo).
- [ ] Last-owner guard + transfer ownership test.
- [ ] Seat-limit enforce theo plan test.
- [ ] Invite flow (gồm email chưa có account) integration test.
- [ ] Audit log test cho role/membership/billing change.
- [ ] ADR 0005 ghi quyết định RBAC.
- [ ] security-auditor audit (OWASP A01 access control, tenant isolation, IDOR) tại checkpoint.

## Open Questions — CHỐT default (2026-06-14)
1. **Auto-tạo workspace cá nhân** khi user đăng ký/verify (1 workspace "Cá nhân", user = owner). → default YES (tránh trạng thái 0-workspace). *Hook vào 8A register sau, hoặc lazy khi login lần đầu.*
2. **Invite email chưa có account:** gửi + accept sau khi đăng ký (token gắn email, không gắn userId; accept khớp email user đang đăng nhập). → YES.
3. **Seat limit:** đếm member + pending-invite ≤ `plans.teamSeats` của plan workspace. Vượt → chặn invite. → YES.
4. **Owner:** đúng **1 owner**/workspace; có transferOwner; nhiều admin. → 1 owner.
5. **Permission model:** static matrix (đủ MVP), không custom-permission per user. → static.
6. **Tenant isolation:** scope bằng cột `workspace_id` + guard ở app layer (chưa dùng Postgres RLS ở MVP). → column + app guard.
7. **Xóa workspace:** chặn nếu subscription status ∈ {active, grace, past_due}; yêu cầu hạ Free/cancel trước. → chặn + cảnh báo.

**Trạng thái spec:** 7/7 open question chốt default → sẵn sàng duyệt sang Phase 2 (PLAN).
