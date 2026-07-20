# Development guide

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20+ | [nodejs.org](https://nodejs.org/) or `nvm install 20` |
| PostgreSQL | 15+ | Host-local installation, e.g. `brew install postgresql@15` |
| npm | ships with Node | |

## Initial setup

```bash
# Clone the repository
git clone https://github.com/bpsprovkaltara/menara.git
cd menara

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL

# Create separate host-local development and test databases
createdb menara_dev
createdb menara_test

# Generate Prisma client (outputs to src/generated/prisma/)
npm run db:generate

# Create database tables
npm run db:push

# Seed sample data
npm run db:seed

# Start development server
npm run dev
```

The app starts at **http://localhost:3001** (port configured in `package.json` scripts).

Default credentials: `admin@menara.dev` / `Admin123!`

## Host-local database setup

Development and tests use PostgreSQL installed directly on the host. Docker is
reserved for staging/production deployment and is not a development dependency.

```bash
# macOS
brew install postgresql@15
brew services start postgresql@15
createdb menara_dev
createdb menara_test
```

```bash
cp .env.test.example .env.test
```

Set `DATABASE_URL=postgresql://localhost:5432/menara_dev?schema=public` in
`.env`. Database-backed tests must load `.env.test` and fail closed unless the
parsed PostgreSQL database name is exactly `menara_test`. Never reuse
`menara_dev`, a staging database, or a production database for tests that
truncate, migrate, or exercise concurrent transactions.

Load the dedicated test environment explicitly for database integration tests:

```bash
set -a
source .env.test
set +a
pnpm exec vitest run tests/<database-integration-test>.test.ts
```

The test itself must still inspect `new URL(process.env.DATABASE_URL).pathname`
and refuse all database writes unless it equals `/menara_test`; the shell file
alone is not a safety boundary.

Outbox commit-order concurrency dapat diverifikasi dengan dua koneksi nyata:

```bash
set -a; source .env.test; set +a
pnpm test:sync:concurrency
```

## Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Next.js dev server with hot reload (port 3001) |
| `npm run build` | Production build |
| `npm run start` | Start production server (port 3001) |
| `npm run lint` | Run ESLint |
| `npm run type-check` | TypeScript type checking without emitting |
| `npm run db:generate` | Regenerate Prisma client after schema changes |
| `npm run db:push` | Push schema to database (dev only, no migration) |
| `npm run db:migrate` | Create and apply a Prisma migration |
| `npm run db:seed` | Run `prisma/seed.ts` via tsx |
| `npm run db:studio` | Open Prisma Studio at http://localhost:5555 |

## Project structure conventions

### Where to put things

| What | Where |
|---|---|
| New domain entity | `src/core/entities/` |
| Repository interface | `src/core/repositories/` |
| Use case | `src/core/use-cases/<resource>/` |
| Zod validation schema | `src/shared/validations/` |
| Prisma repository impl | `src/infrastructure/database/repositories/` |
| API route handler | `src/app/api/v1/<resource>/` |
| Dashboard page | `src/app/(dashboard)/<name>/` |
| Shared utility | `src/shared/utils/` |
| Constants/labels | `src/shared/constants/` |

### Import aliases

`@/*` maps to `./src/*`. Use it everywhere:

```typescript
import { prisma } from "@/infrastructure/database/prisma/client";
import { Pegawai } from "@/core/entities/Pegawai";
```

## Debugging

### Prisma query logging

Add logging to the Prisma client in `src/infrastructure/database/prisma/client.ts`:

```typescript
const prisma = new PrismaClient({
  adapter,
  log: ["query", "info", "warn", "error"],
});
```

### NextAuth debugging

Set `NEXTAUTH_DEBUG=true` in `.env` to enable verbose auth logging.

### API route debugging

All API routes return structured JSON errors. Check the `details` array for Zod validation issues:

```json
{
  "error": "Validation failed",
  "details": [
    { "code": "invalid_type", "path": ["nip"], "message": "Required" }
  ]
}
```

## Common issues

### `PrismaClientInitializationError: Can't reach database server`

- Check PostgreSQL is running: `pg_isready`
- Verify `DATABASE_URL` in `.env`
- Ensure the databases exist: `psql -l | grep -E 'menara_(dev|test)'`

### `Module not found: @/generated/prisma/client`

Run `npm run db:generate` — the Prisma client is gitignored and must be generated locally.

### Port 3001 already in use

```bash
lsof -i :3001
kill -9 <PID>
```

Or change the port in `package.json` scripts.

### Auth session not persisting

- Ensure `NEXTAUTH_SECRET` is set and consistent across restarts
- Check `NEXTAUTH_URL` matches the URL you're accessing
- Clear cookies and try again

### Schema changes not reflected

After editing `prisma/schema.prisma`:

```bash
npm run db:generate  # regenerate client
npm run db:push      # push to database (dev)
```

Restart the dev server — hot reload does not pick up generated file changes.
