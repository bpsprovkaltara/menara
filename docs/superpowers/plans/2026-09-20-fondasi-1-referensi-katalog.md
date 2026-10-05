# Fondasi Bagian 1 — Referensi & Katalog: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyiapkan lapisan referensi (golongan) dan katalog jabatan agar mampu menampung PPPK, penanda pimpinan unit, dan pergantian nomenklatur — tanpa mengubah perilaku aplikasi yang sudah berjalan.

**Architecture:** Seluruh perubahan bersifat aditif di lapisan terdalam (data referensi + katalog) mengikuti arah dependensi Clean Architecture repo ini: `prisma/schema.prisma` + migrasi → port di `src/core/repositories/` → use case di `src/core/use-cases/` → adapter Prisma → schema Zod → route → UI. Ambang angka kredit golongan menjadi nullable, sehingga TypeScript strict memaksa setiap pembaca menangani golongan PPPK secara eksplisit.

**Tech Stack:** Next.js 16.3.3 App Router, React 19.2.8, TypeScript strict, Prisma 7.8 + `@prisma/adapter-pg` (client di `src/generated/prisma`), PostgreSQL, Zod v4, Vitest 4 (environment Node), pnpm 10.30.0.

**Spec:** `docs/superpowers/specs/2026-09-18-fondasi-1-referensi-katalog-design.md`
**Keputusan induk:** `docs/superpowers/specs/2026-09-18-fondasi-pegawai-jabatan-keputusan.md`

## Global Constraints

- **Tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh agent.** Langkah commit di bawah dijalankan pemilik repo, atau oleh agent hanya setelah izin eksplisit diberikan untuk commit tersebut.
- **`pnpm db:migrate` mengubah state eksternal.** Jalankan hanya setelah `DATABASE_URL` diverifikasi. Database integration test **hanya** localhost/127.0.0.1 bernama persis `menara_test`.
- Setelah `prisma/schema.prisma` berubah: `pnpm db:generate` sebelum `pnpm type-check`.
- Domain (`src/core/`) tidak boleh mengimpor Prisma atau infrastruktur. Delivery (`src/app/`) tidak boleh mengimpor Prisma client. Keduanya ditegakkan lint (`APP_LAYER_MAX = 0`, `CORE_LAYER_MAX = 0`).
- Route V2 berurutan: `guard → parse/validate → resolve/execute → unwrap → response helper`. Route tidak mengimpor `NextResponse`.
- Satu schema Zod di `src/shared/validations/` dipakai bersama form dan route.
- Seluruh penurunan nama/jenis/jenjang jabatan tinggal di `src/shared/utils/jabatan.ts` — jangan membuat tabel ejaan baru.
- TDD: test ditulis lebih dulu dan harus **terlihat gagal** sebelum implementasi.
- Gerbang akhir tiap task: `pnpm type-check`, `pnpm lint`, `pnpm test`.
- Nama migrasi memakai pola `prisma/migrations/<YYYYMMDDHHMMSS>_<nama_snake_case>/migration.sql`.

---

## File Structure

**Task 1 — Golongan berjenis**
- Modify: `prisma/schema.prisma` (enum `JenisGolongan`, model `Golongan`)
- Create: `prisma/migrations/20260920090000_golongan_jenis_pns_pppk/migration.sql`
- Modify: `prisma/seed-data/golongan.json` (tambah `jenis`, tambah baris PPPK)
- Modify: `prisma/seed.ts` (tipe `GolonganRow`, upsert kunci baru)
- Modify: `src/core/repositories/IUsulanKpStore.ts` (`GolonganRow.batasAtas` nullable)
- Modify: `src/core/repositories/IPakQuery.ts` (`batasAtas` nullable di 4 tempat)
- Modify: `src/core/use-cases/usulan-kp/hitung-ak-usulan.ts` (tipe hasil)
- Modify: `src/core/use-cases/usulan-kp/BuatUsulan.ts` (penjagaan `batasAtas` kosong)
- Modify: `src/infrastructure/database/repositories/PrismaUsulanKpStore.ts` (saring PNS)
- Modify: `src/infrastructure/database/repositories/PrismaPakQuery.ts` (opsi golongan PNS)
- Modify: `src/infrastructure/database/repositories/PrismaOpsiPegawaiQuery.ts` (opsi golongan PNS)
- Test: `tests/golongan-referensi.test.ts` (baru), `tests/golongan-tanpa-ambang.test.ts` (baru)

**Task 2 — Penanda pimpinan unit**
- Modify: `prisma/schema.prisma` (`Jabatan.pimpinanUnit`)
- Create: `prisma/migrations/20260920091000_jabatan_pimpinan_unit/migration.sql`
- Modify: `src/shared/utils/jabatan.ts` (`derivePimpinanUnit`)
- Modify: `src/core/repositories/IKatalogJabatanStore.ts`
- Modify: `src/core/use-cases/jabatan/KatalogJabatan.ts`
- Modify: `src/shared/validations/jabatan.validation.ts`
- Modify: `src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts`
- Modify: `src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx`
- Test: `tests/nama-jabatan.test.ts`, `tests/katalog-jabatan.test.ts`

**Task 3 — Tautan "digantikan oleh"**
- Modify: `prisma/schema.prisma` (`Jabatan.digantikanOlehId` + relasi mandiri)
- Create: `prisma/migrations/20260920092000_jabatan_digantikan_oleh/migration.sql`
- Modify: `src/core/repositories/IKatalogJabatanStore.ts`
- Modify: `src/core/use-cases/jabatan/KatalogJabatan.ts` (`TetapkanPenggantiJabatan`)
- Modify: `src/shared/validations/jabatan.validation.ts`
- Modify: `src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts`
- Modify: `src/application/composition/jabatan.ts`
- Create: `src/app/api/v1/jabatan/[id]/pengganti/route.ts`
- Modify: `src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx`
- Test: `tests/katalog-jabatan.test.ts`

**Task 4 — Memulihkan penjaga basis data**
- Create: `prisma/migrations/20260920093000_pulihkan_penjaga_formasi_kebutuhan/migration.sql`
- Modify: `prisma/schema.prisma` (`@@unique` pada `FormasiJabatan`)

---

### Task 1: Golongan mengenal PNS dan PPPK

**Files:**
- Modify: `prisma/schema.prisma` — model `Golongan`
- Create: `prisma/migrations/20260920090000_golongan_jenis_pns_pppk/migration.sql`
- Modify: `prisma/seed-data/golongan.json`
- Modify: `prisma/seed.ts`
- Modify: `src/core/repositories/IUsulanKpStore.ts:23-27`
- Modify: `src/core/repositories/IPakQuery.ts:22,34,73,81`
- Modify: `src/core/use-cases/usulan-kp/hitung-ak-usulan.ts:9`
- Modify: `src/core/use-cases/usulan-kp/BuatUsulan.ts:57,82-90`
- Modify: `src/infrastructure/database/repositories/PrismaUsulanKpStore.ts:48-68`
- Modify: `src/infrastructure/database/repositories/PrismaPakQuery.ts:224-229`
- Modify: `src/infrastructure/database/repositories/PrismaOpsiPegawaiQuery.ts:44-50`
- Test: `tests/golongan-referensi.test.ts`, `tests/golongan-tanpa-ambang.test.ts`

