# Deployment

## Environments

| Environment | URL | Branch | Database |
|---|---|---|---|
| Development | `http://localhost:3001` | any | Local PostgreSQL |
| Staging | *(diisi tim)* | `develop` | PostgreSQL via Docker Compose (service `db`) |
| Production | *(diisi tim)* | `main` | PostgreSQL via Docker Compose (service `db`) |

Hosting: Docker Compose di VPS (lihat `Dockerfile`, `docker-compose.yml`, `docker-entrypoint.sh`). URL staging/prod diisi tim setelah provisioning.

Docker Compose adalah surface deployment staging/production. Development dan
test memakai PostgreSQL host-local sebagaimana dijelaskan di
`docs/development.md`; jangan menjalankan service `db` Compose sebagai database
development/test.

## Environment variables

All environments need these variables. See `.env` for local defaults.

| Variable | Dev default | Production notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://localhost:5432/menara_dev?schema=public` | Container app overrides this to service `db`; use the production secret/pooler where applicable |
| `NEXTAUTH_SECRET` | placeholder | Generate: `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `http://localhost:3001` | Must match the deployed domain |
| `INTERNAL_API_KEY` | placeholder | Generate: `openssl rand -hex 32` |
| `NODE_ENV` | `development` | `production` |
| `PORT` | `3001` | `3001` (matches `Dockerfile` `EXPOSE`/`ENV PORT`) |

## Build and deploy

### Next.js standalone build

```bash
npm ci
npm run db:generate
npm run build
npm run start
```

### Docker

Deploy jalan via `docker-compose.yml`, image dibangun dari `Dockerfile` (multi-stage: `deps` → `builder` → `runner`, output `next build` standalone).

```bash
docker compose up -d --build
```

Catatan:

- Build butuh `GITHUB_TOKEN` di `.env` (dipakai sebagai Docker secret `GITHUB_TOKEN`) — token ini yang mengautentikasi `pnpm install` ke GitHub Packages untuk paket privat `@bpsprovkaltara/design-system`. Tanpa token, `pnpm install` gagal dengan 401. Dockerfile menulis token ke auth pnpm tingkat user lalu menghapusnya dalam satu `RUN`, karena pnpm ≥11.5.3 mengabaikan `${GITHUB_TOKEN}` di `.npmrc` proyek. CI memakai `secrets.GITHUB_TOKEN` dengan `permissions: packages: read`; paket `design-system` harus memberi repo `menara` akses Actions (Package settings → Manage Actions access).
- Saat container `app` start, `docker-entrypoint.sh` otomatis menjalankan `prisma migrate deploy` sebelum `node server.js` — jadi tidak perlu migrate manual di deploy biasa.
- Service `db` (Postgres 17) punya volume persisten `db-data`; `app` menunggu `db` sehat (`service_healthy`) sebelum start.

### Coolify

Buildpack: **Dockerfile** (bukan Docker Compose) — database dipisah ke resource Coolify-managed.

1. **Resource Postgres:** buat Postgres di project Coolify yang sama; catat connection string internal (hostname internal Coolify, bukan `localhost`).
2. **Resource Application:** source = repo GitHub `bpsprovkaltara/menara`, branch `main`, Build Pack = `Dockerfile`, Ports Exposes = `3001`.
3. **Environment variables:**

   | Variable | Nilai | Catatan |
   |---|---|---|
   | `DATABASE_URL` | connection string internal Postgres Coolify | tambahkan `?schema=public` |
   | `NEXTAUTH_SECRET` | `openssl rand -base64 32` | |
   | `NEXTAUTH_URL` | `https://menara.kaltarastats.id` | |
   | `AUTH_TRUST_HOST` | `true` | wajib di belakang Traefik |
   | `INTERNAL_API_KEY` | `openssl rand -hex 32` | dipakai `proxy.ts` untuk `/api/internal` |
   | `NODE_ENV` | `production` | |
   | `PORT` | `3001` | cocok `EXPOSE` |
   | `GITHUB_TOKEN` | PAT scope `read:packages` | tandai **Build Variable**, aktifkan **Use Docker Build Secrets** |

4. **Domain:** `https://menara.kaltarastats.id`, aktifkan Let's Encrypt.
5. **Seed sekali** dari terminal container aplikasi di Coolify (tab *Terminal*, pilih container menara). `DATABASE_URL` dan `NODE_ENV=production` sudah ada di environment container:

   ```sh
   SEED_ADMIN_EMAIL='<email-admin-asli>' SEED_ADMIN_PASSWORD='<password-kuat>' node prisma/seed.mjs
   node prisma/import-pegawai.mjs
   ```

   `prisma/*.mjs` adalah bundel mandiri hasil `pnpm db:bundle-scripts` di stage `builder`, jadi tidak butuh `tsx` atau `src/`. Saat `NODE_ENV=production`, seed menolak berjalan tanpa `SEED_ADMIN_PASSWORD`.

## Database deployment

### First deploy

```bash
# Generate Prisma client
npm run db:generate

# Push schema (creates tables)
npm run db:push

# Seed initial data
npm run db:seed
```

### Seed di deployment Docker

Image `runner` menyertakan bundel `prisma/seed.mjs` dan `prisma/import-pegawai.mjs`, jadi seed dijalankan di dalam container:

```bash
docker compose exec -e SEED_ADMIN_EMAIL=... -e SEED_ADMIN_PASSWORD=... app node prisma/seed.mjs
docker compose exec app node prisma/import-pegawai.mjs
```

### Schema changes

```bash
# Create migration file
npm run db:migrate

# In production, apply pending migrations
npx prisma migrate deploy
```

> [!WARNING]
> Never use `db:push` in production — it can drop data. Always use `prisma migrate deploy`.

## Rollback procedures

### Application rollback

1. Identify the last known good commit: `git log --oneline -10`
2. Deploy the previous commit (revert or redeploy)
3. Verify the application starts and responds at the health check URL

### Database rollback

Prisma does not support automatic migration rollback. Options:

1. **Forward-fix**: create a new migration that reverses the change
2. **Point-in-time recovery**: restore database from backup
3. **Manual SQL**: connect to the database and run corrective SQL

### Backup

Backup harian via cron di host, dump lewat container `db`:

```bash
# crontab -e
0 2 * * * cd /path/to/menara && docker compose exec -T db pg_dump -U menara menara > backup-$(date +\%F).sql
```

Restore dari file backup:

```bash
docker compose exec -T db psql -U menara menara < backup-2026-07-19.sql
```

## Health checks

`GET /api/health` (`src/app/api/health/route.ts`) — endpoint publik tanpa auth, tidak lewat `withErrorMapping`/authz karena ini infra, bukan domain.

- DB reachable → `200 { "status": "ok", "version": "<versi dari package.json>" }`
- DB gagal → `503 { "status": "degraded" }`

`docker-compose.yml` service `app` memakai endpoint ini sebagai `healthcheck` (cek tiap 30s, `start_period` 20s).

## Post-deploy verification

After each deploy:

1. Verify the login page loads at `/login`
2. Log in with the admin account
3. Check dashboard stats render at `/dashboard`
4. Verify API responds: `curl -s http://<host>/api/v1/pegawai | head`
5. Check logs for startup errors
