# Plan kỹ thuật: Auth & Account (8A)

> Phase 2. Input: `auth.spec.md` (6/6 chốt). Persona: **security-auditor**.

## Components & dependencies
```
[C1] schema mở rộng (users + 7 bảng)
        │
        ├──────────────┬───────────────┬──────────────┐
        ▼              ▼               ▼              ▼
[C2] password     [C3] tokens     [C4] session    [C7] ratelimit
   (argon2id)        (hash+TTL)      (DB, 30d)        (Redis)
        │              │               │              │
        └──────┬───────┴───────┬───────┘              │
               ▼               ▼                      │
        [C5] register/verify   [C6] login (pass) ◄────┘
               │               │
               │        ┌──────┴───────┐
               ▼        ▼              ▼
        [C8] reset   [C9] magic    [C10] 2FA (TOTP+backup)
          password      link
               │
               ▼
        [C11] OAuth Google (arctic)
               │
               ▼
        [C12] profile + account security (session list/revoke, login history)
               │
               ▼
        [C13] delete account (soft + export)
               │
               ▼
        [C14] route handlers + auth-guard + UI (apps/web)
```

## Build order (TDD)

### Foundation (tuần tự)
- **C1 schema:** mở rộng `users` (avatar/phone/company/country/timezone/locale/status/deletedAt) + bảng `user_sessions, oauth_accounts, email_verification_tokens, password_reset_tokens, magic_link_tokens, two_factor_secrets, login_history`. Migrate.

### Pure/core (song song sau C1)
- **C2 password** (argon2id hash/verify).
- **C3 tokens** (gen raw + hash sha256 + TTL; verify/consume).
- **C4 session** (create/validate/invalidate/invalidateAll; sliding 30d).
- **C7 ratelimit** (Redis: login/reset/verify attempt limiter).

### Flows (sau core)
- **C5 register + email verify** (Turnstile check → tạo user chưa verify → token verify → welcome email).
- **C6 login (password)** (verify pass → ratelimit → 2FA gate nếu bật → session).
- **C8 reset password** (token → đổi pass → **invalidateAll sessions**).
- **C9 magic link** (token 1 lần → session).
- **C10 2FA** (setup TOTP secret + backup codes; verify; toggle).
- **C11 OAuth Google** (arctic; link/create + oauth_accounts).

### Account
- **C12 profile + security** (update profile; session list/revoke; login_history ghi mỗi login).
- **C13 delete account** (soft delete status+deletedAt; export data; confirm).
- **C14 routes + guard + UI** (route handlers mỏng; `auth-guard` đọc session cookie; trang register/login/verify/reset/2fa/settings).

## Risks & mitigation
| Risk | Mitigation |
|---|---|
| User enumeration qua error/timing | Error đồng nhất; phản hồi thời gian đều; security-auditor review C5/C6/C8. |
| Brute force login | C7 ratelimit per email+IP; lockout tạm. |
| Token leak / reuse | Hash token trong DB; 1 lần dùng; TTL ngắn; revoke khi đổi pass. |
| Session fixation/hijack | Cookie httpOnly+secure+SameSite; regenerate session sau login; revoke-all khi đổi pass. |
| 2FA bypass | Gate sau verify pass; backup codes hash; rate-limit mã. |
| argon2 chậm chặn event loop | tham số cân bằng; chạy async; test param thấp. |
| Soft delete lộ dữ liệu | status=deleted chặn login + ẩn; export trước; job purge sau retention. |

## Verification checkpoints
- **CP1 (C1):** migrate sạch; unique (email), (provider, providerUserId).
- **CP2 (C2-C4,C7):** hash round-trip, token TTL/one-time, session expiry, ratelimit — unit ≥90%.
- **CP3 (C5-C6):** register→verify→login integration (real Postgres); rate-limit chặn.
- **CP4 (C8-C11):** reset revoke-all, magic link, 2FA, OAuth. → **security-auditor audit** (OWASP A01/A02/A07).
- **CP5 (C12-C14):** session revoke + soft delete + export e2e → `/ship` trước production.

## Parallel vs sequential
- Critical path: C1 → C4 → C6 → C14.
- Song song: (C2,C3,C4,C7); (C8,C9,C10,C11) sau core.

## Next: Phase 3 (Tasks)
Break ≤5 file/task. `/plan`.