**Interfaces:**
- Consumes: —
- Produces:
  - Enum Prisma `JenisGolongan` dengan anggota `PNS` dan `PPPK`.
  - `Golongan.jenis: JenisGolongan`, `Golongan.batasBawah/batasAtas/nilaiDasar: number | null`, kunci unik `(jenis, kode)`.
  - `GolonganRow` (di `IUsulanKpStore`) menjadi `{ id: string; kode: string; batasAtas: number | null }`.
  - `HitungAkUsulanResult.golonganAwal` menjadi `{ id: string; kode: string; batasAtas: number | null } | null`.

- [ ] **Step 1: Tulis test bentuk data referensi golongan**

Buat `tests/golongan-referensi.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import golongan from "../prisma/seed-data/golongan.json";

type BarisGolongan = {
  kode: string;
  jenis: "PNS" | "PPPK";
  jabatanNormal: string | null;
  batasBawah: number | null;
  batasAtas: number | null;
  nilaiDasar: number | null;
};

const baris = golongan as BarisGolongan[];

describe("data referensi golongan", () => {
  it("setiap baris menyatakan jenisnya", () => {
    for (const g of baris) {
      assert.ok(
        g.jenis === "PNS" || g.jenis === "PPPK",
        `golongan ${g.kode} tidak punya jenis yang sah`
      );
    }
  });

  it("golongan PNS tetap membawa ambang angka kredit lengkap", () => {
    const pns = baris.filter((g) => g.jenis === "PNS");
    assert.equal(pns.length, 13);
    for (const g of pns) {
      assert.equal(typeof g.batasBawah, "number", `batasBawah ${g.kode}`);
      assert.equal(typeof g.batasAtas, "number", `batasAtas ${g.kode}`);
      assert.equal(typeof g.nilaiDasar, "number", `nilaiDasar ${g.kode}`);
    }
  });

  it("golongan PPPK tidak memakai ambang angka kredit", () => {
    const pppk = baris.filter((g) => g.jenis === "PPPK");
    assert.deepEqual(
      pppk.map((g) => g.kode),
      ["V", "VII", "IX"]
    );
    for (const g of pppk) {
      assert.equal(g.batasBawah, null, `batasBawah ${g.kode}`);
      assert.equal(g.batasAtas, null, `batasAtas ${g.kode}`);
      assert.equal(g.nilaiDasar, null, `nilaiDasar ${g.kode}`);
    }
  });

  it("kombinasi jenis dan kode unik", () => {
    const kunci = baris.map((g) => `${g.jenis}:${g.kode}`);
    assert.equal(new Set(kunci).size, kunci.length);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm vitest run tests/golongan-referensi.test.ts`
Expected: FAIL — seluruh baris belum punya field `jenis`, dan baris PPPK belum ada.

- [ ] **Step 3: Tambahkan `jenis` ke seluruh baris PNS di `prisma/seed-data/golongan.json`**

Sisipkan `"jenis": "PNS",` tepat setelah `"kode"` pada ke-13 baris yang sudah ada. Contoh baris pertama menjadi:

```json
  {
    "kode": "II/a",
    "jenis": "PNS",
    "jabatanNormal": "Pemula",
    "batasBawah": 25.0,
    "batasAtas": 40.0,
    "nilaiDasar": 25.0
  },
```

- [ ] **Step 4: Tambahkan tiga baris PPPK di akhir array `golongan.json`**

Hanya golongan yang benar-benar muncul di data Kaltara. Sisipkan sebelum `]` penutup, dan jangan lupa koma pada baris `IV/e` sebelumnya:

```json
  {
    "kode": "V",
    "jenis": "PPPK",
    "jabatanNormal": null,
    "batasBawah": null,
    "batasAtas": null,
    "nilaiDasar": null
  },
  {
    "kode": "VII",
    "jenis": "PPPK",
    "jabatanNormal": null,
    "batasBawah": null,
    "batasAtas": null,
    "nilaiDasar": null
  },
  {
    "kode": "IX",
    "jenis": "PPPK",
    "jabatanNormal": null,
    "batasBawah": null,
    "batasAtas": null,
    "nilaiDasar": null
  }
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `pnpm vitest run tests/golongan-referensi.test.ts`
Expected: PASS (4 test).

- [ ] **Step 6: Ubah schema Prisma**

Di `prisma/schema.prisma`, tambahkan enum baru tepat sebelum `enum KategoriJenjang`:

```prisma
enum JenisGolongan {
  PNS
  PPPK
}
```

Ganti seluruh model `Golongan` menjadi:

```prisma
model Golongan {
  id            String        @id @default(uuid())
  kode          String // PNS: "III/a" … "IV/e"; PPPK: "V", "VII", "IX"
  /// Golongan PNS dan PPPK hidup di satu tabel karena keduanya adalah
  /// "golongan pegawai"; yang berbeda hanya apakah angka kredit berlaku.
  jenis         JenisGolongan @default(PNS)
  jabatanNormal String?       @map("jabatan_normal")
  /// Ambang angka kredit hanya bermakna bagi golongan PNS. PPPK dibiarkan
  /// kosong — kenaikan pangkatnya tidak memakai mekanisme ini.
  batasBawah    Float?        @map("batas_bawah")
  batasAtas     Float?        @map("batas_atas")
  nilaiDasar    Float?        @map("nilai_dasar")
  createdAt     DateTime      @default(now()) @map("created_at")
  updatedAt     DateTime      @updatedAt @map("updated_at")

  pegawai      Pegawai[]
  penetapanPak PenetapanPak[]
  usulanAwal   UsulanKenaikanPangkat[] @relation("UsulanGolonganAwal")
  usulanTujuan UsulanKenaikanPangkat[] @relation("UsulanGolonganTujuan")

  @@unique([jenis, kode])
  @@map("golongan")
}
```

- [ ] **Step 7: Tulis migrasi SQL**

Buat `prisma/migrations/20260920090000_golongan_jenis_pns_pppk/migration.sql`:

```sql
-- Golongan PNS dan PPPK dalam satu tabel referensi. Ambang angka kredit
-- menjadi nullable karena hanya berlaku untuk golongan PNS.
CREATE TYPE "JenisGolongan" AS ENUM ('PNS', 'PPPK');

ALTER TABLE "golongan"
  ADD COLUMN "jenis" "JenisGolongan" NOT NULL DEFAULT 'PNS';

ALTER TABLE "golongan"
  ALTER COLUMN "batas_bawah" DROP NOT NULL,
  ALTER COLUMN "batas_atas" DROP NOT NULL,
  ALTER COLUMN "nilai_dasar" DROP NOT NULL;

DROP INDEX IF EXISTS "golongan_kode_key";

