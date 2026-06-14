# ADR 0005 — Workspace & Team RBAC Architecture

- **Status:** Accepted (2026-06-14)
- **Context:** Multi-tenant: mọi resource (QR/analytics/billing) scope theo workspace. Cần phân quyền + cô lập tenant + audit. Chi tiết: `specs/workspace-rbac.*`. Phụ thuộc Auth 8A. Persona: security-auditor.

## Decision
- **Package `@qr/workspace`** (logic + DB) + route mỏng `apps/web/app/api/workspaces/*`.
- **RBAC = static permission matrix** (`PERMISSIONS`, 5 role owner/admin/editor/analyst/billing); owner = `*`. `checkPermission`/`requirePermission`(→`ForbiddenError`). Không custom-permission per user (MVP).
- **Tenant isolation = cột `workspace_id` + guard app layer** (chưa Postgres RLS). Mọi mutation: `assertMember(wsId, userId)` (→`NotMemberError` nếu không phải member) + `requirePermission(role, action)`. Route web thêm `requireMembership(userId, wsId, action)` (IDOR-safe — tra DB, không tin client; non-member & thiếu quyền đều 403 để không lộ workspace tồn tại).
- **1 owner/workspace** + `transferOwner` (atomic owner cũ→admin, mới→owner, cập nhật `workspaces.ownerId`). **Last-owner guard** atomic (transaction + `SELECT FOR UPDATE` trên owner rows) chống orphan-workspace race. **Privilege-escalation guard:** chỉ owner mới gán/gỡ role elevated (owner|admin).
- **Invite** = `workspace_invites`, token sha256-hash 1 lần, TTL 7 ngày, email-match khi accept (consume atomic `WHERE consumed_at IS NULL`). Cho phép mời email **chưa có account** (accept sau khi đăng ký — ownership email đã chứng minh qua 8A verify).
- **Seat-limit** = members + pending-invite ≤ `plans.teamSeats` của plan workspace (mặc định free=1).
- **Audit log** = `audit_logs` (workspaceId, actorUserId, action, target, metadata jsonb), ghi trong cùng transaction mutation; actorId từ session.
- **Xóa workspace** chặn nếu subscription ∈ {active, grace, past_due}.

## Consequences
- Authorization tập trung, dễ test (32 test packages/workspace + 3 guard web, real Postgres). Mọi module sau gọi `requireMembership` trước khi đụng resource workspace-scoped.
- MVP chưa dùng RLS — phụ thuộc kỷ luật "luôn scope workspace_id"; cân nhắc RLS khi scale.
- Auto-tạo workspace cá nhân khi đăng ký: hook vào 8A để sau (chưa nối).
- Audit findings từ chối: invite email-match pre-registration (an toàn vì 8A verify); rename/logo defense-in-depth (đã guard). Fix đã áp: ForbiddenError→403, last-owner atomic, requireMembership tường minh ở member routes.
