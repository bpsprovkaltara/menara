# Revisi Fondasi Bagian 2 — Bagian/Subbagian Umum sebagai Tim Organik

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengganti model "Bagian/Subbagian Umum sebagai baris `unit_kerja` +
kolom `pegawai.bagianId`" dengan "Bagian/Subbagian Umum sebagai tim organik
(`TimKerja` berketua jabatan struktural)", sesuai koreksi pemilik produk
2026-09-24 (K1–K4).

**Architecture:** Dua gerakan berlawanan. Pertama **membongkar**: aturan scope
dua kolom kembali menjadi satu kolom `unitKerjaId`, kolom `bagianId` dan enam
baris unit Bagian/Subbagian dicabut, helper penurunan satker dihapus. Kedua
**menambah**: `tim_kerja.jabatan_ketua_id` beserta aturan kelayakan ketua yang
sebentuk `nilaiKelayakanKepala`, dan dua baris `TimKerja` organik di-seed.

**Tech Stack:** Next.js 16.3.3 App Router, React 19.2.8, TypeScript strict,
Prisma 7.8 + `@prisma/adapter-pg` (client di `src/generated/prisma`, preview
`partialIndexes`), PostgreSQL, Zod v4, Vitest 4, pnpm 10.30.0,
`@bpsprovkaltara/design-system`.

**Spec:** `docs/superpowers/specs/2026-09-22-fondasi-2-unit-kerja-kepala-design.md`
(revisi 2026-09-24). ADR: `docs/decisions/0014-kepala-unit-dari-jabatan-resmi.md`.

**Titik awal:** implementasi Bagian 2 versi 2026-09-22 ada di working tree,
**belum di-commit**, `pnpm test` hijau (883 lulus / 3 skip). Ketujuh migrasi
belum pernah dijalankan, sehingga tidak ada data yang perlu diselamatkan.

## Global Constraints

- Tidak ada commit, push, merge, `git add`, `git rm`, operasi destruktif, atau
  mutasi database oleh agent.
- `db:migrate`, `db:push`, seed/import/backfill butuh permintaan eksplisit dan
  verifikasi `DATABASE_URL` lebih dulu — **tidak dijalankan di rencana ini**.
- Secret hanya dari environment — jangan hardcode, cetak, log, atau memasukkan
  `.env` ke diff.
- Jangan melemahkan `proxy.ts`, guard route, API-client scope, validasi upload,
  atau masking hanya supaya test lewat.
- Integration test database hanya di localhost/127.0.0.1 dengan nama **persis
  `menara_test`**.
- Jangan mencetak atau menyimpan PII pegawai; report dan preview wajib masking
  NIP/PII.
- Scope KEPALA `[]` adalah scope kosong yang sah → `scope-empty-state`; jangan
  pernah mengubahnya menjadi query tak terbatas.
- Istilah layar: **satker** dan **Bagian/Subbagian**. Kata "sub-unit"
  terlarang.
- `pegawai.unitKerjaId` selalu satker dan satu-satunya alamat organisasi
  pegawai.
- Arsitektur bersih: `APP_LAYER_MAX = 0`, `CORE_LAYER_MAX = 0`. Enum dari
  `@/generated/prisma/enums` boleh di core.
- Route V2: `guard → parse/validate → resolve/execute → unwrap → response
  helper`; tidak ada `NextResponse` di route.

---

### Task 1: Kembalikan aturan scope pegawai ke satu kolom

Membalik seluruh pemakaian helper scope dua kolom ke bentuk semula
`{ unitKerjaId: { in: ids } }`. Diverifikasi: setiap lokasi memang berbentuk
itu sebelum Bagian 2 — pembongkaran ini murni pembalikan, bukan perancangan
ulang.

**Files:**
- Modify (infrastruktur, hapus impor + panggilan `wherePegawaiDalamScope`):
  - `src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts`
  - `src/infrastructure/database/repositories/PrismaKelayakanQuery.ts`
  - `src/infrastructure/database/repositories/PrismaPerencanaanPageQuery.ts`
  - `src/infrastructure/database/repositories/PrismaDashboardQuery.ts`
  - `src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts`
  - `src/infrastructure/database/repositories/PrismaPegawaiRepository.ts`
  - `src/infrastructure/database/repositories/PrismaPenugasanJabatanQuery.ts`
  - `src/infrastructure/database/repositories/PrismaAbkQuery.ts`
  - `src/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository.ts`