CREATE UNIQUE INDEX "golongan_jenis_kode_key" ON "golongan"("jenis", "kode");
```

- [ ] **Step 8: Regenerate Prisma client**

Run: `pnpm db:generate`
Expected: sukses, tanpa error skema.

- [ ] **Step 9: Sesuaikan seeder**

Di `prisma/seed.ts`, cari deklarasi tipe `GolonganRow` (dipakai pada `load<GolonganRow[]>("golongan.json")`, sekitar baris 1138) dan tambahkan field `jenis`, lalu ganti blok upsert-nya:

```ts
type GolonganRow = {
  kode: string;
  jenis: "PNS" | "PPPK";
  jabatanNormal: string | null;
  batasBawah: number | null;
  batasAtas: number | null;
  nilaiDasar: number | null;
};
```

```ts
  const golongan = load<GolonganRow[]>("golongan.json");
  for (const g of golongan) {
    await prisma.golongan.upsert({
      where: { jenis_kode: { jenis: g.jenis, kode: g.kode } },
      update: {
        jabatanNormal: g.jabatanNormal,
        batasBawah: g.batasBawah,
        batasAtas: g.batasAtas,
        nilaiDasar: g.nilaiDasar,
      },
      create: {
        kode: g.kode,
        jenis: g.jenis,
        jabatanNormal: g.jabatanNormal,
        batasBawah: g.batasBawah,
        batasAtas: g.batasAtas,
        nilaiDasar: g.nilaiDasar,
      },
    });
  }
```

Catatan: bila blok `create:` yang sekarang berbeda bentuk, samakan field-nya dengan potongan di atas. Pencarian golongan demo di seed (`prisma.golongan.findUnique({ where: { kode: "IV/a" } })`, sekitar baris 871) juga akan gagal tipe — ganti menjadi:

```ts
  const golonganIVa = await prisma.golongan.findUnique({
    where: { jenis_kode: { jenis: "PNS", kode: "IV/a" } },
  });
```

Terapkan perubahan yang sama pada setiap `findUnique` golongan berbasis `kode` yang dilaporkan `pnpm type-check`. `findFirst` tidak perlu diubah.

- [ ] **Step 10: Tulis test perilaku golongan tanpa ambang**

Buat `tests/golongan-tanpa-ambang.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { hitungAkUsulan } from "../src/core/use-cases/usulan-kp/hitung-ak-usulan";
import type { IUsulanKpStore } from "../src/core/repositories/IUsulanKpStore";

type Fake = Record<string, unknown>;
const asStore = (fake: Fake) =>
  fake as unknown as Pick<
    IUsulanKpStore,
    "findLatestPakSampai" | "findAkBulananSetelah" | "findGolongan"
  >;

describe("angka kredit usulan untuk golongan tanpa ambang", () => {
  it("tidak memenuhi syarat dan tidak melempar error", async () => {
    const hasil = await hitungAkUsulan(
      asStore({
        findLatestPakSampai: async () => null,
        findAkBulananSetelah: async () => [],
        findGolongan: async () => ({ id: "g-pppk", kode: "IX", batasAtas: null }),
      }),
      "pegawai-pppk",
      "g-pppk"
    );

    assert.equal(hasil.statusAk, false);
    assert.equal(hasil.akSaatUsul, 0);
    assert.deepEqual(hasil.golonganAwal, {
      id: "g-pppk",
      kode: "IX",
      batasAtas: null,
    });
  });

  it("tetap memenuhi syarat bila golongan PNS punya ambang", async () => {
    const hasil = await hitungAkUsulan(
      asStore({
        findLatestPakSampai: async () => null,
        findAkBulananSetelah: async () => [{ akFinal: 210 }],
        findGolongan: async () => ({ id: "g-iiic", kode: "III/c", batasAtas: 200 }),
      }),
      "pegawai-pns",
      "g-iiic"
    );

    assert.equal(hasil.statusAk, true);
    assert.equal(hasil.akSaatUsul, 210);
  });
});
```

- [ ] **Step 11: Jalankan test, pastikan gagal karena tipe**

Run: `pnpm vitest run tests/golongan-tanpa-ambang.test.ts`
Expected: FAIL — `batasAtas: null` tidak sesuai tipe `number` pada `GolonganRow`.

- [ ] **Step 12: Longgarkan tipe ambang di port**

`src/core/repositories/IUsulanKpStore.ts` — ubah `GolonganRow`:

```ts
export interface GolonganRow {
  id: string;
  kode: string;
  /** `null` untuk golongan PPPK — angka kredit tidak berlaku di sana. */
  batasAtas: number | null;
}
```

`src/core/repositories/IPakQuery.ts` — ubah keempat kemunculan sehingga `batasAtas` menjadi `number | null`:

```ts
  golonganRef: { kode: string; batasAtas: number | null } | null;
```
```ts
  golongan: { kode: string; batasAtas: number | null } | null;
```
```ts
  golonganRef: { batasAtas: number | null } | null;
```
```ts
    > & { golongan: { batasAtas: number | null } | null }
```

`src/core/use-cases/usulan-kp/hitung-ak-usulan.ts` — ubah tipe hasil:

```ts
export interface HitungAkUsulanResult {
  akSaatUsul: number;
  statusAk: boolean;
  /** Golongan awal yang dipakai untuk perhitungan statusAk; null bila id tidak diset. */
  golonganAwal: { id: string; kode: string; batasAtas: number | null } | null;
}
```

Badan fungsinya tidak berubah: `anchor?.targetAk ?? golonganAwal?.batasAtas ?? null` sudah menghasilkan `null` ketika ambangnya kosong, dan `statusAk` menjadi `false`.

- [ ] **Step 13: Jalankan test, pastikan lulus**

Run: `pnpm vitest run tests/golongan-tanpa-ambang.test.ts`
Expected: PASS (2 test).

- [ ] **Step 14: Jaga penentuan golongan tujuan di `BuatUsulan`**

`src/core/use-cases/usulan-kp/BuatUsulan.ts` — ubah deklarasi dan penjagaannya:

```ts
    let golonganAwalMeta: { id: string; kode: string; batasAtas: number | null } | null = null;
```

```ts
    let golonganTujuanId = input.golonganTujuanId ?? null;
    let golonganTujuanKode: string | null = null;
    if (
      golonganTujuanId == null &&
      golonganAwalMeta != null &&
      golonganAwalMeta.batasAtas != null
    ) {
      const next = await this.store.findNextGolongan(
        golonganAwalMeta.batasAtas,
        golonganAwalMeta.id
      );
      golonganTujuanId = next?.id ?? null;
      golonganTujuanKode = next?.kode ?? null;
    } else if (golonganTujuanId != null) {
      golonganTujuanKode =
        (await this.store.findGolongan(golonganTujuanId))?.kode ?? null;
    }
```

- [ ] **Step 15: Batasi query golongan di adapter ke jenis PNS**

Tiga tempat. Pembatasan ini menjaga perilaku yang sekarang: daftar pilihan dan pencarian golongan berikutnya tidak berubah isinya meski tabel bertambah baris PPPK.

`src/infrastructure/database/repositories/PrismaUsulanKpStore.ts`:

```ts
  async findNextGolongan(batasAtasGte: number, notId: string) {
    return (
      (await this.prisma.golongan.findFirst({
        where: {
          jenis: "PNS",
          batasBawah: { gte: batasAtasGte },
          id: { not: notId },
        },
        select: { id: true, kode: true },
        orderBy: { batasBawah: "asc" },
      })) ?? null
    );
  }
```

`src/infrastructure/database/repositories/PrismaPakQuery.ts`:

```ts
  listGolonganOptions() {
    return this.prisma.golongan.findMany({
      where: { jenis: "PNS" },
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    });
  }
