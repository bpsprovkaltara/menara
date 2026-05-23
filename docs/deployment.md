# Deployment

## Environments

| Environment | URL | Branch | Database |
|---|---|---|---|
| Development | `http://localhost:3001` | any | Local PostgreSQL |
| Staging | — | `develop` | — |
| Production | — | `main` | — |

> [!TODO] Need input from team: confirm staging/production URLs, hosting provider (Vercel, VPS, Docker), and database hosting details.

## Environment variables

All environments need these variables. See `.env` for local defaults.

| Variable | Dev default | Production notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/menara_db?schema=public` | Use connection pooler URL |
| `NEXTAUTH_SECRET` | placeholder | Generate: `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `http://localhost:3001` | Must match the deployed domain |
| `INTERNAL_API_KEY` | placeholder | Generate: `openssl rand -hex 32` |
| `NODE_ENV` | `development` | `production` |
| `UPLOAD_DIR` | `./uploads` | Persistent volume path |
| `PORT` | `3001` | Usually `3000` in production |

## Build and deploy

### Next.js standalone build

```bash
npm ci
npm run db:generate
npm run build
npm run start
```

### Docker (if containerized)

> [!TODO] Need input from team: provide Dockerfile and docker-compose.yml if containerized deployment is planned. Previous conversations reference Docker setup work.

### Vercel

The project has Vercel-related files in `.gitignore`. If deploying to Vercel:

1. Connect the GitHub repository
2. Set environment variables in Vercel dashboard
3. Build command: `prisma generate && next build`
4. Output directory: `.next`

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

> [!TODO] Need input from team: set up automated database backups and document the backup/restore procedure for your hosting provider.

## Health checks

The application does not currently expose a dedicated health endpoint.

> [!TODO] Need input from team: add a `GET /api/health` endpoint that checks database connectivity and returns application version.

## Post-deploy verification

After each deploy:

1. Verify the login page loads at `/login`
2. Log in with the admin account
3. Check dashboard stats render at `/dashboard`
4. Verify API responds: `curl -s http://<host>/api/v1/pegawai | head`
5. Check logs for startup errors
