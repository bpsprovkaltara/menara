# Development guide

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20+ | [nodejs.org](https://nodejs.org/) or `nvm install 20` |
| PostgreSQL | 15+ | `brew install postgresql@15` or Docker |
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

## Database setup options

### Option A: local PostgreSQL

```bash
# macOS
brew install postgresql@15
brew services start postgresql@15
createdb menara_db
```

### Option B: Docker

```bash
docker run -d \
  --name menara-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=menara_db \
  -p 5432:5432 \
  postgres:15-alpine
```

Set `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/menara_db?schema=public` in `.env`.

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
- Ensure the database exists: `psql -l | grep menara_db`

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