```

`src/infrastructure/database/repositories/PrismaOpsiPegawaiQuery.ts`:

```ts
  async findGolongan() {
    const rows = await this.prisma.golongan.findMany({
      // Bagian 1 menjaga perilaku lama: form pegawai belum menawarkan golongan
      // PPPK. Pembukaannya terjadi di Bagian 3, saat referensi golongan pegawai
      // menjadi wajib.
      where: { jenis: "PNS" },
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    });
    return rows;
  }
```

- [ ] **Step 16: Jalankan gerbang lengkap**

Run: `pnpm db:generate && pnpm type-check && pnpm lint && pnpm test`
Expected: semuanya hijau. Bila `type-check` masih menunjuk pembaca `batasAtas` lain, perbaiki dengan pola yang sama — nilai kosong berarti "target AK belum tersedia", bukan error.

- [ ] **Step 17: Terapkan migrasi ke database uji**

Run: `echo "$DATABASE_URL"` lebih dulu, pastikan mengarah ke `menara_test` di localhost, lalu:
`pnpm db:migrate`
Expected: migrasi `20260920090000_golongan_jenis_pns_pppk` terpakai tanpa error.

Verifikasi cepat:
```sql
SELECT jenis, COUNT(*) FROM golongan GROUP BY jenis;
```
Expected: `PNS` 13 baris setelah seed dijalankan ulang; `PPPK` 3 baris.

- [ ] **Step 18: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260920090000_golongan_jenis_pns_pppk \
  prisma/seed-data/golongan.json prisma/seed.ts \
  src/core/repositories/IUsulanKpStore.ts src/core/repositories/IPakQuery.ts \
  src/core/use-cases/usulan-kp/hitung-ak-usulan.ts src/core/use-cases/usulan-kp/BuatUsulan.ts \
  src/infrastructure/database/repositories/PrismaUsulanKpStore.ts \
  src/infrastructure/database/repositories/PrismaPakQuery.ts \
  src/infrastructure/database/repositories/PrismaOpsiPegawaiQuery.ts \
  tests/golongan-referensi.test.ts tests/golongan-tanpa-ambang.test.ts
git commit -m "feat(golongan): referensi golongan mencakup PPPK, ambang AK opsional"
```

---

### Task 2: Penanda pimpinan unit di katalog jabatan

**Files:**
- Modify: `prisma/schema.prisma` — model `Jabatan`
- Create: `prisma/migrations/20260920091000_jabatan_pimpinan_unit/migration.sql`
- Modify: `src/shared/utils/jabatan.ts` (setelah `deriveKepalaSatker`)
- Modify: `src/core/repositories/IKatalogJabatanStore.ts`
- Modify: `src/core/use-cases/jabatan/KatalogJabatan.ts`
- Modify: `src/shared/validations/jabatan.validation.ts`
- Modify: `src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts`
- Modify: `src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx:269-278`
- Test: `tests/nama-jabatan.test.ts`, `tests/katalog-jabatan.test.ts`

**Interfaces:**
- Consumes: —
- Produces:
  - `derivePimpinanUnit(nama: string): boolean` di `src/shared/utils/jabatan.ts`.
  - `Jabatan.pimpinanUnit: boolean` (kolom `pimpinan_unit`).
  - `KatalogJabatanRow.pimpinanUnit: boolean` dan `JabatanBaruInput.pimpinanUnit: boolean`.
  - `BuatJabatanInput.pimpinanUnit?: boolean`.

**Catatan penting:** flag lama `kepalaSatker` **tidak disentuh**. Penurunan kursi kepala satker di Peta Jabatan masih memakainya; mengubah artinya sekarang akan membuat satu satker punya dua kursi kepala, karena formasi Subbagian Umum berada di satker yang sama.

- [ ] **Step 1: Tulis test penurunan penanda**

Tambahkan blok berikut di akhir `tests/nama-jabatan.test.ts`, dan tambahkan `derivePimpinanUnit` ke daftar impor dari `../src/shared/utils/jabatan`:

```ts
describe("penurunan penanda pimpinan unit", () => {
  it("menandai empat jabatan pimpinan unit", () => {
    assert.equal(derivePimpinanUnit("Kepala BPS Provinsi"), true);
    assert.equal(derivePimpinanUnit("Kepala BPS Kabupaten Kota"), true);
    assert.equal(derivePimpinanUnit("Kepala Bagian Umum"), true);
    assert.equal(derivePimpinanUnit("Kepala Subbagian Umum"), true);
  });

  it("menerima ejaan dengan garis miring dan spasi berlebih", () => {
    assert.equal(derivePimpinanUnit("Kepala BPS Kabupaten/Kota"), true);
    assert.equal(derivePimpinanUnit("  Kepala  Subbagian  Umum  "), true);
  });

  it("tidak menandai jabatan lain", () => {
    assert.equal(derivePimpinanUnit("Statistisi Ahli Madya"), false);
    assert.equal(derivePimpinanUnit("Kepala Seksi Statistik Sosial"), false);
    assert.equal(derivePimpinanUnit("Pranata Komputer Terampil"), false);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm vitest run tests/nama-jabatan.test.ts`
Expected: FAIL — `derivePimpinanUnit` belum diekspor.

- [ ] **Step 3: Implementasikan penurunan**

Di `src/shared/utils/jabatan.ts`, tepat setelah fungsi `deriveKepalaSatker`, tambahkan:

```ts
/**
 * Jabatan yang memimpin sebuah unit kerja — satker maupun sub-unit. Dipakai
 * Bagian 2 fondasi sebagai syarat penetapan kepala unit. Berbeda dari
 * `deriveKepalaSatker`, yang khusus kursi kepala satker di Peta Jabatan.
 */
const NAMA_PIMPINAN_UNIT = new Set([
  "Kepala BPS Provinsi",
  "Kepala BPS Kabupaten Kota",
  "Kepala Bagian Umum",
  "Kepala Subbagian Umum",
]);

export function derivePimpinanUnit(nama: string): boolean {
  return NAMA_PIMPINAN_UNIT.has(normalisasiEjaanJabatan(nama));
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm vitest run tests/nama-jabatan.test.ts`
Expected: PASS.

- [ ] **Step 5: Tulis test use case pembuatan jabatan**

Tambahkan di `tests/katalog-jabatan.test.ts`, di dalam `describe("buat jabatan", ...)`:

```ts
  it("menurunkan pimpinanUnit untuk kepala sub-unit", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asStore({
        findJabatanByNama: async () => null,
        findJenjangIdByNama: async () => null,
        insertJabatanDenganAlias: async (input: Record<string, unknown>) => {
          dibuat.push(input);
          return { id: "j-baru" };
        },
      })
    );

    const hasil = await useCase.execute({ nama: "Kepala Subbagian Umum" });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].pimpinanUnit, true);
    // Flag lama tidak ikut berubah: kursi kepala satker tetap dua jabatan saja.
    assert.equal(dibuat[0].kepalaSatker, false);
  });

  it("menghormati koreksi manual atas pimpinanUnit", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asStore({
        findJabatanByNama: async () => null,
        findJenjangIdByNama: async () => null,
        insertJabatanDenganAlias: async (input: Record<string, unknown>) => {
          dibuat.push(input);
          return { id: "j-baru" };
        },
      })
    );

    const hasil = await useCase.execute({
      nama: "Kepala Bagian Umum",
      pimpinanUnit: false,
    });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].pimpinanUnit, false);
  });
```

