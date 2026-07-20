# Menara HR

Menara is the **HR management backend** for BPS (Badan Pusat Statistik). It manages employee records (pegawai), organizational units (unit kerja), position history (riwayat jabatan), and personnel documents (dokumen kepegawaian).

Built as a companion service to **Kinara** (the employee-facing app), Menara exposes both admin-facing REST APIs and internal service-to-service endpoints.

## Quick start

```bash
# 1. Clone and install
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
npm install

# 2. Set up environment
cp .env.example .env   # then fill in real values

# Development and tests use PostgreSQL installed on the host.
createdb menara_dev
createdb menara_test

# 3. Generate Prisma client
npm run db:generate

# 4. Push schema to database (or run migrations)
npm run db:push

# 5. Seed initial data
npm run db:seed

# 6. Start dev server
npm run dev
```

The app starts at **http://localhost:3001**.  
Default login: `admin@menara.dev` / `Admin123!`

## Tech stack

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js (App Router) | 16.2.4 |
| Language | TypeScript | ^5 |
| Runtime | React | 19.2.4 |
| Database | PostgreSQL via Prisma | Prisma 7.8.0 |
| Auth | NextAuth.js v5 (beta) | ^5.0.0-beta.31 |
| Styling | Tailwind CSS v4 | ^4 |
| Validation | Zod | ^4.4.3 |
| Data fetching | TanStack React Query | ^5.100.9 |
| Forms | React Hook Form + resolvers | ^7.75.0 |
| Fonts | Geist Sans / Geist Mono | ^1.7.0 |
| Icons | Lucide React | ^1.14.0 |
| Crypto | bcryptjs | ^3.0.3 |
| DB driver | pg + @prisma/adapter-pg | ^8.20.0 |

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string |
| `NEXTAUTH_SECRET` | ✅ | — | Secret for JWT signing (generate with `openssl rand -base64 32`) |
| `NEXTAUTH_URL` | ✅ | `http://localhost:3001` | Canonical URL of the app |
| `INTERNAL_API_KEY` | ✅ | — | Shared secret for Kinara → Menara service calls |
| `NODE_ENV` | — | `development` | `development` / `production` |
| `UPLOAD_DIR` | — | `./uploads` | Directory for file uploads |
| `PORT` | — | `3001` | Server port |

Development and test databases must be host-local and separate:

- `.env`: `postgresql://localhost:5432/menara_dev?schema=public`
- test commands requiring PostgreSQL: copy `.env.test.example` to an ignored
  `.env.test`, whose database name must remain exactly `menara_test`
- `docker-compose.yml` is retained for staging/production deployment only

## NPM scripts

| Script | Description |
|---|---|
| `npm run dev` | Start dev server on port 3001 |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run type-check` | TypeScript type checking (`tsc --noEmit`) |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:migrate` | Create and apply migrations |
| `npm run db:seed` | Seed database with sample data |
| `npm run db:studio` | Open Prisma Studio GUI |

## Folder structure

```
menara/
├── prisma/
│   ├── schema.prisma          # Database schema (5 models, 5 enums)
│   └── seed.ts                # Seed data (admin user, sample org + employees)
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── layout.tsx         # Root layout (Geist fonts)
│   │   ├── page.tsx           # Landing page (default Next.js)
│   │   ├── login/             # Login page (credentials auth)
│   │   ├── (dashboard)/       # Authenticated dashboard group
│   │   │   ├── layout.tsx     # Navbar + session guard
│   │   │   └── dashboard/     # Stats overview page
│   │   └── api/
│   │       ├── auth/          # NextAuth handlers
│   │       ├── v1/            # Public REST API (session-protected)
│   │       │   ├── dashboard/         # statistik-sdm, rekap-abk, kenaikan-pangkat
│   │       │   ├── pegawai/           # incl. [id]/proyeksi-pak
│   │       │   ├── unit-kerja/
│   │       │   ├── riwayat-jabatan/
│   │       │   ├── dokumen-kepegawaian/
│   │       │   ├── formasi-jabatan/
│   │       │   ├── kebutuhan-pegawai/   # upsert
│   │       │   ├── penugasan-jabatan/
│   │       │   ├── penetapan-pak/
│   │       │   ├── skp-tahunan/         # upsert
│   │       │   ├── profil-pengembangan/ # upsert
│   │       │   ├── penilaian-mutasi/    # computed upsert
│   │       │   ├── penilaian-tugas-belajar/  # computed upsert
│   │       │   └── ranking/
│   │       └── internal/      # Service-to-service API (API key-protected)
│   │           └── pegawai/
│   ├── core/                  # Domain layer (framework-agnostic)
│   │   ├── entities/          # Domain entities with immutable patterns
│   │   ├── repositories/      # Repository interfaces (ports)
│   │   └── use-cases/         # Application logic per aggregate
│   ├── infrastructure/        # Framework adapters
│   │   ├── auth/              # NextAuth config + internal API middleware
│   │   └── database/
│   │       ├── prisma/        # Prisma client singleton
│   │       └── repositories/  # Prisma repository implementations
│   ├── shared/                # Cross-cutting utilities
│   │   ├── constants/         # App-wide constants and label maps
│   │   ├── lib/               # API client, HTTP helpers
│   │   ├── utils/             # cn(), password hashing
│   │   └── validations/       # Zod schemas for each resource
│   ├── types/                 # Module augmentations (NextAuth types)
│   └── generated/             # Auto-generated Prisma client (gitignored)
├── middleware.ts               # Route-level auth enforcement
├── next.config.ts
├── tsconfig.json
├── eslint.config.mjs
├── postcss.config.mjs
└── prisma.config.ts
```

## Architecture

Menara follows **Clean Architecture** with three layers:

1. **Core** — domain entities, repository interfaces, use cases. No framework imports.
2. **Infrastructure** — Prisma implementations, NextAuth config. Depends on Core.
3. **App** — Next.js routes and pages. Wires Infrastructure into Core use cases per request.

See [docs/architecture.md](docs/architecture.md) for diagrams and design decisions.

## Related projects

- **Kinara** — employee-facing frontend that consumes Menara's internal API
