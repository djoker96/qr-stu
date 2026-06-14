# Implementation Tasks: Auth & Account (8A)

> Phase 3. Input: `auth.{spec,plan}.md`. TDD. Test: `bun test packages/auth` (+ integration real Postgres). Persona: security-auditor.

## Architecture decisions
- argon2id hash; token hash sha256 trước khi lưu, 1 lần dùng, TTL.
- Session DB-only, cookie httpOnly+secure+SameSite, sliding 30d; revoke-all khi đổi pass.
- Custom Lucia-style; Turnstile; Resend; TOTP+backup; magic link + password coexist.
- Error chống user-enumeration.

---

## Phase A: Foundation

### Task 1: schema mở rộng + migrate
**Acceptance:** users thêm cột (avatar/phone/company/country/timezone/locale/status/deletedAt); 7 bảng mới (user_sessions, oauth_accounts, email_verification_tokens, password_reset_tokens, magic_link_tokens, two_factor_secrets, login_history); unique (email), (provider,providerUserId).
**Verify:** `db:migrate` sạch; constraint test.
**Deps:** None | **Files:** `packages/db/src/schema.ts`, migration | **Scope:** M

> **CP1:** migrate sạch.

---

## Phase B: Core (song song)

### Task 2: password (argon2id)
**Acceptance:** hash → verify true; sai → false; không lưu plaintext.
**Verify:** unit round-trip. | **Deps:** None | **Files:** `packages/auth/src/password.ts`, test | **Scope:** S

### Task 3: tokens (hash + TTL + one-time)
**Acceptance:** gen raw+hash; verify khớp; hết hạn → invalid; consume → không dùng lại.
**Verify:** unit (clock inject). | **Deps:** 1 | **Files:** `packages/auth/src/tokens.ts`, test | **Scope:** S

### Task 4: session (DB, sliding 30d)
**Acceptance:** create → validate trả user; expired → null; invalidate / invalidateAll(user); renew sliding.
**Verify:** integration real Postgres. | **Deps:** 1 | **Files:** `packages/auth/src/session.ts`, test | **Scope:** M

### Task 5: ratelimit (Redis)
**Acceptance:** quá N lần/cửa sổ → chặn; reset sau TTL.
**Verify:** unit (fake Redis) + integration. | **Deps:** None | **Files:** `packages/auth/src/ratelimit.ts`, test | **Scope:** S

> **CP2:** core coverage ≥90%.

---

## Phase C: Flows

### Task 6: register + email verify
**Acceptance:** Turnstile pass → tạo user (chưa verify) → gửi verify token; verify → emailVerifiedAt; chưa verify → hạn chế. Error không lộ email tồn tại.
**Verify:** integration real Postgres (mock email + Turnstile). | **Deps:** 2,3,4 | **Files:** `packages/auth/src/register.ts`, `apps/web/app/(auth)/register`, test | **Scope:** M

### Task 7: login (password) + 2FA gate
**Acceptance:** pass đúng → session (regenerate); sai → ratelimit + error đồng nhất; 2FA bật → yêu cầu mã trước khi cấp session; ghi login_history.
**Verify:** integration. | **Deps:** 2,4,5,10 | **Files:** `packages/auth/src/login.ts`, `apps/web/app/(auth)/login`, test | **Scope:** M

### Task 8: reset password (revoke-all)
**Acceptance:** request → reset token (không lộ user); đổi pass → invalidateAll sessions.
**Verify:** integration. | **Deps:** 3,4 | **Files:** `packages/auth/src/reset.ts`, routes, test | **Scope:** S

### Task 9: magic link login
**Acceptance:** request → token 1 lần (TTL) → click → session; token reuse → fail.
**Verify:** integration. | **Deps:** 3,4 | **Files:** `packages/auth/src/magic-link.ts`, routes, test | **Scope:** S

### Task 10: 2FA TOTP + backup codes
**Acceptance:** setup → secret + 10 backup codes (hash); verify TOTP (clock inject); backup code 1 lần; toggle off.
**Verify:** unit + integration. | **Deps:** 1 | **Files:** `packages/auth/src/totp.ts`, routes, test | **Scope:** M

### Task 11: OAuth Google
**Acceptance:** callback → tạo/link user qua oauth_accounts → session; email trùng → link.
**Verify:** integration (mock arctic). | **Deps:** 4 | **Files:** `packages/auth/src/oauth.ts`, `apps/web/app/(auth)/oauth/google`, test | **Scope:** M

> **CP4 (sau 8-11):** **security-auditor audit** (OWASP A01/A02/A07, session, 2FA, enumeration).

---

## Phase D: Account

### Task 12: profile + session mgmt + login history
**Acceptance:** update profile fields; list sessions; revoke 1 session; xem login_history.
**Verify:** integration. | **Deps:** 4 | **Files:** `packages/auth/src/account.ts`, `apps/web/app/(app)/settings`, test | **Scope:** M

### Task 13: delete account (soft + export)
**Acceptance:** confirm pass/email → export data → status=deleted+deletedAt → chặn login. Job purge sau retention (sau).
**Verify:** integration. | **Deps:** 4,12 | **Files:** `packages/auth/src/delete-account.ts`, routes, test | **Scope:** S

### Task 14: routes + auth-guard + UI
**Acceptance:** `auth-guard` đọc session cookie → gắn user vào request; redirect chưa-login; trang register/login/verify/reset/2fa/settings build pass.
**Verify:** web build + guard integration. | **Deps:** 6,7,8,9,10,11,12,13 | **Files:** `apps/web/lib/auth-guard.ts`, `apps/web/app/(auth)/*`, `(app)/settings`, test | **Scope:** M

> **CP5 (sau 14):** session revoke + soft delete e2e → `/ship`.

---

## Tổng kết thứ tự
```
1 → CP1 → [2∥3∥4∥5] → CP2 → 6 → 7 → [8∥9∥10∥11] → CP4 → [12,13] → 14 → CP5
```
- 14 task, đa số S/M, ≤5 file/task.
- Critical path: 1 → 4 → 6 → 7 → 14.
- Không cần creds cho phần lớn; cần Google OAuth creds (Task 11) + Resend key (email gửi thật, mock được khi test) + Turnstile key.

## Next: Phase 4 (Implement)
`/build` theo thứ tự, TDD. security-auditor tại CP4. `/ship` CP5.
