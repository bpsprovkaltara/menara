# Tim Seragam + Jabatan Penugasan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ubah modul Tim Kerja dari instance-per-satker + enum `PeranTim`/`JenisKeanggotaan` menjadi definisi org-wide dengan katalog `JabatanPenugasan`, slot M2M, dan keanggotaan per satker — tanpa memecah Sync API fase 1.

**Architecture:** Schema dulu (katalog + M2M + cakupan jenis satker + `KeanggotaanTim.unitKerjaId`/`jabatanPenugasanId`; drop `TimKerja.unitKerjaId`, enum `PeranTim`/`JenisKeanggotaan`, PRIMARY/SECONDARY). Domain mengikuti pola `FungsiTim` (entity immutable, port, use case `Result`). Mutasi keanggotaan tetap transaksi Prisma di use case (preseden `TambahkanAnggotaTim`). UI: halaman katalog kecil, form tim multi-select, detail dikelompokkan per satker, form pegawai freeze kolom teks.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma 7.8 (`@prisma/adapter-pg`), Zod v4, react-hook-form, `@bpsprovkaltara/design-system`, Vitest 4.

**Spec:** `docs/superpowers/specs/2026-08-30-tim-seragam-jabatan-penugasan-design.md` — rencana ini mengeksekusinya task-by-task; baca keduanya.

## Global Constraints

- Jangan menyentuh working tree ABK (ringkasan UI, `rekonsiliasi-pegawai-panel.tsx`, spec ABK lain). Commit per task hanya file yang task itu sebut.
- Jangan drop `Pegawai.jabatanPenugasan` dari schema atau Sync API (fase 2, spec §1.4 / §6.3). Field string **tetap** di snapshot/changes.
- Jangan menambah unique-slot Ketua/PPK (`slotUnik` ditunda, spec §1.4 / asumsi §3.1).
- Jangan menambah role baru. Write: `SUPER_ADMIN`/`ADMIN`. `KEPALA` baca + `resolveUnitScopeForSession()`. `[]` = empty state, bukan query tak terbatas.
- `fungsiTimId` nullable; **immutable** setelah create (termasuk tetap `null`).
- Tidak ada `WAKIL`, tidak ada PRIMARY/SECONDARY, tidak ada use case/route pindah-tim, tidak ada anomali `LUAR_SATKER`.
- `db:migrate` / `db:generate` / seed mengubah state eksternal — verifikasi `DATABASE_URL` ke DB dev lokal; integration test hanya `menara_test` di localhost.
- Setelah Task 1, `pnpm type-check` akan merah sampai Task 6–7 merampungkan pemakai lama. Jangan menambah shim `unitKerjaId`/`peran`/`jenis`. Kerjakan Task 2–7 berurutan di sesi yang sama.
- Baca skill `prisma-cli` sebelum migrate/generate; baca `prisma-client-api` sebelum query relasi/`$transaction`; baca `impeccable` sebelum mengubah page/drawer UI.

## File Structure

| File | Tanggung jawab |
|---|---|
| `prisma/schema.prisma` | Model target spec §4.1; drop enum `PeranTim`/`JenisKeanggotaan`; drop `UnitKerja.timKerja` |
| `prisma/migrations/<ts>_tim_seragam_jabatan_penugasan/migration.sql` | Expand + backfill kolom lama + drop enum/index lama + index baru |
| `src/core/entities/JabatanPenugasan.ts` | Entity katalog (pola `FungsiTim`) |
| `src/core/entities/TimKerja.ts` | Org-wide: cakupan, masa aktif, `fungsiTimId` nullable, `jabatanPenugasanIds` |
| `src/core/entities/KeanggotaanTim.ts` | `unitKerjaId` + `jabatanPenugasanId`; tanpa `peran`/`jenis`/`utama` |
| `src/shared/lib/satker-tim.ts` | `naikkanKeSatker`, `jenisSatkerDariUnitIds` — murni, tanpa DB |
| `src/shared/lib/anomali-tim.ts` | Hanya `PEGAWAI_TIDAK_AKTIF` / `PEGAWAI_DIHAPUS` |
| `src/core/repositories/IJabatanPenugasanRepository.ts` | Port katalog |
| `src/core/repositories/ITimKerjaRepository.ts` | Filter cakupan; create/update slot + cakupan |
| `src/core/repositories/IKeanggotaanTimRepository.ts` | Baca-saja; drop `findPrimaryAktifByPegawai` |
| `src/infrastructure/database/repositories/PrismaJabatanPenugasanRepository.ts` | Adapter katalog |
| `src/infrastructure/database/repositories/PrismaTimKerjaRepository.ts` | Mapper + scope KEPALA via jenis satker |
| `src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts` | Mapper baru |
| `src/core/use-cases/tim-kerja/CreateJabatanPenugasan.ts` (dst. List/Update/Delete) | CRUD katalog |
| `src/core/use-cases/tim-kerja/{Create,Update,Delete,List,Get}TimKerja.ts` | Definisi org-wide |
| `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts` | Satker + slot; tanpa pindah-tim |
| `src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota.ts` | Ganti `UbahPeranAnggota` |
| `src/core/use-cases/tim-kerja/keanggotaan-helpers.ts` | Row mapper tanpa enum |
| `src/application/composition/jabatan-penugasan.ts` | Composition root katalog (berkas terpisah, spec §5.1) |
| `src/application/composition/tim-kerja.ts` | Wiring tim + keanggotaan |
| `src/shared/validations/tim-kerja.validation.ts` | Zod `.strict()` baru |
| `src/app/api/v1/jabatan-penugasan/` | Route V2 CRUD |
| `src/app/api/v1/tim-kerja/` | Body create/list/anggota baru |
| `src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/` | UI katalog (pola `fungsi/`) |
| `src/app/(dashboard)/(kepegawaian)/tim-kerja/{page,tim-form-*,[id]/page,anggota-*}.tsx` | List/form/detail per satker |
| `src/app/(dashboard)/(kepegawaian)/pegawai/{pegawai-form-*,[id]/page.tsx}` | Freeze kolom teks + tampil keanggotaan |
| `scripts/migrate-tim-seragam.ts` | Collapse definisi + backfill teks; `--dry-run` / `--apply` / `--clear-mapped` |
| `prisma/seed-data/jabatan-penugasan.json` + `prisma/seed.ts` | Seed katalog + demo keanggotaan, bukan teks ketua |
| `docs/decisions/2026-09-03-tim-seragam-jabatan-penugasan.md` | ADR amandemen |
| `docs/{glossary,data-model,api}.md` + banner spec 08-24 / stub 08-29 | Dokumen selaras schema |

Tidak diubah: Sync payload builder (`pegawai-change-log.ts` tetap mengirim string `jabatanPenugasan`), pipeline ABK, `proxy.ts`.

---

### Task 1: Schema + migrasi SQL

**Files:**
- Modify: `prisma/schema.prisma` (enum ~150–161, `UnitKerja.timKerja` ~244, model `FungsiTim`/`TimKerja`/`KeanggotaanTim` ~978–1041)
- Create: `prisma/migrations/<timestamp>_tim_seragam_jabatan_penugasan/migration.sql` (dihasilkan `--create-only`, lalu disunting)
- Test: none (verifikasi `prisma validate` + migrate apply ke DB dev)

**Interfaces:**
- Consumes: nothing.
- Produces: Prisma Client sesuai spec §4.1. Setiap task berikutnya mengasumsikan `PeranTim`/`JenisKeanggotaan`/`TimKerja.unitKerjaId`/`KeanggotaanTim.peran`/`jenis` **tidak ada**.

- [ ] **Step 1: Ganti blok schema**

Hapus enum `PeranTim` dan `JenisKeanggotaan` (biarkan `SumberKeanggotaan`).

Hapus relasi `timKerja TimKerja[]` dari `model UnitKerja`.

Ganti blok `// ─── Modul Tim Kerja` dengan **verbatim spec §4.1**, plus relasi balik yang Prisma butuhkan:

```prisma
model FungsiTim {
  id        String    @id @default(uuid())
  kode      String
  nama      String
  deskripsi String?
  sortOrder Float     @default(65535) @map("sort_order")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  tim TimKerja[]

  @@map("fungsi_tim")
}

/// Katalog jabatan penugasan. Bukan enum — admin menambah tanpa migrasi.
model JabatanPenugasan {
  id        String    @id @default(uuid())
  kode      String    // immutable setelah create; pola FungsiTim.kode
  nama      String
  deskripsi String?
  sortOrder Float     @default(65535) @map("sort_order")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  slotTim     TimJabatanPenugasan[]
  keanggotaan KeanggotaanTim[]

  @@map("jabatan_penugasan")
}

model TimKerja {
  id                     String        @id @default(uuid())
  fungsiTimId            String?       @map("fungsi_tim_id")
  nama                   String
  deskripsi              String?
  kodeEksternal          String?       @map("kode_eksternal")
  berlakuPadaJenisSatker JenisSatker[] @map("berlaku_pada_jenis_satker")
  tglMulai               DateTime?     @map("tgl_mulai") @db.Date
  tglSelesai             DateTime?     @map("tgl_selesai") @db.Date
  createdAt              DateTime      @default(now()) @map("created_at")
  updatedAt              DateTime      @updatedAt @map("updated_at")
  deletedAt              DateTime?     @map("deleted_at")

  fungsi      FungsiTim?             @relation(fields: [fungsiTimId], references: [id])
  slot        TimJabatanPenugasan[]
  keanggotaan KeanggotaanTim[]

  @@index([fungsiTimId])
  @@map("tim_kerja")
}

model TimJabatanPenugasan {
  timKerjaId         String @map("tim_kerja_id")
  jabatanPenugasanId String @map("jabatan_penugasan_id")

  tim              TimKerja         @relation(fields: [timKerjaId], references: [id])
  jabatanPenugasan JabatanPenugasan @relation(fields: [jabatanPenugasanId], references: [id])

  @@id([timKerjaId, jabatanPenugasanId])
  @@map("tim_jabatan_penugasan")
}

model KeanggotaanTim {
  id                 String            @id @default(uuid())
  timKerjaId         String            @map("tim_kerja_id")
  unitKerjaId        String            @map("unit_kerja_id")
  pegawaiId          String            @map("pegawai_id")
  jabatanPenugasanId String            @map("jabatan_penugasan_id")
  sumber             SumberKeanggotaan @default(MANUAL)
  tglMulai           DateTime          @map("tgl_mulai") @db.Date
  tglSelesai         DateTime?         @map("tgl_selesai") @db.Date
  keterangan         String?
  createdAt          DateTime          @default(now()) @map("created_at")
  updatedAt          DateTime          @updatedAt @map("updated_at")

  tim              TimKerja         @relation(fields: [timKerjaId], references: [id])
  unitKerja        UnitKerja        @relation(fields: [unitKerjaId], references: [id])
  pegawai          Pegawai          @relation(fields: [pegawaiId], references: [id])
  jabatanPenugasan JabatanPenugasan @relation(fields: [jabatanPenugasanId], references: [id])

  @@index([pegawaiId])
  @@index([timKerjaId])
  @@index([unitKerjaId])
  @@map("keanggotaan_tim")
}
```

