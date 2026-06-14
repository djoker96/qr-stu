# 02 — Nhân sự AI Agent phụ trách task

> Map task → slash command (orchestrator) → skill/persona (executor). Bộ `agent-skills` đã clone.

## Theo giai đoạn SDLC
| Giai đoạn | Command/Agent | Skill chính | Task phụ trách |
|---|---|---|---|
| **Define** | `/spec` | spec-driven-development, interview-me, idea-refine | Chốt gap PRD; viết spec từng module 8A–8R |
| **Plan** | `/plan` | planning-and-task-breakdown | Backlog có thứ tự + dependency graph + acceptance criteria |
| **Build** | `/build`, `/build auto` | incremental-implementation, test-driven-development, api-and-interface-design, frontend-ui-engineering, source-driven-development | Code MVP theo task, TDD RED→GREEN→refactor |
| **Verify** | `/test`, `/webperf` | test-driven-development, browser-testing-with-devtools, debugging-and-error-recovery | test-engineer; web-performance-auditor cho dashboard/redirect latency |
| **Review** | `/review`, `/code-simplify` | code-review-and-quality, code-simplification, security-and-hardening | code-reviewer + security-auditor |
| **Ship** | `/ship` | shipping-and-launch (fan-out → GO/NO-GO), git-workflow, ci-cd, observability, documentation-and-adrs | Pre-launch gate + rollback |

## Module rủi ro cao → persona chuyên trách
| Module | Persona/Skill chủ lực | Vì sao |
|---|---|---|
| **8N Billing + §15 Payment** | security-auditor + api-and-interface-design + source-driven-development | Webhook signature, idempotency, abstraction — sai = mất tiền. |
| **8F Redirect + §13 NFR** | web-performance-auditor + test-engineer | NFR <500ms, edge cache, fallback. Đo latency thật. |
| **8A Auth + 8B RBAC** | security-auditor + test-engineer | OWASP, session, 2FA, rate limit, multi-tenant isolation. |
| **8G Analytics + scan pipeline** | test-engineer + debugging-and-error-recovery | Async queue, unique-scan, bot filter — dễ flaky. |
| **8C/8D/8E Dashboard + QR UI** | frontend-ui-engineering + browser-testing-with-devtools | Production-quality UI, runtime verify. |
| **8R Admin panel** | code-review-and-quality + security-auditor | Quyền cao, cần audit. |

## Quy tắc orchestration
- Persona không gọi nhau; chỉ `/ship` fan-out song song (code-reviewer + security-auditor + test-engineer).
- Mọi feature đi qua: Define → Plan → Build → Verify → Review → Ship.
