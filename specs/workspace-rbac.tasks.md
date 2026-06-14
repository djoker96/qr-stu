# Implementation Tasks: Workspace & Team RBAC (8B)

> Phase 3. Input: `workspace-rbac.{spec,plan}.md`. TDD. Test: `bun test packages/workspace` (+ integration real Postgres). Persona: security-auditor.

## Architecture decisions
- Scope tenant = cột `workspace_id` + guard app layer; mọi mutation qua assertMember + requirePermission.
- Permission = static matrix; owner `*`; 1 owner/workspace + transfer.
- Invite token sha256-hash, one-time consume atomic, TTL; seat-limit = members+pending ≤ plan.teamSeats.
- Audit trong cùng transaction mutation; actorId từ session.

---

## Phase A: Foundation

### Task 1: schema mở rộng + migrate
**Acceptance:** 2 bảng mới `workspace_invites` (id, workspaceId FK, email, role memberRole, tokenHash unique, invitedBy FK users, expiresAt, consumedAt, createdAt; index workspaceId), `audit_logs` (id, workspaceId FK, actorUserId FK, action, targetType, targetId, metadata jsonb default {}, createdAt; index (workspaceId, createdAt)).
**Verify:** `db:migrate` sạch; unique tokenHash; FK.
**Deps:** None | **Files:** `packages/db/src/schema.ts`, migration | **Scope:** S

> **CP1:** migrate sạch.

---

## Phase B: Core (song song sau Task 1)

### Task 2: permissions matrix (PURE)
**Acceptance:** `PERMISSIONS` 5 role; `Action` union; `checkPermission(role, action)` (owner `*`→true); `requirePermission` throw `ForbiddenError`. Không DB.
**Verify:** unit phủ mỗi role × action chính (allow + deny). | **Deps:** None | **Files:** `packages/workspace/src/permissions.ts`, test | **Scope:** S

### Task 3: workspace core + membership/scope
**Acceptance:** createWorkspace(name, ownerId)→workspace + membership owner; renameWorkspace; setLogo; listForUser(userId); getMembership(wsId,userId)→role|null; assertMember(wsId,userId)→role hoặc throw `NotMemberError`; deleteWorkspace (chặn nếu sub ∈ active/grace/past_due → throw `WorkspaceHasActiveSubError`).
**Verify:** integration real Postgres. | **Deps:** 1 | **Files:** `packages/workspace/src/workspace.ts`, test | **Scope:** M

### Task 4: audit log
**Acceptance:** recordAudit(db, {wsId, actorUserId, action, targetType?, targetId?, metadata?}); listAudit(wsId, limit) mới→cũ; metadata không chứa field secret.
**Verify:** integration. | **Deps:** 1 | **Files:** `packages/workspace/src/audit.ts`, test | **Scope:** S

> **CP2:** matrix phủ role×action; CRUD + getMembership/assertMember; audit — coverage core.

---

## Phase C: Flows

### Task 5: members — invite + accept (seat-limit, one-time)
**Acceptance:** inviteMember(wsId, inviterId, email, role) → seat-limit check (members+pending ≤ plan.teamSeats của sub workspace) → tạo invite (hash token, TTL) → gửi email; vượt seat → `SeatLimitError`. acceptInvite(rawToken, userId, userEmail) → consume atomic (`WHERE consumed_at IS NULL`) + khớp email + tạo membership; reuse/expired/email-mismatch → reject. revokeInvite. Audit invite/accept.
**Verify:** integration (mock email). | **Deps:** 2,3,4 | **Files:** `packages/workspace/src/members.ts`, test | **Scope:** M

### Task 6: members — role/remove/transfer (last-owner guard)
**Acceptance:** changeRole(wsId, actorId, targetMemberId, newRole) → requirePermission(member:role); chỉ owner mới đổi sang/khỏi admin|owner; **không hạ owner cuối**. removeMember (không xóa owner cuối). transferOwner(wsId, ownerId, targetUserId) → atomic owner cũ→admin + mới→owner. Audit mỗi mutation.
**Verify:** unit (last-owner math) + integration. | **Deps:** 5 | **Files:** `packages/workspace/src/members.ts` (mở rộng), test | **Scope:** M

> **CP3:** invite→accept→role→remove→transfer integration; seat-limit + last-owner chặn.

---

## Phase D: Guard + app

### Task 7: workspace-guard (IDOR-safe)
**Acceptance:** `requireMembership(userId, wsId, action)` → getMembership → null→`NotMemberError`(403); checkPermission false→`ForbiddenError`(403); trả role. Test deny: non-member, sai role, cross-workspace.
**Verify:** integration (cross-tenant deny). | **Deps:** 2,3 | **Files:** `apps/web/lib/workspace-guard.ts`, test | **Scope:** S

> **CP4 (sau 5-7):** cross-tenant isolation + IDOR → **security-auditor audit** (A01, IDOR, privilege escalation, tenant isolation).

### Task 8: route handlers + UI
**Acceptance:** routes `/api/workspaces` (POST/GET), `/[id]` (PATCH/DELETE), `/[id]/members` (GET/POST/DELETE), `/[id]/members/[mid]` (PATCH), `/invites/accept` (POST) — mỗi route qua auth-guard + requireMembership, map error→401/403/400. Trang workspace switcher + members + accept-invite build pass.
**Verify:** web build + guard integration. | **Deps:** 6,7 | **Files:** `apps/web/app/api/workspaces/**`, `apps/web/app/(app)/workspaces/*`, test | **Scope:** M

> **CP5 (sau 8):** route 401/403 + isolation e2e → `/ship`.

---

## Tổng kết thứ tự
```
1 → CP1 → [2∥3∥4] → CP2 → 5 → 6 → CP3 → 7 → CP4 → 8 → CP5
```
- 8 task, S/M, ≤5 file/task.
- Critical path: 1 → 3 → 5 → 6 → 7 → 8.
- Không cần creds (email mock được; auto-create personal workspace hook vào 8A để sau).

## Next: Phase 4 (Implement)
`/build` theo thứ tự, TDD. security-auditor tại CP4. `/ship` CP5.