- [ ] **Step 6: Jalankan test, pastikan gagal**

Run: `pnpm vitest run tests/katalog-jabatan.test.ts`
Expected: FAIL — `dibuat[0].pimpinanUnit` bernilai `undefined`.

- [ ] **Step 7: Tambahkan kolom di schema Prisma**

Di `prisma/schema.prisma`, model `Jabatan`, tepat setelah field `kepalaSatker`:

```prisma
  /// Jabatan yang memimpin sebuah unit kerja (satker maupun sub-unit seperti
  /// Bagian/Subbagian Umum). Dipakai Bagian 2 fondasi sebagai syarat
  /// penetapan kepala unit. `kepalaSatker` tetap ada sampai Bagian 2 mencabut
  /// penurunan kursi kepala satker yang memakainya.
  pimpinanUnit     Boolean      @default(false) @map("pimpinan_unit")
```

- [ ] **Step 8: Tulis migrasi SQL**

Buat `prisma/migrations/20260920091000_jabatan_pimpinan_unit/migration.sql`:

```sql
-- Penanda jabatan pimpinan unit (satker dan sub-unit). Berdampingan dengan
-- kepala_satker, yang masih dipakai penurunan kursi kepala di Peta Jabatan.
ALTER TABLE "jabatan" ADD COLUMN "pimpinan_unit" BOOLEAN NOT NULL DEFAULT false;

UPDATE "jabatan" SET "pimpinan_unit" = true
  WHERE "nama" IN (
    'Kepala BPS Provinsi',
    'Kepala BPS Kabupaten Kota',
    'Kepala Bagian Umum',
    'Kepala Subbagian Umum'
  );
```

- [ ] **Step 9: Regenerate client**

Run: `pnpm db:generate`
Expected: sukses.

- [ ] **Step 10: Teruskan penanda lewat port, use case, dan adapter**

`src/core/repositories/IKatalogJabatanStore.ts` — tambahkan field pada dua interface:

```ts
export interface KatalogJabatanRow {
  id: string;
  nama: string;
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: string | null;
  kepalaSatker: boolean;
  pimpinanUnit: boolean;
  aktif: boolean;
  jumlahFormasi: number;
  jumlahPegawai: number;
  alias: Array<{ id: string; alias: string; sumber: string }>;
}
```

```ts
export interface JabatanBaruInput {
  nama: string;
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  kepalaSatker: boolean;
  pimpinanUnit: boolean;
  /** Nama kanonis yang sudah dinormalkan — selalu jadi alias pertama. */
  aliasKanonis: string;
}
```

`src/core/use-cases/jabatan/KatalogJabatan.ts` — tambahkan `derivePimpinanUnit` pada impor dari `@/shared/utils/jabatan`, lalu:

```ts
export interface BuatJabatanInput {
  nama: string;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  jenisJabatan?: JenisJabatan;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  kepalaSatker?: boolean;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  pimpinanUnit?: boolean;
}
```

```ts
    const dibuat = await this.store.insertJabatanDenganAlias({
      nama,
      rumpun: deriveRumpunJabatan(nama),
      jenisJabatan: input.jenisJabatan ?? deriveJenisJabatan(nama),
      jenjangJabatanId: jenjang?.id ?? null,
      kepalaSatker: input.kepalaSatker ?? deriveKepalaSatker(nama),
      pimpinanUnit: input.pimpinanUnit ?? derivePimpinanUnit(nama),
      aliasKanonis: normalisasiAlias(nama),
    });
```

`src/shared/validations/jabatan.validation.ts`:

```ts
export const buatJabatanSchema = z.object({
  nama: z.string().min(1).max(255),
  /** Opsional: kosong berarti diturunkan dari nama. */
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  /** Opsional: kosong berarti diturunkan dari nama. */
  kepalaSatker: z.boolean().optional(),
  /** Opsional: kosong berarti diturunkan dari nama. */
  pimpinanUnit: z.boolean().optional(),
});
```

`src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts` — tiga penyesuaian: `select` pada `listJabatan`, pemetaan hasilnya, dan `data` pada `insertJabatanDenganAlias`:

```ts
        kepalaSatker: true,
        pimpinanUnit: true,
        aktif: true,
```
```ts
      kepalaSatker: row.kepalaSatker,
      pimpinanUnit: row.pimpinanUnit,
      aktif: row.aktif,
```
```ts
        data: {
          nama: input.nama,
          rumpun: input.rumpun,
          jenisJabatan: input.jenisJabatan,
          jenjangJabatanId: input.jenjangJabatanId,
          kepalaSatker: input.kepalaSatker,
          pimpinanUnit: input.pimpinanUnit,
        },
```

- [ ] **Step 11: Jalankan test, pastikan lulus**

Run: `pnpm vitest run tests/katalog-jabatan.test.ts`
Expected: PASS. Test lama "menormalkan nama bersufiks unit…" memakai `assert.deepEqual`, jadi ia akan gagal karena ada field baru — perbarui objek harapannya dengan menambahkan `pimpinanUnit: false` pada posisi setelah `kepalaSatker`.

- [ ] **Step 12: Tampilkan penanda di halaman katalog**

`src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx`, ganti blok badge:

```tsx
                  {(jabatan.kepalaSatker || jabatan.pimpinanUnit || !jabatan.aktif) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {jabatan.kepalaSatker && (
                        <StatusBadge variant="secondary">Kepala satker</StatusBadge>
                      )}
                      {jabatan.pimpinanUnit && !jabatan.kepalaSatker && (
                        <StatusBadge variant="secondary">Pimpinan unit</StatusBadge>
                      )}
                      {!jabatan.aktif && (
                        <StatusBadge variant="outline">nonaktif</StatusBadge>
                      )}
                    </div>
                  )}
```

- [ ] **Step 13: Jalankan gerbang lengkap**

Run: `pnpm type-check && pnpm lint && pnpm test`
Expected: hijau.

- [ ] **Step 14: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260920091000_jabatan_pimpinan_unit \
  src/shared/utils/jabatan.ts src/shared/validations/jabatan.validation.ts \
  src/core/repositories/IKatalogJabatanStore.ts src/core/use-cases/jabatan/KatalogJabatan.ts \
  src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts \
  "src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx" \
  tests/nama-jabatan.test.ts tests/katalog-jabatan.test.ts