- Modify (core, hapus impor + panggilan `pegawaiDalamScope`):
  - `src/core/use-cases/rekomendasi/DeleteRekomendasiKepala.ts`
  - `src/core/use-cases/rekomendasi/UpsertRekomendasiKepala.ts`
  - `src/core/use-cases/usulan-kp/UbahStatusUsulan.ts`
  - `src/core/use-cases/tim-kerja/GetTimKerja.ts`
  - `src/core/use-cases/tim-kerja/ListRiwayatTimPegawai.ts`
- Test: `tests/scope-pegawai.test.ts` (dihapus), `tests/use-cases-kp.test.ts`,
  `tests/rencana-penugasan.test.ts`

**Interfaces:**
- Consumes: —
- Produces: tidak ada lagi modul `scope-pegawai`; seluruh penyaringan pegawai
  berscope memakai `unitKerjaId` langsung.

- [ ] **Step 1: Lihat bentuk semula tiap lokasi**

```bash
git diff -U3 -- src/infrastructure/database/repositories src/core/use-cases \
  | grep -B4 -A4 "DalamScope"
```

Setiap lokasi berbentuk `{ unitKerjaId: { in: <ids> } }` sebelum diubah.
Gunakan itu sebagai target, jangan mengarang bentuk baru.

- [ ] **Step 2: Balikkan sisi infrastruktur**

Tiga pola yang muncul:

```ts
// a) langsung di where pegawai
...(ids ? wherePegawaiDalamScope(ids) : {})
// menjadi
...(ids ? { unitKerjaId: { in: ids } } : {})

// b) lewat relasi
{ pegawai: wherePegawaiDalamScope(ids) }
// menjadi
{ pegawai: { unitKerjaId: { in: ids } } }

// c) dibungkus AND supaya tidak menimpa OR pencarian
if (ids) where.AND = [wherePegawaiDalamScope(ids)];
// menjadi — aman karena kunci tingkat atas di-AND-kan Prisma
if (ids) where.unitKerjaId = { in: ids };
```

Hapus juga baris impor `wherePegawaiDalamScope` di setiap berkas.

Di `PrismaRencanaPenugasanRepository.findAll`, komentar empat baris tentang
"sisi formasi sengaja tetap membandingkan satker" ikut dihapus — setelah
`bagianId` tidak ada, kedua sisi `OR` sama-sama membandingkan satker dan
komentar itu justru menyesatkan.

- [ ] **Step 3: Balikkan sisi core**

```ts
if (!pegawai || !pegawaiDalamScope(pegawai, ids)) { … }
// menjadi
if (!pegawai || !ids.includes(pegawai.unitKerjaId)) { … }
```

Di `GetTimKerja.ts` sekitar baris 127, objek yang dibentuk dari
`keanggotaan.unitKerjaId` + `pegawai.bagianId` disederhanakan menjadi
perbandingan `unitKerjaId` saja.

- [ ] **Step 4: Perbarui test**

- Hapus `tests/scope-pegawai.test.ts` seluruhnya — modul yang diujinya tidak
  ada lagi.
- `tests/rencana-penugasan.test.ts`: kembalikan asersi bentuk query ke
  `{ pegawai: { unitKerjaId: { in: [...] } } }`, dan hapus test "scope Kepala
  Bagian/Subbagian menjangkau pegawai lewat bagianId".
- `tests/use-cases-kp.test.ts`: hapus kasus yang menyandarkan scope pada
  `bagianId`; pertahankan kasus scope lewat `unitKerjaId`.

- [ ] **Step 5: Gerbang**

```bash
pnpm type-check && pnpm lint && pnpm test
```

Diharapkan hijau. Modul `src/core/services/scope-pegawai.ts` dan
`src/infrastructure/database/scope-pegawai.ts` kini yatim — dihapus di Task 2,
bukan di sini, supaya tiap task berakhir hijau.

---

### Task 2: Cabut kolom `bagianId` dan baris unit Bagian/Subbagian

**Files:**
- Modify: `prisma/schema.prisma`,
  `prisma/migrations/20260922090000_unit_kerja_wilayah_jabatan_kepala/migration.sql`,
  `prisma/seed.ts`
- Delete: `prisma/seed-data/bagian-subbagian.json`,
  `src/core/services/scope-pegawai.ts`,
  `src/infrastructure/database/scope-pegawai.ts`,
  `src/infrastructure/database/unit-satker-graph.ts`
