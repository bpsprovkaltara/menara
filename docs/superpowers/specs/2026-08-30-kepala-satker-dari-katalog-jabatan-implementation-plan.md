# Kepala Satker dari Katalog Jabatan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ganti penandaan "kursi kepala satker" yang manual per-satker dengan flag di katalog jabatan, sehingga kursi kepala tiap satker diturunkan otomatis dan admin cukup satu langkah (pilih orang, tetap tercatat audit) untuk menetapkan kepala satker.

**Architecture:** Tambah kolom boolean `Jabatan.kepalaSatker` di katalog. "Kursi kepala satker X" menjadi query turunan: `FormasiJabatan` di satker X yang `jabatan.kepalaSatker = true`. `TetapkanKepalaSatker` (aksi manual + audit log, satu-satunya penulis `unit_kerja.kepala_id`) dipertahankan; hanya sumber "kursi kepala"-nya yang berpindah dari kolom `unit_kerja.formasi_kepala_id` ke turunan. Kolom `formasi_kepala_id`, use case `TandaiSlotKepala`, route-nya, dan pemilih slot di UI dihapus.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma 7 + `@prisma/adapter-pg` (client di `src/generated/prisma`), Vitest 4 (environment Node, `node:assert/strict`), Zod v4, design system `@bpsprovkaltara/design-system`.

**Spec:** `docs/superpowers/specs/2026-08-30-kepala-satker-dari-katalog-jabatan-design.md`

## Global Constraints

- **Agent tidak commit, push, atau menjalankan mutasi DB.** Langkah "Commit" di bawah adalah checkpoint — operator manusia yang menjalankan `git commit`. `pnpm db:migrate` dan `pnpm db:seed` dijalankan operator, bukan agent.
- **Clean Architecture:** domain (`src/core/`) tidak tahu Prisma/Next/HTTP. Use case mengembalikan `Promise<Result<T, DomainError>>`; kegagalan bisnis yang diharapkan tidak dilempar.
- **Urutan implementasi repo:** entity/port domain → test use case/helper → adapter Prisma + mapper → schema Zod → wiring `application/composition/` → Route V2 → UI. Task di bawah sudah disusun sesuai ini.
- **TDD:** test merah dulu, implementasi minimum, lalu refactor tanpa mengubah perilaku.
- **Nama migrasi:** `<YYYYMMDD><HHMMSS>_<snake_case_deskripsi>`, folder di `prisma/migrations/`. Pakai tanggal hari eksekusi. Contoh di plan ini memakai `20260902` — sesuaikan.
- **Prisma generate:** setelah edit `prisma/schema.prisma` jalankan `pnpm db:generate` (client di `src/generated/prisma`, gitignored — tidak di-commit). Type-check baru akurat setelah generate.
- **Nama jabatan kanonis kepala satker:** persis `"Kepala BPS Provinsi"` dan `"Kepala BPS Kabupaten Kota"` (tanpa garis miring — `normalisasiEjaanJabatan` melipat `Kabupaten/Kota` → `Kabupaten Kota`).
- **`unit_kerja.kepala_id` = scope data role KEPALA.** Jangan tambah jalur tulis baru. `resolveKepalaUnitScope` (`src/shared/lib/kepala-scope.ts`) tidak disentuh sama sekali.
- **Pesan error domain publik** tanpa stack/SQL/PII.
- Setiap task diakhiri `pnpm type-check` bersih dan test task-nya hijau. Verifikasi penuh ada di bagian akhir.

---

## File Structure

**Dibuat:**
- `prisma/migrations/20260902000000_jabatan_kepala_satker_flag/migration.sql` — tambah kolom + backfill (Task 2)
- `prisma/migrations/20260902010000_drop_unit_kerja_formasi_kepala_slot/migration.sql` — drop kolom lama (Task 7)
- `tests/kepemimpinan-unit.test.ts` — coverage helper turunan kursi kepala (Task 5)
- `docs/decisions/2026-08-30-kepala-satker-dari-katalog-jabatan.md` — ADR baru (Task 9)

**Dimodifikasi:**
- `prisma/schema.prisma` — `Jabatan.kepalaSatker` (Task 2); hapus `UnitKerja.formasiKepalaId` + relasi + back-relation di `FormasiJabatan` (Task 7)
- `src/shared/utils/jabatan.ts` — `deriveKepalaSatker()` (Task 1)
- `src/core/use-cases/jabatan/KatalogJabatan.ts` — `BuatJabatan` set `kepalaSatker` (Task 3)
- `src/shared/validations/jabatan.validation.ts` — `buatJabatanSchema.kepalaSatker` (Task 3); `unit-kerja.validation.ts` — hapus `tandaiSlotKepalaSchema` + type (Task 6)
- `prisma/seed.ts` — upsert jabatan set `kepalaSatker`; wiring demo lepas `formasiKepalaId` (Task 3)
- `src/core/repositories/IPetaJabatanRepository.ts` — snapshot types (Task 4)
- `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts` — query + mapping (Task 4)
- `src/core/use-cases/abk/PetaJabatan.ts` — `buildFullMap` turunkan `formasiKepalaId` (Task 4)
- `src/shared/lib/kepemimpinan-unit.ts` — turunkan kursi kepala (Task 5)
- `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx` — call-site (Task 5) + copy `KepemimpinanBody` (Task 8)
- `src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts` — anchor validasi turunan (Task 6)
- `src/application/composition/unit-kerja.ts` — hapus `resolveTandaiSlotKepalaUseCase` (Task 6)
- `src/core/entities/UnitKerja.ts` — hapus prop + getter `formasiKepalaId` (Task 6)
- `src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts` — hapus `formasiKepalaId` dari `mapToEntity` (Task 6)
- `src/infrastructure/database/repositories/PrismaFormasiJabatanRepository.ts` — `delete()` jadi soft-delete polos (Task 6)
- `src/core/repositories/IUnitKerjaRepository.ts` — perbarui komentar doc (Task 6)
- `src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx` — buang pemilih slot (Task 8)
- `CLAUDE.md`, `docs/glossary.md`, `docs/decisions/2026-08-23-penetapan-kepala-satker.md` (Task 9)

**Dihapus:**
- `src/core/use-cases/unit-kerja/TandaiSlotKepala.ts` (Task 6)
- `src/app/api/v1/unit-kerja/[id]/slot-kepala/` (folder, Task 6)

**Test fixtures disesuaikan** (hapus `formasiKepalaId` / tambah `kepalaSatker: false`):
- `tests/peta-jabatan.test.ts`, `tests/proyeksi-perencanaan.test.ts`, `tests/kesehatan-data-pegawai.test.ts` (Task 4)
- `tests/kepala-satker.test.ts`, `tests/unit-kerja-kepala-routes.test.ts`, `tests/delete-unit-kerja-guard.test.ts`, `tests/tim-kerja-crud.test.ts` (Task 6)

---

## Task 1: `deriveKepalaSatker` util

**Files:**
- Modify: `src/shared/utils/jabatan.ts` (setelah `deriveJenisJabatan`, ~baris 196)
- Test: `tests/nama-jabatan.test.ts` (tambah import + `describe` baru)

**Interfaces:**
- Produces: `deriveKepalaSatker(nama: string): boolean` — `true` bila nama kanonis (setelah `normalisasiEjaanJabatan`) adalah jabatan kepala satker BPS.

- [ ] **Step 1: Tulis test yang gagal**

Di `tests/nama-jabatan.test.ts`, tambahkan `deriveKepalaSatker` ke daftar import dari `../src/shared/utils/jabatan` (baris 3-10), lalu tambahkan blok ini setelah `describe("jenis jabatan dari nama kanonis", ...)` (setelah baris ~177):

```ts
describe("kepala satker dari nama kanonis", () => {
  it("menandai dua jabatan kepala BPS", () => {
    assert.equal(deriveKepalaSatker("Kepala BPS Provinsi"), true);
    assert.equal(deriveKepalaSatker("Kepala BPS Kabupaten Kota"), true);
  });

  it("menerima ejaan dengan garis miring lewat normalisasi", () => {
    assert.equal(deriveKepalaSatker("Kepala BPS Kabupaten/Kota"), true);
    assert.equal(deriveKepalaSatker("  Kepala  BPS  Provinsi  "), true);
  });

  it("tidak menandai kepala bagian di dalam satker", () => {
    assert.equal(deriveKepalaSatker("Kepala Bagian Umum"), false);
    assert.equal(deriveKepalaSatker("Kepala Subbagian Umum"), false);
  });

  it("tidak menandai jabatan non-kepala", () => {
    assert.equal(deriveKepalaSatker("Statistisi Ahli Muda"), false);
    assert.equal(deriveKepalaSatker("Pranata Komputer Terampil"), false);
    assert.equal(deriveKepalaSatker("Pengolah Data"), false);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm test -- tests/nama-jabatan.test.ts`