git commit -m "feat(katalog): tandai jabatan pimpinan unit di katalog jabatan"
```

---

### Task 3: Tautan "digantikan oleh"

**Files:**
- Modify: `prisma/schema.prisma` — model `Jabatan`
- Create: `prisma/migrations/20260920092000_jabatan_digantikan_oleh/migration.sql`
- Modify: `src/core/repositories/IKatalogJabatanStore.ts`
- Modify: `src/core/use-cases/jabatan/KatalogJabatan.ts`
- Modify: `src/shared/validations/jabatan.validation.ts`
- Modify: `src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts`
- Modify: `src/application/composition/jabatan.ts`
- Create: `src/app/api/v1/jabatan/[id]/pengganti/route.ts`
- Modify: `src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx`
- Test: `tests/katalog-jabatan.test.ts`

**Interfaces:**
- Consumes: `KatalogJabatanRow` dan `IKatalogJabatanStore` dari Task 2.
- Produces:
  - `Jabatan.digantikanOlehId: string | null` (kolom `digantikan_oleh_id`), relasi mandiri `JabatanPengganti`.
  - `JabatanPenggantiRow = { id: string; nama: string; aktif: boolean; digantikanOlehId: string | null }`.
  - `IKatalogJabatanStore.findJabatanUntukPengganti(id: string): Promise<JabatanPenggantiRow | null>`.
  - `IKatalogJabatanStore.setPenggantiJabatan(id: string, penggantiId: string | null): Promise<{ id: string; digantikanOlehId: string | null }>`.
  - `TetapkanPenggantiJabatan.execute(id: string, penggantiId: string | null)`.
  - `KatalogJabatanRow.digantikanOleh: { id: string; nama: string } | null`.
  - `PUT /api/v1/jabatan/[id]/pengganti` dengan body `{ "digantikanOlehId": string | null }`.

- [ ] **Step 1: Tulis test aturan penggantian**

Tambahkan di akhir `tests/katalog-jabatan.test.ts`, dan tambahkan `TetapkanPenggantiJabatan` ke daftar impor dari `../src/core/use-cases/jabatan/KatalogJabatan`:

```ts
describe("tetapkan pengganti jabatan", () => {
  const katalog: Record<string, { id: string; nama: string; aktif: boolean; digantikanOlehId: string | null }> = {
    lama: { id: "lama", nama: "Pengolah Data", aktif: false, digantikanOlehId: null },
    baru: { id: "baru", nama: "Pengolah Data dan Informasi", aktif: true, digantikanOlehId: null },
    nonaktif: { id: "nonaktif", nama: "Pengadministrasi Data", aktif: false, digantikanOlehId: null },
  };

  const storeKatalog = (tersimpan: Array<[string, string | null]>) =>
    asStore({
      findJabatanUntukPengganti: async (id: string) => katalog[id] ?? null,
      setPenggantiJabatan: async (id: string, penggantiId: string | null) => {
        tersimpan.push([id, penggantiId]);
        return { id, digantikanOlehId: penggantiId };
      },
    });

  it("menolak jabatan yang menunjuk dirinya sendiri", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "lama",
      "lama"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /dirinya sendiri/i);
  });

  it("menolak pengganti yang sudah nonaktif", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "lama",
      "nonaktif"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /masih aktif/i);
  });

  it("menolak rantai yang melingkar", async () => {
    const melingkar = asStore({
      findJabatanUntukPengganti: async (id: string) =>
        ({
          a: { id: "a", nama: "A", aktif: true, digantikanOlehId: "b" },
          b: { id: "b", nama: "B", aktif: true, digantikanOlehId: "a" },
        })[id] ?? null,
      setPenggantiJabatan: async () => ({ id: "a", digantikanOlehId: "b" }),
    });

    const hasil = await new TetapkanPenggantiJabatan(melingkar).execute("a", "b");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /melingkar/i);
  });

  it("menerima peleburan: dua jabatan lama menunjuk satu pengganti", async () => {
    const tersimpan: Array<[string, string | null]> = [];
    const store = storeKatalog(tersimpan);
    assert.equal((await new TetapkanPenggantiJabatan(store).execute("lama", "baru")).ok, true);
    assert.equal((await new TetapkanPenggantiJabatan(store).execute("nonaktif", "baru")).ok, true);
    assert.deepEqual(tersimpan, [
      ["lama", "baru"],
      ["nonaktif", "baru"],
    ]);
  });

  it("melepas tautan bila pengganti dikosongkan", async () => {
    const tersimpan: Array<[string, string | null]> = [];
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog(tersimpan)).execute(
      "lama",
      null
    );
    assert.equal(hasil.ok, true);
    assert.deepEqual(tersimpan, [["lama", null]]);
  });

  it("menolak jabatan yang tidak ada", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "entah",
      "baru"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /tidak ditemukan/i);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm vitest run tests/katalog-jabatan.test.ts`
Expected: FAIL — `TetapkanPenggantiJabatan` belum ada.

- [ ] **Step 3: Tambahkan relasi di schema Prisma**

Di `prisma/schema.prisma`, model `Jabatan`, tambahkan field setelah `pimpinanUnit`:

```prisma
  /// Nomenklatur pengganti setelah regulasi berganti (mis. "Pengolah Data"
  /// digantikan "Pengolah Data dan Informasi"). Berbeda dari alias: alias
  /// berarti ejaan lain untuk benda yang sama, tautan ini berarti nama lama
  /// berhenti dipakai sejak tanggal tertentu. Formasi dan riwayat lama tetap
  /// menunjuk jabatan lama.
  digantikanOlehId String?      @map("digantikan_oleh_id")
```

dan pada blok relasi model yang sama:

```prisma
  digantikanOleh Jabatan?         @relation("JabatanPengganti", fields: [digantikanOlehId], references: [id], onDelete: Restrict)
  menggantikan   Jabatan[]        @relation("JabatanPengganti")
```

serta index baru di bagian bawah model:

```prisma
  @@index([digantikanOlehId])
```

- [ ] **Step 4: Tulis migrasi SQL**

Buat `prisma/migrations/20260920092000_jabatan_digantikan_oleh/migration.sql`:

```sql
-- Tautan nomenklatur pengganti. Banyak-ke-satu: beberapa nama lama boleh
-- menunjuk satu nama baru (kasus peleburan nomenklatur jabatan pelaksana).
ALTER TABLE "jabatan" ADD COLUMN "digantikan_oleh_id" TEXT;