Tambah relasi `keanggotaanTim KeanggotaanTim[]` di `model UnitKerja` (pengganti `timKerja TimKerja[]`).

`Pegawai.jabatanPenugasan String?` **jangan dihapus**.

Jangan tulis `@@unique([kode])` Prisma pada katalog — ikut idiom `fungsi_tim_kode_key` (partial unique `WHERE deleted_at IS NULL`) di SQL migrasi, supaya kode bisa dipakai ulang setelah soft-delete.

- [ ] **Step 2: Buat folder migrasi tanpa apply**

Verifikasi `DATABASE_URL` di `.env` menunjuk DB **dev lokal**, bukan `menara_test` dan bukan production.

```bash
pnpm prisma migrate dev --name tim_seragam_jabatan_penugasan --create-only
```

Expected: folder baru di `prisma/migrations/` dengan SQL generated. **Jangan apply dulu.**

- [ ] **Step 3: Ganti SQL generated** dengan urutan expand → backfill → contract

Prisma generated akan `DROP COLUMN` tanpa salin data. Ganti isinya supaya data lama tidak hilang. Inti yang wajib ada (sesuaikan nama constraint generated):

```sql
-- 1. Katalog
CREATE TABLE "jabatan_penugasan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "jabatan_penugasan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX jabatan_penugasan_kode_key
  ON jabatan_penugasan (kode) WHERE deleted_at IS NULL;

INSERT INTO jabatan_penugasan (id, kode, nama, deskripsi, sort_order, created_at, updated_at)
VALUES
  (gen_random_uuid()::text, 'KETUA', 'Ketua', NULL, 10, NOW(), NOW()),
  (gen_random_uuid()::text, 'ANGGOTA', 'Anggota', NULL, 20, NOW(), NOW()),
  (gen_random_uuid()::text, 'GARDA', 'Garda', NULL, 30, NOW(), NOW()),
  (gen_random_uuid()::text, 'PPK', 'PPK', NULL, 40, NOW(), NOW()),
  (gen_random_uuid()::text, 'PENGELOLA_APLIKASI', 'Pengelola Aplikasi Internal', NULL, 50, NOW(), NOW()),
  (gen_random_uuid()::text, 'BENDAHARA_PENGELUARAN', 'Bendahara Pengeluaran', NULL, 60, NOW(), NOW());

-- 2. Expand tim_kerja
ALTER TABLE "tim_kerja" ADD COLUMN "berlaku_pada_jenis_satker" "JenisSatker"[];
ALTER TABLE "tim_kerja" ADD COLUMN "tgl_mulai" DATE;
ALTER TABLE "tim_kerja" ADD COLUMN "tgl_selesai" DATE;

-- Cakupan dari jenis satker unit asal; fallback ketiga jenis (spec §7.2)
UPDATE "tim_kerja" t
SET "berlaku_pada_jenis_satker" = ARRAY(
  SELECT DISTINCT u."jenis_satker"
  FROM "unit_kerja" u
  WHERE u.id = t."unit_kerja_id" AND u."jenis_satker" IS NOT NULL
)::"JenisSatker"[];

UPDATE "tim_kerja"
SET "berlaku_pada_jenis_satker" = ARRAY['PROVINSI','KABUPATEN','KOTA']::"JenisSatker"[]
WHERE "berlaku_pada_jenis_satker" IS NULL OR cardinality("berlaku_pada_jenis_satker") = 0;

ALTER TABLE "tim_kerja" ALTER COLUMN "berlaku_pada_jenis_satker" SET NOT NULL;
ALTER TABLE "tim_kerja" ALTER COLUMN "fungsi_tim_id" DROP NOT NULL;

-- 3. Expand keanggotaan
ALTER TABLE "keanggotaan_tim" ADD COLUMN "unit_kerja_id" TEXT;
ALTER TABLE "keanggotaan_tim" ADD COLUMN "jabatan_penugasan_id" TEXT;

UPDATE "keanggotaan_tim" k
SET "unit_kerja_id" = t."unit_kerja_id"
FROM "tim_kerja" t
WHERE t.id = k."tim_kerja_id";

UPDATE "keanggotaan_tim" k
SET "jabatan_penugasan_id" = jp.id
FROM "jabatan_penugasan" jp
WHERE jp.kode = CASE k.peran
  WHEN 'KETUA' THEN 'KETUA'
  WHEN 'WAKIL' THEN 'ANGGOTA'
  WHEN 'ANGGOTA' THEN 'ANGGOTA'
END
AND jp.deleted_at IS NULL;

ALTER TABLE "keanggotaan_tim" ALTER COLUMN "unit_kerja_id" SET NOT NULL;
ALTER TABLE "keanggotaan_tim" ALTER COLUMN "jabatan_penugasan_id" SET NOT NULL;

ALTER TABLE "keanggotaan_tim"
  ADD CONSTRAINT "keanggotaan_tim_unit_kerja_id_fkey"
  FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "keanggotaan_tim"
  ADD CONSTRAINT "keanggotaan_tim_jabatan_penugasan_id_fkey"
  FOREIGN KEY ("jabatan_penugasan_id") REFERENCES "jabatan_penugasan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Slot default KETUA+ANGGOTA per definisi (spec §7.3)
CREATE TABLE "tim_jabatan_penugasan" (
    "tim_kerja_id" TEXT NOT NULL,
    "jabatan_penugasan_id" TEXT NOT NULL,
    CONSTRAINT "tim_jabatan_penugasan_pkey" PRIMARY KEY ("tim_kerja_id","jabatan_penugasan_id")
);
ALTER TABLE "tim_jabatan_penugasan"
  ADD CONSTRAINT "tim_jabatan_penugasan_tim_kerja_id_fkey"
  FOREIGN KEY ("tim_kerja_id") REFERENCES "tim_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tim_jabatan_penugasan"
  ADD CONSTRAINT "tim_jabatan_penugasan_jabatan_penugasan_id_fkey"
  FOREIGN KEY ("jabatan_penugasan_id") REFERENCES "jabatan_penugasan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO tim_jabatan_penugasan (tim_kerja_id, jabatan_penugasan_id)
SELECT t.id, jp.id
FROM tim_kerja t
CROSS JOIN jabatan_penugasan jp
WHERE jp.kode IN ('KETUA', 'ANGGOTA') AND t.deleted_at IS NULL AND jp.deleted_at IS NULL;

-- 5. Contract: drop index/kolom/enum lama
DROP INDEX IF EXISTS keanggotaan_tim_primary_aktif_key;
DROP INDEX IF EXISTS keanggotaan_tim_ketua_aktif_key;
DROP INDEX IF EXISTS keanggotaan_tim_pegawai_tim_aktif_key;
DROP INDEX IF EXISTS tim_kerja_unit_fungsi_key;
DROP INDEX IF EXISTS tim_kerja_unit_kerja_id_idx;

ALTER TABLE "keanggotaan_tim" DROP COLUMN "peran";
ALTER TABLE "keanggotaan_tim" DROP COLUMN "jenis";
ALTER TABLE "tim_kerja" DROP CONSTRAINT IF EXISTS "tim_kerja_unit_kerja_id_fkey";
ALTER TABLE "tim_kerja" DROP COLUMN "unit_kerja_id";

DROP TYPE "PeranTim";
DROP TYPE "JenisKeanggotaan";

CREATE UNIQUE INDEX keanggotaan_tim_aktif_per_pegawai_tim_satker
  ON keanggotaan_tim (tim_kerja_id, unit_kerja_id, pegawai_id)
  WHERE tgl_selesai IS NULL;

CREATE INDEX "keanggotaan_tim_unit_kerja_id_idx" ON "keanggotaan_tim"("unit_kerja_id");
```

Biarkan `tim_kerja_kode_eksternal_key` dan CHECK `keanggotaan_tim_periode_check` utuh.

Collapse definisi sejenis **bukan** di SQL ini — itu Task 11 (laporan dry-run). Setelah langkah ini boleh ada beberapa baris "Tim Sosial" (satu per satker lama) tanpa `unit_kerja_id`.

- [ ] **Step 4: Apply + generate**

```bash
pnpm prisma migrate dev
pnpm db:generate
```

