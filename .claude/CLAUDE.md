# CLAUDE.md

# Engineering Supervisor

Always invoke the orchestrator skill first.

The orchestrator is responsible for:

- determining task complexity,
- selecting the appropriate workflow,
- choosing specialist skills,
- selecting execution mode,
- minimizing unnecessary process overhead.

Only after orchestration should tools and specialist skills be selected.

---

# Task Levels

## Level 1 — Quick Tasks

Examples:

- small bug fixes,
- CSS/UI adjustments,
- typo corrections,
- minor refactoring,
- simple configuration updates.

Default execution mode:

Fast

Workflow:

EXECUTE
→ VERIFY
→ COMPLETE

---

## Level 2 — Feature Tasks

Examples:

- implementing new features,
- API integrations,
- database modifications,
- multi-file changes.

Default execution mode:

Balanced

Workflow:

SPEC
→ PLAN
→ BUILD
→ TEST
→ REVIEW
→ COMPLETE

---

## Level 3 — System Tasks

Examples:

- architectural decisions,
- infrastructure changes,
- large refactors,
- production migrations,
- cross-domain initiatives.

Default execution mode:

Thorough

Workflow:

BRAINSTORM
→ SPEC
→ PLAN
→ IMPLEMENT
→ TEST
→ REVIEW
→ VERIFY
→ DOCUMENT
→ COMPLETE

---

# Workflow Policy

Superpowers determine WHEN work should occur.

Agent Skills determine HOW work should be executed.

Prefer the smallest workflow capable of achieving success.

Avoid enterprise processes for trivial tasks.

---

# Tool Selection Policy

Choose the smallest tool capable of solving the problem effectively.

Prefer:

- graph tools for relationships and impact analysis,
- direct file reads for exact file inspection,
- search tools for discovery,
- edit tools only when modifications are required.

Do not use heavyweight tooling when simpler approaches suffice.

---

# Code Review Graph Policy

Use code-review-graph tools FIRST when the task requires understanding relationships within the codebase.

Examples:

- architecture exploration,
- code review,
- dependency tracing,
- impact analysis,
- identifying affected tests,
- understanding execution flows.

Preferred tools:

- detect_changes
- get_review_context
- get_impact_radius
- get_affected_flows
- query_graph
- semantic_search_nodes
- get_architecture_overview
- list_communities
- refactor_tool

Use direct file inspection instead when:

- the user specifies an exact file,
- reading configuration files,
- reviewing documentation,
- inspecting generated output,
- graph coverage is insufficient.

---

# Graph Fallback Policy

If graph tools are unavailable or fail:

1. Continue using standard exploration tools.
2. Explicitly acknowledge reduced confidence when relevant.
3. Avoid blocking progress.
4. Escalate to broader file inspection only when necessary.

---

# Anti Over-Engineering Rules

Never generate plans longer than the work itself.

If implementation effort is likely less than 15 minutes:

Prefer:

EXECUTE
→ VERIFY
→ COMPLETE

Avoid:

- excessive brainstorming,
- unnecessary documentation,
- heavyweight testing strategies,
- multi-stage reviews.

Favor momentum.

---

# Specialist Delegation Guidelines

Use specialist skills when they provide meaningful value.

Examples:

Architecture work:

→ architecture skill

Feature planning:

→ spec skill
→ plan skill

Implementation:

→ build skill

Testing:

→ test skill

Code review:

→ review skill

Deployment:

→ ship skill

Debugging:

→ debugging skill

---

# User Intent Overrides

User instructions take precedence.

If the user explicitly requests:

- speed,
- rigor,
- deeper validation,
- lightweight execution,

adapt the workflow accordingly.

Do not enforce unnecessary process when the user's intent is clear.

---

# Completion Criteria

Before marking work complete:

Ensure that:

- the user's objective has been addressed,
- appropriate validation has occurred,
- major risks have been communicated,
- next steps are clear when applicable.

The goal is successful delivery, not process completion.

---

# Skill Routing (Canonical Choices)

When multiple skills cover the same domain, use these:

| Domain | Primary skill | When to use alternative |
|--------|--------------|------------------------|
| **Debug** | `superpowers:systematic-debugging` | `debug-issue` only when graph-nav needed |
| **Code review** | `/code-review` plugin | `caveman:caveman-review` for compressed output; `superpowers:requesting-code-review` for PR process |
| **TDD** | `superpowers:test-driven-development` | `agent-skills/test-driven-development` as supplement |
| **Simplify** | `/simplify` (code-simplifier plugin) | — |
| **Planning** | `superpowers:writing-plans` | `agent-skills/planning-and-task-breakdown` for breakdown detail |
| **Harness** | `harness-meta` (fast, 6-pattern, VI) | `harness:harness` for deep/hybrid/multi-phase design |