ALTER TABLE "jabatan" ADD CONSTRAINT "jabatan_digantikan_oleh_id_fkey"
  FOREIGN KEY ("digantikan_oleh_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "jabatan_digantikan_oleh_id_idx" ON "jabatan"("digantikan_oleh_id");
```

- [ ] **Step 5: Regenerate client**

Run: `pnpm db:generate`
Expected: sukses.

- [ ] **Step 6: Perluas port**

`src/core/repositories/IKatalogJabatanStore.ts` — tambahkan interface baru, field pada `KatalogJabatanRow`, dan dua method:

```ts
/** Baris ringkas untuk memeriksa aturan penggantian nomenklatur. */
export interface JabatanPenggantiRow {
  id: string;
  nama: string;
  aktif: boolean;
  digantikanOlehId: string | null;
}
```

```ts
  digantikanOleh: { id: string; nama: string } | null;
```
(letakkan setelah `pimpinanUnit` di `KatalogJabatanRow`)

```ts
  findJabatanUntukPengganti(id: string): Promise<JabatanPenggantiRow | null>;
  setPenggantiJabatan(
    id: string,
    penggantiId: string | null
  ): Promise<{ id: string; digantikanOlehId: string | null }>;
```

- [ ] **Step 7: Implementasikan use case**

Di `src/core/use-cases/jabatan/KatalogJabatan.ts`, tambahkan di akhir berkas:

```ts
/**
 * Menautkan jabatan lama ke nomenklatur penggantinya. Tidak mengubah data
 * lain: formasi dan riwayat lama tetap menunjuk nama lama, karena SK dan Kepka
 * memang menyebut nama itu.
 */
export class TetapkanPenggantiJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(
    id: string,
    penggantiId: string | null
  ): Promise<Result<{ id: string; digantikanOlehId: string | null }, DomainError>> {
    const jabatan = await this.store.findJabatanUntukPengganti(id);
    if (!jabatan) {
      return err(new NotFoundError(`Jabatan "${id}" tidak ditemukan.`));
    }

    if (penggantiId === null) {
      return ok(await this.store.setPenggantiJabatan(id, null));
    }

    if (penggantiId === id) {
      return err(
        new ValidationError("Jabatan tidak bisa digantikan oleh dirinya sendiri.")
      );
    }

    const pengganti = await this.store.findJabatanUntukPengganti(penggantiId);
    if (!pengganti) {
      return err(new NotFoundError(`Jabatan "${penggantiId}" tidak ditemukan.`));
    }
    if (!pengganti.aktif) {
      return err(
        new ValidationError(
          `"${pengganti.nama}" sudah nonaktif — pengganti harus jabatan yang masih aktif.`
        )
      );
    }

    // Telusuri rantai pengganti. Bila kembali ke jabatan ini, tautannya
    // melingkar dan tidak ada nomenklatur akhir yang bisa ditunjuk.
    const dikunjungi = new Set<string>([id, pengganti.id]);
    let kursor = pengganti.digantikanOlehId;
    while (kursor) {
      if (kursor === id) {
        return err(
          new ConflictError(
            "Rantai pengganti tidak boleh melingkar — pilih nomenklatur terakhir."
          )
        );
      }
      if (dikunjungi.has(kursor)) break;
      dikunjungi.add(kursor);
      const berikutnya = await this.store.findJabatanUntukPengganti(kursor);
      kursor = berikutnya?.digantikanOlehId ?? null;
    }

    return ok(await this.store.setPenggantiJabatan(id, penggantiId));
  }
}
```

- [ ] **Step 8: Jalankan test, pastikan lulus**

Run: `pnpm vitest run tests/katalog-jabatan.test.ts`
Expected: PASS (6 test baru).

- [ ] **Step 9: Implementasikan adapter Prisma**

`src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts` — tambahkan `digantikanOleh` pada `select` dan pemetaan `listJabatan`, lalu dua method baru:

```ts
        digantikanOleh: { select: { id: true, nama: true } },
```
(letakkan di dalam `select` `listJabatan`, setelah `jenjangJabatan`)

```ts
      digantikanOleh: row.digantikanOleh,
```
(letakkan di objek hasil pemetaan, setelah `pimpinanUnit`)

```ts
  findJabatanUntukPengganti(id: string) {
    return this.prisma.jabatan.findUnique({
      where: { id },
      select: { id: true, nama: true, aktif: true, digantikanOlehId: true },
    });
  }

  setPenggantiJabatan(id: string, penggantiId: string | null) {
    return this.prisma.jabatan.update({
      where: { id },
      data: { digantikanOlehId: penggantiId },
      select: { id: true, digantikanOlehId: true },
    });
  }
```

- [ ] **Step 10: Tambahkan schema Zod**

`src/shared/validations/jabatan.validation.ts`:

```ts
export const tetapkanPenggantiJabatanSchema = z.object({
  /** `null` melepas tautan pengganti. */
  digantikanOlehId: z.string().uuid().nullable(),
});

export type TetapkanPenggantiJabatanInput = z.infer<
  typeof tetapkanPenggantiJabatanSchema