Expected: FAIL — `deriveKepalaSatker is not a function` / import error.

- [ ] **Step 3: Implementasi**

Di `src/shared/utils/jabatan.ts`, tambahkan setelah fungsi `deriveJenisJabatan` (setelah baris 196):

```ts
/**
 * Apakah nama jabatan ini adalah jabatan kepala satuan kerja BPS. Dipakai
 * untuk MENGISI flag `Jabatan.kepalaSatker` saat jabatan dibuat/di-seed —
 * bukan otoritas akhir, nilai di katalog bisa dikoreksi.
 *
 * Hanya dua jabatan yang benar: "Kepala BPS Provinsi" memimpin satker
 * provinsi, "Kepala BPS Kabupaten Kota" memimpin tiap satker kabupaten/kota.
 * "Kepala Bagian Umum" dan "Kepala Subbagian Umum" memimpin bagian DI DALAM
 * satker — bukan kepala satker, jadi tidak ditandai.
 */
export function deriveKepalaSatker(nama: string): boolean {
  const bersih = normalisasiEjaanJabatan(nama);
  return bersih === "Kepala BPS Provinsi" || bersih === "Kepala BPS Kabupaten Kota";
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm test -- tests/nama-jabatan.test.ts`
Expected: PASS.

- [ ] **Step 5: Type-check**

Run: `pnpm type-check`
Expected: bersih.

- [ ] **Step 6: Commit** (operator)

```bash
git add src/shared/utils/jabatan.ts tests/nama-jabatan.test.ts
git commit -m "feat(jabatan): tambah deriveKepalaSatker untuk flag kepala satker"
```

---

## Task 2: Kolom `Jabatan.kepalaSatker` + migrasi

**Files:**
- Modify: `prisma/schema.prisma` (model `Jabatan`, ~baris 275-299)
- Create: `prisma/migrations/20260902000000_jabatan_kepala_satker_flag/migration.sql`

**Interfaces:**
- Produces: kolom Prisma `Jabatan.kepalaSatker: boolean` (default `false`); `jabatan.kepala_satker` di DB, dengan dua baris katalog kepala di-backfill `true`.

- [ ] **Step 1: Edit schema**

Di `prisma/schema.prisma`, model `Jabatan`, tambahkan setelah baris `aktif Boolean @default(true)` (baris 287):

```prisma
  /// Jabatan kepala satuan kerja. Kursi kepala sebuah satker diturunkan dari
  /// flag ini (formasi di satker itu yang jabatannya `kepalaSatker`), bukan
  /// dari penanda per-satker. Diisi turunan `deriveKepalaSatker` saat dibuat,
  /// dapat dikoreksi. Lihat ADR 2026-08-30-kepala-satker-dari-katalog-jabatan.
  kepalaSatker     Boolean      @default(false) @map("kepala_satker")
```

- [ ] **Step 2: Buat file migrasi**

Buat `prisma/migrations/20260902000000_jabatan_kepala_satker_flag/migration.sql`:

```sql
-- Flag jabatan kepala satker. Kursi kepala tiap satker diturunkan dari flag
-- ini, menggantikan penanda per-satker unit_kerja.formasi_kepala_id.
ALTER TABLE "jabatan" ADD COLUMN "kepala_satker" BOOLEAN NOT NULL DEFAULT false;

UPDATE "jabatan" SET "kepala_satker" = true
  WHERE "nama" IN ('Kepala BPS Provinsi', 'Kepala BPS Kabupaten Kota');
```

- [ ] **Step 3: Generate client**

Run: `pnpm db:generate`
Expected: sukses; `Jabatan` di client punya `kepalaSatker`.

- [ ] **Step 4: Type-check**

Run: `pnpm type-check`
Expected: bersih (perubahan aditif — belum ada yang memakai kolom).

- [ ] **Step 5: Verifikasi migrasi (operator, opsional di DB dev)**

Run: `pnpm db:migrate` lalu di `pnpm db:studio` atau psql: `SELECT nama, kepala_satker FROM jabatan WHERE kepala_satker;`
Expected: dua baris — "Kepala BPS Provinsi", "Kepala BPS Kabupaten Kota".
Bila `migrate dev` menolak karena drift riwayat, STOP dan minta keputusan — jangan `--force` ([[db-dev-menara-pernah-db-push]]).

- [ ] **Step 6: Commit** (operator)

```bash
git add prisma/schema.prisma prisma/migrations/20260902000000_jabatan_kepala_satker_flag
git commit -m "feat(jabatan): kolom kepala_satker di katalog jabatan"
```

---

## Task 3: `BuatJabatan` + schema Zod + seed

**Files:**
- Modify: `src/core/use-cases/jabatan/KatalogJabatan.ts` (`BuatJabatanInput` ~baris 87-91, `BuatJabatan.execute` ~baris 119-135)
- Modify: `src/shared/validations/jabatan.validation.ts` (`buatJabatanSchema`)
- Modify: `prisma/seed.ts` (upsert jabatan ~baris 192-206; wiring demo ~baris 639-645)
- Test: `tests/katalog-jabatan.test.ts` (blok `describe("buat jabatan")`)

**Interfaces:**
- Consumes: `deriveKepalaSatker` (Task 1); kolom `Jabatan.kepalaSatker` (Task 2)
- Produces: `BuatJabatanInput.kepalaSatker?: boolean` (override opsional); `BuatJabatan` menulis `kepalaSatker` saat `tx.jabatan.create`.

- [ ] **Step 1: Tulis/ubah test yang gagal**

Di `tests/katalog-jabatan.test.ts`, blok `describe("buat jabatan")`:

Ubah assertion `dibuat[0]` pada test "menormalkan nama bersufiks unit..." (baris 63-68) menjadi:

```ts
    assert.deepEqual(dibuat[0], {
      nama: "Statistisi Ahli Pertama",
      rumpun: "Statistisi",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: "jenjang-pertama",
      kepalaSatker: false,
    });
```

Tambahkan test baru di dalam blok yang sama:

```ts
  it("menandai kepalaSatker turunan untuk jabatan kepala BPS", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => null },
        jenjangJabatan: { findUnique: async () => null },
        $transaction: async (fn: (tx: unknown) => unknown) =>
          fn({
            jabatan: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return { id: "j-kepala" };
              },
            },
            jabatanAlias: { create: async () => ({}) },
          }),
      })
    );

    const hasil = await useCase.execute({ nama: "Kepala BPS Kabupaten/Kota" });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].nama, "Kepala BPS Kabupaten Kota");
    assert.equal(dibuat[0].kepalaSatker, true);
  });

  it("menghormati override kepalaSatker eksplisit", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => null },
        jenjangJabatan: { findUnique: async () => null },
        $transaction: async (fn: (tx: unknown) => unknown) =>
          fn({
            jabatan: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return { id: "j-x" };
              },
            },
            jabatanAlias: { create: async () => ({}) },
          }),
      })
    );

    const hasil = await useCase.execute({
      nama: "Kepala BPS Provinsi",
      kepalaSatker: false,
    });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].kepalaSatker, false);
  });
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm test -- tests/katalog-jabatan.test.ts`
Expected: FAIL — `dibuat[0]` tidak punya `kepalaSatker`.

- [ ] **Step 3: Implementasi use case**

Di `src/core/use-cases/jabatan/KatalogJabatan.ts`:

Tambahkan import `deriveKepalaSatker` ke blok import dari `@/shared/utils/jabatan` (baris 15-21):

```ts
import {
  deriveJenisJabatan,
  deriveJenjang,
  deriveKepalaSatker,
  deriveRumpunJabatan,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "@/shared/utils/jabatan";
```

Ubah `BuatJabatanInput` (baris 87-91):

```ts
export interface BuatJabatanInput {
  nama: string;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  jenisJabatan?: JenisJabatan;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  kepalaSatker?: boolean;
}
```

Ubah `tx.jabatan.create` data (baris 120-128):

```ts
      const row = await tx.jabatan.create({
        data: {
          nama,
          rumpun: deriveRumpunJabatan(nama),
          jenisJabatan: input.jenisJabatan ?? deriveJenisJabatan(nama),
          jenjangJabatanId: jenjang?.id ?? null,
          kepalaSatker: input.kepalaSatker ?? deriveKepalaSatker(nama),
        },
        select: { id: true },
      });
```

- [ ] **Step 4: Implementasi schema Zod**

Di `src/shared/validations/jabatan.validation.ts`, `buatJabatanSchema`:

```ts
export const buatJabatanSchema = z.object({
  nama: z.string().min(1).max(255),
  /** Opsional: kosong berarti diturunkan dari nama. */
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  /** Opsional: kosong berarti diturunkan dari nama. */
  kepalaSatker: z.boolean().optional(),
});
```

- [ ] **Step 5: Implementasi seed**

Di `prisma/seed.ts`:

