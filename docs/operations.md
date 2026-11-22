# Menara Operations

## Environment

| Environment | URL / port | Database / runtime |
|---|---|---|
| Local | http://localhost:3002 | host-local PostgreSQL menara |
| CI test | no public deployment | Bun 1.3.14, PostgreSQL 16; integration `menara_<slug>_<run-id>_test` (`scripts/test.ts`), image E2E `menara_ci_e2e_test` |
| Compose deployment | http://localhost:3001 if without a proxy | `oven/bun:1.3.14-slim`, PostgreSQL 16, service db |
| Recorded production | https://menara.kaltarastats.id | Coolify Dockerfile buildpack, a separate DB resource |

The recorded production branch is main in the deployment guide; confirmation of the branch/staging URL, the host owner, and the SLA are not maintained — to be filled in by the operator. Compose is a staging/production surface, not a local/test DB. The Compose DB host mapping is 127.0.0.1:5434 → db:5432, with the persistent volume db-data.

## Environment variables

| Variable | Need |
|---|---|
| DATABASE_URL | Required; PostgreSQL + schema=public. Compose overrides the host to db; Coolify uses the resource's internal hostname |
| NEXTAUTH_SECRET | A required stable secret; generate with openssl rand -base64 32 |
| NEXTAUTH_URL | The public URL; dev 3002, start/image 3001, production the HTTPS domain |
| AUTH_TRUST_HOST | true for the production reverse proxy |
| INTERNAL_API_KEY | The legacy integration secret; openssl rand -hex 32; new consumers use a Bearer ApiClient |
| NODE_ENV / PORT | development for dev; production / 3001 in the runner |
| POSTGRES_USER/PASSWORD/DB | The Compose DB; change the default password before deployment |
| SEED_ADMIN_EMAIL/PASSWORD | Override of the admin bootstrap; the password is required when seeding production |

Do not print the environment/URLs with credentials. NEXTAUTH_DEBUG is not a contract variable proven by the source. Sources: .env.example, the auth config, the Dockerfile, Compose, the seed.

## Build and image

The Dockerfile stages deps → builder → runner, `oven/bun:1.3.14-slim`. deps installs the frozen lock; the builder generates Prisma, bundles the reference seed, and builds Next standalone. A dummy DATABASE_URL at build time does not open a real DB. The runner uses the non-root user `bun`, the Prisma CLI, the generated client, and `prisma/seed.mjs`; it does not carry private sources or the old staff/ABK import CLI door. Port 3001; health every 30 seconds, timeout 5 seconds, grace 20 seconds, retry 3.

## Deploy procedure

```mermaid
flowchart LR
    Source[Source + frozen lock] --> Build[Build image]
    Build --> Backup[Back up the DB and record the revision]
    Backup --> Start[Start the app]
    Start --> Migration[entrypoint: prisma migrate deploy]
    Migration --> Server[bun server.js]
    Server --> Verify[health, login, role/scope]
```

The operator makes sure the backup and the target DB are right before deploying:

```bash
docker compose up -d --build
docker compose ps
curl --fail http://localhost:3001/api/health
```

Compose waits for pg_isready; the entrypoint does set -e and migrate deploy before the server. A migration failure fails startup. Do not db:push in production. For a non-image deployment use bun install --frozen-lockfile, bun run db:generate, bun run build, then bun run start after migrate deploy with the right environment.

### Coolify

An app resource with the source bpsprovkaltara/menara, main, Dockerfile, exposed port 3001. A separate PostgreSQL resource, an internal DATABASE_URL, the production domain and Let's Encrypt, AUTH_TRUST_HOST=true. The build does not need a GITHUB_TOKEN variable. Bootstrap once after the operator's check, via the container terminal:

```sh
SEED_DEMO_DATA=false SEED_ADMIN_EMAIL='<email-admin-asli>' SEED_ADMIN_PASSWORD='<password-kuat>' bun prisma/seed.mjs
```

A new installation only has references and the bootstrap account, without sample staff or ABK. After login, an ADMIN/SUPER_ADMIN uploads the staff list at **Pegawai → Import Excel** (UI labels stay Indonesian), checks the Safe merge ("Gabung aman") preview, then applies. Only a SUPER_ADMIN may choose the full snapshot ("Snapshot penuh"); active/on-leave staff who are missing are soft-deleted, the related active accounts are deactivated, and Sync API consumers receive tombstones. The deactivation confirmation is required.