- Modify (buang isian `bagianId`): `src/core/entities/Pegawai.ts`,
  `src/core/repositories/IPegawaiRepository.ts`,
  `src/core/repositories/IUnitKerjaKepalaStore.ts`,
  `src/core/repositories/IPetaJabatanRepository.ts`,
  `src/core/repositories/IRekomendasiKepalaStore.ts`,
  `src/core/repositories/IUsulanKpStore.ts`,
  `src/core/services/kelayakan-kepala.ts`,
  `src/core/services/status-rekomendasi.ts`,
  `src/core/use-cases/rekomendasi/ListRekomendasiKepala.ts`,
  `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts`,
  `src/core/use-cases/tim-kerja/GetTimKerja.ts`,
  `src/shared/lib/kepemimpinan-unit.ts`, `src/shared/lib/pohon-satker.ts`,
  `src/application/composition/rekomendasi.ts`,
  `src/application/composition/unit-kerja.ts`,
  `src/application/composition/tim-kerja.ts`,
  `src/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore.ts`,
  `src/infrastructure/database/repositories/PrismaRekomendasiKepalaStore.ts`,
  `src/infrastructure/database/repositories/PrismaUsulanKpStore.ts`,
  `src/infrastructure/database/repositories/PrismaPegawaiRepository.ts`,
  `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts`,
  `src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts`,
  `src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx`,
  `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx`,
  `src/app/(dashboard)/kepala/abk/page.tsx`
- Restore: `src/shared/lib/satker-tim.ts` (`git checkout -- <path>`)
- Test: `tests/kelayakan-kepala.test.ts`, `tests/kepala-unit.test.ts`,
  `tests/status-rekomendasi.test.ts`, `tests/kepemimpinan-unit.test.ts`,
  `tests/kepala-scope-pohon.test.ts`, `tests/pohon-satker.test.ts`,
  `tests/rekomendasi-kepala.test.ts`, `tests/get-detail-pegawai.test.ts`,
  `tests/pegawai-crud.test.ts`, `tests/peta-jabatan.test.ts`,
  `tests/prisma-peta-jabatan-repository.test.ts`, `tests/tim-kerja.test.ts`,
  `tests/tim-kerja-crud.test.ts`, `tests/tim-kerja-scope.test.ts`

**Interfaces:**
- Consumes: Task 1 (tidak ada lagi pemanggil helper scope).
- Produces: `unit_kerja` hanya memuat satker; `pegawai` tanpa kolom kedua;
  `src/shared/lib/pohon-satker.ts` menyisakan `jalurKeAkar` saja.

- [ ] **Step 1: Schema**

Di `model Pegawai`, hapus:

```prisma
  /// Bagian Umum/Subbagian Umum tempat pegawai bertugas; null bila langsung di satker.
  /// unitKerjaId tetap = satker. Diisi impor Bagian 4 dari (Kode.Org, Wilayah).
  bagianId           String?            @map("bagian_id")
```

beserta relasi `bagian` dan `@@index([bagianId])`. Di `model UnitKerja`, hapus
`pegawaiBagian  Pegawai[]  @relation("PegawaiBagian")`.

- [ ] **Step 2: Migrasi**

Di `20260922090000_unit_kerja_wilayah_jabatan_kepala/migration.sql`, hapus
blok `pegawai`: `ALTER TABLE "pegawai" ADD COLUMN "bagian_id"`, FK-nya, dan
index-nya. Kolom `unit_kerja.wilayah`, `unit_kerja.jabatan_kepala_id`, FK,
index, dan unique parsial `(kode_org, wilayah)` **tetap**.

- [ ] **Step 3: Verifikasi migrasi tanpa menyentuh database**

```bash
pnpm db:generate
pnpm exec prisma validate
```

Tidak menjalankan `db:migrate` atau `db:push`.

- [ ] **Step 4: Seed**

Di `prisma/seed.ts`, hapus pembacaan `bagian-subbagian.json` dan pembuatan
enam baris Bagian/Subbagian. Seed satker (termasuk `wilayah`,
`jabatanKepalaId`, dan `parentId` Pasal 8) tetap. Hapus berkas
`prisma/seed-data/bagian-subbagian.json`.

- [ ] **Step 5: Helper**

