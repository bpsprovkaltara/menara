# Rencana Penyeragaman Arsitektur — Menara

> Dokumen mandiri. Bagian dari upaya menyeragamkan arsitektur tiga proyek
> (kinara, suaraku, menara). Untuk menara, satu perubahan tersisa: menyatukan
> gaya pelaporan kegagalan use case dari typed-throw ke pure `Result`.

## Context

Menara sudah seragam dengan kinara/suaraku pada: layering Clean Architecture
(`core → infrastructure → application → interface-adapters → app`), hierarki
error di `src/core/errors/domain-error.ts` (`DomainError` + `ValidationError` /
`AuthorizationError` / `NotFoundError` / `ConflictError`, `.code` stabil) yang
di-re-export oleh `src/application/errors/`, composition root + resolver di
`src/application/composition/`, `withErrorMapping` + `mapErrorToHttp` + helper
`ok`/`created`/`noContent`, repo Prisma constructor-injected, dan vitest
(13 tests / 3 file).

Satu hal menyimpang: **use case melempar `DomainError` langsung** (typed-throw),
sedangkan standar yang dipilih untuk ketiga proyek adalah **pure
`Result<T, DomainError>`** + `unwrap()` di boundary HTTP (gaya suaraku). Menara
belum punya `shared-kernel/result.ts` maupun `interface-adapters/http/unwrap.ts`.

Konversi murah: 33 throw site tersebar di ~30 file, semua CRUD tipis. Tidak ada
unit test use case (3 file test hanya integrasi/utility), jadi churn test ~nol.
Perilaku HTTP **byte-identik** — `withErrorMapping` sudah menangani throw yang
sama; `unwrap` hanya memindahkan titik throw.

Acuan kanonik: `suaraku/src/shared-kernel/result.ts` dan
`suaraku/src/interface-adapters/http/unwrap.ts`.

---

## Phase 0 — Tambah shared-kernel (~30 menit)

Buat `src/shared-kernel/result.ts`:

```ts
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> { return { ok: true, value }; }
export function err<E>(error: E): Err<E> { return { ok: false, error }; }
export function isOk<T, E>(r: Result<T, E>): r is Ok<T> { return r.ok; }
export function isErr<T, E>(r: Result<T, E>): r is Err<E> { return !r.ok; }
```

Buat `src/interface-adapters/http/unwrap.ts` (import `DomainError` dari
`@/core/errors/domain-error`):

```ts
import type { DomainError } from "@/core/errors/domain-error";
import type { Result } from "@/shared-kernel/result";

/** Sukses → value; gagal → throw error agar dipetakan withErrorMapping. */
export function unwrap<T>(result: Result<T, DomainError>): T {
  if (!result.ok) throw result.error;
  return result.value;
}
```

Pastikan alias `@/*` → `src/*` (sudah ada di `tsconfig.json`). Gate:
`npm run type-check`. Commit: `chore: add shared-kernel result + http unwrap`.

---

## Phase 1 — typed-throw → Result (~1 hari)

### Resep konversi per file

**Use case** — ubah signature + ganti throw jadi return:

```ts
// SEBELUM
async execute(id: string): Promise<UnitKerja> {
  const found = await this.repo.findById(id);
  if (!found) throw new NotFoundError(`Unit kerja "${id}" tidak ditemukan`);
  return found;
}
// SESUDAH
async execute(id: string): Promise<Result<UnitKerja, DomainError>> {
  const found = await this.repo.findById(id);
  if (!found) return err(new NotFoundError(`Unit kerja "${id}" tidak ditemukan`));
  return ok(found);
}
```

Use case **read-only tanpa throw** juga dibungkus `ok()` supaya semua `execute()`
seragam mengembalikan `Result`.

**Route** (`src/app/api/{v1,internal,sync}/**`) — bungkus dengan `unwrap`:

```ts
// SEBELUM
const unit = await resolveGetUnitKerjaUseCase().execute(id);
return ok(unit.toJSON());
// SESUDAH
const unit = unwrap(await resolveGetUnitKerjaUseCase().execute(id));
return ok(unit.toJSON());
```

