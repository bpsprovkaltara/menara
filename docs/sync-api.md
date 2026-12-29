# Menara employee sync API

Menara is the source of truth for employee records. Consumer applications maintain local replicas and pull changes incrementally using a monotonically increasing cursor. Each employee mutation produces one changelog entry containing a full state snapshot.

## Authentication

Each consumer has an API key in `api_clients`. Send it on every request:

```
Authorization: Bearer mnr_xxxxxxxxxxxxxxxx
```

A `SUPER_ADMIN` creates, rotates and revokes keys at `/sistem/api-client`. Permitted scopes are defined by `API_SCOPES` in `src/core/use-cases/api-client/CreateApiClient.ts`. Revocation keeps the row for audit with `revokedAt` set; rotation changes key material without undoing revocation.

`bun run api-client:create <nama> [scope ...]` is a create-only emergency alternative when the UI or SUPER_ADMIN login is unavailable. An existing name fails the unique constraint; rotate existing keys through the UI. The key is displayed once and its hash is stored. Missing, incorrect, revoked or expired keys return 401; missing scope returns 403.

## Endpoints

### `GET /api/sync/v1/pegawai/snapshot?afterId=&snapshotCursor=&limit=500`

Use this full snapshot for initial loading or recovery. New consumers use keyset pagination: send `afterId=` on the first page, then pass the response's `nextAfterId` and unchanged `snapshotCursor` on subsequent pages. Legacy `page` remains for existing consumers.

```json
{
  "success": true,
  "data": [ { ...payload pegawai... } ],
  "cursor": "1234",
  "snapshotCursor": "1234",
  "nextAfterId": "clx-pegawai-terakhir",
  "page": 1,
  "limit": 500,
  "total": 743,
  "hasMore": true
}
```

Capture `snapshotCursor` from the first page and keep it unchanged until every page is loaded. Then save it and start the changes endpoint. Changes during the snapshot are sent again through changes; idempotent upserts make this safe.

### `GET /api/sync/v1/pegawai/changes?since=<cursor>&limit=500`

Returns changes after `since` in ascending order. Maximum `limit` is 1000. A cursor must contain non-negative decimal digits; a cursor ahead of the high-water mark returns `VALIDATION_ERROR`, not an empty response.

```json
{
  "success": true,
  "data": [
    {
      "cursor": "1235",
      "action": "UPSERT",
      "source": "excel-sync",
      "occurredAt": "2026-06-12T01:00:00.000Z",
      "pegawai": { ...payload pegawai... }
    }
  ],
  "nextCursor": "1235",
  "hasMore": false
}
```

`UPSERT` creates or updates the local record, including a transition to `NON_AKTIF`. `DELETE` means the employee was soft-deleted in Menara; the payload has `deleted: true`.

## Employee payload

The payload contains public full state, not a diff:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID string | Stable Menara employee ID; use as a foreign key |
| `nip` | string | Unique 18-digit NIP |
| `nipBps`, `namaLengkap`, `email`, `username` | string/null | Identity |
| `nomorHp`, `foto` | string/null | Restricted contact and HTTPS photo URL. New numbers start with `08`, `628` or `+628`, without spaces or dashes; older rows may differ, so normalize before use |
| `unitKerjaId` | string | Menara organizational unit ID |
| `unitKerja` | object | `{ id, code, kodeBps, name }` descriptor for crosswalks |
| `atasanId` | string/null | Another employee ID, resolvable in the replica |
| `jabatan`, `jabatanPenugasan`, `jenisJabatan`, `jenjangJabatanId` | — | Position |
| `golongan`, `golonganId`, `eselon` | — | Rank |
| `status` | enum | `AKTIF`, `CUTI`, `PENSIUN`, `PINDAH`, `NON_AKTIF` |
| `statusKepegawaian` | enum/null | `PNS`, `CPNS`, `PPPK`, `PNS_TB` |
| `tmtCpns`, `tmtGolongan`, `tmtJabatan`, `tanggalMasuk` | ISO date/null | Effective dates |
| `updatedAt` | ISO datetime | Last update |
| `deleted` | boolean | `true` is a soft-deleted tombstone |

`nomorHp` is restricted and requires `pegawai:read`. Address, birth date and religion are not exposed. Older changelog entries may omit newer fields: an absent field retains the consumer's local value, while `null` clears it.

## Recommended consumer pattern