>;
```

- [ ] **Step 11: Pasang wiring composition**

`src/application/composition/jabatan.ts` — tambahkan `TetapkanPenggantiJabatan` pada impor dari `@/core/use-cases/jabatan/KatalogJabatan`, lalu:

```ts
export function resolveTetapkanPenggantiJabatanUseCase() {
  return new TetapkanPenggantiJabatan(store);
}
```

- [ ] **Step 12: Tambahkan route**

Buat `src/app/api/v1/jabatan/[id]/pengganti/route.ts`:

```ts
/**
 * Modul: API: /api/v1/jabatan/[id]/pengganti
 * Tanggung jawab: Menautkan jabatan lama ke nomenklatur penggantinya.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTetapkanPenggantiJabatanUseCase } from "@/application/composition/jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { tetapkanPenggantiJabatanSchema } from "@/shared/validations/jabatan.validation";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = tetapkanPenggantiJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveTetapkanPenggantiJabatanUseCase().execute(
        id,
        parsed.data.digantikanOlehId
      )
    );
    return ok(hasil);
  });
}
```

- [ ] **Step 13: Tampilkan tautan di halaman katalog**

`src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx` — di sel nama jabatan, tepat setelah baris `rumpun {jabatan.rumpun}`:

```tsx
                  {jabatan.digantikanOleh && (
                    <div className="text-xs text-content-secondary">
                      digantikan oleh {jabatan.digantikanOleh.nama}
                    </div>
                  )}
```

- [ ] **Step 14: Jalankan gerbang lengkap**

Run: `pnpm type-check && pnpm lint && pnpm test`
Expected: hijau.

- [ ] **Step 15: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260920092000_jabatan_digantikan_oleh \
  src/core/repositories/IKatalogJabatanStore.ts src/core/use-cases/jabatan/KatalogJabatan.ts \
  src/shared/validations/jabatan.validation.ts src/application/composition/jabatan.ts \
  src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts \
  "src/app/api/v1/jabatan/[id]/pengganti/route.ts" \
  "src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx" \
  tests/katalog-jabatan.test.ts
git commit -m "feat(katalog): tautan nomenklatur pengganti untuk jabatan"
```

---

### Task 4: Memulihkan penjaga basis data yang hilang

**Files:**
- Create: `prisma/migrations/20260920093000_pulihkan_penjaga_formasi_kebutuhan/migration.sql`
- Modify: `prisma/schema.prisma` — model `FormasiJabatan`

**Interfaces:**
- Consumes: —
- Produces: index unik parsial `formasi_jabatan_aktif_satker_jabatan_key` dan constraint `kebutuhan_pegawai_kebutuhan_non_negative_check`.

**Latar:** index unik formasi lama menyebut kolom `nama_jabatan`, dan CHECK kebutuhan menyebut kolom `existing`. PostgreSQL ikut membuang index dan constraint yang menyentuh kolom yang di-drop, sehingga keduanya hilang tanpa terlihat di migrasi mana pun.

- [ ] **Step 1: Periksa duplikat formasi sebelum memasang index**

Pemeriksaan baca-saja. Pastikan `DATABASE_URL` menunjuk database yang benar, lalu jalankan:

```sql
SELECT satker_id, jabatan_id, COUNT(*) AS jumlah
FROM formasi_jabatan
WHERE deleted_at IS NULL
GROUP BY satker_id, jabatan_id
HAVING COUNT(*) > 1
ORDER BY jumlah DESC;
```

Expected: 0 baris. **Bila ada baris**: berhenti. Penyelesaiannya (formasi mana yang dipertahankan) adalah keputusan tim Kepegawaian, bukan keputusan pelaksana. Laporkan daftarnya dan tunggu jawaban sebelum melanjutkan.

- [ ] **Step 2: Periksa nilai kebutuhan negatif**

```sql
SELECT id, formasi_jabatan_id, tahun, kebutuhan
FROM kebutuhan_pegawai
WHERE kebutuhan < 0;
```

Expected: 0 baris. Bila ada, laporkan dan tunggu keputusan — constraint di bawah akan gagal memvalidasi.

- [ ] **Step 3: Tambahkan kunci unik di schema Prisma**

Di `prisma/schema.prisma`, model `FormasiJabatan`, tambahkan di samping index yang sudah ada:

```prisma
  @@unique([satkerId, jabatanId], name: "formasi_jabatan_aktif_satker_jabatan_key")
```

Catatan: Prisma tidak memodelkan index unik parsial, jadi deklarasi ini ada agar klien mengetahui kuncinya, sementara bentuk parsialnya (`WHERE deleted_at IS NULL`) ditulis manual di migrasi. Ini pola yang sama dengan index parsial lain di repo ini.

- [ ] **Step 4: Tulis migrasi SQL**

Buat `prisma/migrations/20260920093000_pulihkan_penjaga_formasi_kebutuhan/migration.sql`:

```sql
-- Dua penjaga ini hilang tanpa sengaja: PostgreSQL ikut membuang index dan
-- constraint yang menyentuh kolom yang di-drop.
--   - formasi_jabatan_active_natural_key menyebut nama_jabatan (dibuang
--     20260829020000_formasi_jabatan_lepas_nama)
--   - kebutuhan_pegawai_non_negative_check menyebut existing (dibuang
--     20260831113603_drop_kebutuhan_pegawai_existing)
-- Versi baru masing-masing hanya menyebut kolom yang memang dijaganya.

DROP INDEX IF EXISTS "formasi_jabatan_active_natural_key";

CREATE UNIQUE INDEX IF NOT EXISTS "formasi_jabatan_aktif_satker_jabatan_key"
  ON "formasi_jabatan"("satker_id", "jabatan_id")
  WHERE "deleted_at" IS NULL;

ALTER TABLE "kebutuhan_pegawai"
  DROP CONSTRAINT IF EXISTS "kebutuhan_pegawai_kebutuhan_non_negative_check";

ALTER TABLE "kebutuhan_pegawai"
  ADD CONSTRAINT "kebutuhan_pegawai_kebutuhan_non_negative_check"
  CHECK ("kebutuhan" >= 0) NOT VALID;

ALTER TABLE "kebutuhan_pegawai"
  VALIDATE CONSTRAINT "kebutuhan_pegawai_kebutuhan_non_negative_check";
```

- [ ] **Step 5: Terapkan migrasi ke database uji**

Run: pastikan `DATABASE_URL` menunjuk `menara_test` di localhost, lalu `pnpm db:migrate`
Expected: migrasi terpakai tanpa error. Kegagalan pada `VALIDATE CONSTRAINT` berarti ada baris `kebutuhan` negatif yang terlewat di Step 2 — laporkan, jangan lepas constraint-nya.

- [ ] **Step 6: Verifikasi penjaga benar-benar menolak**

Jalankan pada `menara_test`:

```sql
-- Harus GAGAL: duplicate key value violates unique constraint
INSERT INTO formasi_jabatan (id, satker_id, jabatan_id, created_at, updated_at)
SELECT gen_random_uuid(), satker_id, jabatan_id, now(), now()
FROM formasi_jabatan WHERE deleted_at IS NULL LIMIT 1;
```

```sql
-- Harus GAGAL: violates check constraint
UPDATE kebutuhan_pegawai SET kebutuhan = -1
WHERE id = (SELECT id FROM kebutuhan_pegawai LIMIT 1);
```

Expected: keduanya ditolak database. Batalkan transaksi percobaan ini (`ROLLBACK`) sehingga tidak ada data yang berubah.

- [ ] **Step 7: Jalankan gerbang lengkap**

Run: `pnpm db:generate && pnpm type-check && pnpm lint && pnpm test`
Expected: hijau.

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260920093000_pulihkan_penjaga_formasi_kebutuhan
git commit -m "fix(db): pulihkan unik formasi per satker-jabatan dan CHECK kebutuhan"
```

---

### Task 5 (opsional — boleh dicoret): Validasi constraint `NOT VALID` lama

Enam belas constraint dari migrasi `20260703000001_data_integrity_hardening` bertanda `NOT VALID` dan belum pernah divalidasi, sehingga baris lama yang melanggar masih mungkin ada. Spec menandai ini opsional.

**Files:**
- Create: `prisma/migrations/20260920094000_validasi_constraint_lama/migration.sql`

- [ ] **Step 1: Daftar constraint yang belum tervalidasi**

```sql
SELECT conrelid::regclass AS tabel, conname
FROM pg_constraint
WHERE NOT convalidated
ORDER BY 1, 2;
```

Catat hasilnya. Bila kosong, coret task ini.

- [ ] **Step 2: Tulis migrasi validasi**

Buat `prisma/migrations/20260920094000_validasi_constraint_lama/migration.sql` berisi satu baris per constraint dari Step 1, dengan bentuk:

```sql
ALTER TABLE "<tabel>" VALIDATE CONSTRAINT "<conname>";
```

- [ ] **Step 3: Terapkan dan tangani kegagalan**

Run: `pnpm db:migrate` (pada `menara_test`)
Expected: sukses. **Bila gagal**, itu berarti ada data lama yang melanggar aturan yang selama ini diam. Laporkan tabel, constraint, dan contoh baris pelanggarnya; jangan melepas constraint agar migrasi lewat.

- [ ] **Step 4: Commit**

```bash
git add prisma/migrations/20260920094000_validasi_constraint_lama
git commit -m "chore(db): validasi constraint NOT VALID dari data integrity hardening"
```

---

## Verifikasi akhir Bagian 1

- [ ] `pnpm db:generate` — sukses
- [ ] `pnpm type-check` — 0 error
- [ ] `pnpm lint` — 0 error
- [ ] `pnpm test` — seluruh test lulus, termasuk `golongan-referensi`, `golongan-tanpa-ambang`, `nama-jabatan`, `katalog-jabatan`
- [ ] `pnpm build` — sukses
- [ ] Migrasi terpakai pada `menara_test`, dan kedua penjaga basis data terbukti menolak data yang melanggar
- [ ] Perilaku aplikasi tidak berubah: daftar pilihan golongan pada form pegawai dan modul kenaikan pangkat masih berisi golongan PNS saja; kursi kepala satker di Peta Jabatan masih diturunkan dari `kepalaSatker`

## Catatan untuk bagian berikutnya

- Bagian 2 mencabut `jabatan.kepalaSatker` setelah dasar penetapan kepala unit berpindah ke jabatan resmi, dan memakai `pimpinanUnit` sebagai syaratnya.
- Bagian 3 membuka golongan PPPK pada form pegawai (mencabut saringan `jenis: "PNS"` di `PrismaOpsiPegawaiQuery`) ketika referensi golongan pegawai menjadi wajib.
- Daftar golongan PPPK di seed baru memuat V, VII, dan IX. Menambah I–XVII menunggu konfirmasi tim Kepegawaian.