- Hapus `src/core/services/scope-pegawai.ts`,
  `src/infrastructure/database/scope-pegawai.ts`,
  `src/infrastructure/database/unit-satker-graph.ts`.
- `git checkout -- src/shared/lib/satker-tim.ts` — memulihkan
  `naikkanKeSatker` ke tempat asalnya. Dengan pohon yang seluruhnya satker,
  fungsi ini mengembalikan unit itu sendiri; perilakunya benar dan pemanggil
  (`TambahkanAnggotaTim`, `PrismaTimKerjaRepository`) tidak berubah.
- `src/shared/lib/pohon-satker.ts` disisakan `UnitSatkerNode` + `jalurKeAkar`.
  Hapus `naikkanKeSatker` dan `satkerDariUnitIds`, dan perbarui komentar
  modulnya: tidak ada lagi Bagian/Subbagian di pohon.
- `src/application/composition/unit-kerja.ts`: hapus `resolveSatkerUntukScope`.
  `src/application/composition/tim-kerja.ts`: hapus pemakaian
  `loadUnitSatkerGraph`, kembalikan ke pemuatan unit seperti sebelum Bagian 2.
- `src/app/(dashboard)/kepala/abk/page.tsx`: `satkerIds: unitKerjaIds`
  langsung, tanpa `resolveSatkerUntukScope`.

- [ ] **Step 6: Aturan kelayakan kepala**

Di `src/core/services/kelayakan-kepala.ts`:

```ts
  // unitKerjaId selalu satker; pegawai Bagian/Subbagian terdaftar di bagianId.
  if ((pegawai.bagianId ?? pegawai.unitKerjaId) !== unit.id) alasan.push("UNIT_BERBEDA");
```

menjadi

```ts
  if (pegawai.unitKerjaId !== unit.id) alasan.push("UNIT_BERBEDA");
```

dan tipe parameter `pegawai` kehilangan `bagianId`. Perlakuan sama di
`status-rekomendasi.ts` (`jalurKepalaPegawai` mulai dari `unitKerjaId`),
`kepemimpinan-unit.ts` (query calon kepala kembali `unitKerjaId: { in: … }`,
filter `calonKepala` memakai `r.unitKerjaId === unit.id`), dan `GetTimKerja.ts`.

- [ ] **Step 7: Port, mapper, entity, UI**

Hapus `bagianId` dari `select` Prisma, tipe baris port, `Pegawai.reconstitute`,
`toJSON`, dan dua halaman yang menampilkannya. Grep penutup:

```bash
grep -rn "bagianId\|bagian_id" src prisma --include="*.ts" --include="*.tsx" \
  --include="*.prisma" --include="*.sql" | grep -v "src/generated/"
```

Harus kosong.

- [ ] **Step 8: Test**

Perbarui keempat belas berkas test: buang `bagianId` dari fixture, ganti
skenario "pegawai Bagian/Subbagian terlihat oleh kepalanya" menjadi skenario
satker, dan hapus test yang tidak lagi punya perilaku untuk diuji. Jangan
melemahkan asersi yang masih relevan — terutama test pohon Pasal 8 dan test
empty-scope.

- [ ] **Step 9: Gerbang**

```bash
pnpm db:generate && pnpm type-check && pnpm lint && pnpm test
```

---

### Task 3: Kolom `tim_kerja.jabatan_ketua_id` dan seed dua tim organik

**Files:**
- Modify: `prisma/schema.prisma`, `prisma/seed.ts`
- Create: `prisma/migrations/20260922094000_tim_kerja_jabatan_ketua/migration.sql`
- Create: `prisma/seed-data/tim-organik.json`
- Test: `tests/tim-organik-seed.test.ts`

**Interfaces:**
- Consumes: Task 2 (`unit_kerja` sudah murni satker).
- Produces: `TimKerja.jabatanKetuaId: string | null`; dua baris `TimKerja`
  berkode eksternal `92100` dan `92810`.

- [ ] **Step 1: Schema**

```prisma
model TimKerja {
  …
  /// Jabatan struktural yang wajib dipegang ketua tim organik (flag pimpinanUnit).
  /// Null untuk tim teknis, yang ketuanya ditunjuk bebas.
  jabatanKetuaId         String?       @map("jabatan_ketua_id")
  …
  jabatanKetua Jabatan? @relation("TimKerjaJabatanKetua", fields: [jabatanKetuaId], references: [id], onDelete: Restrict)
  @@index([jabatanKetuaId])
}
```

