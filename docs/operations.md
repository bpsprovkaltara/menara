# Operations

Deployment, runbook, dan recovery untuk Menara. Gabungan runbook +
deployment (2026-09-15). Semua perintah lokal memakai `pnpm` — Dockerfile
memakai corepack pnpm 10.

Dokumen terkait: [architecture.md](./architecture.md) · [development.md](./development.md) · [sync-api.md](./sync-api.md).

## Service

| Properti | Nilai |
|---|---|
| Port app | `3001` (dev server lokal: `3002`) |
| Runtime | Node.js 20+ / Next.js 16, output standalone |
| Database | PostgreSQL 15+ (Compose service memakai Postgres 17) |
| Auth | NextAuth v5 (JWT) |
| Deploy | Coolify (production) / Docker Compose (staging) |

Monitoring: belum ada infrastruktur monitoring — health check manual di bawah.
Dashboard/alert diisi operator begitu tersedia.

## Environment

| Environment | URL | Branch | Database |
|---|---|---|---|
| Development | `http://localhost:3002` | any | PostgreSQL host-local |
| Staging | *(diisi tim)* | `develop` | Compose service `db` |
| Production | `https://menara.kaltarastats.id` | `main` | Postgres Coolify-managed |

Development dan test memakai PostgreSQL host-local — service `db` Compose
adalah surface staging/production, bukan database dev.

## Environment variables

| Variable | Dev default | Production |
|---|---|---|
| `DATABASE_URL` | `postgresql://localhost:5432/menara_dev?schema=public` | connection string internal Coolify + `?schema=public` |
| `NEXTAUTH_SECRET` | placeholder | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `http://localhost:3001` | `https://menara.kaltarastats.id` |
| `AUTH_TRUST_HOST` | — | `true` (wajib di belakang Traefik) |
| `INTERNAL_API_KEY` | placeholder | `openssl rand -hex 32` — dipakai `proxy.ts` untuk `/api/internal` |
| `NODE_ENV` | `development` | `production` |
| `PORT` | `3001` | `3001` (cocok `EXPOSE`) |
| `GITHUB_TOKEN` | — | PAT scope `read:packages`; **Build Variable** + **Use Docker Build Secrets** — mengautentikasi `pnpm install` ke GitHub Packages untuk `@bpsprovkaltara/design-system` |

## Deploy

### Docker Compose (staging/production self-hosted)

Image multi-stage dari `Dockerfile` (`deps` → `builder` → `runner`,
standalone). `docker-entrypoint.sh` otomatis menjalankan
`prisma migrate deploy` sebelum `node server.js` — deploy biasa tidak perlu
migrasi manual. Service `db` punya volume `db-data`; `app` menunggu `db`
sehat (`service_healthy`).

```bash
docker compose up -d --build
```

Build butuh `GITHUB_TOKEN` di `.env` (Docker secret) — tanpa itu
`pnpm install` gagal 401 ke GitHub Packages.

### Coolify (production)

Buildpack: **Dockerfile** — database dipisah ke resource Coolify-managed
(hostname internal Coolify, bukan `localhost`; jangan ekspos port DB ke host
publik).

1. Resource **Postgres** di project Coolify yang sama → catat connection string internal.
2. Resource **Application**: repo `bpsprovkaltara/menara`, branch `main`,
   Build Pack `Dockerfile`, Ports Exposes `3001`.
3. Environment variables sesuai tabel di atas (`AUTH_TRUST_HOST=true`,
   `GITHUB_TOKEN` sebagai Build Variable dengan Docker Build Secrets).
4. Domain `https://menara.kaltarastats.id` + Let's Encrypt.
5. Seed **sekali** dari mesin lokal (image `runner` tanpa `tsx`/devDependencies)
   setelah akses DB dibuka sementara:

```bash
NODE_ENV=production SEED_ADMIN_EMAIL="<email-admin-asli>" \
  DATABASE_URL="<connection-string-prod>" \
  pnpm run db:seed
```

Manual (non-Compose):

```bash
pnpm install --frozen-lockfile
pnpm run db:generate
pnpm build
pnpm start
```

### Rollback

Image per release dicatat. Rollback aplikasi = jalankan image sebelumnya.
Prisma tidak membuat down migration otomatis: sebelum migration destruktif,
backup dulu (restore = jalan `pg_restore` + image lama). `migrate reset`
dilarang di production.

## Health check & monitoring

```bash
curl -s -o /dev/null -w "%{http_code}" https://menara.kaltarastats.id/login
psql "$DATABASE_URL" -c "SELECT 1;"
```

## Playbook insiden

Escalation: L1 engineer on-call → L2 backend lead (>30 menit tak selesai) →
L3 sysadmin (infra). Nama/kanal kontak diisi operator.

**P1 — aplikasi mati total** (5xx massal, connection refused): cek proses/log
(`ps aux | grep next`, log service) → `pg_isready` → verifikasi
`DATABASE_URL`/`NEXTAUTH_SECRET` → restart container/service → cek disk+memori
(`df -h && free -m`) → rollback ke deploy terakhir yang sehat.

**P2 — auth gagal** (401 massal, session tidak persist): `NEXTAUTH_SECRET`
sama antar-instance, `NEXTAUTH_URL` cocok domain, user aktif:

```sql
SELECT id, email, is_active FROM users WHERE deleted_at IS NULL;
```

bcrypt format rusak setelah upgrade Node? → cek hash. Cookie browser dibersihkan.
Debug: `NEXTAUTH_DEBUG=true`.

**P3 — integrasi Kinara gagal** (Kinara 401 dari internal endpoint):
verifikasi `INTERNAL_API_KEY` sama di kedua sisi, uji langsung:

```bash
curl "http://localhost:3001/api/internal/pegawai?nip=198001012005011001" \
  -H "X-Internal-Api-Key: <key>"
```

Cek log middleware "Internal API key not configured"; pastikan key tidak kosong.

**P4 — database bermasalah** (`PrismaClientInitializationError`):
`pg_isready`, connection count
(`SELECT count(*) FROM pg_stat_activity WHERE datname = 'menara_db';`),
format `DATABASE_URL`, client tergenerate (`src/generated/prisma/`), restart
untuk reset pool.

**P5 — API lambat** (>2s): Prisma query logging, kolom filter tanpa index,
N+1 di repository, `SELECT * FROM pg_stat_user_tables ORDER BY seq_scan DESC;`,
pool habis.

## Recovery

```bash
# Reset password admin
psql $DATABASE_URL
# hash baru:
node -e "const bcrypt = require('bcryptjs'); bcrypt.hash('NewPassword123!', 12).then(h => console.log(h))"
UPDATE users SET password = '<hash>' WHERE email = 'admin@menara.dev';

# Re-seed dev/staging saja (idempoten — upsert + findFirst)
pnpm run db:seed

# Rebuild Prisma client yang korup/out-of-sync
rm -rf src/generated/prisma && pnpm run db:generate
# restart aplikasi
```
