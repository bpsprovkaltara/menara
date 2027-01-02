# Menara operations

## Environment

| Environment | URL / port | Database / runtime |
|---|---|---|
| Local | http://localhost:3002 | Local PostgreSQL database `menara` |
| CI test | Private to CI | Bun 1.4.5 and PostgreSQL 16. Integration uses `menara_<slug>_<run-id>_test` (`scripts/test.ts`). Image E2E uses `menara_ci_e2e_test`. |
| Compose deployment | http://localhost:3001 without a proxy | `oven/bun:1.4.5-slim` and PostgreSQL 16 in the `db` service |
| Documented production | https://menara.kaltarastats.id | Coolify Dockerfile build and a separate DB resource |

Deployment guidance records `main` as the production branch. Confirm the staging branch and URL, host owner, and SLA with the operator. Compose serves staging and production. It maps DB port `127.0.0.1:5434` to `db:5432` and persists data in the `db-data` volume.

## Environment variables

| Variable | Requirement |
|---|---|
| `DATABASE_URL` | Required PostgreSQL URL with `schema=public`. Compose overrides the host to `db`. Coolify uses the database resource's internal hostname. |
| `NEXTAUTH_SECRET` | Required stable secret. Generate with `openssl rand -base64 32`. |
| `NEXTAUTH_URL` | Public URL for the environment, using port 3002 in development, port 3001 for start/image, and the HTTPS domain in production. |
| `AUTH_TRUST_HOST` | Set to `true` behind the production reverse proxy. |
| `ACCOUNTS_SSO_ENABLED` | Optional, off by default. Only the literal `true` adds the Accounts OIDC provider and switches `/login` to SSO-first. Recreate the container after changing it (`docker compose up -d --no-deps app`); `docker compose restart` keeps the old value. |
| `ACCOUNTS_URL` / `ACCOUNTS_CLIENT_ID` / `ACCOUNTS_CLIENT_SECRET` | Required when SSO is on. Accounts origin without a trailing slash, client `menara`, and its secret. Register `<NEXTAUTH_URL>/api/auth/callback/accounts` as the callback and `<NEXTAUTH_URL>/login` as the post-logout address (Menara sends it with `?logged_out=1`). |
| `ACCOUNTS_ALLOW_PASSWORD_LOGIN` | Optional, defaults to `true` when unset. Only applies while `ACCOUNTS_SSO_ENABLED=true`. `true` allows all active password accounts; `emergency_only` rejects accounts linked to an employee (`pegawaiId != null`) and allows only unlinked break-glass admin accounts. Any other value rejects all password logins. Every successful password login while SSO is on writes an `AuditLog` row (`catatan: "emergency_local_login"`). |
| `INTERNAL_API_KEY` | Legacy integration secret. Generate with `openssl rand -hex 32`. New consumers use a Bearer ApiClient. |
| `KINARA_BASE_URL` / `KINARA_SYNC_API_KEY` | Optional team Sync API URL and Bearer key scoped to `tim:read`. If either is empty, team sync makes no outbound call and `/sistem/sinkronisasi-tim` shows that it has not been configured. Create the key in Kinara. |
| `NEW_REMINDER_BASE_URL` / `NEW_REMINDER_API_KEY` / `NEW_REMINDER_WEBHOOK_SECRET` | Optional. Turn on WhatsApp messages to ticket owners. If any is empty, or the URL is not HTTPS, no message is recorded or sent and `/sistem/pesan-wa` says so. See [setup](#ticket-whatsapp-messages). |
| `CRON_SECRET` | Optional Bearer secret for `POST /api/cron/sinkronisasi-tim` and `POST /api/cron/pesan-wa-tiket`. Generate with `openssl rand -hex 32`. An empty secret makes the route always return 401. |
| `NODE_ENV` / `PORT` | `development` in development, `production` and port 3001 in the runner. |
| `POSTGRES_USER/PASSWORD/DB` | Compose DB settings. Change the default password before deployment. |
| `SEED_ADMIN_EMAIL/PASSWORD` | Bootstrap admin overrides. The production seed requires a password. |

Keep environment values, keys and credential-bearing URLs out of logs. The supported variables come from `.env.example`, auth configuration, the Dockerfile, Compose and the seed.

## Build and image

The Dockerfile uses deps, builder and runner stages on `oven/bun:1.4.5-slim`. The deps stage installs from the frozen lockfile. The builder generates Prisma, bundles the reference seed and account backfill, and builds Next standalone without connecting to a real database. The runner uses the non-root `bun` user and includes the Prisma CLI, generated client, `prisma/seed.mjs` and `prisma/backfill-akun-pegawai.mjs`. It omits private source data and the old employee/ABK import CLI. It listens on port 3001 and checks health every 30 seconds with a 5-second timeout, 20-second grace period and three retries.

CI runner capacity, the `CI_RUNNER` emergency switch and host steps are in [CI runners](ci-runners.md).

## Deploy procedure

```mermaid
flowchart LR
    Source[Source + frozen lock] --> Build[Build image]
    Build --> Backup[Back up DB and record revision]
    Backup --> Start[Start app]
    Start --> Migration[entrypoint: prisma migrate deploy]
    Migration --> Server[bun server.js]
    Server --> Verify[health, login, role/scope]
```

The operator verifies the backup and database target before deploying.

```bash
docker compose up -d --build
docker compose ps
curl --fail http://localhost:3001/api/health
```

Compose waits on `pg_isready`. The entrypoint uses `set -e` and runs `prisma migrate deploy` before starting the server, so a failed migration blocks startup. Production uses reviewed migrations. For deployments outside the image, run `bun install --frozen-lockfile`, `bun run db:generate` and `bun run build`, then apply migrations in the correct environment before `bun run start`.

### Coolify

The app resource uses `bpsprovkaltara/menara`, branch `main`, the Dockerfile, and exposed port 3001. Use a separate PostgreSQL resource, its internal `DATABASE_URL`, the production domain, Let's Encrypt, and `AUTH_TRUST_HOST=true`. The build requires no `GITHUB_TOKEN`. After the operator checks the target and permissions, bootstrap once from the container terminal. The image bundle comes from `db:bundle-scripts`.

```sh
SEED_DEMO_DATA=false SEED_ADMIN_EMAIL='<email-admin-asli>' SEED_ADMIN_PASSWORD='<password-kuat>' bun prisma/seed.mjs
```

A new installation starts with reference data and the bootstrap account. An ADMIN or SUPER_ADMIN uploads the employee list in **Pegawai → Import Excel**, reviews **Gabung aman**, then applies the import. Only SUPER_ADMIN may use **Snapshot penuh**, which soft-deletes missing active or on-leave employees, deactivates their active accounts and publishes tombstones to Sync API consumers. The operator must confirm deactivation.

Before enabling Accounts SSO on an installation with existing employees, run `bun prisma/backfill-akun-pegawai.mjs` once from the container terminal (`bun run db:backfill-akun-pegawai` from a checkout). Employee edits wait while it runs. It creates missing `PEGAWAI` accounts for `AKTIF` and `CUTI` employees, lists email conflicts and accounts needing review, and is safe to repeat.

Manage name spellings under **Perencanaan → Pemetaan Nama ABK**, then upload the workbook through **Import ABK**. Files must be `.xls` or `.xlsx` and at most 20 MB. The reverse proxy must accept at least 21 MB of multipart data. Preview and apply validate the workbook and blockers. **ABK belum diimpor** indicates missing ABK data. Import actual data through the UI and keep demo seed, roster copies and reseeds out of production. Confirm the live Coolify DB version and configuration with the operator.

### Private transition for ABK sources

<a id="peralihan-privat-sumber-abk"></a>

The conflict and mapping migrations create storage, constraints and a transition record. They neither import data nor seed names or NIP values. HEAD and the new image exclude the two legacy ABK JSON files. Git history retains them. Before using the new image, assign a reconciliation owner and prepare a private source archive.

1. An authorized operator backs up the database and archives both old ABK JSON files, mappings and related workbooks in access-controlled private storage outside the checkout, image, tickets and CI artifacts. Record revision and counts in reports. Keep names and NIP private and avoid reseeding.
2. After the approved migration, verify the target roster exists, employees are active, and the source and destination satker match. Have the data steward resolve invalid legacy entries and record each decision.
3. As ADMIN or SUPER_ADMIN, open **Perencanaan → Pemetaan Nama ABK**, select the satker, enter the exact spelling from the private archive, select the employee, and record the reason and private review reference. The masked NIP suffix helps distinguish people with the same name. Match uniqueness follows normalized spelling per satker. Merge normalized duplicates only after confirming with the data steward.
4. Reconcile the private inventory with the database list through the UI and record why any entry was left out. Mapping creation, updates and removal record the actor and reason in the same transaction. Audit history survives mapping deletion.
5. Upload the associated workbook in **Import ABK**. Review override counts, unmatched rows, satker conflicts, blockers, and formation or assignment impact. Mappings for other names or satker do not block the upload. Generate a new preview if mappings or data change. Apply rejects stale impact. Apply only reviewed changes, then verify formations, needs, assignments and conflicts. Preserve conflict observations and correction history. Warnings last while the mismatch exists. Stored production data requires separate approval for replacement or removal.
6. The steward signs off on database readiness, reconciliation and the private backup before retiring the last source. Retain the private archive under the applicable policy. There is no automatic PII backfill.

## Scheduled tasks

### Kinara team sync

<a id="sinkronisasi-tim-kinara"></a>

Set `CRON_SECRET` in the app environment and configure a Coolify Scheduled Task or host cron to call the route, for example hourly.

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/sinkronisasi-tim
```

The route uses Bearer authentication. A missing or invalid secret, including an empty configured secret, returns 401. If Kinara is unconfigured it returns 200 `DILEWATI/BELUM_DIKONFIGURASI` without an outbound call. A lease held by a manual run returns 200 `DILEWATI/SEDANG_BERJALAN`. A sync failure returns 200 with `status: "GAGAL"`. Monitor `/sistem/sinkronisasi-tim`.

### Ticket WhatsApp messages

<a id="pesan-wa-tiket"></a>

Menara sends right after an officer replies or changes a status. The scheduled call retries what failed, so run it every five minutes:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/pesan-wa-tiket
```

Turn the feature on only after employee services open in production (#19):

1. In `new-reminder`, open **Pengaturan → Profil Aplikasi & API Keys** and create a key with code `menara`, label `MENARA`, scopes `read` and `write`, its own webhook secret, and default callback URL `https://<domain>/api/webhook/new-reminder`.
2. Set the three `NEW_REMINDER_*` variables and `CRON_SECRET`, then redeploy.
3. Add the scheduled task above.
4. Reply to a test ticket and confirm the message arrives. SUPER_ADMIN sees failures at `/sistem/pesan-wa`.

A temporary failure is retried with growing delays, up to eight attempts over about two hours. `recipient_missing_phone` fails at once: fix the employee's phone number in Menara. A failed message is not sent again; the next reply or status change creates a new one. A message still waiting is dropped when a newer one exists for the same ticket, or after 24 hours.

The page also lists messages that `new-reminder` accepted but reported nothing about for an hour. Many of these at once usually mean a wrong webhook secret or a missing callback URL.

The repo defines no deployment cron or application scheduler. Earlier guidance proposed a daily 02:00 host backup. Confirm the active schedule, retention, storage, encryption, failure alerts and owner with the operator. Run backups outside app requests and monitor failures.

## Health check and monitoring

Public `GET /api/health` runs `SELECT 1`. It returns 200 `{"status":"ok","version":"0.1.0"}` using the version from `package.json`, or 503 `{"status":"degraded"}` if the DB fails. This endpoint uses its own response format. Dockerfile and Compose use it for health. Use `curl --fail` to surface a 503.

After deploying, check `/api/health`, `/login`, the dashboard with a valid account, authenticated APIs, empty KEPALA scope and startup logs. Read `docker compose logs app` privately and redact secrets and PII. Confirm monitoring dashboards, alerts and escalation channels with the operator.

## Backup and restore

Use `pg_dump` with the actual `POSTGRES_*` database name and user. Store the dump outside the repo with restricted permissions.

```bash
docker compose exec -T db pg_dump -U menara menara > backup.sql
```

Before restoring, choose the recovery point, stop writes, back up the current state, and verify the dump hash, size and target. Test an isolated restore first. Restore into an empty target prepared by the operator.

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U menara menara < backup.sql
```

The default dump leaves existing objects in place. After restoring an older database, reconcile outbox and consumer cursors and verify login, row counts, relations and health before reopening writes. Confirm retention and restore drill evidence with the operator.

## Rollback

Record the last healthy revision or image, verify schema compatibility, redeploy and check health. Keep other working trees intact. Prisma migration recovery needs a forward fix, backup restore or point-in-time recovery coordinated with the operator. Review integrity and audit impact before corrective SQL. An image downgrade leaves stored data unchanged. Exercise migration recovery on a disposable `*_test` snapshot restore. Writes after the snapshot and data discarded by migrations need separate recovery.

### Accounts SSO rollback and password reset

Turning off Accounts SSO (`ACCOUNTS_SSO_ENABLED=false` followed by `docker compose up -d --no-deps app`; `docker compose restart` does not reread the env file) immediately returns `/login` to local email/password sign-in without a database rollback. Open SSO sessions remain valid until their 12-hour limit.

Before enabling `ACCOUNTS_ALLOW_PASSWORD_LOGIN=emergency_only`, confirm that at least one active local `SUPER_ADMIN` without an employee link (`pegawaiId = null`) can sign in via `/login?local=1` (*Akses admin darurat*).

Disabling SSO does **not** give a known password to accounts that were created automatically (via employee creation, Excel import, or `backfill-akun-pegawai`), because those accounts were provisioned with random password hashes that nobody knows. Prepare passwords before rolling back SSO:

1. **Linked employee accounts:** only a `SUPER_ADMIN` can set a new password, per employee, from **Sistem → Pengguna** (`/sistem/pengguna` → **Kelola** → **Reset password**). Each reset is recorded in `AuditLog`. Menara has no bulk password reset flow, so plan individual resets or communicate a window before disabling SSO.
2. **Unlinked break-glass admin accounts (`pegawaiId = null`):** if no admin knows the break-glass password, use the operator-only database recovery procedure in [Recovery](#recovery) (backup, change audit, and bcrypt cost 12 hash) before disabling SSO.

## Incident playbook

| Symptom | Diagnosis and action |
|---|---|
| P1 service down or 5xx | Check `docker compose ps` and logs, health, startup migrations, DB networking, disk and host memory. Restart the specific service or roll back to a healthy image if needed. |
| P2 login or 401 | Verify stable secret, URL/domain, `AUTH_TRUST_HOST`, active account and database role. Keep permissions in place. |
| P3 sync or internal 401 | Check client, scope, revocation and Bearer validity. Compare legacy keys privately across both systems. Keep keys and real NIP out of logs. |
| P4 DB 503 or timeout | Check `pg_isready`, connection pool, DB resources, disk, database target and Prisma client/schema alignment. Restart the pool after fixing the cause. |
| High latency | Check filter indexes, N+1 queries, plans and connections. Keep PII out of diagnostics. |
| Import failure or blocker | Review masked preview and check alias, anchor and canonical drift. Reapply after resolving the blocker. |
| Empty KEPALA scope | This is a valid state. Show the reason and check the appointment. Preserve the empty scope. |

The historical escalation proposal moves from the operator to the app maintainer after 30 minutes, then to infrastructure for DB, network or host issues. Confirm contacts and timing with the operator.

## Employee services

<a id="layanan-kepegawaian"></a>

The operator verifies these data prerequisites before opening production services.

1. Every open satker has at least one current service officer in `petugas_layanan`, managed by ADMIN or SUPER_ADMIN. Without one it shows "belum dibuka".
2. At least one active ADMIN has an employee record in the provincial satker and is neither a provincial service officer, SUPER_ADMIN, Kepala BPS Provinsi nor Kabag Umum. This account reads tickets hidden from service officers.
3. Provincial service officers who are also Kepala BPS Provinsi, Kabag Umum or SUPER_ADMIN cannot reply. Assign other eligible officers.

### Assign service officers after deployment

<a id="langkah-setelah-deploy-mengisi-petugas-layanan"></a>

The `petugas_layanan` migration creates an empty table and removes the old team assignments. Every satker remains closed until staff are assigned, so tickets display "belum dibuka" and cannot be created or answered. Menara requires explicit assignments and never imports them from Kinara.

1. Sign in as ADMIN or SUPER_ADMIN and open `/layanan/petugas`.
2. For each open satker, select the satker and one of its active employees and set a start date in WITA. The end date is optional. Only assignments effective today grant read access.
3. Verify the three prerequisites above.
4. For the provincial satker, set Kepala Bagian Umum on the unit detail page (`jabatan-kabag-umum`) so the app recognizes Kabag Umum when checking ticket access.

Confirm list ownership and the review schedule with the operator.

Deploy R1 (Konsultasi) and R4 (attachments) with their migrations. Disable Suaraku's employee-services category the same day, after verifying the Menara release. See [contract §12](layanan-kepegawaian.md).

**Attachment size.** Ticket attachments use PostgreSQL `bytea` and increase database and backup size. Monitor table growth and assess object storage if backup performance suffers. The ticket limit is three files of 5 MB each. `experimental.proxyClientMaxBodySize: "21mb"` carries multipart uploads for workbooks up to 20 MB. Match the reverse-proxy envelope while retaining per-route file validation. [ADR 0015](adr/0015-lampiran-tiket-bytea.md).

Check the size on the schedule agreed with the operator and before changing the backup schedule. This query reads only sizes and the row count, never `isi` or `nama_tampil`:

```bash
docker compose exec -T db psql -U menara menara -c "SELECT pg_size_pretty(pg_total_relation_size('tiket_lampiran')) AS lampiran, pg_size_pretty(pg_database_size(current_database())) AS database, (SELECT count(*) FROM tiket_lampiran) AS berkas;"
```

Every full backup contains every attachment. The plain `pg_dump` in [Backup and restore](#backup-and-restore) writes `bytea` as hex, so attachments take about twice their stored size in `backup.sql`. Record the dump size and duration with each check, and confirm that the backup volume has room for all retained copies.

**Direct access to `tiket`, `tiket_entri`, `tiket_bacaan` and `tiket_lampiran`.** These tables hold private consultations. SUPER_ADMIN, Kepala and Kabag Umum cannot read them in the app (contract §4). Only an operator may use break-glass database access during an incident.

- Before access, record the reason, time, operator and tables. Keep title, content and NIP out of the record.
- Read the minimum needed and prefer metadata such as `id`, `status` and timestamps over `judul` and `isi`.
- Leave append-only `tiket_entri` and `tiket_lampiran` intact and preserve `jalur` and `dikecualikan_pegawai_ids`.
- Read `tiket_lampiran.isi` or `nama_tampil` only for an incident involving that file.
- Keep consultation contents out of incident tickets, chat and logs.

Confirm the access approver and audit record location with the operator.

## Kinara team synchronization

<a id="sinkronisasi-tim-kinara-1"></a>

Only the sync service writes the team membership read copy (`kinara_tim_keanggotaan`). Both the button at `/sistem/sinkronisasi-tim` and cron call `SinkronkanTim`. The first run loads a snapshot. Later runs read changes from the saved cursor.

- **Cursor.** After snapshot completion, store `snapshotCursor` with `cursor_jenis = SNAPSHOT` and send it as `snapshotCursor`. After the first changes page, store `nextCursor` with kind `CHANGES` and send it as `cursor`. Kinara uses distinct formats. Commit each changes page and its cursor in one transaction. A failed page leaves the cursor in place for retry. Entries contain full state, so applying the same page twice yields the same result.
- **Lease.** A lease and fencing token limit writes to one holder. An expired holder cannot write after takeover.
- **Full state in changes.** Snapshot rows and every changes entry share one shape (Kinara `docs/sync-api-tim.md`): NIP, `menaraPegawaiId`, team, unit, period range and source timestamps. Each entry overwrites the whole row. Payloads without these fields fail validation and leave the cursor in place. Each changes sync also retries unmatched employee links by NIP, for employees added to Menara later.
- **Unit link.** `unit_kerja_id` comes only from `tim.unitKerja.menaraUnitKerjaId`. `tim.unitKerja.id` is Kinara's own UUID and is never matched. Map units to Menara in Kinara before the first sync. Unmapped units stay unlinked and show Kinara's unit name. Later edits to a unit mapping, unit name or period dates in Kinara create no changes entry. Run a full snapshot to pick them up.
- **Rows synced before this contract.** Migration `20270102090000_kinara_tim_kontrak_final` adds nullable columns and changes no data. If the copy already has rows, run one full snapshot after deployment to fill the new columns and correct unit links.
- **Source deletion.** Each row sets or clears `dihapus_di_sumber` from the membership's `deletedAt`, or else the team's. The changes summary `dihapus` counts marked rows. A snapshot removes absent rows and counts them in its `dihapus` summary.
- **Recovery.** Use "Muat ulang penuh (pemulihan)" (`POST /api/v1/sinkronisasi-tim?mode=snapshot`) to replace the read copy with a full snapshot and remove rows Kinara no longer sends. Use it after repeated changes failures, such as a rejected cursor following Kinara recovery.

### Kinara contract gaps

<a id="kesenjangan-kontrak-kinara"></a>

- Snapshots contain active memberships only. Kinara sets `deletedAt` when a membership ends, so Team history shows current teams only.
- Creating a team manually in Kinara records no changes entry for its leader. Until a later change to that membership or team, the leader's Team history omits the team. Run a full snapshot to pick it up.
- Development evidence comes from a fake Kinara server with sample payloads in `tests/fixtures/kinara/`. The operator verifies the first real `tim_matriks` sample import and Menara sync after deployment.

### Team history and KEPALA

<a id="riwayat-tim-dan-kepala"></a>

Team history is visible on `/pegawai/:id` for ADMIN or SUPER_ADMIN and on `/saya` for PEGAWAI. The `BacaRiwayatTimPegawai` use case restricts KEPALA to their own subtree. No KEPALA page currently invokes it. Adding that page requires a separate decision.

## Recovery

Use the audited account workflow and an authorized role to reset employee passwords. Direct DB recovery for admin access is operator-only break-glass work with a backup, change audit and bcrypt cost 12 hash. Keep passwords and hashes out of public logs and use a fresh password. Reseed only development or staging after reviewing impact. If the Prisma client drifts from the schema, run `bun run db:generate` or rebuild the image. Leave generated files intact in a live runner. Verify health, login and scope after recovery.