Catatan nama: helper response `ok()` (`interface-adapters/http/api-response`)
dan `ok()` dari shared-kernel berbeda. Route mengimpor `ok` dari api-response
seperti biasa; **jangan** impor `ok` shared-kernel di route — cukup `unwrap`.

### Cek konsumen non-route SEBELUM mulai

```bash
grep -rn "resolve.*UseCase()" src/app src/components --include="*.tsx"
```

Server component / `.tsx` yang panggil use case langsung juga harus `unwrap`.

### Inventori throw per domain

| Domain | throw / total | Batch |
|---|---|---|
| pegawai | 4 / 6 | 1 master-data |
| unit-kerja | 4 / 5 | 1 |
| formasi-jabatan | 3 / 5 | 1 |
| riwayat-jabatan | 3 / 5 | 1 |
| penugasan-jabatan | 3 / 4 | 1 |
| kebutuhan-pegawai | 1 / 2 | 1 |
| mutasi | 1 / 3 | 1 |
| abk | 0 / 4 | 1 (bungkus ok saja) |
| penetapan-pak | 3 / 5 | 2 assessment |
| dokumen-kepegawaian | 3 / 5 | 2 |
| pak | 1 / 2 | 2 |
| profil-pengembangan | 1 / 2 | 2 |
| skp-tahunan | 1 / 2 | 2 |
| tugas-belajar | 1 / 3 | 2 |
| kelayakan | 0 / 1 | 2 (bungkus ok) |
| dashboard | 0 / 1 | 2 (bungkus ok) |

Total 33 throw site / ~30 file aktif. Beberapa route DELETE memakai `prisma`
langsung (mis. `skp-tahunan/[id]`, `penilaian-mutasi/[id]`) — itu tetap throw
`NotFoundError` di route, tidak ada use case, biarkan apa adanya.

### Batch (gate + commit per batch)

1. **Master-data** — pegawai, unit-kerja, formasi-jabatan, riwayat-jabatan,
   penugasan-jabatan, kebutuhan-pegawai, mutasi, abk.
2. **Assessment** — penetapan-pak, dokumen-kepegawaian, pak, profil-pengembangan,
   skp-tahunan, tugas-belajar, kelayakan, dashboard.

Gate per batch: `npm run type-check && npm run lint && npm test` (13 tests hijau).
Commit: `refactor(<batch>): pure Result use cases + unwrap routes`.

### Grep gate akhir

```bash
grep -rn "throw new \(Validation\|NotFound\|Conflict\|Authorization\)Error" \
  src/core/use-cases    # → kosong (semua jadi return err)
```

---

## Phase 5 — Docs (~0.5 jam)

Update `AGENTS.md`, `CLAUDE.md` bila ada, `docs/architecture.md`:
- Tambah `shared-kernel/result.ts` ke deskripsi layer.
- "Use case mengembalikan `Promise<Result<T, DomainError>>`; tidak pernah throw
  untuk kegagalan terduga; route memanggil `unwrap()` di bawah `withErrorMapping`."
- Perbarui template route V2 di `AGENTS.md` agar memakai `unwrap(...)`.

Commit: `docs: document Result convention`.

---

## Urutan & estimasi

| # | Phase | Estimasi |
|---|---|---|
| 1 | 0 shared-kernel | 30 menit |
| 2 | 1 Result batch 1–2 | 1 hari |
| 3 | 5 docs | 0.5 jam |

Gate tiap commit: `npm run type-check && npm run lint && npm test` (13 tests pass).

## Risiko

1. **Konsumen use case di luar route** (server component `.tsx`) — grep sebelum
   mulai, bukan sesudah.
2. **Konflik nama `ok`** — route impor `ok` dari api-response, bukan shared-kernel;
   use case impor `ok`/`err` dari shared-kernel. Jangan tertukar.
3. **Route DELETE berbasis prisma langsung** tanpa use case — biarkan throw apa
   adanya, jangan paksa pola Result.