Next, manage the spellings that are needed at **Perencanaan → Pemetaan Nama ABK**, then upload the workbook at **Import ABK**. The file limit is `.xls`/`.xlsx` 20 MB; the reverse proxy must accept multipart of at least 21 MB. Preview/apply still validate the workbook and blockers. **ABK not imported yet** is not a need of zero. Do not fill production with the demo seed, copy a roster into the container, or rerun the seed to update the data of an old installation.

The bundle is made by `db:bundle-scripts`; the operator verifies the target and the permission before the actual bootstrap/migration. The following procedure keeps the data of the old installation. The actual version/configuration of the Coolify DB resource is not maintained — to be filled in by the operator.

### Private ABK source transition

The conflict and mapping migration only creates storage/constraints and a transition record; it does not plant names/NIPs or re-import data. The two old ABK JSONs are not in HEAD/the new image, but the Git history is not rewritten. Before using the new image, prepare the private source archive and the person responsible for reconciliation:

1. An authorized operator backs up the database and archives the two old
   ABK JSONs, the mapping, and the related workbooks in private storage with limited permission,
   outside the checkout, the image, tickets, and CI artifacts. Record the revision and the number
   of entries, not names/NIPs in a public report. Do not rerun the seed.
2. After the migration is applied in an approved deployment, make sure the
   target roster is available, its staff are active, and the source/target satkers
   are still the same. An old entry that is not valid must be resolved by the data
   manager, not forced to match or dropped without a recorded decision.
3. An ADMIN/SUPER_ADMIN opens **Perencanaan → Pemetaan Nama ABK**, chooses the
   satker, enters the exact source spelling from the private archive, chooses the target
   employee, and records a reason together with a private review reference. The masked
   NIP suffix helps tell apart staff with the same name.
   Uniqueness follows the matcher normalization per satker, not the global name;
   merge normalization duplicates only after the data manager confirms.
4. Match the private inventory with the database list through the UI, including
   the reason for every entry that was not moved. Adding, changing, and deleting a
   mapping creates an actor/reason audit in the same transaction; deleting a
   mapping does not delete the audit history.
5. Upload the related workbook through **Import ABK**, check the number of overrides,
   unmatched rows, satker conflicts, blockers, and the impact on formation/assignments.
   A mapping for another name/satker does not block this upload.
   If the mapping or data changes after the preview, make a new preview;
   an apply that uses the old impact is rejected. Apply only the impact that has been
   reviewed, then check the formation, needs, assignments, and conflicts from the database.
   Conflict observations and the correction history must be available; a warning
   only applies while the mismatch remains. This upload is not permission to delete
   or replace production data that is already stored.
6. The manager signs off the database readiness, the inventory reconciliation, and the
   private backup before discarding the last source. Keep the private archive
   according to retention; there is no automatic PII backfill in this migration.

## Scheduled tasks

There is no application scheduler/deployment cron defined in the repo. The previous guide proposed a daily backup at 02:00 on the host; the active schedule, retention, backup location, encryption, failure alerts, and owner are not maintained — to be filled in by the operator. The backup job is separated from application requests and a failure must be visible in the operator's monitoring.

## Health check and monitoring

GET /api/health is public, a SELECT 1 query: 200 {"status":"ok","version":"0.1.0"} from package.json, or 503 {"status":"degraded"} if the DB fails. This is not the domain success/error envelope. The Dockerfile/Compose use the same endpoint. curl --fail catches the 503; do not assume /login 200 proves the DB is healthy.

After a deploy: /api/health, /login, the dashboard with a valid account, the authenticated API, the KEPALA empty scope, and the startup log without PII. Monitoring dashboards, alerts, and the escalation channel are not maintained — to be filled in by the operator. Check docker compose logs app with private access and without copying secrets/PII.

## Backup and restore

A consistent dump uses pg_dump; choose the name/user according to the actual POSTGRES_*, store the file with limited permission outside the repo:

```bash
docker compose exec -T db pg_dump -U menara menara > backup.sql
```