Sisi balik di `model Jabatan`: `timDiketuai TimKerja[] @relation("TimKerjaJabatanKetua")`,
mengikuti pola `UnitKerjaJabatanKepala` (`schema.prisma:224` dan `:302`) yang
sudah ada.

- [ ] **Step 2: Migrasi**

```sql
ALTER TABLE "tim_kerja" ADD COLUMN "jabatan_ketua_id" TEXT;

ALTER TABLE "tim_kerja" ADD CONSTRAINT "tim_kerja_jabatan_ketua_id_fkey"
  FOREIGN KEY ("jabatan_ketua_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "tim_kerja_jabatan_ketua_id_idx" ON "tim_kerja"("jabatan_ketua_id");
```

Aditif dan aman pada baris yang sudah ada (kolom nullable). Verifikasi offline
dengan `pnpm exec prisma validate` dan `prisma migrate diff`; **jangan**
menjalankan migrasi.

- [ ] **Step 3: Data seed**

`prisma/seed-data/tim-organik.json`:

```json
[
  {
    "kodeEksternal": "92100",
    "nama": "Bagian Umum",
    "fungsiTim": "UMUM",
    "berlakuPadaJenisSatker": ["PROVINSI"],
    "jabatanKetua": "Kepala Bagian Umum"
  },
  {
    "kodeEksternal": "92810",
    "nama": "Subbagian Umum",
    "fungsiTim": "UMUM",
    "berlakuPadaJenisSatker": ["KABUPATEN", "KOTA"],
    "jabatanKetua": "Kepala Subbagian Umum"
  }
]
```

- [ ] **Step 4: Seed idempoten**

Di `prisma/seed.ts`, upsert kedua tim berdasarkan `kodeEksternal`,
menyambungkan `fungsiTimId` lewat `FungsiTim.kode = "UMUM"` dan
`jabatanKetuaId` lewat nama kanonis jabatan di katalog. Jalankan setelah seed
jabatan dan seed fungsi tim. Nama jabatan yang tidak ditemukan di katalog
adalah **blocker** — lempar error, jangan membuat baris katalog baru.

- [ ] **Step 5: Test**

`tests/tim-organik-seed.test.ts` membuktikan pemetaan dari JSON ke baris tim
(fungsi murni yang diekstrak dari seed, bukan menjalankan seed): dua tim,
`berlakuPadaJenisSatker` benar, jabatan ketua tertaut, dan nama jabatan tak
dikenal melempar.

- [ ] **Step 6: Gerbang**

```bash
pnpm db:generate && pnpm exec prisma validate && pnpm type-check && pnpm lint && pnpm test
```

---

### Task 4: Aturan kelayakan ketua tim organik

**Files:**
- Create: `src/core/services/kelayakan-ketua-tim.ts`
- Modify: `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts`,
  `src/core/repositories/IKeanggotaanTimRepository.ts`,
  `src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts`
- Test: `tests/kelayakan-ketua-tim.test.ts`, `tests/tim-kerja-crud.test.ts`

**Interfaces:**
- Consumes: Task 3 (`TimKerja.jabatanKetuaId`).
- Produces:
  ```ts
  export type AlasanKetuaTidakLayak =
    | "TIDAK_AKTIF"
    | "SATKER_BERBEDA"
    | "JABATAN_BERBEDA"
    | "SUDAH_ADA_KETUA";

  export function nilaiKelayakanKetuaTim(
    tim: { jabatanKetuaId: string | null },
    keanggotaan: { unitKerjaId: string; peranKetua: boolean },
    pegawai: { status: StatusPegawai; unitKerjaId: string; jabatanId: string | null },
    ketuaAktifLain: boolean
  ): AlasanKetuaTidakLayak[];
  ```

- [ ] **Step 1: Test lebih dulu**

```ts
it("tim teknis menerima ketua mana pun", () => {
  assert.deepEqual(
    nilaiKelayakanKetuaTim(
      { jabatanKetuaId: null },
      { unitKerjaId: "nnk", peranKetua: true },
      { status: StatusPegawai.AKTIF, unitKerjaId: "trk", jabatanId: "statistisi" },
      false
    ),
    []
  );
});

it("tim organik menolak pegawai dari satker lain", () => {
  assert.deepEqual(
    nilaiKelayakanKetuaTim(
      { jabatanKetuaId: "kasubbag" },
      { unitKerjaId: "nnk", peranKetua: true },
      { status: StatusPegawai.AKTIF, unitKerjaId: "trk", jabatanId: "kasubbag" },
      false
    ),
    ["SATKER_BERBEDA"]
  );
});
```