Tambahkan `deriveKepalaSatker` ke import dari `@/shared/utils/jabatan` (cari baris import — sekitar atas file).

Ubah upsert jabatan (baris 192-206) — tambahkan `kepalaSatker` di `create` dan `update`:

```ts
    const row = await prisma.jabatan.upsert({
      where: { nama: kanonis },
      create: {
        nama: kanonis,
        rumpun: deriveRumpunJabatan(kanonis),
        jenisJabatan: deriveJenisJabatan(kanonis),
        jenjangJabatanId: jenjang?.id ?? null,
        kepalaSatker: deriveKepalaSatker(kanonis),
      },
      update: {
        rumpun: deriveRumpunJabatan(kanonis),
        jenisJabatan: deriveJenisJabatan(kanonis),
        jenjangJabatanId: jenjang?.id ?? null,
        kepalaSatker: deriveKepalaSatker(kanonis),
      },
      select: { id: true },
    });
```

Ubah wiring demo (baris 639-645) — hapus `formasiKepalaId` dari `data`:

```ts
    await prisma.unitKerja.update({
      where: { id: unitProvinsi.id },
      data: {
        kepalaId: DEMO_IDS.kepalaProvinsi,
      },
    });
```

Perbarui komentar di baris 616-618 agar tidak menyebut "slot kepala ditandai eksplisit".

- [ ] **Step 6: Jalankan test + type-check**

Run: `pnpm test -- tests/katalog-jabatan.test.ts && pnpm type-check`
Expected: PASS + bersih.

- [ ] **Step 7: Commit** (operator)

```bash
git add src/core/use-cases/jabatan/KatalogJabatan.ts src/shared/validations/jabatan.validation.ts prisma/seed.ts tests/katalog-jabatan.test.ts
git commit -m "feat(jabatan): BuatJabatan & seed set flag kepalaSatker"
```

---

## Task 4: Turunkan kursi kepala di Peta Jabatan (sisi baca)

**Files:**
- Modify: `src/core/repositories/IPetaJabatanRepository.ts` (`PetaJabatanSatkerSnapshot` ~7-22, `PetaJabatanFormasiSnapshot` ~32-50)
- Modify: `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts` (`SatkerRow` ~24-30, `FormasiRow` ~31-38, `fetchBaselineCore` ~88-195, `buildBaseline` ~213-240)
- Modify: `src/core/use-cases/abk/PetaJabatan.ts` (`PetaSatker.formasiKepalaId` doc ~107-108, `buildFullMap` ~391-457)
- Test: `tests/peta-jabatan.test.ts`, `tests/proyeksi-perencanaan.test.ts`, `tests/kesehatan-data-pegawai.test.ts`

**Interfaces:**
- Consumes: kolom `Jabatan.kepalaSatker` (Task 2)
- Produces: `PetaJabatanFormasiSnapshot.kepalaSatker: boolean`; `PetaSatker.formasiKepalaId` tetap ada tapi diturunkan dari formasi berflag. `PetaJabatanSatkerSnapshot` **tidak lagi** punya `formasiKepalaId`.

- [ ] **Step 1: Ubah fixtures test → merah**

`tests/peta-jabatan.test.ts`: hapus baris `formasiKepalaId: null,` dari `satkerProvinsi` (baris 22) dan `satkerTarakan` (baris 29). Tambahkan `kepalaSatker: false,` ke SETIAP objek formasi di array `snapshot.formasi` (9 objek — setiap objek dengan `jabatanId:`). Untuk objek yang mewakili jabatan kepala (jika ada di fixture — cek `namaJabatan`), gunakan `kepalaSatker: true` bila memang mensimulasikan kursi kepala; default `false`.

`tests/proyeksi-perencanaan.test.ts`: hapus `formasiKepalaId: null,` dari `satkerA` (baris 27) dan `satkerB` (baris 34). Di `loadBaseline().formasi.map` (baris 88-105) tambahkan `kepalaSatker: false,` ke objek yang di-return.

`tests/kesehatan-data-pegawai.test.ts`: hapus `formasiKepalaId: null,` dari objek satker (baris 32). Tambahkan `kepalaSatker: false` ke setiap objek formasi dalam fixture snapshot-nya.

- [ ] **Step 2: Jalankan → merah**

Run: `pnpm test -- tests/peta-jabatan.test.ts tests/proyeksi-perencanaan.test.ts tests/kesehatan-data-pegawai.test.ts`
Expected: FAIL type/`tsc` — `PetaJabatanFormasiSnapshot` belum punya `kepalaSatker` (atau sebaliknya, error "object literal may only specify known properties" untuk `formasiKepalaId` jika type belum diubah). Jalankan `pnpm type-check` untuk melihat error tipe.

- [ ] **Step 3: Ubah snapshot types**

`src/core/repositories/IPetaJabatanRepository.ts`:

`PetaJabatanSatkerSnapshot` (baris 7-22) — hapus field `formasiKepalaId` beserta komentarnya, sisakan:

```ts
export interface PetaJabatanSatkerSnapshot {
  id: string;
  kode: string | null;
  nama: string;
  /**
   * Kepala satker tercatat saat ini — penentu scope data role KEPALA. Dibawa
   * ke sini supaya view bisa menandai ketimpangan antara kepala tercatat dan
   * pengisi kursi kepala yang sebenarnya.
   */
  kepalaId: string | null;
}
```

`PetaJabatanFormasiSnapshot` (baris 32-50) — tambahkan setelah `jenjangJabatan: string | null;`:

```ts
  /** Jabatan kursi ini adalah jabatan kepala satker (flag katalog). */
  kepalaSatker: boolean;
```

(`PetaJabatanBaseline.formasi` = `Omit<PetaJabatanFormasiSnapshot, "kebutuhan" | "adaKebutuhanTahunIni">` — otomatis ikut membawa `kepalaSatker`.)

- [ ] **Step 4: Ubah Prisma repository**

`src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts`:

`SatkerRow` (baris 24-30) — hapus `formasiKepalaId: string | null;`:

```ts
type SatkerRow = {
  id: string;
  kodeBps: string | null;
  name: string;
  kepalaId: string | null;
};
```

`FormasiRow` (baris 31-38) — tambahkan `kepalaSatker: boolean;`.

`fetchBaselineCore` — query `tx.unitKerja.findMany` `select` (baris 96-102): hapus `formasiKepalaId: true,`.

Query `tx.formasiJabatan.findMany` `select.jabatan` (baris 115-117): tambahkan `kepalaSatker: true`:

```ts
          jabatan: {
            select: {
              nama: true,
              jenisJabatan: true,
              jenjangJabatanId: true,
              kepalaSatker: true,
            },
          },
```

Ratakan formasi (baris 176-183) — tambahkan `kepalaSatker: row.jabatan.kepalaSatker,`.

`buildBaseline` (baris 213-240):
- `satker.map` (baris 214-220): hapus `formasiKepalaId: row.formasiKepalaId,`.
- `formasi.map` (baris 223-240): tambahkan `kepalaSatker: row.kepalaSatker,`.

- [ ] **Step 5: Ubah use case `PetaJabatan.buildFullMap`**

`src/core/use-cases/abk/PetaJabatan.ts`:

Ubah komentar `PetaSatker.formasiKepalaId` (baris 107):

```ts
  /**
   * Formasi kepala satker — diturunkan dari jabatan berflag `kepalaSatker` di
   * katalog, bukan penanda tersimpan. `null` bila satker belum punya kursi
   * "Kepala BPS ...".
   */
  formasiKepalaId: string | null;
```

Di `buildFullMap`, di dalam `snapshot.satker.map((satker) => { ... })`, sebelum `return {` (sekitar baris 433), tambahkan:

```ts
    const formasiKepalaId =
      snapshot.formasi.find(
        (row) => row.satkerId === satker.id && row.kepalaSatker
      )?.id ?? null;
```

Ubah baris `formasiKepalaId: satker.formasiKepalaId,` (baris 437) menjadi `formasiKepalaId,`.

- [ ] **Step 6: Jalankan test + type-check**

Run: `pnpm type-check && pnpm test -- tests/peta-jabatan.test.ts tests/proyeksi-perencanaan.test.ts tests/kesehatan-data-pegawai.test.ts tests/pohon-unit-kerja.test.ts`
Expected: bersih + PASS. `pohon-unit-kerja.test.ts` tetap hijau tanpa diubah (`PetaSatker.formasiKepalaId` dan `kepalaOptions` masih ada).

- [ ] **Step 7: Commit** (operator)

```bash
git add src/core/repositories/IPetaJabatanRepository.ts src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts src/core/use-cases/abk/PetaJabatan.ts tests/peta-jabatan.test.ts tests/proyeksi-perencanaan.test.ts tests/kesehatan-data-pegawai.test.ts
git commit -m "refactor(peta-jabatan): turunkan kursi kepala dari flag katalog"
```

---

