# Plan kỹ thuật: Workspace & Team RBAC (8B)

> Phase 2. Input: `workspace-rbac.spec.md` (7/7 chốt). Persona: **security-auditor** (A01 access control, IDOR, tenant isolation).

## Components & dependencies
```
[C1] schema mở rộng (workspace_invites + audit_logs)
        │
        ├───────────────┬──────────────────┐
        ▼               ▼                  ▼
[C2] permissions    [C3] workspace      [C5] audit
   (matrix thuần)      core (CRUD +         (record/list)
        │              membership/scope)        │
        │               │                       │
        └──────┬────────┴───────────┬───────────┘
               ▼                    ▼
        [C4] members (invite/accept/role/remove/transfer + seat-limit)
               │
               ▼
        [C6] workspace-guard (requireMembership + checkPermission, dùng auth-guard 8A)
               │
               ▼
        [C7] route handlers + UI (apps/web)
```

## Build order (TDD)

### Foundation (tuần tự)
- **C1 schema:** `workspace_invites` (id, workspaceId, email, role, tokenHash, invitedBy, expiresAt, consumedAt, createdAt; index workspaceId, unique tokenHash); `audit_logs` (id, workspaceId, actorUserId, action, targetType, targetId, metadata jsonb, createdAt; index (workspaceId, createdAt)). Migrate.

### Pure/core (song song sau C1)
- **C2 permissions** (PURE, không DB): `PERMISSIONS` matrix 5 role, `Action` type, `checkPermission(role, action)` (owner `*`), `requirePermission` throw `ForbiddenError`.
- **C3 workspace core:** create (creator=owner), rename, setLogo, delete (chặn theo sub-status), listForUser, **getMembership(wsId,userId)** + **assertMember** (nền isolation).
- **C5 audit:** recordAudit(wsId, actorId, action, target?, metadata?), listAudit(wsId, limit).

### Flows (sau core)
- **C4 members:** invite (seat-limit check: members+pending ≤ plan.teamSeats; hash token; email), acceptInvite (consume atomic, khớp email user đăng nhập, tạo membership), revokeInvite, removeMember, changeRole (+ last-owner guard), transferOwner (đổi owner cũ→admin, mới→owner, atomic). Audit mỗi mutation.

### Guard + app
- **C6 workspace-guard:** `requireMembership(userId, wsId, action)` → getMembership → checkPermission → throw 401/403; trả membership. IDOR-safe (verify membership, không tin client).
- **C7 routes + UI:** route handlers `/api/workspaces/*` (mỏng, gọi core qua guard), trang switcher + members + invite-accept. Build pass.

## Risks & mitigation
| Risk | Mitigation |
|---|---|
| IDOR / cross-tenant đọc-ghi chéo | Mọi route qua `requireMembership(userId, wsId, action)`; query luôn kèm `workspace_id`; integration test deny chéo. |
| Mất owner (orphan workspace) | Last-owner guard ở changeRole/removeMember/transferOwner; không cho hạ/xóa owner cuối. |
| Seat-limit bypass qua race (2 accept đồng thời) | Đếm + insert trong transaction; consume invite atomic (`WHERE consumed_at IS NULL`). |
| Invite token leak/reuse | Hash sha256 trước khi lưu; one-time consume; TTL; email khớp. |
| Privilege escalation (tự nâng role) | changeRole yêu cầu `member:role` (admin/owner); không cho tự nâng vượt role mình; chỉ owner đổi admin/owner. |
| Audit log thiếu/giả | recordAudit trong cùng transaction mutation; actorId từ session (không client). |
| Xóa workspace còn billing active | Chặn nếu sub ∈ {active,grace,past_due}; cảnh báo hạ Free trước. |

## Verification checkpoints
- **CP1 (C1):** migrate sạch; index + unique tokenHash; FK workspace/user.
- **CP2 (C2,C3,C5):** permission matrix phủ role×action; workspace CRUD + getMembership/assertMember; audit record/list — unit + integration.
- **CP3 (C4):** invite→accept→role→remove→transfer integration (real Postgres); seat-limit + last-owner guard chặn.
- **CP4 (C6, sau C4):** cross-tenant isolation + IDOR deny test → **security-auditor audit** (OWASP A01, IDOR, tenant isolation, privilege escalation).
- **CP5 (C7):** route guard 401/403 + web build → `/ship` trước production.

## Parallel vs sequential
- Critical path: C1 → C3 → C4 → C6 → C7.
- Song song: (C2, C3, C5) sau C1.

## Next: Phase 3 (Tasks)
Break ≤5 file/task. `/plan` → `/tasks`.
