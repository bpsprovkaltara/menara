# Sync API — Menara Staff Data

Menara is the **source of truth** of staff data. External applications (e.g. performance
achievement) store a **local replica** in their own databases and
sync it periodically through this API. The mechanism is **pull-based
incremental sync** with a monotonic cursor: every staff mutation in Menara is
recorded as one changelog entry (a full snapshot), and the consumer pulls
the entries it has not seen yet.

## Authentication

Every consumer application gets its own API key (the table `api_clients`).
Include it in every request:

```
Authorization: Bearer mnr_xxxxxxxxxxxxxxxx
```

Creating, rotating, and revoking keys now goes through the page `/sistem/api-client`
(SUPER_ADMIN) in Menara, not manual SQL. The catalog of scopes that may be granted
is in `API_SCOPES` (`src/core/use-cases/api-client/CreateApiClient.ts`).
A revocation keeps the row for the audit trail (`revokedAt` is filled, not
deleted); a rotation replaces the key material without undoing a revocation.

The script `bun run api-client:create <name> [scope ...]` still exists as an
emergency path if the UI or the SUPER_ADMIN login cannot be used, but it is deliberately
create-only — running it with a name that is already registered will fail
(a unique constraint), not overwrite the existing key. To replace the key of a client
that already exists, use the rotate feature in the UI.

A key is shown only once; the database stores its hash. Auth errors:
`401` (the key is missing/wrong/revoked/expired), `403` (the scope is not held).

## Endpoints

### `GET /api/sync/v1/pegawai/snapshot?afterId=&snapshotCursor=&limit=500`

A full snapshot for the initial load or recovery. A new consumer must use
keyset pagination: send `afterId=` on the first page, then forward
`nextAfterId` and `snapshotCursor` from the response. The old `page` parameter is still
available for the compatibility of existing consumers.

```json
{
  "success": true,
  "data": [ { ...staff payload... } ],
  "cursor": "1234",
  "snapshotCursor": "1234",
  "nextAfterId": "clx-pegawai-terakhir",
  "page": 1,
  "limit": 500,
  "total": 743,
  "hasMore": true
}
```

`snapshotCursor` is taken on the first page and must be forwarded unchanged
to all subsequent pages. Store it after all pages have been
loaded, then continue with the changes endpoint. Changes that happen during the
snapshot will be sent again through changes (safe, an idempotent upsert).

### `GET /api/sync/v1/pegawai/changes?since=<cursor>&limit=500`

Changes after the cursor `since`, in ascending order. `limit` at most 1000.
The cursor must be a non-negative decimal digit string. A cursor ahead of the high-water mark
is rejected with `VALIDATION_ERROR`, not treated as an empty response.

```json
{
  "success": true,
  "data": [
    {
      "cursor": "1235",
      "action": "UPSERT",
      "source": "excel-sync",
      "occurredAt": "2026-06-12T01:00:00.000Z",
      "pegawai": { ...staff payload... }
    }
  ],
  "nextCursor": "1235",
  "hasMore": false
}
```

- `action: "UPSERT"` — create/update the local record (including a status change
  to `NON_AKTIF`).
- `action: "DELETE"` — the staff member was soft-deleted in Menara; the payload holds
  `deleted: true`.

## Staff payload

A full snapshot of the public fields (state-based, not a diff):

| Field | Type | Description |
|---|---|---|
| `id` | string (UUID) | The staff ID in Menara — stable, use it as a foreign key |
| `nip` | string | An 18-digit NIP, unique |
| `nipBps`, `namaLengkap`, `email`, `username` | string/null | Identity |
| `nomorHp`, `foto` | string/null | Restricted contact and an HTTPS photo URL |
| `unitKerjaId` | string | The work unit ID in Menara |
| `unitKerja` | object | The descriptor `{ id, code, kodeBps, name }` for the crosswalk |
| `atasanId` | string/null | Refers to the `id` of another staff member (resolvable from your own replica) |
| `jabatan`, `jabatanPenugasan`, `jenisJabatan`, `jenjangJabatanId` | — | Position |
| `golongan`, `golonganId`, `eselon` | — | Rank |
| `status` | enum | `AKTIF` `CUTI` `PENSIUN` `PINDAH` `NON_AKTIF` |
| `statusKepegawaian` | enum/null | `PNS` `CPNS` `PPPK` `PNS_TB` |
| `tmtCpns`, `tmtGolongan`, `tmtJabatan`, `tanggalMasuk` | ISO date/null | |
| `updatedAt` | ISO datetime | |
| `deleted` | boolean | `true` = soft-deleted, treat it as a tombstone |

