# AGENTS.md — app-architecture-template

> **🤖 AGENTS ONLY.** Humans → `README.md` + `docs/`
> **Budget:** <500 tokens here (~2,000 chars). Everything else → `.agents.yml` + `ctx_search`.

---

## 1. What Stack?

This template is **polyglot** — it supports Java, Python, NestJS, ReactJS, and Quasar.  
The agent MUST confirm the stack before proceeding with any stack-specific task.

---

## 1a. New Project — Required Clarifications

**MANDATORY GATE:** If the task is to create a **new project, service, or repository** from this template, the agent MUST ask the user these 4 questions before any code exploration:

| # | Question | Options / Format |
|---|----------|----------------|
| 1 | **Stack?** | `java` | `python` | `nestjs` | `reactjs` | `quasar` |
| 2 | **Service name?** | Snake-case, e.g. `order-service` |
| 3 | **Deployment mode?** | `standalone` (docker-compose only) or `fleet` (Traefik + Tailscale) |
| 4 | **Primary feature?** | First endpoint/entity, e.g. `CreateOrder` |

**Rule:** Do not proceed to §2 (Dispatch Table) until all 4 answers are received.  
**Rationale:** The template is polyglot. Guessing the stack wastes time and produces wrong boilerplate.

---

## Dispatch Table

| Need | Go To |
|------|-------|
| Intent → doc / skill | `docs/AI_NAVIGATION.md` |
| Architecture rules (IDs, severity, stacks) | `.agents.yml` §architecture_rules |
| Standards deep-dive | `ctx_search(source="architecture-standards")` |
| Code symbols / refactor | `serena` MCP |
| Forbidden imports by layer | Standard 02 §Forbidden Imports |
| Context budget / RAG | Standard 28 §Context Budget |
| Harness lifecycle (5 phases) | Standard 29 §Harness Lifecycle |
| Validation gates (7 gates) | Standard 21 §The 7 Gates |
| Prompt structure / templates | Standard 27 §Prompt Structure |
| Session state / handoff | Standard 18 §Session Harness |

---

## Stacks

| Stack | AGENTS.md | Gate | Source |
|-------|-----------|------|--------|
| Java / Spring Boot | `boilerplate/java/AGENTS.md` | ArchUnit | `ctx_search(source="java-boilerplate")` |
| Python / FastAPI | `boilerplate/python/AGENTS.md` | pytest-archon | `ctx_search(source="python-boilerplate")` |
| NestJS / TypeORM | `boilerplate/nestjs/AGENTS.md` | depcruise | `ctx_search(source="nestjs-boilerplate")` |
| React / TypeScript | `boilerplate/reactjs/AGENTS.md` | depcruise | `ctx_search(source="frontend-boilerplate")` |
| Quasar / Vue 3 | `boilerplate/quasar/AGENTS.md` | depcruise | `ctx_search(source="quasar-boilerplate")` |
| **Template maintenance** | ⬅️ You are here | All gates | `ctx_search(source="architecture-standards")` |

> **Rule:** Read root AGENTS.md once per session. Read stack-specific AGENTS.md once per task. Then `ctx_search` for everything else.

---

## Quick Refs (no context bloat)

- Framework traps: `docs/01-agnostic/01-standards/frequent-mistakes.md`
- Playwright policy: All web app E2E uses Playwright. Built-in browser automation never a substitute.
- Compliance: Run `lefthook run pre-commit` before every commit. Commit message needs `Architecture:` evidence.

---

**Version:** Clean Architecture v2.1  
**Last Updated:** 2026-07-01
