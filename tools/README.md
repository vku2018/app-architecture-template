# Scaffolding Tools

**Status:** No automated scaffolding tools are currently maintained in this repository.

All service and feature scaffolding is performed manually following the guidelines in:
- `docs/01-agnostic/03-guidelines/04-scaffolding.md` — Manual scaffolding checklist
- `cody-scaffold-new-service` skill — Automated service creation via agent workflow

## Historical Context

Previous iterations explored:
- **Yeoman** (JavaScript-based templating) — Not implemented, removed
- **Cookiecutter** (Python-based templating) — Skeleton existed, not maintained
- **Maven Archetype** (Java-based templating) — Planned, never implemented

The current approach favors:
1. **Direct boilerplate copy** from `boilerplate/*/order-service/` directories
2. **Agent-assisted scaffolding** via the `cody-scaffold-new-service` skill
3. **Manual implementation** following the SOP checklists

## Directory Structure

```
tools/
└── README.md    # This file - no templating tools maintained
```

## Validation

Any future scaffolding tool must prove it produces passing code before being marked Active.
See `docs/01-agnostic/01-standards/21-validation-harness.md` §SOP-21.