## Task 5: `ringkasKepemimpinanUnit` turunkan kursi kepala

**Files:**
- Modify: `src/shared/lib/kepemimpinan-unit.ts` (seluruh `ringkasKepemimpinanUnit` + type `UnitRingkas`)
- Modify: `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx` (call-site baris 59-65)
- Create: `tests/kepemimpinan-unit.test.ts`

**Interfaces:**
- Consumes: kolom `Jabatan.kepalaSatker` (Task 2)
- Produces: `ringkasKepemimpinanUnit(prisma, units: { id: string; kepalaId: string | null }[], pada?: Date)` — argumen `formasiKepalaId` dihapus. `KepemimpinanUnit` shape tetap (`namaKepala`, `namaSlot`, `pengisiSlot`, `drift`).

- [ ] **Step 1: Tulis test yang gagal** — `tests/kepemimpinan-unit.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ringkasKepemimpinanUnit } from "../src/shared/lib/kepemimpinan-unit";
import type { PrismaClient } from "../src/generated/prisma/client";

const asPrisma = (fake: Record<string, unknown>) => fake as unknown as PrismaClient;
const pada = new Date("2026-08-23T00:00:00.000Z");

function fakePrisma(opts: {
  kepalaFormasi?: Array<{ id: string; satkerId: string; jabatan: { nama: string } }>;
  kepala?: Array<{ id: string; namaLengkap: string }>;
  penugasan?: Array<{
    formasiJabatanId: string;
    tglMulai: Date | null;
    tglSelesai: Date | null;
    pegawai: { id: string; namaLengkap: string };
  }>;
}) {
  return asPrisma({
    formasiJabatan: { findMany: async () => opts.kepalaFormasi ?? [] },
    pegawai: { findMany: async () => opts.kepala ?? [] },
    penugasanJabatan: { findMany: async () => opts.penugasan ?? [] },
  });
}

describe("ringkasKepemimpinanUnit", () => {
  it("namaSlot dari jabatan kepala turunan; drift false saat kepala mengisi", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({
        kepalaFormasi: [
          { id: "f-kepala", satkerId: "u1", jabatan: { nama: "Kepala BPS Kabupaten Kota" } },
        ],
        kepala: [{ id: "budi", namaLengkap: "Budi" }],
        penugasan: [
          {
            formasiJabatanId: "f-kepala",
            tglMulai: new Date("2026-01-01"),
            tglSelesai: null,
            pegawai: { id: "budi", namaLengkap: "Budi" },
          },
        ],
      }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );

    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, "Kepala BPS Kabupaten Kota");
    assert.equal(u1.namaKepala, "Budi");
    assert.equal(u1.drift, false);
  });

  it("drift true saat kepala tercatat bukan pengisi kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({
        kepalaFormasi: [
          { id: "f-kepala", satkerId: "u1", jabatan: { nama: "Kepala BPS Kabupaten Kota" } },
        ],
        kepala: [{ id: "budi", namaLengkap: "Budi" }],
        penugasan: [
          {
            formasiJabatanId: "f-kepala",
            tglMulai: new Date("2026-01-01"),
            tglSelesai: null,
            pegawai: { id: "sari", namaLengkap: "Sari" },
          },
        ],
      }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );
    assert.equal(hasil.get("u1")!.drift, true);
  });

  it("namaSlot null & drift false saat satker belum punya kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({ kepalaFormasi: [], kepala: [{ id: "budi", namaLengkap: "Budi" }] }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );
    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, null);
    assert.equal(u1.drift, false);
  });
});
```

- [ ] **Step 2: Jalankan → merah**

Run: `pnpm test -- tests/kepemimpinan-unit.test.ts`
Expected: FAIL — argumen lama masih menuntut `formasiKepalaId` / query lama.

- [ ] **Step 3: Implementasi** — ganti isi `src/shared/lib/kepemimpinan-unit.ts` dari baris 21 ke bawah:

```ts
type UnitRingkas = {
  id: string;
  kepalaId: string | null;
};

/**
 * Ringkasan kepemimpinan untuk sekumpulan unit dalam sedikit query, dipakai
 * bersama oleh daftar dan halaman detail unit kerja agar keduanya tidak
 * menghitung "siapa kepala, dan apakah masih cocok" dengan cara berbeda.
 *
 * Kursi kepala tiap satker diturunkan: formasi di satker itu yang jabatannya
 * berflag `kepalaSatker` di katalog. Tidak ada penanda tersimpan.
 */
export async function ringkasKepemimpinanUnit(
  prisma: PrismaClient,
  units: UnitRingkas[],
  pada: Date = new Date()
): Promise<Map<string, KepemimpinanUnit>> {
  const unitIds = units.map((unit) => unit.id);
  const kepalaIds = units
    .map((unit) => unit.kepalaId)
    .filter((id): id is string => id !== null);

  const kepalaFormasiRows = unitIds.length
    ? await prisma.formasiJabatan.findMany({
        where: {
          satkerId: { in: unitIds },
          deletedAt: null,
          jabatan: { kepalaSatker: true },
        },
        select: {
          id: true,
          satkerId: true,
          jabatan: { select: { nama: true } },
        },
      })
    : [];

  // Satu kursi kepala per satker; kalau ada lebih (data tidak konsisten) ambil
  // yang pertama secara deterministik.
  const kepalaFormasiBySatker = new Map<string, { id: string; nama: string }>();
  for (const row of kepalaFormasiRows) {
    if (!kepalaFormasiBySatker.has(row.satkerId)) {
      kepalaFormasiBySatker.set(row.satkerId, {
        id: row.id,
        nama: row.jabatan.nama,
      });
    }
  }
  const slotIds = [...kepalaFormasiBySatker.values()].map((v) => v.id);

  const [kepalaRows, penugasanRows] = await Promise.all([
    kepalaIds.length
      ? prisma.pegawai.findMany({
          where: { id: { in: kepalaIds } },
          select: { id: true, namaLengkap: true },
        })
      : Promise.resolve([]),
    slotIds.length
      ? prisma.penugasanJabatan.findMany({
          where: { formasiJabatanId: { in: slotIds } },
          select: {
            formasiJabatanId: true,
            tglMulai: true,
            tglSelesai: true,
            pegawai: { select: { id: true, namaLengkap: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const namaKepalaById = new Map(
    kepalaRows.map((row) => [row.id, row.namaLengkap])
  );

  const pengisiBySlot = new Map<
    string,
    Array<{ id: string; namaLengkap: string }>
  >();
  for (const row of penugasanRows) {
    if (!effectiveOnDate(row, pada)) continue;
    const list = pengisiBySlot.get(row.formasiJabatanId) ?? [];
    if (!list.some((p) => p.id === row.pegawai.id)) {
      list.push({ id: row.pegawai.id, namaLengkap: row.pegawai.namaLengkap });
    }
    pengisiBySlot.set(row.formasiJabatanId, list);
  }

  const hasil = new Map<string, KepemimpinanUnit>();
  for (const unit of units) {
    const kepalaFormasi = kepalaFormasiBySatker.get(unit.id) ?? null;
    const pengisiSlot = kepalaFormasi
      ? (pengisiBySlot.get(kepalaFormasi.id) ?? [])
      : [];
    hasil.set(unit.id, {
      namaKepala: unit.kepalaId
        ? (namaKepalaById.get(unit.kepalaId) ?? null)
        : null,
      namaSlot: kepalaFormasi?.nama ?? null,
      pengisiSlot,
      // Tanpa kursi kepala di satker tidak ada pembanding — bukan drift, itu
      // keadaan "data formasi belum lengkap".
      drift:
        unit.kepalaId !== null &&
        kepalaFormasi !== null &&
        !pengisiSlot.some((p) => p.id === unit.kepalaId),
    });
  }
  return hasil;
}
```

Perbarui komentar `KepemimpinanUnit.namaSlot` (baris 7-8):

```ts
  /** Nama jabatan kepala satker turunan dari katalog; `null` bila satker belum punya kursi "Kepala BPS ...". */
  namaSlot: string | null;
```

- [ ] **Step 4: Ubah call-site profil unit**

`src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx`, baris 59-65:

```ts
    ringkasKepemimpinanUnit(prisma, [
      {
        id: unit.id,
        kepalaId: unit.kepalaId,
      },
    ]),
```

- [ ] **Step 5: Jalankan test + type-check**

Run: `pnpm type-check && pnpm test -- tests/kepemimpinan-unit.test.ts`
Expected: bersih + PASS.

- [ ] **Step 6: Commit** (operator)

```bash
git add src/shared/lib/kepemimpinan-unit.ts src/app/\(dashboard\)/\(kepegawaian\)/unit-kerja/\[id\]/page.tsx tests/kepemimpinan-unit.test.ts
git commit -m "refactor(unit-kerja): kepemimpinan-unit turunkan kursi kepala dari katalog"
```

---