`nomorHp` is restricted data and is only available through an API client that
has the scope `pegawai:read`. Other personal data (address, date of birth, religion)
is not exposed. An old changelog may lack a new field; an absent field
means the consumer keeps the local value, while `null` clears it.

## Recommended consumer pattern

1. **Initial load**: call `snapshot` page by page until `hasMore=false`,
   upsert everything into the local replica table, store `cursor` as `lastCursor`.
2. **Periodic sync** (cron every 5–15 minutes, or a manual button):
   - `GET changes?since=<lastCursor>`, loop until `hasMore=false`.
   - An idempotent upsert by `id` (or `nip`).
   - Store `nextCursor` **after** the local transaction commits — if the process
     fails midway, the next sync repeats the same batch without side
     effects.
3. **Tombstones**: a record `NON_AKTIF` / `deleted: true` → mark it inactive
   locally, **do not hard delete** (keep the foreign keys to historical performance data).
4. **Recovery**: a lost/corrupt cursor → repeat step 1 (snapshot).

## Menara operational notes

- The changelog is written **in the same transaction** as the data mutation
  (a transactional outbox) — no change slips through unrecorded.
  Writing is serialized with an advisory transaction lock so the cursor order
  is also the commit order.
  Helper: `src/core/services/pegawai-change-log.ts`.
- After the first deploy, run once: `bun run db:backfill-changelog`.
- The legacy endpoint `GET /api/internal/pegawai` (lookup by nip/ids) now also
  accepts a Bearer key; the `X-Internal-Api-Key` header is deprecated.

### Roster import through the UI

On `/pegawai`, ADMIN and SUPER_ADMIN upload the multipart field `file`
in the `.xls`/`.xlsx` format, at most 20 MB, through the existing **Import Excel**
dialog (a UI label). The workbook is still limited to 10 sheets, 10,000 rows, and 100 columns.
Safe merge keeps staff who are outside the file. The full snapshot is only
available to SUPER_ADMIN and needs a confirmation if there is a deactivation.

The full snapshot turns active/on-leave staff who are missing into `NON_AKTIF`,
fills `deletedAt`, and deactivates the related active accounts without deleting
historical relations. The data, the account/import audit, and the `DELETE`/`deleted: true`
tombstones are written in one serializable transaction using the shared outbox. The public
snapshot no longer holds that identity. The import rejects a NIP that is already
soft-deleted; there is no silent restore.

Apply re-checks the file, mode, staff version, and accounts against the preview
digest. If something changed, make a new preview. Repeating with a new preview
does not duplicate staff or tombstones. The roster position uses the canonical name
or an active catalog alias; a name that does not match yet is reported without creating
a new catalog entry.

Roster dates accept Excel date cells as well as text `DD-MM-YYYY` or
`YYYY-MM-DD`. The header `Nama`/`Nama Lengkap` is accepted; the validation message points at
the real worksheet row number, including if there is a title or empty rows.
The preview and report mask the NIP; a warning does not hold the staff
username/email.

Behavior regression: `tests/pegawai-import-fixture.test.ts` and
`tests/pegawai-import.integration.test.ts` (a separate disposable DB for the
global snapshot, including rollback on an audit failure and reading through the Sync API).
Browser journey: `pegawai-import` on the `verify-menara` runner, using the
synthetic `tests/fixtures/pegawai-impor.xlsx`.


### Outbox concurrency verification

`tests/pegawai-outbox-concurrency.integration.test.ts` uses two real
PostgreSQL connections to prove that the second transaction waits for the first
transaction's commit before allocating a cursor. The test is fail-closed and only active for
the host `localhost`/`127.0.0.1` on the worktree test DB prepared by `scripts/test.ts` ([testing](testing.md)):

```bash
bun run test:integration   # including outbox concurrency; TEST_DATABASE_URL from the env or .env.test
```
