# 1. Record architecture decisions

Date: 2026-05-07

## Status

Accepted

## Context

Menara HR is a production application managing sensitive employee data for BPS Kalimantan Utara. The codebase already makes several significant architectural choices (Clean Architecture, immutable entities, Indonesian domain terms, dual auth strategies) that are not documented anywhere.

As the team grows and the project evolves, new contributors need to understand not just *what* the architecture is, but *why* specific decisions were made. Without this context, well-intentioned changes can violate architectural constraints that exist for good reasons.

## Decision

We will use Architecture Decision Records (ADRs) to document significant architectural decisions.

Each ADR will be a numbered markdown file in `docs/decisions/` following this template:

```
# <number>. <title>

Date: YYYY-MM-DD

## Status
Proposed | Accepted | Deprecated | Superseded by ADR-NNNN

## Context
What is the issue or force driving this decision?

## Decision
What is the change proposed or decided?

## Consequences
What are the positive, negative, and neutral effects?
```

## Consequences

**Positive**:
- New engineers can understand architectural intent without archaeology
- Design discussions have a persistent, reviewable record
- Prevents re-litigating settled decisions without new information

**Negative**:
- Small overhead to write and maintain ADRs
- Risk of ADRs going stale if not reviewed during refactors

**Neutral**:
- ADRs are not a substitute for code comments or inline documentation
- Not every decision needs an ADR — only those that are hard to reverse or have significant trade-offs

## Existing decisions to document

The following architectural choices were made in the initial scaffold and should be backfilled as ADRs:

1. Clean Architecture with three layers (core, infrastructure, app)
2. Immutable domain entities with factory methods
3. NextAuth v5 credentials provider with JWT strategy
4. Service-to-service API key authentication for Kinara integration
5. Indonesian domain terminology in code
6. Prisma v7 with `@prisma/adapter-pg` driver adapter
7. Soft delete pattern for most models
8. Zod validation at the API boundary
