# Spec: Auth & Account (8A)

> PRD §8A. Nền cho mọi module (workspace, QR, billing đều cần user + session). Persona: **security-auditor**.

## Objective
Cho phép đăng ký/đăng nhập an toàn, quản lý hồ sơ + bảo mật tài khoản. Là gate cho toàn app: mọi request có ngữ cảnh user + (sau) workspace.

**Success criteria (testable):**
1. Đăng ký email+pass hợp lệ → user, session và workspace được tạo; email verification gửi; chưa verify vẫn dùng QR nhưng bị chặn ở tính năng danh tính/quản trị nhạy cảm.
2. Login email/pass đúng → session tạo (cookie httpOnly); sai nhiều lần → rate limit.
3. Google OAuth → login/link account.
4. Magic link login (token 1 lần, hết hạn).
5. Quên mật khẩu: reset token có hạn; đổi pass xong → **revoke mọi session cũ**.
6. 2FA TOTP bật/tắt; bật → login yêu cầu mã.
7. Session management: list + revoke từng session; login history ghi nhận.
8. Xóa tài khoản: **soft delete**, xác nhận, cảnh báo, export trước khi xóa.
9. Password hash **argon2id**; không lưu plaintext; token hash trước khi lưu.

## Tech Stack
- Custom auth (Lucia-style), TypeScript, package `packages/auth` + route handlers `apps/web`.
- `@node-rs/argon2` (hash), `arctic` (Google OAuth), `oslo` (TOTP/crypto), Turnstile (CAPTCHA).
- Email provider abstraction (Resend default) — `packages/email` hoặc trong auth.
- Session: DB (`user_sessions`); Redis cho rate-limit login.

## Commands
```
Test:      bun test packages/auth
Typecheck: bun run typecheck
Migrate:   bun run db:migrate
```

## Project Structure
```
packages/auth/
  src/
    password.ts        → hashPassword / verifyPassword (argon2id)
    session.ts         → createSession / validateSession / invalidate(All)
    tokens.ts          → email-verify / password-reset / magic-link (hash + TTL)
    totp.ts            → 2FA setup/verify
    oauth.ts           → Google (arctic)
    ratelimit.ts       → login attempt limiter (Redis)
  tests/
packages/db/ (mở rộng schema):
  users (+avatar, phone, company, country, timezone, locale, status, deletedAt)
  user_sessions, oauth_accounts, email_verification_tokens,
  password_reset_tokens, magic_link_tokens, two_factor_secrets, login_history
apps/web/app/(auth)/...    → register, login, verify, reset, 2fa routes + UI
apps/web/lib/auth-guard.ts → đọc session từ cookie, gắn vào request
docs/adr/0004-auth.md
```

## Code Style
```typescript
// Hash + verify (argon2id). KHÔNG bao giờ lưu plaintext / so sánh chuỗi thường.
export async function hashPassword(pw: string): Promise<string> {
  return argon2.hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}
// Token lưu DƯỚI DẠNG HASH; gửi cho user bản raw.
function tokenPair() {
  const raw = generateRandomString(32, alphabet);
  return { raw, hash: sha256hex(raw) };
}
// Session validate: tra DB, check expiry, sliding renewal.
```
- Mọi input validate (zod). Error message không lộ user tồn tại hay không (chống enumeration).

## Testing Strategy
- **Unit (80%):** hashPassword round-trip, token gen/hash/expiry, TOTP verify (clock inject), rate-limit math, session expiry. Pure → ms.
- **Integration (15%, real Postgres):** register→verify flow, login→session→revoke, reset→revoke-all-sessions, soft delete.
- **E2E (5%):** Google OAuth (sandbox), magic link round-trip.
- Prove-It cho bug. argon2 chậm → unit dùng tham số test thấp hoặc mock chỉ khi cần; ưu tiên real.

## Boundaries
- **Always:** hash pass argon2id; hash token trước khi lưu; cookie httpOnly+secure+SameSite; rate-limit login/reset/verify; revoke sessions khi đổi pass; validate+sanitize input; soft delete.
- **Ask first:** đổi session storage (DB↔Redis); thêm OAuth provider; đổi 2FA method; đổi schema users.
- **Never:** lưu plaintext pass/token; lộ "user tồn tại" qua error; trust client claim role; bỏ rate-limit; hard-delete user không export.

## Success Criteria (Definition of Done)
- [ ] 9 success criteria pass test (unit + integration real Postgres).
- [ ] argon2id; token hashed; cookie flags đúng.
- [ ] Login rate-limit test (Redis) chặn brute force.
- [ ] Đổi pass / logout-all revoke session test.
- [ ] Soft delete + export-before-delete test.
- [ ] ADR 0004 ghi quyết định auth.
- [ ] security-auditor audit (OWASP A01/A02/A07 + session/2FA) tại checkpoint.

## Open Questions — CHỐT (all default, 2026-06-14)
1. ✅ **Custom Lucia-style** + own session table (kiểm soát 2FA/session/history).
2. ✅ **Cloudflare Turnstile** (hợp CF stack, free).
3. ✅ **Resend** (email provider abstraction, đổi được).
4. ✅ **TOTP** + **backup codes** (MVP); SMS sau.
5. ✅ **DB-only** session, sliding expiry **30 ngày** (renew khi dùng). Redis chỉ rate-limit.
6. ✅ **Cả magic link + password** cùng tồn tại (cùng email).

**Trạng thái spec:** 6/6 chốt → sẵn sàng Phase 2.