Expected: migrasi applied, client di `src/generated/prisma` memuat `JabatanPenugasan` dan tidak memuat `PeranTim`.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat(tim-kerja): schema katalog jabatan penugasan dan definisi org-wide"
```

---

### Task 2: Entity + helper satker + anomali

**Files:**
- Create: `src/core/entities/JabatanPenugasan.ts`
- Modify: `src/core/entities/TimKerja.ts`, `src/core/entities/KeanggotaanTim.ts`
- Create: `src/shared/lib/satker-tim.ts`
- Modify: `src/shared/lib/anomali-tim.ts`
- Test: `tests/satker-tim.test.ts` (baru), `tests/anomali-tim.test.ts` (rewrite)

**Interfaces:**
- Consumes: Prisma enums `JenisSatker`, `SumberKeanggotaan`, `StatusPegawai`.
- Produces:
  - `JabatanPenugasan.reconstitute(props): JabatanPenugasan` dengan getter `id/kode/nama/deskripsi/sortOrder/createdAt/updatedAt/deletedAt` + `toJSON()`
  - `TimKerjaProps`: `{ id, fungsiTimId: string | null, nama, deskripsi, kodeEksternal, berlakuPadaJenisSatker: JenisSatker[], jabatanPenugasanIds: string[], tglMulai: Date | null, tglSelesai: Date | null, createdAt, updatedAt, deletedAt }`
  - `KeanggotaanTimProps`: `{ id, timKerjaId, unitKerjaId, pegawaiId, jabatanPenugasanId, sumber, tglMulai, tglSelesai, keterangan, createdAt, updatedAt }` — **tanpa** `peran`, `jenis`, getter `utama`
  - `naikkanKeSatker(units, unitId): { id: string; jenisSatker: JenisSatker } | null`
  - `jenisSatkerDariUnitIds(units, unitIds): Set<JenisSatker>`
  - `KodeAnomaliTim = "PEGAWAI_TIDAK_AKTIF" | "PEGAWAI_DIHAPUS"`
  - `ringkasAnomaliTim(pegawai: { status, deletedAt }): AnomaliTim[]`

- [ ] **Step 1: Tulis test helper satker (gagal)**

Buat `tests/satker-tim.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  naikkanKeSatker,
  jenisSatkerDariUnitIds,
} from "../src/shared/lib/satker-tim";

const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "bidang", parentId: "prov", jenisSatker: null },
  { id: "kab", parentId: null, jenisSatker: "KABUPATEN" as const },
  { id: "yatim", parentId: null, jenisSatker: null },
];

describe("naikkanKeSatker", () => {
  it("mengembalikan diri sendiri bila sudah satker", () => {
    assert.deepEqual(naikkanKeSatker(units, "prov"), {
      id: "prov",
      jenisSatker: "PROVINSI",
    });
  });
  it("naik ke induk satker", () => {
    assert.deepEqual(naikkanKeSatker(units, "bidang"), {
      id: "prov",
      jenisSatker: "PROVINSI",
    });
  });
  it("null bila rantai tidak punya jenisSatker", () => {
    assert.equal(naikkanKeSatker(units, "yatim"), null);
  });
  it("null bila id tidak ada", () => {
    assert.equal(naikkanKeSatker(units, "ghost"), null);
  });
});

describe("jenisSatkerDariUnitIds", () => {
  it("mengumpulkan jenis dari satker dan anak yang dinaikkan", () => {
    const set = jenisSatkerDariUnitIds(units, ["bidang", "kab"]);
    assert.equal(set.has("PROVINSI"), true);
    assert.equal(set.has("KABUPATEN"), true);
    assert.equal(set.has("KOTA"), false);
  });
  it("set kosong untuk id tanpa satker", () => {
    assert.equal(jenisSatkerDariUnitIds(units, ["yatim"]).size, 0);
  });
});
```

- [ ] **Step 2: Jalankan test — harus gagal**

```bash
pnpm exec vitest run tests/satker-tim.test.ts
```

Expected: FAIL module not found.

- [ ] **Step 3: Implement helper + entity**

`src/shared/lib/satker-tim.ts`:

```ts
import type { JenisSatker } from "@/generated/prisma/client";

export type UnitSatkerNode = {
  id: string;
  parentId: string | null;
  jenisSatker: JenisSatker | null;
};

export function naikkanKeSatker(
  units: readonly UnitSatkerNode[],
  unitId: string,
): { id: string; jenisSatker: JenisSatker } | null {
  const byId = new Map(units.map((u) => [u.id, u]));
  const seen = new Set<string>();
  let current = byId.get(unitId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.jenisSatker) {
      return { id: current.id, jenisSatker: current.jenisSatker };
    }
    if (!current.parentId) break;
    current = byId.get(current.parentId);
  }
  return null;
}

export function jenisSatkerDariUnitIds(
  units: readonly UnitSatkerNode[],
  unitIds: readonly string[],
): Set<JenisSatker> {
  const out = new Set<JenisSatker>();
  for (const id of unitIds) {
    const satker = naikkanKeSatker(units, id);
    if (satker) out.add(satker.jenisSatker);
  }
  return out;
}
```

`JabatanPenugasan` — salin struktur `FungsiTim` (file `src/core/entities/FungsiTim.ts`) ganti nama tipe/kelas.

`TimKerja.ts` — ganti props sesuai **Produces** di atas; hapus `unitKerjaId`.

`KeanggotaanTim.ts` — hapus impor `PeranTim`/`JenisKeanggotaan`; hapus getter `peran`/`jenis`/`utama`; tambah `unitKerjaId`/`jabatanPenugasanId`. Pertahankan `aktif` dan `berlakuPada`.

- [ ] **Step 4: Rewrite `anomali-tim`**

```ts
export type KodeAnomaliTim = "PEGAWAI_TIDAK_AKTIF" | "PEGAWAI_DIHAPUS";

export function ringkasAnomaliTim(pegawai: {
  status: StatusPegawai;
  deletedAt: Date | null;
}): AnomaliTim[] {
  const hasil: AnomaliTim[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) {
    hasil.push({ kode: "PEGAWAI_TIDAK_AKTIF" });
  }
  if (pegawai.deletedAt !== null) {
    hasil.push({ kode: "PEGAWAI_DIHAPUS" });
  }
  return hasil;
}
```

Hapus parameter `anggota`, `_tim`, `subtreeUnitIds`.

Rewrite `tests/anomali-tim.test.ts`: hapus semua kasus `LUAR_SATKER` / PRIMARY / SECONDARY. Sisakan nonaktif, CUTI, deletedAt, kombinasi dua kode. Sesuaikan signature pemanggilan.

- [ ] **Step 5: Jalankan test**

```bash
pnpm exec vitest run tests/satker-tim.test.ts tests/anomali-tim.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/core/entities/JabatanPenugasan.ts src/core/entities/TimKerja.ts src/core/entities/KeanggotaanTim.ts src/shared/lib/satker-tim.ts src/shared/lib/anomali-tim.ts tests/satker-tim.test.ts tests/anomali-tim.test.ts
git commit -m "refactor(tim-kerja): entity org-wide dan katalog jabatan penugasan"
```

---

### Task 3: Port + adapter Prisma

**Files:**
- Create: `src/core/repositories/IJabatanPenugasanRepository.ts`
- Create: `src/infrastructure/database/repositories/PrismaJabatanPenugasanRepository.ts`
- Modify: `src/core/repositories/ITimKerjaRepository.ts`
- Modify: `src/core/repositories/IKeanggotaanTimRepository.ts`
- Modify: `src/infrastructure/database/repositories/PrismaTimKerjaRepository.ts`
- Modify: `src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts`
- Modify: `src/core/use-cases/tim-kerja/keanggotaan-helpers.ts`
- Test: perluas `tests/tim-kerja-scope.test.ts` kasus adapter `unitKerjaIds: []`

**Interfaces:**
- Consumes: entity Task 2; `jenisSatkerDariUnitIds`.
- Produces:

```ts
// IJabatanPenugasanRepository — pola IFungsiTimRepository
export interface CreateJabatanPenugasanDTO {
  kode: string; nama: string; deskripsi?: string | null; sortOrder?: number;
}
export interface UpdateJabatanPenugasanDTO {
  nama?: string; deskripsi?: string | null; sortOrder?: number;
}
export interface IJabatanPenugasanRepository {
  findById(id: string): Promise<JabatanPenugasan | null>;
  findByKode(kode: string): Promise<JabatanPenugasan | null>;
  list(filter?: { search?: string }): Promise<JabatanPenugasan[]>;
  create(dto: CreateJabatanPenugasanDTO): Promise<JabatanPenugasan>;
  update(id: string, dto: UpdateJabatanPenugasanDTO): Promise<JabatanPenugasan>;
  softDelete(id: string): Promise<void>;
  countSlotAktif(jabatanPenugasanId: string): Promise<number>;
}

export interface TimKerjaFilter {
  /** Filter satu satker: hanya definisi yang cakupannya memuat jenis satker itu. */
  unitKerjaId?: string;
  /** Scope KEPALA (subtree). [] = kosong sah. Dipakai untuk hitung jenis satker. */
  unitKerjaIds?: string[];
  jenisSatker?: JenisSatker;
  fungsiTimId?: string;
  search?: string;
  skip?: number;
  take?: number;
}