1. **Initial load:** request snapshot pages until `hasMore=false`, upsert each page into the local replica and store the snapshot cursor as `lastCursor` only after completion.
2. **Periodic sync:** request changes with `since=<lastCursor>` until `hasMore=false`. Upsert idempotently by `id` or `nip`; save `nextCursor` only after the local transaction commits, so an interrupted batch can be safely repeated.
3. **Tombstones:** mark `NON_AKTIF` or `deleted: true` locally inactive; do not hard-delete records needed by historical performance foreign keys.
4. **Recovery:** if the cursor is lost or corrupt, perform another full snapshot.

## Consumer contract

Kinara, Suaraku and New Reminder follow the same rules. Differences are named in the rule. A new consumer must follow them too, with tests.

1. **Ignore unknown fields.** Menara may add a field at any time. It never removes or renames one within `v1`.
2. **Absent is not `null`.** An absent field keeps the local value; `null` clears it.
3. **An empty snapshot changes nothing.** Stop with an error; never read it as "everyone left".
4. **Loss of access always applies.** A status other than `AKTIF`, or `deleted: true`, takes access away even when another field of that record (unit, email, username) conflicts locally. `CUTI` is the exception an app may choose. Suaraku never switches off a `SUPERADMIN`; it warns until a person does. An app that also matches by NIP changes nothing and reports it when `id` and `nip` point to two different local people.
5. **One bad record never blocks the others.** Skip it, keep the cursor moving, and show it to an admin until it is solved. This is about local conflicts. A response that breaks this document, such as a missing `id` or a NIP that is not 18 digits, is a Menara fault: stop, keep the cursor and report it.
6. **One writer moves the cursor.** Take a lock or lease, and drop a page fetched from a cursor that has moved since.
7. **Give access back only if the sync took it away.** An account an admin switched off stays off. Kinara goes further: its sync never switches a login account on. Known gap: in New Reminder this does not hold when a phone number moves to another employee.

Pull changes every 10 minutes and run one full snapshot a day: it retries records whose conflict was solved locally. Both are safe to repeat.

## Menara operations

- Employee mutation and changelog writes share one transaction (transactional outbox). An advisory transaction lock serializes writes so cursor order follows commit order. The helper is `src/core/services/pegawai-change-log.ts`.
- Changing the name or code of a unit writes one entry per employee in it who is not deleted, because the payload carries both.
- After the first deployment, run `bun run db:backfill-changelog` once against the verified target.
- Legacy `GET /api/internal/pegawai` lookup by NIP/IDs also accepts Bearer keys; `X-Internal-Api-Key` is deprecated.

### Roster import through the UI

At `/pegawai`, ADMIN and SUPER_ADMIN upload multipart field `file` in `.xls`/`.xlsx` format up to 20 MB through the Import Excel dialog. Workbooks are limited to 10 sheets, 10,000 rows and 100 columns. Safe merge retains employees absent from the file. Only SUPER_ADMIN can select full snapshot; deactivation requires confirmation.

A full snapshot marks absent active/on-leave employees `NON_AKTIF`, sets `deletedAt`, and deactivates associated active accounts without removing historical relations. Data, account/import audit and `DELETE`/`deleted: true` tombstones share one serializable transaction and outbox. Public snapshots omit those identities. Previously soft-deleted NIPs are rejected, never silently restored.

Apply rechecks file, mode, employee versions and accounts against the preview digest; create a fresh preview if any changed. Repeating with a fresh preview does not duplicate employees or tombstones. Roster positions use canonical names or active catalog aliases; unmatched names are reported without creating catalog entries.

Dates accept Excel date cells or `DD-MM-YYYY` and `YYYY-MM-DD` text. `Nama`/`Nama Lengkap` headers are accepted; validation reports original worksheet row numbers, including titles and blank rows. Preview and reports mask NIP; warnings omit usernames and emails.

Regression tests are `tests/pegawai-import-fixture.test.ts` and `tests/pegawai-import.integration.test.ts`. The `pegawai-import` browser journey in `verify-menara` uses the synthetic `tests/fixtures/pegawai-impor.xlsx` fixture.

### Outbox concurrency verification

`tests/pegawai-outbox-concurrency.integration.test.ts` uses two real PostgreSQL connections to prove that the second transaction waits for the first commit before allocating a cursor. It fails closed and only runs against localhost/127.0.0.1 test databases prepared by `scripts/test.ts`; see [testing](testing.md).

```bash
bun run test:integration   # includes outbox concurrency; TEST_DATABASE_URL from env or .env.test
```
