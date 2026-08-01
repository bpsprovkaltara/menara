# Runbook

## Service overview

| Property | Value |
|---|---|
| Service | Menara HR |
| Port | 3001 (app listens/health-checks here) |
| Runtime | Node.js 20+ / Next.js 16 |
| Database | PostgreSQL 15+ |
| Auth | NextAuth v5 (JWT) |
| Repo | `bpsprovkaltara/menara` |
| Deploy target | Coolify (production), Docker buildpack |

## Monitoring

> [!TODO] Need input from team: set up application monitoring (e.g., Sentry, Datadog, or a simple uptime check). Document dashboard URLs and alert channels here.

### Manual health check

```bash
# Check if the app responds
curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/login

# Check API (requires auth)
curl -s http://localhost:3001/api/v1/pegawai -H "Cookie: ..." | jq .success

# Check database connectivity
npm run db:studio  # opens Prisma Studio if DB is reachable
```

## Incident playbooks

### P1: Application completely down

**Symptoms**: 5xx errors, no pages loading, connection refused.

**Steps**:

1. Check if the process is running: `ps aux | grep next` or check your process manager
2. Check application logs for stack traces
3. Verify database connectivity: `pg_isready -h <host> -p 5432`
4. Check environment variables are loaded (especially `DATABASE_URL`, `NEXTAUTH_SECRET`)
5. Restart the application: `npm run start` or restart the container/service
6. If persists, check disk space and memory: `df -h && free -m`
7. Rollback to last known good deploy if needed

### P2: Authentication failures

**Symptoms**: users cannot log in, 401 on all API calls, session not persisting.

**Steps**:

1. Verify `NEXTAUTH_SECRET` is set and matches across instances
2. Verify `NEXTAUTH_URL` matches the access URL
3. Check if the `users` table has active records: `SELECT id, email, is_active FROM users WHERE deleted_at IS NULL;`
4. Check if bcrypt comparison is working (hash format issue after Node.js upgrade)
5. Clear browser cookies and retry
6. Check NextAuth logs: set `NEXTAUTH_DEBUG=true` and restart

### P3: Internal API failures (Kinara integration)

**Symptoms**: Kinara cannot fetch employee data, 401 from internal endpoints.

**Steps**:

1. Verify `INTERNAL_API_KEY` matches between Kinara and Menara configs
2. Test directly: `curl http://localhost:3001/api/internal/pegawai?nip=198001012005011001 -H "X-Internal-Api-Key: <key>"`
3. Check middleware logs for "Internal API key not configured" errors
4. Verify the key is not empty or whitespace

### P4: Database connection issues

**Symptoms**: Prisma errors, queries timing out, `PrismaClientInitializationError`.

**Steps**:

1. Check PostgreSQL status: `pg_isready -h <host>`
2. Check connection count: `SELECT count(*) FROM pg_stat_activity WHERE datname = 'menara_db';`
3. Verify `DATABASE_URL` format is correct
4. Check if Prisma client was generated: `ls src/generated/prisma/`
5. Restart application to reset connection pool

### P5: Slow API responses

**Symptoms**: API latency > 2s, timeout errors.

**Steps**:

1. Check database query performance: enable Prisma query logging
2. Look for missing indexes on filtered columns
3. Check for N+1 queries in repository implementations
4. Monitor PostgreSQL: `SELECT * FROM pg_stat_user_tables ORDER BY seq_scan DESC;`
5. Check if connection pool is exhausted

## Escalation paths

| Level | Who | When |
|---|---|---|
| L1 | On-call engineer | First responder, follows playbooks |
| L2 | Backend team lead | L1 cannot resolve within 30 minutes |
| L3 | System administrator | Infrastructure issues (DB, networking, hosting) |

> [!TODO] Need input from team: fill in names, contact info, and preferred escalation channels (Slack, WhatsApp, email).

## Recovery procedures

### Reset admin password

```bash
# Connect to database
psql $DATABASE_URL

# Generate a new bcrypt hash (from Node.js)
node -e "const bcrypt = require('bcryptjs'); bcrypt.hash('NewPassword123!', 12).then(h => console.log(h))"

# Update in database
UPDATE users SET password = '<hash>' WHERE email = 'admin@menara.dev';
```

### Re-seed database (dev/staging only)

```bash
npm run db:seed
```

This is idempotent — it uses `upsert` and `findFirst` to avoid duplicates.

### Rebuild Prisma client

If the generated client is corrupted or out of sync:

```bash
rm -rf src/generated/prisma
npm run db:generate
# Restart the application
```