## Task 6: Permukaan tulis kepala satker — anchor turunan, hapus `TandaiSlotKepala`

**Files:**
- Modify: `src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts`
- Delete: `src/core/use-cases/unit-kerja/TandaiSlotKepala.ts`
- Delete: `src/app/api/v1/unit-kerja/[id]/slot-kepala/route.ts` (+ folder)
- Modify: `src/application/composition/unit-kerja.ts` (baris 14, 43-45)
- Modify: `src/shared/validations/unit-kerja.validation.ts` (baris 30-33, 51)
- Modify: `src/core/entities/UnitKerja.ts` (baris 10-15 prop, 58-60 getter)
- Modify: `src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts` (`mapToEntity` baris 14-48)
- Modify: `src/infrastructure/database/repositories/PrismaFormasiJabatanRepository.ts` (`delete()` baris 111-132)
- Modify: `src/core/repositories/IUnitKerjaRepository.ts` (komentar baris 22-28)
- Test: `tests/kepala-satker.test.ts` (rewrite), `tests/unit-kerja-kepala-routes.test.ts`, `tests/delete-unit-kerja-guard.test.ts` (baris 26), `tests/tim-kerja-crud.test.ts` (baris 82)

**Interfaces:**
- Consumes: kolom `Jabatan.kepalaSatker` (Task 2)
- Produces: `TetapkanKepalaSatker.execute(input)` tak berubah signature; validasi internal memakai kursi kepala turunan. `TandaiSlotKepala` dan `resolveTandaiSlotKepalaUseCase` **tidak ada lagi**. `UnitKerja` entity **tidak lagi** punya `formasiKepalaId`.

- [ ] **Step 1: Rewrite `tests/kepala-satker.test.ts` → merah**

Ganti seluruh isi file dengan:

```ts
/**
 * Unit test: TetapkanKepalaSatker.
 *
 * `unit_kerja.kepala_id` menentukan scope data role KEPALA, jadi yang diuji
 * bukan cuma happy path tapi setiap jalan pintas yang bisa memberi akses ke
 * orang yang salah:
 *
 * - pegawai yang tidak sedang mengisi kursi kepala tidak boleh jadi kepala —
 *   inilah yang membuat "penetapan hanya lewat peta jabatan" punya gigi;
 * - kepala tidak bisa ditetapkan sebelum satker punya formasi jabatan kepala;
 * - pencabutan (`null`) selalu boleh, tanpa syarat penugasan;
 * - setiap penulisan menghasilkan satu baris audit di transaksi yang sama.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { TetapkanKepalaSatker } from "../src/core/use-cases/unit-kerja/TetapkanKepalaSatker";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

const UNIT_ID = "unit-nunukan";
const FORMASI_KEPALA = "formasi-kepala-nunukan";
const PEGAWAI_ID = "pegawai-budi";
const pada = new Date("2026-08-23T00:00:00.000Z");

function unitEntity(
  overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}
) {
  return UnitKerja.reconstitute({
    id: UNIT_ID,
    code: "6504",
    name: "BPS Kabupaten Nunukan",
    level: 1,
    parentId: null,
    kepalaId: null,
    sortOrder: 1,
    kodeBps: "6504",
    kodeOrg: "92800",
    jenisSatker: "KABUPATEN",
    createdById: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
    ...overrides,
  });
}

function fakeRepo(entity: UnitKerja | null = unitEntity()): IUnitKerjaRepository {
  return {
    async findById() {
      return entity;
    },
    async findByCode() {
      return null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async create() {
      throw new Error("tidak dipakai");
    },
    async update() {
      throw new Error("tidak dipakai");
    },
    async delete() {},
    async findActiveDependents() {
      return { hasChildUnit: false, hasPegawai: false };
    },
  };
}

type Written = {
  updates: Array<Record<string, unknown>>;
  audits: Array<{
    entity: string;
    entityId: string;
    action: string;
    actorId: string | null;
  }>;
};

function emptyWritten(): Written {
  return { updates: [], audits: [] };
}

function fakePrisma(opts: {
  unit?: { id: string; kepalaId: string | null } | null;
  kursiKepala?: { id: string } | null;
  pegawai?: { id: string; namaLengkap: string; status: StatusPegawai } | null;
  penugasan?: Array<{
    pegawaiId: string;
    tglMulai: Date | null;
    tglSelesai: Date | null;
  }>;
  written: Written;
}): PrismaClient {
  const unit =
    opts.unit === undefined ? { id: UNIT_ID, kepalaId: null } : opts.unit;
  const kursiKepala =
    opts.kursiKepala === undefined ? { id: FORMASI_KEPALA } : opts.kursiKepala;

  return {
    unitKerja: {
      findFirst: async () => unit,
    },
    formasiJabatan: {
      findFirst: async () => kursiKepala,
    },
    pegawai: {
      findFirst: async () => opts.pegawai ?? null,
    },
    penugasanJabatan: {
      findMany: async () => opts.penugasan ?? [],
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        unitKerja: {
          update: async (args: { data: Record<string, unknown> }) => {
            opts.written.updates.push(args.data);
            return { id: UNIT_ID, ...args.data };
          },
        },
        auditLog: {
          create: async (args: {
            data: {
              entity: string;
              entityId: string;
              action: string;
              actorId: string | null;
            };
          }) => {
            opts.written.audits.push(args.data);
            return args.data;
          },
        },
      }),
  } as unknown as PrismaClient;
}

describe("TetapkanKepalaSatker", () => {
  it("menetapkan pegawai yang sedang mengisi jabatan kepala satker", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [
        { pegawaiId: PEGAWAI_ID, tglMulai: new Date("2026-01-01"), tglSelesai: null },
      ],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      actorId: "user-admin",
      pada,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ kepalaId: PEGAWAI_ID }]);
    assert.equal(written.audits.length, 1);
    assert.equal(written.audits[0].entity, "unit_kerja");
    assert.equal(written.audits[0].entityId, UNIT_ID);
    assert.equal(written.audits[0].actorId, "user-admin");
  });

  it("menolak pegawai yang tidak sedang mengisi jabatan kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [
        { pegawaiId: "pegawai-lain", tglMulai: new Date("2026-01-01"), tglSelesai: null },
      ],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak penugasan yang sudah berakhir sebelum tanggal acuan", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [
        {
          pegawaiId: PEGAWAI_ID,
          tglMulai: new Date("2025-01-01"),
          tglSelesai: new Date("2026-06-30"),
        },
      ],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak bila satker belum punya formasi jabatan kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      kursiKepala: null,
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak pegawai nonaktif walau mengisi kursi kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.CUTI,
      },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("mencabut kepala tanpa syarat penugasan", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: PEGAWAI_ID },
      kursiKepala: null,
      penugasan: [],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: null,
      actorId: "user-admin",
      pada,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ kepalaId: null }]);
    assert.equal(written.audits.length, 1);
  });

  it("menolak unit yang tidak ada", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ unit: null, written });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo(null)).execute({
      unitKerjaId: "unit-hantu",
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.updates, []);
  });
});
```

- [ ] **Step 2: Jalankan → merah**

Run: `pnpm test -- tests/kepala-satker.test.ts`
Expected: FAIL — `assertPegawaiMengisiSlot` masih baca `unit.formasiKepalaId`; kasus "belum punya formasi jabatan kepala" belum ada.

- [ ] **Step 3: Ubah `TetapkanKepalaSatker`**

`src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts`:

Ubah `select` unit di `execute` (baris 47-50):

```ts
    const unit = await this.prisma.unitKerja.findFirst({
      where: { id: input.unitKerjaId, deletedAt: null },
      select: { id: true, kepalaId: true },
    });
```

Ubah pemanggilan guard (baris 60-67) — kirim `input.unitKerjaId`:

```ts
    const calonKepalaId = input.pegawaiId;
    if (calonKepalaId !== null) {
      const guard = await this.assertPegawaiMengisiSlot(
        input.unitKerjaId,
        calonKepalaId,
        input.pada ?? new Date()
      );
      if (guard) return err(guard);
    }
```

Ubah teks `catatan` audit (baris 81-85):

```ts
        catatan:
          input.pegawaiId === null
            ? "Kepala satker dicabut."
            : "Kepala satker ditetapkan.",
```

Ganti `assertPegawaiMengisiSlot` (baris 92-131) seluruhnya:

```ts
  /** `null` bila lolos; `DomainError` bila ada aturan yang dilanggar. */
  private async assertPegawaiMengisiSlot(
    unitKerjaId: string,
    pegawaiId: string,
    pada: Date
  ): Promise<DomainError | null> {
    // Kursi kepala satker diturunkan: formasi di satker ini yang jabatannya
    // berflag `kepalaSatker` di katalog.
    const kursiKepala = await this.prisma.formasiJabatan.findFirst({
      where: {
        satkerId: unitKerjaId,
        deletedAt: null,
        jabatan: { kepalaSatker: true },
      },
      select: { id: true },
    });
    if (!kursiKepala) {
      return new ValidationError(
        "Belum ada formasi jabatan kepala di satker ini. Tambahkan formasinya dulu di Peta Jabatan."
      );
    }

    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, namaLengkap: true, status: true },
    });
    if (!pegawai) {
      return new NotFoundError(`Pegawai "${pegawaiId}" tidak ditemukan.`);
    }
    if (pegawai.status !== StatusPegawai.AKTIF) {
      return new ValidationError(
        "Hanya pegawai berstatus aktif yang dapat ditetapkan sebagai kepala satker."
      );
    }

    const penugasan = await this.prisma.penugasanJabatan.findMany({
      where: { formasiJabatanId: kursiKepala.id },
      select: { pegawaiId: true, tglMulai: true, tglSelesai: true },
    });
    const mengisi = penugasan.some(
      (row) => row.pegawaiId === pegawaiId && effectiveOnDate(row, pada)
    );
    if (!mengisi) {
      return new ConflictError(
        `${pegawai.namaLengkap} tidak sedang mengisi jabatan kepala satker ini. Buat penugasannya lebih dulu di Peta Jabatan.`
      );
    }

    return null;
  }
```

Perbarui juga docstring class (baris 24-37) — hapus paragraf soal "import ABK menulis penugasan_jabatan"; ganti dengan alasan gerbang manual tetap: penetapan hanya lewat aksi admin tercatat, tidak diturunkan otomatis dari penugasan.

- [ ] **Step 4: Hapus `TandaiSlotKepala` + jejaknya**

```bash
git rm src/core/use-cases/unit-kerja/TandaiSlotKepala.ts
git rm -r "src/app/api/v1/unit-kerja/[id]/slot-kepala"
```

`src/application/composition/unit-kerja.ts`: hapus baris 14 (`import { TandaiSlotKepala } ...`) dan baris 43-45 (`export function resolveTandaiSlotKepalaUseCase() ...`).

`src/shared/validations/unit-kerja.validation.ts`: hapus baris 30-33 (`tandaiSlotKepalaSchema` + komentarnya) dan baris 51 (`export type TandaiSlotKepalaInput ...`).

`src/core/repositories/IUnitKerjaRepository.ts`: ubah komentar baris 22-28 — hapus sebutan `formasiKepalaId` dan `TandaiSlotKepala`:

```ts
/**
 * `kepalaId` sengaja TIDAK ada di sini. Kolom itu menentukan scope data role
 * KEPALA, jadi ditulis hanya lewat `TetapkanKepalaSatker` yang memvalidasi dan
 * mencatat audit log. Membiarkannya lewat update generik berarti semua
 * pemeriksaan itu bisa dilewati oleh satu PATCH biasa.
 */
```

- [ ] **Step 5: Hapus prop `formasiKepalaId` dari entity + mapper**

`src/core/entities/UnitKerja.ts`: hapus baris 10-15 (komentar + `formasiKepalaId: string | null;` di `UnitKerjaProps`) dan getter baris 58-60 (`get formasiKepalaId() ...`).

`src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts`: di `mapToEntity` hapus `formasiKepalaId: string | null;` dari tipe parameter (baris 21) dan baris `formasiKepalaId: raw.formasiKepalaId,` dari `UnitKerja.reconstitute` (baris 38).

- [ ] **Step 6: Sederhanakan `PrismaFormasiJabatanRepository.delete`**

`src/infrastructure/database/repositories/PrismaFormasiJabatanRepository.ts`, baris 111-132:

```ts
  /**
   * Soft delete — kursi tetap ada untuk relasi historis, hanya `deletedAt`
   * diisi. Kursi kepala satker diturunkan dari flag katalog, jadi menghapus
   * formasi kepala membuat turunan itu `null` dan penetapan kepala ditolak
   * sampai formasinya ada lagi (sengaja — akses data tidak dicabut senyap).
   */
  async delete(id: string): Promise<void> {
    await this.prisma.formasiJabatan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
```

- [ ] **Step 7: Sisir sisa fixture `formasiKepalaId`**

`tests/unit-kerja-kepala-routes.test.ts`:
- Hapus `tandaiSlotExecute: vi.fn(),` dari `vi.hoisted` (baris 23).
- Hapus `resolveTandaiSlotKepalaUseCase: () => ({ execute: mocks.tandaiSlotExecute }),` dari `vi.mock("@/application/composition/unit-kerja", ...)` (baris 37).
- Hapus `import { PUT as PUT_SLOT } from "../src/app/api/v1/unit-kerja/[id]/slot-kepala/route";` (baris 44).
- Hapus `formasiKepalaId: null,` dari `unitJson` (baris 58).
- Hapus `mocks.tandaiSlotExecute.mockResolvedValue({...})` dari `beforeEach` (baris 89-92).
- Hapus seluruh blok `describe("PUT /api/v1/unit-kerja/[id]/slot-kepala", ...)` (baris 132-169).

`tests/delete-unit-kerja-guard.test.ts`: hapus `formasiKepalaId: null,` (baris 26).
`tests/tim-kerja-crud.test.ts`: hapus `formasiKepalaId: null,` (baris 82).

- [ ] **Step 8: Jalankan test task + type-check**

Run: `pnpm type-check`
Expected: bersih. Bila muncul error "Property 'formasiKepalaId' does not exist" di tempat lain — grep `formasiKepalaId` di `src/` dan perbaiki (seharusnya sudah nihil setelah Task 4-6).

Run: `pnpm test -- tests/kepala-satker.test.ts tests/unit-kerja-kepala-routes.test.ts tests/delete-unit-kerja-guard.test.ts tests/tim-kerja-crud.test.ts tests/pohon-unit-kerja.test.ts`
Expected: PASS.

- [ ] **Step 9: Commit** (operator)

```bash
git add -A
git commit -m "refactor(kepala-satker): anchor validasi ke kursi turunan, hapus TandaiSlotKepala"
```

---

## Task 7: Drop kolom `unit_kerja.formasi_kepala_id`

**Files:**
- Modify: `prisma/schema.prisma` (model `UnitKerja` baris 215-225, 239; model `FormasiJabatan` — back-relation `unitDipimpin`)
- Create: `prisma/migrations/20260902010000_drop_unit_kerja_formasi_kepala_slot/migration.sql`

**Interfaces:**
- Consumes: tidak ada kode lagi yang membaca `formasi_kepala_id` (dipastikan Task 4-6).
- Produces: kolom & FK `unit_kerja.formasi_kepala_id` hilang dari DB dan schema.

- [ ] **Step 1: Edit schema**

`prisma/schema.prisma`, model `UnitKerja`:
- Hapus komentar baris 215-224 dan baris `formasiKepalaId String? @map("formasi_kepala_id")` (baris 225).
- Hapus baris relasi `formasiKepala FormasiJabatan? @relation("UnitKerjaFormasiKepala", ...)` (baris 239).

Model `FormasiJabatan`: hapus baris back-relation `unitDipimpin UnitKerja[] @relation("UnitKerjaFormasiKepala")` beserta komentarnya.

- [ ] **Step 2: Buat file migrasi**

`prisma/migrations/20260902010000_drop_unit_kerja_formasi_kepala_slot/migration.sql`:

```sql
-- Penanda kursi kepala per-satker digantikan turunan dari Jabatan.kepala_satker.
ALTER TABLE "unit_kerja" DROP CONSTRAINT "unit_kerja_formasi_kepala_id_fkey";
ALTER TABLE "unit_kerja" DROP COLUMN "formasi_kepala_id";
```

- [ ] **Step 3: Generate + type-check**

Run: `pnpm db:generate && pnpm type-check`
Expected: bersih. Client `UnitKerja` tak lagi punya `formasiKepalaId`; tidak ada referensi tersisa.

- [ ] **Step 4: Verifikasi migrasi (operator, DB dev)**

Run: `pnpm db:migrate`
Expected: kedua migrasi (Task 2 & 7) applied. `\d unit_kerja` tidak lagi menampilkan `formasi_kepala_id`.

- [ ] **Step 5: Commit** (operator)

```bash
git add prisma/schema.prisma prisma/migrations/20260902010000_drop_unit_kerja_formasi_kepala_slot
git commit -m "refactor(unit-kerja): drop kolom formasi_kepala_id"
```

---

## Task 8: UI — sederhanakan panel kepala satker

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx` (rewrite)
- Modify: `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx` (`KepemimpinanBody` baris 211-288)

**Interfaces:**
- Consumes: `PetaSatker.formasiKepalaId` (turunan, Task 4), `PetaSatker.kepalaOptions` — via props `formasiKepalaId` + `formasiOptions` yang sudah diteruskan `peta-jabatan-view.tsx` (tidak diubah).
- Produces: panel tanpa pemilih slot; hanya `PUT /api/v1/unit-kerja/{id}/kepala`.

Buka skill `impeccable` sebelum menyentuh file `src/components/` / `page.tsx` UI.

- [ ] **Step 1: Rewrite `kepala-satker-panel.tsx`**

Ganti seluruh isi file dengan:

```tsx
"use client";

