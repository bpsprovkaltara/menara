# Contributing to Menara HR

## Prerequisites

- Node.js 20+
- PostgreSQL 15+
- npm (ships with Node.js)

## Getting started

```bash
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
npm install
cp .env.example .env  # fill in DATABASE_URL and secrets
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

## Branching strategy

| Branch | Purpose |
|---|---|
| `main` | Production-ready code. Protected — no direct pushes. |
| `develop` | Integration branch. PRs merge here first. |
| `feat/<name>` | New features. Branch from `develop`. |
| `fix/<name>` | Bug fixes. Branch from `develop` (or `main` for hotfixes). |
| `chore/<name>` | Tooling, deps, CI. Branch from `develop`. |

> [!TODO] Need input from team: confirm whether `develop` branch is actively used or if trunk-based development with `main` is the current workflow.

## Commit convention

Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

**Types**: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`, `ci`

**Scopes** (match domain boundaries):

- `pegawai` — employee records
- `unit-kerja` — organizational units
- `riwayat` — position history
- `dokumen` — personnel documents
- `auth` — authentication and authorization
- `db` — schema, migrations, seed
- `infra` — deployment, CI/CD, Docker

**Examples**:

```
feat(pegawai): add bulk import endpoint
fix(auth): handle expired JWT gracefully
chore(db): add index on pegawai.nip column
docs: update API reference for riwayat-jabatan
```

## Pull request checklist

Before requesting review, verify:

- [ ] Code compiles: `npm run type-check`
- [ ] Linting passes: `npm run lint`
- [ ] New Zod validation schemas cover create, update, and list for any new resource
- [ ] API routes follow the existing pattern: auth check → validate → use case → response
- [ ] Domain entities remain framework-agnostic (no Next.js or Prisma imports in `src/core/`)
- [ ] Repository interfaces are defined in `src/core/repositories/`, implementations in `src/infrastructure/database/repositories/`
- [ ] Environment variables are documented in both `.env.example` and `README.md`
- [ ] Prisma schema changes include a migration: `npm run db:migrate`
- [ ] Seed script updated if new models require sample data

## Code review process

1. Open a PR against `develop` (or `main` for hotfixes)
2. Fill in the PR template with context, screenshots, and testing instructions
3. Request review from at least one team member
4. Reviewer approves or requests changes
5. Address feedback and re-request review
6. Squash-merge once approved

## Architecture rules

These are non-negotiable for consistency:

1. **Clean Architecture boundaries** — `src/core/` must never import from `src/infrastructure/` or `src/app/`. Dependencies flow inward.
2. **Immutable entities** — domain entities use private constructors with `create()` and `reconstitute()` factory methods. Updates return new instances.
3. **Soft deletes** — models with a `deletedAt` field use soft deletion. Never hard-delete unless the model lacks this field.
4. **Indonesian domain terms** — use Indonesian for domain concepts (pegawai, unit kerja, jabatan) and English for technical terms (repository, use case, middleware).
5. **Zod at the boundary** — validate all external input (request bodies, query params) with Zod schemas in `src/shared/validations/` before passing to use cases.

## Adding a new resource

1. Define the Prisma model in `prisma/schema.prisma`
2. Run `npm run db:migrate` and `npm run db:generate`
3. Create the domain entity in `src/core/entities/`
4. Define the repository interface in `src/core/repositories/`
5. Implement use cases in `src/core/use-cases/<resource>/`
6. Add Zod validation schemas in `src/shared/validations/`
7. Implement the Prisma repository in `src/infrastructure/database/repositories/`
8. Create API routes in `src/app/api/v1/<resource>/`
9. Update the seed script if needed
10. Document the endpoints in `docs/api.md`