export interface CreateTimKerjaDTO {
  fungsiTimId?: string | null;
  nama: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface UpdateTimKerjaDTO {
  nama?: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker?: JenisSatker[];
  /** Full-set slot; adapter menambah/mencabut. Use case sudah menolak cabut yang terpakai. */
  jabatanPenugasanIds?: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface ITimKerjaRepository {
  findById(id: string): Promise<TimKerja | null>;
  findAll(filter: TimKerjaFilter): Promise<{ rows: TimKerja[]; total: number }>;
  create(dto: CreateTimKerjaDTO): Promise<TimKerja>;
  update(id: string, dto: UpdateTimKerjaDTO): Promise<TimKerja>;
  softDelete(id: string): Promise<void>;
  countAnggotaAktif(timKerjaId: string): Promise<number>;
  countAnggotaAktifPerSlot(timKerjaId: string, jabatanPenugasanId: string): Promise<number>;
}

export interface IKeanggotaanTimRepository {
  findAktifByPegawai(pegawaiId: string): Promise<KeanggotaanTim[]>;
  findAktifByPegawaiTimSatker(
    pegawaiId: string, timKerjaId: string, unitKerjaId: string,
  ): Promise<KeanggotaanTim | null>;
  findByTim(timKerjaId: string, opts: FindByTimOpts): Promise<KeanggotaanTim[]>;
  findRiwayatByPegawai(pegawaiId: string): Promise<RiwayatTimPegawaiRow[]>;
  findAktifByTimDanJabatanPenugasan(
    timKerjaId: string, jabatanPenugasanId: string,
  ): Promise<KeanggotaanTim[]>;
}
```

Hapus `findPrimaryAktifByPegawai`, `findAktifByPegawaiDanTim`, `findKetuaAktif`, `countAnggotaAktif.{primary,secondary}`.

`RiwayatTimPegawaiRow` tambah `satkerNama: string` dan `jabatanPenugasanNama: string` (join `unitKerja` + `jabatanPenugasan`; `fungsiKode`/`fungsiNama` tetap, nullable bila `fungsiTimId` null).

- [ ] **Step 1: Tulis/ubah test adapter scope kosong**

Di `tests/tim-kerja-scope.test.ts` blok `Adapter guard scope []`: pastikan `findAll({ unitKerjaIds: [] })` tetap `{ rows: [], total: 0 }` **tanpa** query. (Test yang ada sudah ini — jangan dihapus.)

Hapus/ubah assertion yang membaca `tim.unitKerjaId`.

- [ ] **Step 2: Implement port + adapter**

`PrismaJabatanPenugasanRepository` — salin `PrismaFungsiTimRepository`, ganti model `prisma.jabatanPenugasan`. `countSlotAktif`:

```ts
return this.prisma.timJabatanPenugasan.count({
  where: { jabatanPenugasanId, tim: { deletedAt: null } },
});
```

`PrismaTimKerjaRepository.mapToEntity`: include `slot: { select: { jabatanPenugasanId: true } }` di setiap `find`. `jabatanPenugasanIds = raw.slot.map(s => s.jabatanPenugasanId)`.

`findAll` scope:
1. Jika `unitKerjaIds !== undefined && length === 0` → `{ rows: [], total: 0 }` (jangan query).
2. Load unit (`id, parentId, jenisSatker`, `deletedAt: null`).
3. Jika `unitKerjaIds` terisi → `jenisSet = jenisSatkerDariUnitIds(...)`; jika `jenisSet.size === 0` → kosong (KEPALA tanpa satker). Filter `berlakuPadaJenisSatker: { hasSome: [...jenisSet] }`.
4. Jika `unitKerjaId` (filter satker, bukan scope): `naikkanKeSatker` → filter `has: jenisSatker`. Bila satker tidak ketahuan → kosong.
5. Jika `jenisSatker` query param: `has: jenisSatker`.
6. `fungsiTimId` / `search` seperti sekarang.

`create`: `$transaction` insert `timKerja` + `timJabatanPenugasan` untuk setiap id. Bungkus `withPrismaErrorMapping`.

`update`: update skalar; jika `jabatanPenugasanIds` diisi, `deleteMany` yang tidak ada di set lalu `createMany` skipDuplicates. Use case sudah menjamin tidak mencabut slot terpakai.

`countAnggotaAktif`: `keanggotaanTim.count({ where: { timKerjaId, tglSelesai: null } })`.

`PrismaKeanggotaanTimRepository`: mapper tanpa `peran`/`jenis`. Hapus method yang dihapus dari port. `findRiwayatByPegawai` include `tim.fungsi`, `unitKerja.name`, `jabatanPenugasan.nama`.

`keanggotaan-helpers.ts` `KeanggotaanRow`: ganti `peran`/`jenis` jadi `unitKerjaId` + `jabatanPenugasanId`.

- [ ] **Step 3: Jalankan test scope adapter**

```bash
pnpm exec vitest run tests/tim-kerja-scope.test.ts
```

Expected: test adapter `[]` PASS. Test route/use case GetTimKerja yang masih memakai `unitKerjaId` boleh FAIL — diperbaiki Task 5–7. Jika seluruh file merah karena import pecah, lanjut Task 4–5 tanpa memaksa hijau di sini; jangan revert adapter.

- [ ] **Step 4: Commit**

```bash
git add src/core/repositories/IJabatanPenugasanRepository.ts src/core/repositories/ITimKerjaRepository.ts src/core/repositories/IKeanggotaanTimRepository.ts src/infrastructure/database/repositories/PrismaJabatanPenugasanRepository.ts src/infrastructure/database/repositories/PrismaTimKerjaRepository.ts src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts src/core/use-cases/tim-kerja/keanggotaan-helpers.ts tests/tim-kerja-scope.test.ts
git commit -m "feat(tim-kerja): port dan adapter katalog plus definisi org-wide"
```

---

### Task 4: Use case katalog jabatan penugasan

**Files:**
- Create: `src/core/use-cases/tim-kerja/ListJabatanPenugasan.ts`
- Create: `src/core/use-cases/tim-kerja/CreateJabatanPenugasan.ts`
- Create: `src/core/use-cases/tim-kerja/UpdateJabatanPenugasan.ts`
- Create: `src/core/use-cases/tim-kerja/DeleteJabatanPenugasan.ts`
- Create: `src/application/composition/jabatan-penugasan.ts`
- Test: `tests/jabatan-penugasan.test.ts`

**Interfaces:**
- Consumes: `IJabatanPenugasanRepository` Task 3.
- Produces:
  - `ListJabatanPenugasan.execute({ search?: string }): Promise<Result<JabatanPenugasan[], DomainError>>`
  - `CreateJabatanPenugasan.execute({ kode, nama, deskripsi?, sortOrder? }): Promise<Result<JabatanPenugasan, DomainError>>` — duplikat kode → `ConflictError`
  - `UpdateJabatanPenugasan.execute({ id, nama?, deskripsi?, sortOrder? })` — **tanpa** `kode`; id hilang → `NotFoundError`
  - `DeleteJabatanPenugasan.execute({ id })` — `countSlotAktif > 0` → `ConflictError("Jabatan penugasan masih dipakai slot tim")`
  - Composition: `resolveListJabatanPenugasanUseCase()` dst., `new PrismaJabatanPenugasanRepository(prisma)`

- [ ] **Step 1: Tulis test gagal**

Pola fake in-memory dari `tests/tim-kerja-crud.test.ts` (fungsi). Kasus wajib:

```ts
it("create duplikat kode → ConflictError", async () => { /* ... */ });
it("update tidak menerima kode (immutability lewat kontrak input)", async () => { /* execute tanpa field kode */ });
it("delete ditolak bila masih ada slot tim aktif", async () => { /* countSlotAktif = 1 */ });
it("delete sukses bila tidak dipakai", async () => { /* ... */ });
it("list menghormati search", async () => { /* ... */ });
```

- [ ] **Step 2: Jalankan — FAIL (module not found)**

```bash
pnpm exec vitest run tests/jabatan-penugasan.test.ts
```

- [ ] **Step 3: Implement use case + composition**

Salin `CreateFungsiTim` / `UpdateFungsiTim` / `DeleteFungsiTim` / `ListFungsiTim` ganti nama + pesan error. `CreateJabatanPenugasan` pre-check `findByKode`.

`src/application/composition/jabatan-penugasan.ts` — **berkas baru**, jangan campur ke `tim-kerja.ts`.

- [ ] **Step 4: Test PASS**

```bash
pnpm exec vitest run tests/jabatan-penugasan.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/core/use-cases/tim-kerja/ListJabatanPenugasan.ts src/core/use-cases/tim-kerja/CreateJabatanPenugasan.ts src/core/use-cases/tim-kerja/UpdateJabatanPenugasan.ts src/core/use-cases/tim-kerja/DeleteJabatanPenugasan.ts src/application/composition/jabatan-penugasan.ts tests/jabatan-penugasan.test.ts
git commit -m "feat(tim-kerja): CRUD katalog jabatan penugasan"
```

---

### Task 5: Use case definisi tim

**Files:**
- Modify: `src/core/use-cases/tim-kerja/CreateTimKerja.ts`
- Modify: `src/core/use-cases/tim-kerja/UpdateTimKerja.ts`
- Modify: `src/core/use-cases/tim-kerja/DeleteTimKerja.ts`
- Modify: `src/core/use-cases/tim-kerja/ListTimKerja.ts`
- Modify: `src/core/use-cases/tim-kerja/GetTimKerja.ts`
- Modify: `src/application/composition/tim-kerja.ts` (`CreateTimKerja` tidak lagi butuh `IUnitKerjaRepository` untuk unit host; tetap butuh unit di `GetTimKerja` untuk scope)
- Test: `tests/tim-kerja-crud.test.ts` (rewrite)

**Interfaces:**
- Consumes: ports Task 3, `jenisSatkerDariUnitIds`.
- Produces:

```ts
export interface CreateTimKerjaInput {
  nama: string;
  fungsiTimId?: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  deskripsi?: string | null;
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface UpdateTimKerjaInput {
  id: string;
  nama?: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker?: JenisSatker[];
  jabatanPenugasanIds?: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
  // TIDAK ADA fungsiTimId
}

export interface RingkasanTimKerja {
  anggotaTotal: number;
  slot: { id: string; kode?: never }[]; // List boleh id saja; UI join katalog
}

export interface GetTimKerjaOutput {
  tim: TimKerja;
  anggota: AnggotaTimDetail[];
}
```

`CreateTimKerja.execute` aturan:
1. `nama.trim()` kosong → `ValidationError("Nama tim wajib diisi")`.
2. `berlakuPadaJenisSatker.length < 1` → `ValidationError`.
3. `jabatanPenugasanIds` unik, length ≥ 1; setiap id `jabatanRepo.findById` non-deleted; else `NotFoundError`.
4. `fungsiTimId` diisi → fungsi ada dan `deletedAt === null`; else `NotFoundError`. Kosong/`null` sah.
5. `tglMulai` & `tglSelesai` keduanya ada dan `tglSelesai < tglMulai` → `ValidationError`.
6. Tidak cek duplikat nama (YAGNI; collapse di Task 11).

`UpdateTimKerja`:
1. Tim hilang → `NotFoundError`.
2. Jangan tulis `fungsiTimId`.
3. Jika `jabatanPenugasanIds` diisi: set baru harus ≥ 1; id valid; untuk setiap id yang **dicabut**, `countAnggotaAktifPerSlot > 0` → `ConflictError("Slot jabatan penugasan masih memiliki keanggotaan aktif")`.
4. Cakupan boleh diubah (admin mengecilkan UKK ke Provinsi). Tidak menolak keanggotaan satker di luar cakupan baru di rilis ini (laporan di UI cukup; jangan auto-tutup baris).

`DeleteTimKerja`: `countAnggotaAktif > 0` → `ConflictError("Tim masih memiliki anggota aktif")`.

`ListTimKerja`: teruskan `jenisSatker` / `unitKerjaId` / `unitKerjaIds` ke `findAll`. Ringkasan: `anggotaTotal` dari `countAnggotaAktif`; drop `ketua` wajib (boleh hilang) dan drop `primary`/`secondary`.

`GetTimKerja` object-level scope:
- `unitKerjaIds === []` → `NotFoundError` (tidak bocor).
- `unitKerjaIds` terisi: hitung `jenisSatkerDariUnitIds`; jika tidak beririsan dengan `tim.berlakuPadaJenisSatker` → `NotFoundError`.
- Filter `anggota` ke baris yang `unitKerjaId` ∈ `unitKerjaIds` (atau subtree: `kumpulkanSubtreeUnit` dari tiap id scope, plus id itu sendiri). Spec: KEPALA hanya melihat keanggotaan satker di scopenya.
- Anomali: `ringkasAnomaliTim({ status, deletedAt })` — tanpa subtree.

`resolveCreateTimKerjaUseCase`: `new CreateTimKerja(timRepo, fungsiRepo, jabatanRepo)` — **tanpa** unitRepo.

- [ ] **Step 1: Rewrite test CRUD (gagal dulu)**

Ganti `timEntity()` factory: drop `unitKerjaId`; tambah `fungsiTimId: string | null`, `berlakuPadaJenisSatker: ["PROVINSI"]`, `jabatanPenugasanIds: ["jp-ketua","jp-anggota"]`, `tglMulai/tglSelesai: null`.

Kasus wajib:

```ts
it("create tanpa slot → ValidationError", async () => {});
it("create tanpa cakupan → ValidationError", async () => {});
it("create nama kosong → ValidationError", async () => {});
it("create fungsiTimId null sah", async () => {});
it("create fungsi tidak ada → NotFoundError", async () => {});
it("UKK [PROVINSI] tidak masuk list bila filter jenisSatker KABUPATEN", async () => {});
it("GetTimKerja: cakupan tidak irisan scope → NotFoundError", async () => {});
it("GetTimKerja: scope [] → NotFoundError", async () => {});
it("Update cabut slot yang masih punya anggota aktif → ConflictError", async () => {});
it("Update menolak field fungsiTimId (kontrak input tidak memuatnya)", async () => {});
it("Delete menolak bila ada anggota aktif", async () => {});
```

Hapus tes: kombinasi unit+fungsi unik, nama diturunkan dari fungsi+unit, ringkasan primary/secondary, `LUAR_SATKER` di GetTimKerja.

- [ ] **Step 2: Jalankan test — FAIL**

```bash
pnpm exec vitest run tests/tim-kerja-crud.test.ts
```

- [ ] **Step 3: Implement use case**

- [ ] **Step 4: Test PASS**

```bash
pnpm exec vitest run tests/tim-kerja-crud.test.ts tests/jabatan-penugasan.test.ts tests/anomali-tim.test.ts tests/satker-tim.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/core/use-cases/tim-kerja/CreateTimKerja.ts src/core/use-cases/tim-kerja/UpdateTimKerja.ts src/core/use-cases/tim-kerja/DeleteTimKerja.ts src/core/use-cases/tim-kerja/ListTimKerja.ts src/core/use-cases/tim-kerja/GetTimKerja.ts src/application/composition/tim-kerja.ts tests/tim-kerja-crud.test.ts
git commit -m "feat(tim-kerja): use case definisi org-wide dengan cakupan dan slot"
```

---

### Task 6: Use case keanggotaan

**Files:**
- Modify: `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts`
- Delete: `src/core/use-cases/tim-kerja/UbahPeranAnggota.ts`
- Create: `src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota.ts`
- Modify: `src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim.ts` (select kolom baru; hapus acuan `peran`)
- Modify: `src/application/composition/tim-kerja.ts` (`resolveUbahJabatanPenugasanAnggotaUseCase`, hapus resolve UbahPeran)
- Test: `tests/tim-kerja.test.ts` (rewrite)

**Interfaces:**
- Consumes: `PrismaClient`, `naikkanKeSatker`, `kumpulkanSubtreeUnit`, `mapKeanggotaanToEntity`, `tambahHari`.
- Produces:

```ts
export interface TambahkanAnggotaTimInput {
  timKerjaId: string;
  pegawaiId: string;
  unitKerjaId: string;          // satker (jenisSatker NOT NULL)
  jabatanPenugasanId: string;
  tanggalEfektif: Date;
  keterangan?: string | null;
  actorId?: string | null;
}

export interface UbahJabatanPenugasanAnggotaInput {
  keanggotaanId: string;
  jabatanPenugasanId: string;
  tanggalEfektif: Date;
  actorId?: string | null;
  timKerjaId?: string;          // konsistensi path
}
```

`TambahkanAnggotaTim` — **hapus seluruh cabang PRIMARY/pindah-tim/ketua-ganda**. Alur:

1. Tim `deletedAt: null`; load `berlakuPadaJenisSatker` + `slot`.
2. Pegawai `deletedAt: null`; `status === AKTIF` else `ValidationError("Hanya pegawai aktif yang dapat ditambahkan ke tim")`.
3. Unit `input.unitKerjaId` ada, `deletedAt: null`, `jenisSatker !== null` else `ValidationError("unitKerjaId harus satker")`.
4. `jenisSatker` ∈ `tim.berlakuPadaJenisSatker` else `ValidationError("Satker di luar cakupan tim")`. (UKK vs kabupaten.)
5. `jabatanPenugasanId` ∈ slot M2M else `ValidationError("Jabatan penugasan bukan slot tim ini")`.
6. Pegawai harus di subtree satker: `kumpulkanSubtreeUnit(units, satkerId)` + satkerId sendiri; else `ValidationError("Pegawai tidak berada di subtree satker yang dipilih")`.
7. Unique aktif `(tim, satker, pegawai)` — pre-check `findFirst` + P2002 → `ConflictError`.
8. Satu transaksi: `create` + `recordAuditLog`. **Jangan** menutup keanggotaan tim lain.

`UbahJabatanPenugasanAnggota`:
- Baris hilang / `timKerjaId` mismatch → `NotFoundError`.
- Sudah tertutup → `ConflictError`.
- `tanggalEfektif <= tglMulai` → `ValidationError`.
- Slot baru harus ∈ M2M tim.
- Transaksi: tutup lama `tambahHari(tanggalEfektif, -1)`, buka baru dengan `unitKerjaId` **sama**, `jabatanPenugasanId` baru, `sumber` diwarisi. Audit seperti `UbahPeranAnggota`.

`KeluarkanPegawaiDariTim`: tetap `tglSelesai = tanggalEfektif` (bukan −1). Update select: tanpa `peran`/`jenis`.

- [ ] **Step 1: Rewrite `tests/tim-kerja.test.ts`**

Hapus tes pindah-tim, PRIMARY/SECONDARY, ketua ganda, `KETUA`+`SECONDARY`. Fake Prisma harus menyediakan `timKerja.findFirst` dengan `berlakuPadaJenisSatker` + `slot`, `unitKerja.findFirst` dengan `jenisSatker`, `timJabatanPenugasan` atau slot di include.

Kasus wajib:

```ts
it("UKK menolak keanggotaan ke satker KABUPATEN → ValidationError", async () => {});
it("slot bukan milik tim → ValidationError", async () => {});
it("pegawai di luar subtree satker → ValidationError", async () => {});
it("satu pegawai Ketua di ISO dan Ketua di IPDS sekaligus → sukses", async () => {});
it("dua baris aktif Tim Sosial satker yang sama → ConflictError", async () => {});
it("tidak menutup keanggotaan tim lain (tidak ada pindah-tim)", async () => {});
it("P2002 unique (tim,satker,pegawai) → ConflictError", async () => {});
it("UbahJabatanPenugasanAnggota mewarisi unitKerjaId dan sumber", async () => {});
it("UbahJabatanPenugasanAnggota slot di luar M2M → ValidationError", async () => {});
it("Keluarkan: tglSelesai = tanggalEfektif", async () => {});
```

- [ ] **Step 2: Jalankan — FAIL**

```bash
pnpm exec vitest run tests/tim-kerja.test.ts
```

- [ ] **Step 3: Implement**

Hapus file `UbahPeranAnggota.ts` (grep dulu; jangan sisakan import).

- [ ] **Step 4: Test PASS**

```bash
pnpm exec vitest run tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota.ts src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim.ts src/core/use-cases/tim-kerja/UbahPeranAnggota.ts src/application/composition/tim-kerja.ts tests/tim-kerja.test.ts
git commit -m "feat(tim-kerja): keanggotaan per satker tanpa PRIMARY dan pindah-tim"
```

(`git add` file yang dihapus agar terhapus di commit.)

---

### Task 7: Zod + Route V2

**Files:**
- Modify: `src/shared/validations/tim-kerja.validation.ts`
- Create: `src/app/api/v1/jabatan-penugasan/route.ts`
- Create: `src/app/api/v1/jabatan-penugasan/[id]/route.ts`
- Modify: `src/app/api/v1/tim-kerja/route.ts`
- Modify: `src/app/api/v1/tim-kerja/[id]/route.ts`
- Modify: `src/app/api/v1/tim-kerja/[id]/anggota/route.ts`
- Modify: `src/app/api/v1/tim-kerja/[id]/anggota/[keanggotaanId]/route.ts`
- Modify: `src/shared/validations/pegawai.validation.ts` (hapus `jabatanPenugasan` dari create/update — freeze tulis REST)
- Test: `tests/fungsi-tim-routes.test.ts` sebagai pola → `tests/jabatan-penugasan-routes.test.ts`
- Test: rewrite `tests/tim-kerja-routes.test.ts`, `tests/tim-kerja-scope.test.ts`

**Interfaces:**
- Consumes: use case Task 4–6.
- Produces: kontrak HTTP spec §6.1.

```ts
const jenisSatkerEnum = z.enum(["PROVINSI", "KABUPATEN", "KOTA"]);

export const createJabatanPenugasanSchema = z.object({
  kode: z.string().regex(/^[A-Z_]{2,32}$/, "Kode uppercase A-Z dan _"),
  nama: z.string().min(1).max(120),
  deskripsi: z.string().max(500).optional(),
  sortOrder: z.number().optional(),
}).strict();

export const updateJabatanPenugasanSchema = z.object({
  nama: z.string().min(1).max(120).optional(),
  deskripsi: z.string().max(500).optional(),
  sortOrder: z.number().optional(),
}).strict(); // kode tidak dapat diubah

export const createTimKerjaSchema = z.object({
  nama: z.string().min(1).max(160),
  fungsiTimId: z.string().uuid().nullable().optional(),
  berlakuPadaJenisSatker: z.array(jenisSatkerEnum).min(1),
  jabatanPenugasanIds: z.array(z.string().uuid()).min(1),
  deskripsi: z.string().optional(),
  tglMulai: tanggalEfektif.optional(),
  tglSelesai: tanggalEfektif.optional(),
}).strict();

export const updateTimKerjaSchema = z.object({
  nama: z.string().min(1).max(160).optional(),
  deskripsi: z.string().optional(),
  berlakuPadaJenisSatker: z.array(jenisSatkerEnum).min(1).optional(),
  jabatanPenugasanIds: z.array(z.string().uuid()).min(1).optional(),
  tglMulai: tanggalEfektif.nullable().optional(),
  tglSelesai: tanggalEfektif.nullable().optional(),
}).strict(); // fungsiTimId ditolak .strict()

export const tambahAnggotaSchema = z.object({
  pegawaiId: z.string().uuid(),
  unitKerjaId: z.string().uuid(),
  jabatanPenugasanId: z.string().uuid(),
  tanggalEfektif,
  keterangan: z.string().optional(),
}).strict(); // tanpa peran/jenis

export const ubahJabatanPenugasanAnggotaSchema = z.object({
  jabatanPenugasanId: z.string().uuid(),
  tanggalEfektif,
}).strict();

export const listTimKerjaQuerySchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  jenisSatker: jenisSatkerEnum.optional(),
  fungsiTimId: z.string().uuid().optional(),
  q: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  page: z.coerce.number().int().min(1).optional().default(1),
}).strict().transform((data) => ({
  unitKerjaId: data.unitKerjaId,
  jenisSatker: data.jenisSatker,
  fungsiTimId: data.fungsiTimId,
  search: data.search ?? data.q,
  limit: data.limit,
  page: data.page,
}));
```

Hapus `ubahPeranSchema` dan `z.enum(["KETUA","WAKIL","ANGGOTA"])` / PRIMARY/SECONDARY.

Route katalog: salin `fungsi-tim/route.ts` + `[id]/route.ts` — `requireDashboardRead` GET, `requireWrite` POST/PATCH/DELETE; composition dari `jabatan-penugasan.ts`.

`POST /tim-kerja/[id]/anggota` meneruskan `unitKerjaId` + `jabatanPenugasanId`.

`PATCH .../anggota/[keanggotaanId]` memanggil `resolveUbahJabatanPenugasanAnggotaUseCase`.

Tidak ada endpoint pindah-tim terpisah (sudah tidak ada). Pastikan grep `PRIMARY|WAKIL|UbahPeran` di `src/app/api` = 0.

Hapus `jabatanPenugasan` dari `createPegawaiSchema` dan `updatePegawaiSchema`. Karena schema pegawai **tidak** `.strict()`, field ekstra diabaikan — untuk freeze tulis, **hapus field** dari schema dan dari `CreatePegawai`/`UpdatePegawai` mapping REST (Excel sync `SyncPegawaiFromExcel` **tetap** boleh menulis kolom; jangan sentuh file itu).

- [ ] **Step 1: Tulis route test gagal**

`tests/jabatan-penugasan-routes.test.ts` — salin `tests/fungsi-tim-routes.test.ts`, ganti mock composition + path.

`tests/tim-kerja-routes.test.ts`:
- POST create menolak `unitKerjaId` (`.strict` → 400) dan menolak tanpa `jabatanPenugasanIds`.
- POST anggota menolak `jenis`/`peran` (400) dan 201 dengan `unitKerjaId`+`jabatanPenugasanId`.
- PATCH tim menolak `fungsiTimId` (400).
- PATCH anggota memakai `jabatanPenugasanId`.
- 403 KEPALA/PEGAWAI pada tulis tetap.

`tests/tim-kerja-scope.test.ts`: GetTimKerja di luar cakupan jenis → 404; list meneruskan `unitKerjaIds` ke use case (jangan ubah jadi tak terbatas).

- [ ] **Step 2: Jalankan — FAIL**

```bash
pnpm exec vitest run tests/jabatan-penugasan-routes.test.ts tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts
```

- [ ] **Step 3: Implement route + Zod**

Pola handler: `guard → safeParse → resolve → unwrap → ok/created/noContent` di dalam `withErrorMapping`. Jangan impor `NextResponse`.

- [ ] **Step 4: Test PASS + type-check**

```bash
pnpm exec vitest run tests/jabatan-penugasan-routes.test.ts tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts tests/fungsi-tim-routes.test.ts tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts tests/jabatan-penugasan.test.ts
pnpm type-check
```

Expected: type-check hijau untuk domain/API. UI page masih boleh error TS sampai Task 8–10 — jika `pnpm type-check` gagal hanya di `src/app/(dashboard)/(kepegawaian)/tim-kerja/**` dan `pegawai-form-*`, lanjut Task 8; jangan disable TS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/validations/tim-kerja.validation.ts src/shared/validations/pegawai.validation.ts src/app/api/v1/jabatan-penugasan src/app/api/v1/tim-kerja tests/jabatan-penugasan-routes.test.ts tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts
git commit -m "feat(tim-kerja): Route V2 katalog dan kontrak org-wide"
```

(Tambah file `CreatePegawai`/`UpdatePegawai` hanya jika mapping REST diubah.)

---

### Task 8: UI katalog jabatan penugasan

**Files:**
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/page.tsx`
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/jabatan-penugasan-form-drawer.tsx`
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/jabatan-penugasan-row-actions.tsx`
- Modify: `src/components/layout/section-tab-config.ts` (tab HR)
- Modify: `src/components/layout/breadcrumb-config.ts` bila perlu label
- Test: none (pola `fungsi/`; verifikasi `pnpm type-check` + lint pada file baru)

**Interfaces:**
- Consumes: `GET/POST /api/v1/jabatan-penugasan`, `PATCH/DELETE /api/v1/jabatan-penugasan/:id`.
- Produces: halaman `/tim-kerja/jabatan-penugasan` identik perilaku dengan `/tim-kerja/fungsi`.

Baca skill `impeccable` sebelum mengedit page.

- [ ] **Step 1: Salin folder `fungsi/`**

Salin `page.tsx`, `fungsi-form-drawer.tsx`, `fungsi-row-actions.tsx`. Ganti:
- copy: "Fungsi Tim" → "Jabatan Penugasan"
- endpoint `/api/v1/fungsi-tim` → `/api/v1/jabatan-penugasan`
- `requirePageRole([SUPER_ADMIN, ADMIN])` (sama: write master)
- empty state: "Tambah jabatan pertama (mis. KETUA, PPK)."

Jangan membuat pola UI baru.

- [ ] **Step 2: Tab**

Di `SECTION_TAB_GROUPS` kepegawaian, setelah "Tim Kerja":

```ts
{ href: "/tim-kerja/jabatan-penugasan", label: "Jabatan Penugasan", roles: HR_ROLES },
```

Fungsi Tim tidak punya tab hari ini (hanya page). Jangan menambah tab Fungsi kecuali sudah ada — jangan scope-creep.

- [ ] **Step 3: type-check file baru**

```bash
pnpm type-check
pnpm lint
```

- [ ] **Step 4: Commit**

```bash
git add src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan src/components/layout/section-tab-config.ts src/components/layout/breadcrumb-config.ts
git commit -m "feat(tim-kerja): halaman katalog jabatan penugasan"
```

---

### Task 9: UI form tim, daftar, detail per satker, drawer anggota

**Files:**
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-shared.ts`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-drawer.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/page.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-filter-bar.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-form-shared.ts`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-drawer.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-row-actions.tsx`
- Test: `tests/tim-kerja-form-shared.test.ts`, `tests/anggota-form-shared.test.ts`

**Interfaces:**
- Consumes: kontrak HTTP Task 7; slot tim dari GET detail (`tim.jabatanPenugasanIds`).
- Produces:

```ts
export interface TimKerjaFormValues {
  nama: string;
  fungsiTimId: string; // "" = null
  deskripsi: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai: string;
  tglSelesai: string;
}

export type TimKerjaCreatePayload = {
  nama: string;
  fungsiTimId?: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  deskripsi?: string;
  tglMulai?: string;
  tglSelesai?: string;
};

export function buildAnggotaBody(input: {
  pegawaiId: string;
  unitKerjaId: string;
  jabatanPenugasanId: string;
  tanggalEfektif: string;
  keterangan: string;
}): {
  pegawaiId: string;
  unitKerjaId: string;
  jabatanPenugasanId: string;
  tanggalEfektif: string;
  keterangan?: string;
};
```

Hapus `jenis: "PRIMARY"` dan `peran` dari body. `resolvePegawaiIds` tidak lagi special-case Ketua: **semua slot multi-select pegawai** (spec mengizinkan banyak Ketua).

Baca `impeccable` sebelum mengubah hierarki drawer/page.

- [ ] **Step 1: Tulis test form shared gagal**

`buildPayload` create: nama wajib; `fungsiTimId` kosong di-drop; cakupan + ids ikut; edit tidak memuat `fungsiTimId`.

`buildAnggotaBody`: tidak ada `jenis`/`peran`; `unitKerjaId`+`jabatanPenugasanId` wajib di objek.

Hapus tes `pegawaiOptionLabel` vs `timUnitKerjaId` (tim tidak punya unit). Ganti: label menandai bila `pegawai.unitKerjaId` bukan subtree satker terpilih — atau hapus helper jika drawer memakai `PegawaiSearch` terfilter satker.

- [ ] **Step 2: Jalankan — FAIL**

```bash
pnpm exec vitest run tests/tim-kerja-form-shared.test.ts tests/anggota-form-shared.test.ts
```

- [ ] **Step 3: Implement form + pages**

Form buat/edit tim (`tim-form-drawer.tsx`):
- `TextInput` nama (required)
- `SelectInput` fungsi opsional ("— Tidak ada —")
- fieldset checkbox `PROVINSI`/`KABUPATEN`/`KOTA` (wajib ≥1; disable validasi HTML + tampilkan error FormField)
- fieldset checkbox jabatan penugasan dari `GET /api/v1/jabatan-penugasan` (wajib ≥1)
- `DateInput` masa aktif opsional
- `Textarea` deskripsi
- Edit: fungsi disabled/hidden (immutable)

Daftar (`page.tsx`):
- Satu baris per definisi: nama, fungsi (atau —), cakupan (chip jenis), jumlah anggota aktif, slot
- Filter satker: query `unitKerjaId` (sudah ada) — server meneruskan ke use case yang memfilter cakupan
- Tambah filter `jenisSatker` opsional di `TimFilterBar`
- Scope KEPALA `[]` tetap `KepalaScopeEmptyState`
- UKK tidak muncul bagi KEPALA kabupaten (use case)

Detail (`[id]/page.tsx`):
- Header: nama, fungsi, cakupan, masa aktif, slot
- Bagian **per satker dalam cakupan**: query `unitKerja` `jenisSatker in cakupan` dan `jenisSatker not null`. KEPALA: irisan dengan scope.
- Satker tanpa anggota: teks "Belum diisi", bukan error/table kosong senyap
- Hapus query `tim.unitKerjaId`, `peran: "KETUA"`, `primaryRows`

Drawer anggota:
- Select satker (hanya satker di cakupan, ter-filter scope)
- Select jabatan penugasan (hanya slot tim; label nama katalog)
- `PegawaiSearch` / multi-select pegawai di subtree satker
- Tanggal + keterangan
- Bulk: `resolvePegawaiIds` untuk **semua** slot; `formatBulkSummary` tetap
- Row action ubah: PATCH `{ jabatanPenugasanId, tanggalEfektif }`

- [ ] **Step 4: Test PASS + type-check UI tim-kerja**

```bash
pnpm exec vitest run tests/tim-kerja-form-shared.test.ts tests/anggota-form-shared.test.ts
pnpm type-check
pnpm lint
```

- [ ] **Step 5: Commit**

```bash
git add src/app/(dashboard)/(kepegawaian)/tim-kerja tests/tim-kerja-form-shared.test.ts tests/anggota-form-shared.test.ts
git commit -m "feat(tim-kerja): UI definisi org-wide, slot, dan anggota per satker"
```

Jangan add file di luar folder tim-kerja + test form.

---

### Task 10: Freeze form pegawai + tampil keanggotaan

**Files:**
- Modify: `src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-form-step-fields.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-form-shared.ts`
- Modify: `src/app/(dashboard)/(kepegawaian)/pegawai/[id]/page.tsx`
- Test: bila ada test form pegawai yang mengisi `jabatanPenugasan` — sesuaikan (grep `jabatanPenugasan` di `tests/`)

**Interfaces:**
- Consumes: `IKeanggotaanTimRepository.findAktifByPegawai` + nama tim/satker/jabatan (boleh query Prisma di Server Component detail, pola halaman detail tim sekarang).
- Produces: form tanpa input teks; detail menampilkan daftar keanggotaan aktif `{ timNama, jabatanPenugasanNama, satkerNama }` dan teks legacy sebagai "Data lama" hanya jika `p.jabatanPenugasan` non-null.

- [ ] **Step 1: Grep pemakai tulis**

```bash
rg "jabatanPenugasan" src/app src/shared/validations tests --glob '!**/sync/**'
```

Hapus input di form. Hapus dari `PegawaiFormValues` / `EMPTY` / `buildPayload` / default edit. Jangan hapus dari entity/`pegawai-change-log.ts`.

- [ ] **Step 2: Detail pegawai**

Ganti `<Field label="Jabatan Penugasan" value={p.jabatanPenugasan} />` dengan:
- list keanggotaan aktif (satu baris per "Ketua · Tim Sosial · BPS Provinsi"), atau "—" bila kosong
- jika `p.jabatanPenugasan` masih terisi: baris sekunder `Data lama: …` (muted)

Jangan sentuh `rekonsiliasi-pegawai-panel.tsx`.

- [ ] **Step 3: Sync contract tidak berubah**

```bash
pnpm exec vitest run tests/pegawai-sync-contract.test.ts
```

Expected: PASS; payload masih punya `jabatanPenugasan`. Tambah assertion eksplisit bila belum ada:

```ts
expect(buildPegawaiSyncPayload(sourceRow)).toMatchObject({
  jabatanPenugasan: null,
});
```

- [ ] **Step 4: type-check + lint**

```bash
pnpm type-check
pnpm lint
```

- [ ] **Step 5: Commit**

```bash
git add src/app/(dashboard)/(kepegawaian)/pegawai src/shared/validations/pegawai.validation.ts tests
git commit -m "feat(pegawai): freeze kolom teks jabatanPenugasan, tampilkan keanggotaan"
```

Hanya file yang benar-benar berubah.

---

### Task 11: Skrip migrasi data + seed

**Files:**
- Create: `scripts/migrate-tim-seragam.ts`
- Create: `prisma/seed-data/jabatan-penugasan.json`
- Modify: `prisma/seed.ts` (katalog + demo keanggotaan; jangan tulis ketua hanya ke kolom teks)
- Test: `tests/migrate-tim-seragam.test.ts` (fungsi murni parse/collapse, tanpa DB)

**Interfaces:**
- Consumes: tabel hasil Task 1 (sudah ada katalog + slot default + `unit_kerja_id` tersalin).
- Produces:

```ts
export function normalisasiNamaTim(nama: string): string; // trim, collapse space, lower
export function pecahKetuaTimTeks(teks: string): string[] | null;
// "Ketua Tim Sosial" → ["Sosial"]
// "Ketua Tim ISO, IPDS, PEKPPP" → ["ISO","IPDS","PEKPPP"]
// "Ketua Tim Distribusi, PSS" → ["Distribusi","PSS"]
// "Garda"|"PPK"|... → null (bukan pola ketua)
export function mapMandatTeks(teks: string): string | null;
// "Garda" → "GARDA", "PPK" → "PPK",
// "Pengelola Aplikasi Internal" → "PENGELOLA_APLIKASI",
// "Bendahara Pengeluaran" → "BENDAHARA_PENGELUARAN"

export type LaporanMigrasi = {
  collapsed: { survivorId: string; absorbedIds: string[]; kunci: string }[];
  ketuaMapped: number;
  mandatMapped: number;
  unmatched: { pegawaiId: string; teks: string; alasan: string }[];
  dryRun: boolean;
  clearedMapped: boolean;
};
```

CLI: `tsx scripts/migrate-tim-seragam.ts [--dry-run|--apply] [--clear-mapped]`

Default **`--dry-run`** (tidak menulis). `--apply` menulis transaksi. `--clear-mapped` hanya bersama `--apply`: null-kan kolom teks untuk baris yang berhasil dipetakan (spec §7.6).

Algoritma apply (satu `$transaction`):
1. Upsert katalog 6 kode (idempotent; migrasi SQL sudah insert — seed/script `findFirst` by kode).
2. Collapse: group `TimKerja` non-deleted by `${fungsiTimId ?? "_"}::${normalisasiNamaTim(nama)}`. Survivor = createdAt terlama. Union `berlakuPadaJenisSatker`. Re-point `KeanggotaanTim.timKerjaId` + `TimJabatanPenugasan` (union slot) ke survivor; soft-delete absorbed. Laporan calon merge di dry-run **tanpa** tulis.
3. Naikkan `KeanggotaanTim.unitKerjaId` ke satker via `naikkanKeSatker` bila masih anak.
4. Backfill teks `Pegawai.jabatanPenugasan` non-null:
   - Pola ketua: `pecahKetuaTimTeks`; untuk tiap nama, cari definisi `normalisasiNamaTim(tim.nama)` mengandung / sama dengan fragmen (cocokkan `Tim ${fragmen}` atau nama yang dinormalisasi berakhiran fragmen). Jika tidak ada, **buat** definisi baru cakupan dari jenis satker pegawai, slot KETUA+ANGGOTA. Buat keanggotaan Ketua di satker pegawai bila belum ada aktif.
   - Pola mandat: `mapMandatTeks`; cari tim yang **sudah** punya slot itu; jika tidak ada → unmatched, **jangan** auto-buat "Tim Artifisial".
   - Lainnya → unmatched, kolom teks tetap.
5. Jangan null-kan teks kecuali `--clear-mapped`.

Seed:
- `prisma/seed-data/jabatan-penugasan.json` 6 baris `{ kode, nama, sortOrder }`.
- `seed.ts`: upsert seperti `fungsi-tim.json` via `stableUuid("jabatan-penugasan", kode)`.
- Demo Nadya: jangan hanya `jabatanPenugasan: "Ketua Tim Statistik Sosial"`. Buat `timKerja` "Tim Statistik Sosial" + keanggotaan Ketua di satker Nadya. Kolom teks boleh diisi nilai lama (fase 1) **atau** dikosongkan — pilih **tetap isi teks** supaya Sync demo tidak berubah, plus baris keanggotaan.
- Demo Rizki: keanggotaan `PENGELOLA_APLIKASI` hanya jika ada tim wadah dengan slot itu (mis. Tim IPDS). Jika seed belum punya tim wadah, buat Tim IPDS slot Ketua+Anggota+Pengelola, masukkan Rizki.

Skrip **tidak** dijalankan agent terhadap DB dev kecuali pengguna minta. Test murni parse/collapse cukup.

- [ ] **Step 1: Test parser**

```ts
it("Ketua Tim ISO, IPDS, PEKPPP → tiga nama", () => {
  assert.deepEqual(pecahKetuaTimTeks("Ketua Tim ISO, IPDS, PEKPPP"), [
    "ISO", "IPDS", "PEKPPP",
  ]);
});
it("Garda bukan pola ketua", () => {
  assert.equal(pecahKetuaTimTeks("Garda"), null);
  assert.equal(mapMandatTeks("Garda"), "GARDA");
});
it("unmatched teks → null,null", () => {
  assert.equal(pecahKetuaTimTeks("Staf Pengolah Data"), null);
  assert.equal(mapMandatTeks("Staf Pengolah Data"), null);
});
```

- [ ] **Step 2: FAIL then implement parser + script + seed**

```bash
pnpm exec vitest run tests/migrate-tim-seragam.test.ts
```

- [ ] **Step 3: PASS + type-check script**

```bash
pnpm exec vitest run tests/migrate-tim-seragam.test.ts
pnpm type-check
```

- [ ] **Step 4: Commit**

```bash
git add scripts/migrate-tim-seragam.ts tests/migrate-tim-seragam.test.ts prisma/seed-data/jabatan-penugasan.json prisma/seed.ts
git commit -m "feat(tim-kerja): skrip collapse/backfill dan seed katalog jabatan penugasan"
```

---

### Task 12: Dokumentasi + banner spec + verifikasi

**Files:**
- Create: `docs/decisions/2026-09-03-tim-seragam-jabatan-penugasan.md`
- Modify: `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md` (status + pointer amandemen keputusan #2/#4)
- Modify: `docs/glossary.md`
- Modify: `docs/data-model.md` (blok `fungsi_tim`/`tim_kerja`/`keanggotaan_tim`)
- Modify: `docs/api.md` (tabel endpoint tim-kerja)
- Modify: `docs/superpowers/specs/2026-08-24-tim-kerja-design.md` (banner di atas)
- Modify: `docs/superpowers/specs/2026-08-29-tim-terpadu-amanat-design.md` (stub sudah ditarik — pastikan menunjuk 08-30)
- Modify: `docs/superpowers/specs/2026-08-30-tim-seragam-jabatan-penugasan-design.md` status → Accepted
- Test: `tests/pegawai-sync-contract.test.ts` (sudah Task 10); full suite terarah

**Interfaces:**
- Consumes: keputusan spec §3.
- Produces: dokumen yang tidak menyebut PRIMARY/SECONDARY/`PeranTim`/`TimKerja.unitKerjaId` sebagai perilaku **berlaku**.

- [ ] **Step 1: ADR baru**

Isi keputusan (bukan esai):
1. Definisi tim org-wide; cakupan `JenisSatker[]`; keanggotaan membawa `unitKerjaId` satker.
2. Katalog `JabatanPenugasan` menggantikan enum `PeranTim`; tidak ada Wakil.
3. Semua keanggotaan setara; hapus PRIMARY/SECONDARY, `LUAR_SATKER`, pindah-tim.
4. Unique aktif `(tim, satker, pegawai)`; banyak Ketua/PPK diizinkan.
5. Fase 1 freeze kolom teks + Sync tetap string.

Di ADR 2026-08-24, tambah di header: **Direvisi 2026-09-03** oleh `2026-09-03-tim-seragam-jabatan-penugasan.md` untuk keputusan #2 (PRIMARY/SECONDARY) dan instance-per-unit. Jangan rewrite seluruh ADR lama.

- [ ] **Step 2: Glossary**

Hapus **Keanggotaan Utama (PRIMARY)** dan **Keanggotaan Tambahan (SECONDARY)**.

Ubah **Tim Kerja** → definisi org-wide, bukan instance per unit.

Tambah:
- **Definisi tim** — satu baris `TimKerja` untuk seluruh organisasi.
- **Cakupan** — `berlakuPadaJenisSatker`.
- **Jabatan penugasan** — item katalog (`JabatanPenugasan`).
- **Anomali Tim** — hanya `PEGAWAI_TIDAK_AKTIF`, `PEGAWAI_DIHAPUS`.

- [ ] **Step 3: data-model.md + api.md**

Ganti deskripsi tiga tabel sesuai schema baru + sebut `jabatan_penugasan` dan `tim_jabatan_penugasan`. Index: `keanggotaan_tim_aktif_per_pegawai_tim_satker`. Hapus primary/ketua unique.

`docs/api.md`: body POST tim-kerja dan POST anggota baru; sebut CRUD `/api/v1/jabatan-penugasan`.

- [ ] **Step 4: Banner spec lama**

Di puncak `2026-08-24-tim-kerja-design.md`:

```md
> **Superseded in part (2026-09-03).** PRIMARY/SECONDARY, enum PeranTim, dan
> `TimKerja.unitKerjaId` diganti spec
> `2026-08-30-tim-seragam-jabatan-penugasan-design.md`. Sumbu kedua (tim
> terpisah dari unit kerja) tetap berlaku.
```

Status spec 08-30: `Accepted`.

- [ ] **Step 5: Verifikasi**

```bash
pnpm exec vitest run tests/satker-tim.test.ts tests/anomali-tim.test.ts tests/jabatan-penugasan.test.ts tests/jabatan-penugasan-routes.test.ts tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts tests/tim-kerja-form-shared.test.ts tests/anggota-form-shared.test.ts tests/migrate-tim-seragam.test.ts tests/pegawai-sync-contract.test.ts tests/fungsi-tim-routes.test.ts
pnpm type-check
pnpm lint
```

Grep penutup (harus 0 di `src/` kecuali komentar sejarah/docs lama yang disengaja):

```bash
rg "PRIMARY|SECONDARY|PeranTim|JenisKeanggotaan|LUAR_SATKER|UbahPeranAnggota" src tests --glob '!**/docs/**'
```

Expected: tidak ada pemakai perilaku lama di `src/` dan `tests/` selain string laporan migrasi / komentar "dulu PRIMARY".

Jangan jalankan `pnpm test` penuh kecuali waktu mengizinkan; jika dijalankan, laporkan skip.

- [ ] **Step 6: Commit**

```bash
git add docs
git commit -m "docs(tim-kerja): ADR dan glossary definisi org-wide plus jabatan penugasan"
```

Sertakan spec 08-30 jika masih untracked.

---

## Self-review (penulis rencana)

**Spec coverage**

| Spec | Task |
|---|---|
| §4.1 schema, drop enum, unique baru | 1 |
| §5.1 katalog | 3–4, 7–8 |
| §5.2 Create/Update/Delete/List definisi | 5, 7, 9 |
| §5.3 keanggotaan, hapus pindah-tim, anomali sisa | 2, 6 |
| §6.1 Route V2 | 7 |
| §6.2 UI katalog/form/detail/freeze | 8–10 |
| §6.3 Sync fase 1 string tetap | 10 (contract test), jangan ubah change-log |
| §7 migrasi data + seed | 1 (kolom), 11 (collapse/backfill) |
| §8 ADR/glossary/data-model/banner | 12 |
| AC: Tim Sosial sekali, UKK Provinsi, no PRIMARY/Wakil, slot wajib, multi-ketua lintas tim, unique per satker, freeze form, parser 6+2, docs | 5–12 |

**Di luar rencana (sesuai spec §1.4):** drop kolom Sync fase 2, authz berbasis ketua/PPK, impor Excel keanggotaan, KIPAPP, cherry-pick kabupaten, `slotUnik`.

**Tipe:** `jabatanPenugasanIds: string[]` dan `berlakuPadaJenisSatker: JenisSatker[]` konsisten dari entity → DTO → Zod → form. `UbahJabatanPenugasanAnggota` (bukan `UbahPeran`). `countAnggotaAktif(): Promise<number>`. Unique `(tim_kerja_id, unit_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL`.