Tambahkan kasus: jabatan berbeda, pegawai tidak aktif, sudah ada ketua aktif,
dan peran bukan ketua (aturan tidak berlaku → `[]`).

- [ ] **Step 2: Jalankan, pastikan merah**

```bash
pnpm test tests/kelayakan-ketua-tim.test.ts
```

Diharapkan GAGAL dengan "nilaiKelayakanKetuaTim is not defined".

- [ ] **Step 3: Implementasi minimum**

```ts
export function nilaiKelayakanKetuaTim(tim, keanggotaan, pegawai, ketuaAktifLain) {
  // Tim teknis: ketua ditunjuk bebas, tidak ada syarat katalog.
  if (tim.jabatanKetuaId === null || !keanggotaan.peranKetua) return [];
  const alasan: AlasanKetuaTidakLayak[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) alasan.push("TIDAK_AKTIF");
  if (pegawai.unitKerjaId !== keanggotaan.unitKerjaId) alasan.push("SATKER_BERBEDA");
  if (pegawai.jabatanId !== tim.jabatanKetuaId) alasan.push("JABATAN_BERBEDA");
  if (ketuaAktifLain) alasan.push("SUDAH_ADA_KETUA");
  return alasan;
}
```

- [ ] **Step 4: Jalankan, pastikan hijau**

- [ ] **Step 5: Sambungkan ke use case**

`TambahkanAnggotaTim` memuat `tim.jabatanKetuaId` dan — bila peran yang
diminta `KETUA` dan tim organik — memeriksa ketua aktif lain pada (tim,
satker) lewat port. Alasan tidak kosong → `ConflictError` dengan kalimat yang
menyebut jabatan yang disyaratkan, bukan kode alasan mentah.

- [ ] **Step 6: Test use case dan gerbang**

```bash
pnpm test tests/tim-kerja-crud.test.ts && pnpm type-check && pnpm lint && pnpm test
```

---

### Task 5: Empty-state Kepala Bagian/Subbagian dan dokumentasi

**Files:**
- Modify: `src/app/(dashboard)/kepala/scope-empty-state.tsx`
- Modify: `AGENTS.md` (**`CLAUDE.md` adalah symlink ke berkas ini** — Edit
  menolak menulis lewat symlink; sunting targetnya), `docs/glossary.md`,
  `docs/superpowers/specs/2026-09-18-fondasi-pegawai-jabatan-keputusan.md`
- Test: `tests/authz.test.ts` (empty scope)

**Interfaces:**
- Consumes: Task 1–4.
- Produces: —

- [ ] **Step 1: Teks empty-state**

`KepalaScopeEmptyState` menjelaskan **sebabnya**, bukan sekadar "tidak ada
data": untuk kepala yang belum punya unit, dan untuk Ketua Bagian/Subbagian
Umum yang anggotanya belum terdata. Ikuti pola `EmptyState` design system;
jangan fork komponennya.

- [ ] **Step 2: `AGENTS.md`**

Bagian "Auth, role, dan scope KEPALA": ganti kalimat
"`pegawai.unitKerjaId` selalu satker; Bagian/Subbagian di `pegawai.bagianId`.
Scope KEPALA atas pegawai wajib lewat `pegawaiDalamScope`/
`wherePegawaiDalamScope` (satker ATAU bagian dalam scope) — lihat ADR 0014."
menjadi pernyataan model baru: satu alamat organisasi, Bagian/Subbagian Umum
sebagai tim organik berketua jabatan struktural, scope pegawai satu kolom.

- [ ] **Step 3: `docs/glossary.md`**

Entri **tim organik** vs **tim teknis**, dan koreksi entri Bagian/Subbagian.

- [ ] **Step 4: Catatan keputusan induk**

Keputusan no. 11 ditulis ulang sesuai K1–K4; no. 9 tetap mencatat penundaan
syarat definitif.

- [ ] **Step 5: Gerbang penuh**

```bash
pnpm db:generate && pnpm type-check && pnpm lint && pnpm test && pnpm build
```

Laporkan jumlah test lulus/skip, dan daftar migrasi yang menunggu diterapkan
pemilik repo.