import { useState } from "react";
import { AlertTriangle, Crown } from "lucide-react";
import { Button, StatusBadge } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { FormField } from "@/components/forms/FormField";
import { SelectInput } from "@/components/forms/inputs";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

export type KepalaSatkerFormasiOption = {
  id: string;
  namaJabatan: string;
  pengisi: Array<{ id: string; namaLengkap: string }>;
};

const KOSONG = "";

/**
 * Pengelolaan kepala satker di header blok satker pada Peta Jabatan.
 *
 * Kursi kepala satker tidak lagi ditandai per satker — ia diturunkan dari
 * jabatan berflag `kepalaSatker` di katalog. Panel ini hanya menetapkan
 * ORANG yang menduduki kursi itu sebagai kepala tercatat (`kepala_id`), aksi
 * yang menentukan data apa yang bisa dilihat role KEPALA dan dicatat di audit
 * log.
 *
 * Panel ini juga tempat peringatan ketimpangan muncul: kalau kepala tercatat
 * bukan lagi pengisi kursi kepala, itu harus terlihat di tempat admin bekerja.
 */
export function KepalaSatkerPanel({
  satkerId,
  satkerNama,
  formasiKepalaId,
  kepalaId,
  namaKepala,
  formasiOptions,
}: {
  satkerId: string;
  satkerNama: string;
  /** Id kursi kepala satker — turunan dari katalog; `null` bila belum ada. */
  formasiKepalaId: string | null;
  kepalaId: string | null;
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  formasiOptions: KepalaSatkerFormasiOption[];
}) {
  const kursiKepala =
    formasiOptions.find((f) => f.id === formasiKepalaId) ?? null;
  const kepalaMengisiKursi =
    kepalaId !== null &&
    (kursiKepala?.pengisi ?? []).some((p) => p.id === kepalaId);
  const drift = kepalaId !== null && kursiKepala !== null && !kepalaMengisiKursi;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Crown className="h-4 w-4" aria-hidden />
        Kepala satker:
        {namaKepala ? (
          <span className="font-medium text-content-primary">{namaKepala}</span>
        ) : (
          <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
        )}
      </span>

      {kursiKepala === null ? (
        <StatusBadge variant="outline">
          Belum ada formasi jabatan kepala di satker ini
        </StatusBadge>
      ) : (
        <span className="text-xs text-muted-foreground">
          Jabatan kepala: {kursiKepala.namaJabatan}
        </span>
      )}

      {drift && (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-warning"
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          Kepala tercatat bukan pengisi jabatan kepala saat ini
        </span>
      )}

      <FormDrawer
        trigger={
          <Button variant="outline" size="sm">
            Kelola Kepala Satker
          </Button>
        }
        title={`Kepala Satker — ${satkerNama}`}
        description="Kepala satker menentukan data apa yang dapat dilihat role KEPALA untuk satker ini."
      >
        {(close) => (
          <KepalaSatkerForm
            satkerId={satkerId}
            satkerNama={satkerNama}
            kursiKepala={kursiKepala}
            kepalaId={kepalaId}
            onDone={close}
          />
        )}
      </FormDrawer>
    </div>
  );
}