Before a restore: decide the recovery point, stop the writers, save a backup of the current state, verify the dump hash/size and the target DB. Test the restore on an isolated DB first. Restore an SQL dump only to an empty target prepared by the operator:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U menara menara < backup.sql
```

The default dump does not clean a filled DB; do not assume a restore overwrites/undoes a migration automatically. Reconcile the consumer outbox/cursor if the DB is restored to an old point; verify login, counts and relations, and health before opening the writers. Retention and restore drill evidence are not maintained — to be filled in by the operator.

## Rollback

Application: record the healthy revision/image, redeploy that version, check schema compatibility and health. Do not reset/revert another party's working tree. Prisma provides no automatic migration rollback: choose a forward fix or restore a backup/PITR with the operator. No ad hoc corrective SQL without an integrity/audit review. Downgrading the image does not restore data. Test a migration on a `*_test` DB using a disposable restore from a snapshot, not down. Writes after the snapshot do not come back, and dropping a new column does not restore data that the migration discarded.

## Incident playbook

| Symptom | Diagnosis and action |
|---|---|
| P1 service down/5xx | docker compose ps/logs; check health, startup migration, DB/network, host disk/memory; a targeted service restart; roll back to a healthy image if needed |
| P2 login/401 | a stable secret, URL/domain, AUTH_TRUST_HOST, the active account and the DB role; do not open access to work around a 401 |
| P3 sync/internal 401 | the client is active/scopes/revocation, a valid Bearer; for a legacy key, match both systems privately. Do not log/print a real key or NIP |
| P4 DB 503/timeout | pg_isready, connections/pool, DB/disk resources, the DATABASE_URL target; the generated client matches the schema; restart the pool after the root cause is fixed |
| High latency | check filter indexes, N+1, query plans, and connections; diagnostics without PII payloads |
| Import failed/blockers | a masked preview report; match alias/anchor/canonical drift; re-apply only after the blockers are done |
| Empty KEPALA scope | a valid state; show the reason and verify the head assignment, do not turn [] into an unbounded query |

L1 operator responder → L2 application manager if not resolved in 30 minutes → L3 infrastructure administrator for DB/network/host is a historical escalation design; the names, contacts, and time targets are not maintained — to be filled in by the operator.

## Staff services (Layanan kepegawaian)

**Data prerequisites before the gate is opened in production** (checked by the operator, not an agent):

1. The HR Team (`tim_kerja.kode_eksternal = 'TIM_SDM'`) has at least one valid member in the province satker.
2. There is at least one account that holds the ADMIN role, is active, is staff in the province satker, and is not a member of the HR Team. That account is also not a SUPER_ADMIN, not the Head of BPS Provinsi, and not the Kabag Umum. Without this account, a ticket that is hidden from the HR Team has no reader.
3. Every regency/city satker has a holder of the position Head of the General Sub-division with status `AKTIF`, i.e. the position `jabatanKetuaId` owned by the organic General Sub-division team (`tim_kerja.kode_eksternal = '92810'`). If not, that satker's service shows "not opened yet" ("belum dibuka").
4. No HR Team member is also the Head of BPS Provinsi, the Kabag Umum, or a holder of the SUPER_ADMIN role, because such a person cannot answer.

Releases R1 (Consultation) and R4 (attachments) together with their migrations. The Suaraku staff category is deactivated on the same day, after the release is verified ([contract §12](layanan-kepegawaian.md)).

**Attachment size.** Ticket attachments are stored as `bytea` ([ADR 0015](adr/0015-lampiran-tiket-bytea.md)), so the database and backups grow. Monitor the table size and review object storage if growth disrupts backups. A ticket is still limited to 3 × 5 MB. `experimental.proxyClientMaxBodySize: "21mb"` provides multipart transport for workbooks of at most 20 MB; the file limit and each route's validation still apply. The reverse proxy must allow that envelope, without raising the application's file limit.

**Direct DB access to the tables `tiket`, `tiket_entri`, `tiket_bacaan`, `tiket_lampiran`.** Their content is private consultations. There is no reader through the application for SUPER_ADMIN, the Head, or the Kabag Umum (contract §4). Direct access is only for incidents and is break-glass by an operator:

- record before access: the incident reason, the time, the operator, and the tables that are opened; do not record the title, content, or NIP;
- read as little as possible, prefer the metadata columns (`id`, `status`, timestamps) over `judul` and `isi`;
- do not `UPDATE`/`DELETE` `tiket_entri` or `tiket_lampiran` (append-only) and do not change `jalur` or `dikecualikan_pegawai_ids`;
- do not read the column `tiket_lampiran.isi` or `nama_tampil` unless the incident is really about that file;
- do not copy the content into an incident ticket, chat, or log.

The approver of access and where the record is kept are not maintained — to be filled in by the operator.

## Recovery

A staff password reset uses the audited account workflow and an authorized role. A direct-DB admin recovery is a break-glass by an operator, with a backup, a change audit, a bcrypt 12 hash, without a password/hash in public logs; do not use a fixed sample password. Reseeding is only for dev/staging after an impact review, not a production reset. Regenerate the client through bun run db:generate or rebuild the image if the schema/client drifts; do not delete the generated output in a running runner. Verify health/session/scope after recovery.