function KepalaSatkerForm({
  satkerId,
  satkerNama,
  kursiKepala,
  kepalaId,
  onDone,
}: {
  satkerId: string;
  satkerNama: string;
  kursiKepala: KepalaSatkerFormasiOption | null;
  kepalaId: string | null;
  onDone: () => void;
}) {
  const [pegawaiDipilih, setPegawaiDipilih] = useState(kepalaId ?? KOSONG);

  const pengisi = kursiKepala?.pengisi ?? [];

  const kepalaSubmit = useApiSubmit<{ pegawaiId: string | null }>({
    url: `/api/v1/unit-kerja/${satkerId}/kepala`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });

  const calonKepala = pengisi.find((p) => p.id === pegawaiDipilih) ?? null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void kepalaSubmit.submit({
          pegawaiId: pegawaiDipilih === KOSONG ? null : pegawaiDipilih,
        });
      }}
      className="space-y-6"
    >
      <StatusBanner status={kepalaSubmit.status} error={kepalaSubmit.error} />

      <FormField
        label="Kepala satker"
        hint={
          kursiKepala === null
            ? "Satker ini belum punya formasi jabatan kepala. Tambahkan formasinya lebih dulu dari Peta Jabatan."
            : pengisi.length === 0
              ? "Jabatan kepala ini belum ada pengisinya. Buat penugasannya lebih dulu dari halaman detail formasi."
              : "Hanya pegawai yang sedang mengisi jabatan kepala satker yang dapat dipilih."
        }
      >
        <SelectInput
          value={pegawaiDipilih}
          disabled={kursiKepala === null || pengisi.length === 0}
          onChange={(e) => setPegawaiDipilih(e.target.value)}
        >
          <option value={KOSONG}>— Belum ditetapkan —</option>
          {pengisi.map((p) => (
            <option key={p.id} value={p.id}>
              {p.namaLengkap}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <p className="text-xs text-muted-foreground">
        {calonKepala
          ? `${calonKepala.namaLengkap} akan dapat melihat seluruh data ${satkerNama}.`
          : `Kepala satker ${satkerNama} akan dikosongkan; akses dashboard KEPALA untuk satker ini dicabut.`}
      </p>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={kepalaSubmit.status === "loading"}>
          Simpan
        </SubmitButton>
      </div>
    </form>
  );
}
```

Catatan: `peta-jabatan-view.tsx` tetap meneruskan `formasiKepalaId={satker.formasiKepalaId}` dan `formasiOptions={satker.kepalaOptions}` — tidak diubah.

- [ ] **Step 2: Perbarui copy `KepemimpinanBody`**

`src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx`:

Ubah docstring (baris 211-216):

```ts
/**
 * Tiga keadaan yang masing-masing perlu penjelasan sendiri: satker belum punya
 * formasi jabatan kepala, formasi ada tapi kosong, dan kepala tercatat yang
 * sudah tidak cocok dengan pengisi. Menyamakan ketiganya jadi "—"
 * menyembunyikan justru kondisi yang berkonsekuensi akses.
 */
```

Ubah label + badge "Formasi jabatan kepala" (baris 246-255):

```tsx
        <div>
          <dt className="text-xs text-muted-foreground">Jabatan kepala</dt>
          <dd className="mt-1 text-sm text-content-primary">
            {pimpinan.namaSlot ?? (
              <StatusBadge variant="outline">Belum ada</StatusBadge>
            )}
          </dd>
        </div>
```

Ubah pesan `namaSlot === null` (baris 258-263):

```tsx
      {pimpinan.namaSlot === null && (
        <p className="text-sm text-muted-foreground">
          Satker ini belum punya formasi jabatan kepala. Tambahkan formasi
          &ldquo;Kepala BPS ...&rdquo; di Peta Jabatan; sebelum itu kepala satker
          tidak dapat ditetapkan.
        </p>
      )}
```

- [ ] **Step 3: Type-check + lint**

Run: `pnpm type-check && pnpm lint`
Expected: bersih.

- [ ] **Step 4: Pemeriksaan manual** (operator, skill `run`)

Jalankan app. `/perencanaan/peta-jabatan`:
- Panel kepala satker: nama jabatan kepala tampil read-only; drawer "Kelola Kepala Satker" hanya berisi pemilih pegawai; Simpan menetapkan kepala.
- Badge baris "Kepala Satker" muncul di kursi yang jabatannya kepala.
- Drift warning muncul bila `kepala_id` ≠ pengisi kursi.
- Satker tanpa formasi "Kepala BPS ...": badge "Belum ada formasi jabatan kepala"; pemilih disabled.

`/unit-kerja/[id]` card "Kepemimpinan" + `/unit-kerja` pohon organisasi: nama jabatan kepala + drift benar.

Keyboard: drawer bisa dibuka/ditutup dengan keyboard; `SelectInput` fokusable; label terhubung.

- [ ] **Step 5: Commit** (operator)

```bash
git add "src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx" "src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx"
git commit -m "feat(peta-jabatan): panel kepala satker satu langkah tanpa pemilih slot"
```

---

## Task 9: Dokumentasi & ADR

**Files:**
- Create: `docs/decisions/2026-08-30-kepala-satker-dari-katalog-jabatan.md`
- Modify: `docs/decisions/2026-08-23-penetapan-kepala-satker.md` (Status)
- Modify: `docs/glossary.md` (baris 8, istilah "Slot Kepala")
- Modify: `CLAUDE.md` (bagian "Katalog jabatan" ~158-175 dan "Auth, role, dan scope KEPALA" ~100-115)
- Modify: `docs/superpowers/specs/2026-08-30-kepala-satker-dari-katalog-jabatan-design.md` (Status → Accepted)

- [ ] **Step 1: Tulis ADR baru**

`docs/decisions/2026-08-30-kepala-satker-dari-katalog-jabatan.md`:

```markdown
# Kepala satker diturunkan dari flag jabatan di katalog

Date: 2026-08-30

## Status

Accepted. Menggantikan `2026-08-23-penetapan-kepala-satker.md`.

## Context

`unit_kerja.kepala_id` adalah satu-satunya penentu scope data role KEPALA
(`resolveKepalaUnitScope`). ADR 2026-08-23 menetapkan penetapannya lewat dua
langkah manual per satker: `TandaiSlotKepala` menulis
`unit_kerja.formasi_kepala_id`, lalu `TetapkanKepalaSatker` menulis
`kepala_id` setelah memvalidasi pegawai terhadap slot itu.

ADR itu menolak derivasi otomatis dengan alasan impor ABK menulis
`penugasan_jabatan` sehingga derivasi membuat unggahan Excel bisa menggeser
akses tanpa jejak. Dua premisnya bergeser: (1) impor ABK adalah alat
pengisian awal, bukan alur permanen — Menara menggantikan workbook; (2)
sejak katalog jabatan kanonis (ADR 2026-08-29), menandai jabatan di katalog
berbeda dengan mencocokkan awalan string bebas.

Untuk struktur BPS, kursi kepala satker deterministik: pengisi "Kepala BPS
Provinsi" pada satker provinsi, "Kepala BPS Kabupaten Kota" pada tiap satker
kabupaten/kota. Menandainya per satker adalah pekerjaan berulang untuk
jawaban yang sudah pasti di tingkat katalog.

## Decision

Ditambahkan `jabatan.kepala_satker` (boolean, default false), `true` untuk
dua jabatan kepala BPS. Diisi turunan `deriveKepalaSatker` saat jabatan
dibuat/di-seed; dapat dikoreksi lewat input `BuatJabatan` (tidak diekspos
UI).

Kursi kepala satker X diturunkan: `FormasiJabatan` di X dengan
`deletedAt = null` dan `jabatan.kepalaSatker = true`. Tidak disimpan.

`unit_kerja.formasi_kepala_id`, use case `TandaiSlotKepala`, route
`PUT /api/v1/unit-kerja/[id]/slot-kepala`, dan pemilih slot di panel Peta
Jabatan dihapus.

`TetapkanKepalaSatker` dipertahankan utuh — aksi admin manual, tercatat
audit log, satu-satunya penulis `kepala_id`. Hanya anchor validasinya
berpindah ke kursi turunan. Pencabutan (`pegawaiId: null`) tetap tanpa
syarat.

## Consequences

- Menandai jabatan kepala jadi pekerjaan satu kali di katalog, bukan per
  satker.
- Satker tanpa `FormasiJabatan` "Kepala BPS ..." tidak dapat menetapkan
  kepala — maknanya bergeser dari "admin lupa menandai" jadi sinyal
  kelengkapan data formasi.
- Menghapus formasi kepala sebuah satker yang punya `kepala_id`: `kepala_id`
  tetap (akses tidak dicabut senyap), kursi turunan jadi `null`, peringatan
  drift muncul, penetapan ulang ditolak sampai formasi kepala ada lagi.
- `AppRole.KEPALA` tetap terpisah dari `unit_kerja.kepala_id`.
- Penyimpangan kepala tercatat vs pengisi kursi tetap ditampilkan sebagai
  peringatan, tidak diperbaiki otomatis.
```

- [ ] **Step 2: Tandai ADR lama superseded**

`docs/decisions/2026-08-23-penetapan-kepala-satker.md`, bagian `## Status`:

```markdown
## Status

Superseded by `2026-08-30-kepala-satker-dari-katalog-jabatan.md` (2026-08-30).

Accepted (2026-08-23).
```

- [ ] **Step 3: Perbarui glosarium**

`docs/glossary.md` baris 8 — ganti entri "Slot Kepala":

```markdown
- **Jabatan kepala satker** — jabatan di katalog dengan flag `Jabatan.kepalaSatker` (mis. "Kepala BPS Kabupaten Kota"). Kursi kepala sebuah satker diturunkan dari flag ini: formasi di satker itu yang jabatannya berflag. Hanya pengisi kursi inilah yang boleh diangkat jadi `unit_kerja.kepala_id`, penentu scope data role KEPALA. Lihat ADR `2026-08-30-kepala-satker-dari-katalog-jabatan.md`.
```

- [ ] **Step 4: Perbarui `CLAUDE.md`**

Bagian "Katalog jabatan" (~baris 158-175): tambahkan setelah kalimat tentang `FormasiJabatan.jabatanId`:

```markdown
`Jabatan.kepalaSatker` menandai jabatan kepala satker ("Kepala BPS Provinsi",
"Kepala BPS Kabupaten Kota"); kursi kepala tiap satker diturunkan dari flag itu
(formasi di satker yang jabatannya berflag), bukan penanda per-satker.
```

Bagian "Auth, role, dan scope KEPALA" (~baris 109): tambahkan kalimat:

```markdown
`unit_kerja.kepala_id` hanya ditulis lewat `TetapkanKepalaSatker` (aksi admin
tercatat audit). Kursi kepala yang divalidasi diturunkan dari
`Jabatan.kepalaSatker` — lihat ADR `2026-08-30-kepala-satker-dari-katalog-jabatan.md`.
```

- [ ] **Step 5: Spec design → Accepted**

`docs/superpowers/specs/2026-08-30-kepala-satker-dari-katalog-jabatan-design.md` baris 3:

```markdown
Status: Accepted
```

- [ ] **Step 6: Commit** (operator)

```bash
git add docs/ CLAUDE.md
git commit -m "docs(kepala-satker): ADR kepala satker dari katalog jabatan"
```

---

## Verifikasi akhir (seluruh perubahan)

- [ ] `pnpm db:generate` — sukses.
- [ ] `grep -rn "formasiKepalaId\|formasi_kepala_id\|TandaiSlot\|tandaiSlotKepala\|slot-kepala" src/ tests/` — nol hasil.
- [ ] `pnpm type-check` — bersih.
- [ ] `pnpm lint` — bersih.
- [ ] `pnpm test` — seluruh suite hijau. Perhatikan: `tests/kepala-satker.test.ts`, `tests/katalog-jabatan.test.ts`, `tests/nama-jabatan.test.ts`, `tests/kepemimpinan-unit.test.ts`, `tests/peta-jabatan.test.ts`, `tests/proyeksi-perencanaan.test.ts`, `tests/kesehatan-data-pegawai.test.ts`, `tests/pohon-unit-kerja.test.ts`, `tests/unit-kerja-kepala-routes.test.ts`, `tests/authz.test.ts`, `tests/roles.test.ts`.
- [ ] Operator: `pnpm db:migrate` di DB dev — kedua migrasi applied tanpa error. `pnpm db:seed` — sukses; `SELECT nama FROM jabatan WHERE kepala_satker` mengembalikan dua baris.
- [ ] Operator, manual (skill `run`):
  - `/perencanaan/peta-jabatan` — panel kepala satker satu langkah; badge baris kursi kepala; drift warning; satker tanpa formasi kepala menampilkan badge "Belum ada formasi jabatan kepala" dan menolak penetapan dengan pesan yang benar.
  - `/unit-kerja/[id]` card "Kepemimpinan" + `/unit-kerja` pohon — nama jabatan kepala + drift benar.
  - Login sebagai KEPALA demo — scope data (subtree dari `kepala_id`) tetap benar.

---

## Self-review (penulis plan)

**Spec coverage:** flag katalog (Task 2-3) · turunan kursi (Task 4-5) · `TetapkanKepalaSatker` tetap manual (Task 6) · hapus `TandaiSlotKepala` + kolom (Task 6-7) · UI (Task 8) · ADR + docs (Task 9). Semua bagian spec tercakup.

**Placeholder scan:** tidak ada TBD/TODO; setiap step code punya blok kode nyata; test punya body lengkap.

**Type consistency:** `deriveKepalaSatker(nama: string): boolean` konsisten Task 1/3/5-ref. `ringkasKepemimpinanUnit(prisma, { id, kepalaId }[], pada?)` konsisten Task 5 + call-site. `PetaJabatanFormasiSnapshot.kepalaSatker: boolean` konsisten Task 4 (types + repo + fixtures). `assertPegawaiMengisiSlot(unitKerjaId, pegawaiId, pada)` — signature baru konsisten dengan pemanggil di `execute`. `PetaSatker.formasiKepalaId` dipertahankan namanya (turunan) — `peta-jabatan-view.tsx` & `PohonUnitKerja.ts` tak berubah.
