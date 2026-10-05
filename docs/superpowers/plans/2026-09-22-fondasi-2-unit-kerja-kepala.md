# Fondasi Bagian 2 — Unit Kerja & Kepala: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menara mengenal 12 unit dalam satu pohon sesuai Peraturan BPS 5/2023, menetapkan kepala unit dari jabatan resmi untuk semua unit, membuka menu KEPALA untuk Kepala Bagian/Subbagian, mewajibkan rekomendasi dari semua kepala di jalur, dan mencabut `jabatan.kepalaSatker`.

**Architecture:** `pegawai.unitKerjaId` tetap berarti satker (bahasa kantor: satker = satuan kerja = unit kerja); Bagian/Subbagian dicatat di kolom baru `pegawai.bagianId`. Satu aturan scope — pegawai dalam scope bila satkernya **atau** bagiannya termasuk subtree yang dipimpin — diwujudkan sebagai fungsi domain (`pegawaiDalamScope`) dan padanan query (`wherePegawaiDalamScope`). Aturan kelayakan kepala dan status rekomendasi adalah fungsi domain murni yang dipakai bersama oleh penulis (use case) dan pembaca (drift, label). Semua perubahan skema bersifat aditif kecuali drop `jabatan.kepala_satker`, yang dipasang setelah kode tidak lagi membacanya.

**Tech Stack:** Next.js 16.3.3 App Router, React 19.2.8, TypeScript strict, Prisma 7.8 + `@prisma/adapter-pg` (preview `partialIndexes`), PostgreSQL, Zod v4, Vitest 4 (environment Node), pnpm 10.30.0, `@bpsprovkaltara/design-system`.

**Spec:** `docs/superpowers/specs/2026-09-22-fondasi-2-unit-kerja-kepala-design.md`
**Dasar regulasi:** `docs/superpowers/specs/2026-09-22-kajian-regulasi-fondasi.md`
**Keputusan induk:** `docs/superpowers/specs/2026-09-18-fondasi-pegawai-jabatan-keputusan.md`

## Global Constraints

- **Tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh agent.** Langkah "Commit" di bawah dijalankan pemilik repo, atau oleh agent hanya setelah izin eksplisit.
- **Jangan jalankan `pnpm db:migrate`, `db:push`, `db:seed`, atau SQL terhadap database mana pun.** Migrasi ditulis tangan. `.env` menunjuk database pengembangan `menara`, bukan `menara_test`. Jangan membaca atau mencetak isi `.env`.
- Boleh: `pnpm db:generate`, `pnpm prisma validate`, dan `pnpm prisma migrate diff --from-schema <file> --to-schema <file> --script` (offline, tanpa database).
- Jangan menyentuh berkas yang sudah dimodifikasi sebelum rencana ini: `eslint.config.mjs`, `src/app/(dashboard)/{kenaikan-pangkat,kepala/abk,kepala/kandidat,kepala/pegawai,kepala/persetujuan,mutasi,perencanaan}/page.tsx` **kecuali** task yang menyebutnya secara eksplisit (Task 9, 10). Saat menyentuhnya, pertahankan perubahan yang sudah ada di berkas itu.
- Jangan mencetak PII pegawai (nama, NIP) di output perintah.
- Istilah layar: **satker** (= satuan kerja = unit kerja) dan **Bagian/Subbagian**. Kata "sub-unit" dilarang di layar, dokumen, dan komentar baru.
- Domain (`src/core/`) tidak mengimpor Prisma client/model/infrastruktur; enum dari `@/generated/prisma/enums` boleh. Delivery (`src/app/`) tidak mengimpor Prisma client. Ditegakkan lint (`APP_LAYER_MAX = 0`, `CORE_LAYER_MAX = 0`).
- Route V2: `guard → parse/validate → resolve/execute → unwrap → response helper`; route tidak mengimpor `NextResponse`; guard melempar error terketik.
- Navigasi in-app memakai adapter `src/presentation/lib/ds-link.tsx` (`AppLinkButton`, `renderNavLink`). Jangan `href` mentah pada komponen navigasi paket DS.
- Scope KEPALA: `[]` adalah scope kosong yang sah → tampilkan `scope-empty-state`; jangan pernah mengubahnya menjadi query tanpa batas.
- TDD: test ditulis lebih dulu dan terlihat **gagal** sebelum implementasi.
- Gerbang tiap task: `pnpm type-check`, `pnpm lint`, `pnpm test` (didahului `pnpm db:generate` bila schema berubah). Bila perintah `pnpm` gagal dengan galat hook rtk "No such file or directory", ulangi dengan awalan `rtk proxy`.
- Nama migrasi: `prisma/migrations/<YYYYMMDDHHMMSS>_<nama_snake_case>/migration.sql`.

---

## Kosakata kode

| Nama | Arti |
|---|---|
| `pegawai.unitKerjaId` | **Selalu satker** (BPS Provinsi atau BPS Kab/Kota). Tidak berubah arti |
| `pegawai.bagianId` | Bagian Umum/Subbagian Umum tempat pegawai bertugas; `null` bila langsung di satker. Baru, kosong sampai impor Bagian 4 |
| `UnitSatkerNode` | `{ id, parentId, jenisSatker }` — satu simpul graf unit |
| `naikkanKeSatker(units, unitId)` | Sudah ada. Naik sampai unit **pertama** ber-`jenisSatker` |
| `jalurKeAkar(units, unitId)` | `[unitId, induk, …, akar]`, aman siklus |
| `kumpulkanSubtreeUnit(units, rootId)` | Sudah ada. Subtree **penuh** — untuk scope KEPALA |
| `pegawaiDalamScope(pegawai, scope)` | `scope` memuat `unitKerjaId` **atau** `bagianId` pegawai |
| `wherePegawaiDalamScope(scope)` | Padanan query Prisma dari `pegawaiDalamScope` |

## File Structure

**Dibuat**
- `src/shared/lib/pohon-satker.ts` — `naikkanKeSatker` (dipindah), `jalurKeAkar`
- `src/infrastructure/database/unit-satker-graph.ts` — `loadUnitSatkerGraph`
- `src/core/services/scope-pegawai.ts` — `pegawaiDalamScope`
- `src/infrastructure/database/scope-pegawai.ts` — `wherePegawaiDalamScope`
- `src/core/services/kelayakan-kepala.ts` — `nilaiKelayakanKepala`
- `src/core/services/status-rekomendasi.ts` — `jalurKepalaPegawai`, `statusRekomendasi`
- `src/core/use-cases/unit-kerja/TetapkanKepalaUnit.ts` (menggantikan `TetapkanKepalaSatker.ts`)
- `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/kepala-unit-panel.tsx`
- `prisma/seed-data/bagian-subbagian.json`
- 3 migrasi (Task 3, 10, 8)
- `docs/decisions/0014-kepala-unit-dari-jabatan-resmi.md`
- Test: `tests/pohon-satker.test.ts`, `tests/kelayakan-kepala.test.ts`, `tests/kepala-unit.test.ts` (menggantikan `tests/kepala-satker.test.ts`), `tests/status-rekomendasi.test.ts`, `tests/scope-pegawai.test.ts`, `tests/kepala-scope-pohon.test.ts`

**Dimodifikasi** — dirinci per task.

---

### Task 1: Helper pohon unit

**Files:**
- Create: `src/shared/lib/pohon-satker.ts`
- Modify: `src/shared/lib/satker-tim.ts`
- Create: `src/infrastructure/database/unit-satker-graph.ts`
- Modify: `src/application/composition/tim-kerja.ts:49-54`
- Test: `tests/pohon-satker.test.ts`

**Interfaces:**
- Consumes: —
- Produces:
  - `type UnitSatkerNode = { id: string; parentId: string | null; jenisSatker: JenisSatker | null }` (dipindah dari `satker-tim.ts`, yang tetap me-re-export)
  - `naikkanKeSatker(units, unitId): { id: string; jenisSatker: JenisSatker } | null` (dipindah, perilaku sama)
  - `jalurKeAkar(units: ReadonlyArray<{ id: string; parentId: string | null }>, unitId: string): string[]`
  - `loadUnitSatkerGraph(db: PrismaClient | Prisma.TransactionClient): Promise<UnitSatkerNode[]>` di `src/infrastructure/database/unit-satker-graph.ts`

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/pohon-satker.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { jalurKeAkar, naikkanKeSatker } from "../src/shared/lib/pohon-satker";

// Pohon mengikuti Peraturan BPS 5/2023 Pasal 5, 8, 11.
const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "bagum", parentId: "prov", jenisSatker: null },
  { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" as const },
  { id: "nnk-sub", parentId: "nnk", jenisSatker: null },
  { id: "yatim", parentId: null, jenisSatker: null },
  { id: "siklus-a", parentId: "siklus-b", jenisSatker: null },
  { id: "siklus-b", parentId: "siklus-a", jenisSatker: null },
];

describe("naikkanKeSatker pada pohon Pasal 8", () => {
  it("Subbagian Umum Nunukan → BPS Nunukan (berhenti di satker pertama)", () => {
    assert.equal(naikkanKeSatker(units, "nnk-sub")?.id, "nnk");
    assert.equal(naikkanKeSatker(units, "nnk")?.id, "nnk");
    assert.equal(naikkanKeSatker(units, "bagum")?.id, "prov");
  });
  it("null untuk yatim, siklus, id tak dikenal", () => {
    assert.equal(naikkanKeSatker(units, "yatim"), null);
    assert.equal(naikkanKeSatker(units, "siklus-a"), null);
    assert.equal(naikkanKeSatker(units, "hantu"), null);
  });
});

describe("jalurKeAkar", () => {
  it("Subbagian Umum Nunukan → BPS Nunukan → BPS Provinsi", () => {
    assert.deepEqual(jalurKeAkar(units, "nnk-sub"), ["nnk-sub", "nnk", "prov"]);
  });
  it("berhenti saat siklus", () => {
    assert.deepEqual(jalurKeAkar(units, "siklus-a"), ["siklus-a", "siklus-b"]);
  });
  it("id tak dikenal → jalur kosong", () => {
    assert.deepEqual(jalurKeAkar(units, "hantu"), []);
  });
});
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `pnpm vitest run tests/pohon-satker.test.ts`
Expected: FAIL — `Cannot find module '../src/shared/lib/pohon-satker'`.

- [ ] **Step 3: Implementasi**

Create `src/shared/lib/pohon-satker.ts`:

```ts
import type { JenisSatker } from "@/generated/prisma/enums";

/**
 * Pohon unit kerja mengikuti Peraturan BPS 5/2023: BPS Kabupaten/Kota di bawah
 * BPS Provinsi (Pasal 8), Bagian Umum di dalam BPS Provinsi (Pasal 5),
 * Subbagian Umum di dalam BPS Kabupaten/Kota (Pasal 11).
 *
 * `pegawai.unitKerjaId` selalu satker; Bagian/Subbagian ada di
 * `pegawai.bagianId`. Subtree penuh (`kumpulkanSubtreeUnit`) hanya untuk
 * wilayah kewenangan KEPALA.
 */
export type UnitSatkerNode = {
  id: string;
  parentId: string | null;
  jenisSatker: JenisSatker | null;
};

export function naikkanKeSatker(
  units: readonly UnitSatkerNode[],
  unitId: string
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

/** `[unitId, induk, …, akar]`; berhenti bila bertemu siklus. */
export function jalurKeAkar(
  units: ReadonlyArray<{ id: string; parentId: string | null }>,
  unitId: string
): string[] {
  const byId = new Map(units.map((u) => [u.id, u]));
  const jalur: string[] = [];
  let current = byId.get(unitId);
  while (current && !jalur.includes(current.id)) {
    jalur.push(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return jalur;
}
```

Ganti isi `src/shared/lib/satker-tim.ts` menjadi:

```ts
import type { JenisSatker } from "@/generated/prisma/enums";
import { naikkanKeSatker, type UnitSatkerNode } from "@/shared/lib/pohon-satker";

export { naikkanKeSatker, type UnitSatkerNode };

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

Create `src/infrastructure/database/unit-satker-graph.ts`:

```ts
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { UnitSatkerNode } from "@/shared/lib/pohon-satker";

/** Graf unit aktif tanpa paginasi — pohon wajib utuh untuk naik ke satker. */
export function loadUnitSatkerGraph(
  db: PrismaClient | Prisma.TransactionClient
): Promise<UnitSatkerNode[]> {
  return db.unitKerja.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true, jenisSatker: true },
  });
}
```

Di `src/application/composition/tim-kerja.ts`, ganti definisi lokal `loadUnitSatkerGraph` (baris 49–54) dengan:

```ts
import { loadUnitSatkerGraph as muatGrafUnit } from "@/infrastructure/database/unit-satker-graph";

/** Graf unit non-deleted tanpa paginasi — dipakai GetTimKerja & TambahkanAnggotaTim. */
const loadUnitSatkerGraph = () => muatGrafUnit(prisma);
```

- [ ] **Step 4: Jalankan test**

Run: `pnpm vitest run tests/pohon-satker.test.ts tests/satker-tim.test.ts`
Expected: PASS.

- [ ] **Step 5: Gerbang dan commit**

Run: `pnpm type-check && pnpm lint && pnpm test`

```bash
git add src/shared/lib/pohon-satker.ts src/shared/lib/satker-tim.ts \
  src/infrastructure/database/unit-satker-graph.ts src/application/composition/tim-kerja.ts \
  tests/pohon-satker.test.ts
git commit -m "feat(unit-kerja): helper pohon unit — naik ke satker dan jalur ke akar"
```

---

### Task 2: Tim kerja tidak lagi memakai subtree untuk "isi satker"

Setelah BPS Kab/Kota menjadi anak BPS Provinsi (Task 3), subtree BPS Provinsi = seluruh Kaltara. Karena `pegawai.unitKerjaId` selalu satker, pemeriksaan "pegawai di satker ini" cukup `pegawai.unitKerjaId === satker.id`. `GetTimKerja` memakai subtree untuk **scope KEPALA** — itu ditangani Task 5.

**Files:**
- Modify: `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts:26,80-86`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx:18,133-136`
- Test: `tests/tim-kerja.test.ts`

**Interfaces:**
- Consumes: —
- Produces: —

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan di `tests/tim-kerja.test.ts`, di `describe` yang menguji `TambahkanAnggotaTim` (pakai store palsu yang sudah ada di berkas; bila belum ada, buat lokal: `findTimUntukKeanggotaan` → tim `berlakuPadaJenisSatker: ["PROVINSI","KABUPATEN","KOTA"]` dengan satu slot `jabatanPenugasanId: "slot-1"`, `findPegawai` → pegawai berikut, `findUnitSatker` → `{ id: "prov", jenisSatker: "PROVINSI" }`, `findKeanggotaanAktif` → `null`):

```ts
it("menolak pegawai BPS Nunukan untuk tim di BPS Provinsi (Pasal 8 tidak menjadikan Kab/Kota isi BPS Provinsi)", async () => {
  const units = [
    { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
    { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" as const },
  ];
  const hasil = await new TambahkanAnggotaTim(
    storePalsu({ pegawai: { id: "p1", unitKerjaId: "nnk", status: StatusPegawai.AKTIF } }),
    async () => units
  ).execute({ timKerjaId: "tim-1", unitKerjaId: "prov", pegawaiId: "p1", jabatanPenugasanId: "slot-1" });
  assert.equal(hasil.ok, false);
  if (!hasil.ok) assert.match(hasil.error.message, /tidak berada di satker/);
});
```

Sesuaikan nama field input dengan `TambahkanAnggotaTimInput` yang sebenarnya.

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `pnpm vitest run tests/tim-kerja.test.ts`
Expected: FAIL — pegawai "nnk" diterima karena `kumpulkanSubtreeUnit(units, "prov")` mencakup "nnk".

- [ ] **Step 3: Implementasi**

`TambahkanAnggotaTim.ts`: hapus import `kumpulkanSubtreeUnit` (baris 26) dan ganti baris 80–86 dengan:

```ts
    // `pegawai.unitKerjaId` selalu satker (Bagian/Subbagian ada di bagianId).
    if (pegawai.unitKerjaId !== satker.id) {
      return err(
        new ValidationError("Pegawai tidak berada di satker yang dipilih")
      );
    }
```

`tim-kerja/[id]/page.tsx`: hapus import `kumpulkanSubtreeUnit` (baris 18) dan ganti baris 133–136:

```ts
  // Pegawai terdaftar di satker (unitKerjaId), jadi pilihan anggota per satker
  // cukup satker itu sendiri.
  const subtreeBySatker: Record<string, string[]> = {};
  for (const s of satkerList) {
    subtreeBySatker[s.id] = [s.id];
  }
```

Bila `allUnits` tidak lagi terpakai di halaman setelah perubahan ini, periksa pemakai lain di berkas (mis. `resolveSatkerSections`) sebelum menghapusnya.

- [ ] **Step 4: Jalankan test, gerbang, commit**

Run: `pnpm vitest run tests/tim-kerja.test.ts tests/tim-kerja-scope.test.ts tests/tim-kerja-crud.test.ts && pnpm type-check && pnpm lint && pnpm test`
Bila test lama gagal hanya karena pesan galat berubah ("subtree satker" → "satker"), perbarui string yang diharapkan.

```bash
git add src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts "src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx" tests/tim-kerja.test.ts
git commit -m "fix(tim-kerja): validasi anggota membandingkan satker, bukan subtree penuh"
```

---

### Task 3: Data unit kerja — wilayah, jabatan kepala, `pegawai.bagianId`, pohon Pasal 8

**Files:**
- Modify: `prisma/schema.prisma` — model `UnitKerja`, model `Jabatan` (relasi balik), model `Pegawai` (`bagianId`)
- Create: `prisma/migrations/20260922090000_unit_kerja_wilayah_jabatan_kepala/migration.sql`
- Modify: `src/core/entities/UnitKerja.ts`
- Modify: `src/core/repositories/IUnitKerjaRepository.ts`
- Modify: `src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts`
- Modify: `src/core/use-cases/unit-kerja/UpdateUnitKerja.ts`
- Modify: `src/application/composition/unit-kerja.ts:35-37`
- Modify: `src/shared/validations/unit-kerja.validation.ts`
- Modify: `prisma/seed-data/satker.json`, `prisma/seed.ts`
- Create: `prisma/seed-data/bagian-subbagian.json`
- Test: `tests/unit-kerja-jabatan-kepala.test.ts` (baru), fixture `UnitKerja.reconstitute` di test lain

**Interfaces:**
- Consumes: `Jabatan.pimpinanUnit` (Bagian 1)
- Produces:
  - `UnitKerja.wilayah: string | null`, `UnitKerja.jabatanKepalaId: string | null` (entity + `UnitKerjaProps`)
  - `UpdateUnitKerjaDTO.wilayah?: string | null`, `UpdateUnitKerjaDTO.jabatanKepalaId?: string | null`
  - `IUnitKerjaRepository.findJabatanUntukKepalaUnit(id: string): Promise<{ id: string; aktif: boolean; pimpinanUnit: boolean } | null>`

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/unit-kerja-jabatan-kepala.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { UpdateUnitKerja } from "../src/core/use-cases/unit-kerja/UpdateUnitKerja";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import { ValidationError } from "../src/core/errors/domain-error";

function unit() {
  return UnitKerja.reconstitute({
    id: "nnk-sub",
    code: "6504-92810",
    name: "Subbagian Umum",
    level: 3,
    parentId: "nnk",
    kepalaId: null,
    sortOrder: 1,
    kodeBps: null,
    kodeOrg: "92810",
    wilayah: "Kab. Nunukan",
    jabatanKepalaId: null,
    jenisSatker: null,
    createdById: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
  });
}

function repo(
  jabatan: { id: string; aktif: boolean; pimpinanUnit: boolean } | null
): IUnitKerjaRepository & { diperbarui: unknown[] } {
  const diperbarui: unknown[] = [];
  return {
    diperbarui,
    async findById() { return unit(); },
    async findByCode() { return null; },
    async findAll() { return { data: [], total: 0 }; },
    async create() { throw new Error("tidak dipakai"); },
    async update(_id, dto) { diperbarui.push(dto); return unit(); },
    async delete() {},
    async findActiveDependents() { return { hasChildUnit: false, hasPegawai: false }; },
    async findJabatanUntukKepalaUnit() { return jabatan; },
  };
}

describe("UpdateUnitKerja — jabatan kepala", () => {
  it("menerima jabatan aktif berflag pimpinan unit", async () => {
    const r = repo({ id: "jab-kasubbag", aktif: true, pimpinanUnit: true });
    const hasil = await new UpdateUnitKerja(r).execute("nnk-sub", { jabatanKepalaId: "jab-kasubbag" });
    assert.equal(hasil.ok, true);
    assert.deepEqual(r.diperbarui, [{ jabatanKepalaId: "jab-kasubbag" }]);
  });

  it("menolak jabatan yang bukan pimpinan unit", async () => {
    const r = repo({ id: "jab-statistisi", aktif: true, pimpinanUnit: false });
    const hasil = await new UpdateUnitKerja(r).execute("nnk-sub", { jabatanKepalaId: "jab-statistisi" });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.ok(hasil.error instanceof ValidationError);
    assert.equal(r.diperbarui.length, 0);
  });

  it("menolak jabatan nonaktif", async () => {
    const r = repo({ id: "jab-lama", aktif: false, pimpinanUnit: true });
    const hasil = await new UpdateUnitKerja(r).execute("nnk-sub", { jabatanKepalaId: "jab-lama" });
    assert.equal(hasil.ok, false);
  });

  it("menolak jabatan yang tidak ada", async () => {
    const hasil = await new UpdateUnitKerja(repo(null)).execute("nnk-sub", { jabatanKepalaId: "hantu" });
    assert.equal(hasil.ok, false);
  });

  it("mengosongkan jabatan kepala tanpa pemeriksaan katalog", async () => {
    const r = repo(null);
    const hasil = await new UpdateUnitKerja(r).execute("nnk-sub", { jabatanKepalaId: null });
    assert.equal(hasil.ok, true);
  });
});
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `pnpm vitest run tests/unit-kerja-jabatan-kepala.test.ts`
Expected: FAIL — galat tipe/`findJabatanUntukKepalaUnit` tidak ada, dan `wilayah`/`jabatanKepalaId` tidak dikenal `UnitKerja.reconstitute`.

- [ ] **Step 3: Schema**

Di `prisma/schema.prisma`, model `UnitKerja`, tambahkan setelah `jenisSatker`:

```prisma
  /// Teks kolom Wilayah SIMPEG, mis. "Kab. Nunukan". Bersama kodeOrg menjadi kunci impor.
  wilayah         String?      @map("wilayah")
  /// Jabatan resmi kepala unit ini (flag pimpinanUnit). Syarat penetapan kepala.
  jabatanKepalaId String?      @map("jabatan_kepala_id")
```

Tambahkan relasi setelah baris `kepala`:

```prisma
  jabatanKepala  Jabatan?         @relation("UnitKerjaJabatanKepala", fields: [jabatanKepalaId], references: [id], onDelete: Restrict)
```

Tambahkan di akhir blok indeks model `UnitKerja`:

```prisma
  @@unique([kodeOrg, wilayah], where: { deletedAt: null }, map: "unit_kerja_kode_org_wilayah_aktif_key")
  @@index([jabatanKepalaId])
```

Di model `Jabatan`, tambahkan relasi balik:

```prisma
  unitDipimpin     UnitKerja[] @relation("UnitKerjaJabatanKepala")
```

Di model `Pegawai`, tambahkan setelah `unitKerjaId`:

```prisma
  /// Bagian Umum/Subbagian Umum tempat pegawai bertugas; null bila langsung di satker.
  /// unitKerjaId tetap = satker. Diisi impor Bagian 4 dari (Kode.Org, Wilayah).
  bagianId           String?            @map("bagian_id")
```

relasi setelah `unitKerja`:

```prisma
  bagian                UnitKerja?              @relation("PegawaiBagian", fields: [bagianId], references: [id], onDelete: Restrict)
```

dan index `@@index([bagianId])`. Di model `UnitKerja` tambahkan relasi balik `pegawaiBagian  Pegawai[]  @relation("PegawaiBagian")`.

- [ ] **Step 4: Migrasi**

Create `prisma/migrations/20260922090000_unit_kerja_wilayah_jabatan_kepala/migration.sql`:

```sql
-- Fondasi Bagian 2: unit kerja dikenali lewat (Kode.Org, Wilayah) SIMPEG dan
-- menyebut jabatan resmi kepalanya (Peraturan BPS 5/2023 Pasal 25).

ALTER TABLE "unit_kerja"
  ADD COLUMN "wilayah" TEXT,
  ADD COLUMN "jabatan_kepala_id" TEXT;

ALTER TABLE "unit_kerja"
  ADD CONSTRAINT "unit_kerja_jabatan_kepala_id_fkey"
  FOREIGN KEY ("jabatan_kepala_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "unit_kerja_jabatan_kepala_id_idx" ON "unit_kerja"("jabatan_kepala_id");

-- Kode.Org saja tidak unik: kelima BPS Kabupaten/Kota sama-sama 92800.
CREATE UNIQUE INDEX "unit_kerja_kode_org_wilayah_aktif_key"
  ON "unit_kerja"("kode_org", "wilayah")
  WHERE "deleted_at" IS NULL;

-- unit_kerja_id pegawai tetap = satker; Bagian/Subbagian dicatat terpisah.
ALTER TABLE "pegawai" ADD COLUMN "bagian_id" TEXT;

ALTER TABLE "pegawai"
  ADD CONSTRAINT "pegawai_bagian_id_fkey"
  FOREIGN KEY ("bagian_id") REFERENCES "unit_kerja"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "pegawai_bagian_id_idx" ON "pegawai"("bagian_id");
```

Run: `pnpm prisma validate && pnpm db:generate`
Expected: valid; client tergenerate.

Verifikasi offline bahwa SQL tangan sama dengan yang diturunkan Prisma:

```bash
git show HEAD:prisma/schema.prisma > /tmp/claude-schema-lama.prisma
pnpm prisma migrate diff --from-schema /tmp/claude-schema-lama.prisma --to-schema prisma/schema.prisma --script
```

Catatan: `HEAD` belum memuat perubahan Bagian 1 yang belum di-commit. Bandingkan hanya pernyataan yang menyentuh `unit_kerja`; kolom, FK, index, dan unique parsial harus sama dengan migrasi di atas.

- [ ] **Step 5: Entity, port, repository**

`src/core/entities/UnitKerja.ts` — tambahkan ke `UnitKerjaProps` setelah `jenisSatker`:

```ts
  wilayah: string | null;
  jabatanKepalaId: string | null;
```

dan getter:

```ts
  get wilayah(): string | null {
    return this.props.wilayah;
  }

  get jabatanKepalaId(): string | null {
    return this.props.jabatanKepalaId;
  }
```

Ubah komentar `// Atribut satker, terisi pada baris level-1 ...` menjadi `// Atribut satker (kodeBps, jenisSatker) dan kunci SIMPEG (kodeOrg, wilayah).`

`src/core/repositories/IUnitKerjaRepository.ts` — `UpdateUnitKerjaDTO` tambah:

```ts
  wilayah?: string | null;
  /** Divalidasi use case: jabatan aktif berflag pimpinanUnit. */
  jabatanKepalaId?: string | null;
```

dan pada `IUnitKerjaRepository`:

```ts
  findJabatanUntukKepalaUnit(
    id: string
  ): Promise<{ id: string; aktif: boolean; pimpinanUnit: boolean } | null>;
```

`PrismaUnitKerjaRepository.ts`:
- `mapToEntity` — tambahkan `wilayah: string | null; jabatanKepalaId: string | null;` pada tipe parameter dan `wilayah: raw.wilayah, jabatanKepalaId: raw.jabatanKepalaId,` pada objek.
- `update` — tambahkan:

```ts
        ...(dto.wilayah !== undefined && { wilayah: dto.wilayah }),
        ...(dto.jabatanKepalaId !== undefined && { jabatanKepalaId: dto.jabatanKepalaId }),
```

- metode baru:

```ts
  findJabatanUntukKepalaUnit(id: string) {
    return this.prisma.jabatan.findUnique({
      where: { id },
      select: { id: true, aktif: true, pimpinanUnit: true },
    });
  }
```

- [ ] **Step 6: Use case dan Zod**

`UpdateUnitKerja.ts` — tambahkan `ValidationError` ke import, lalu sebelum `return ok(await this.repo.update(id, data));`:

```ts
    if (data.jabatanKepalaId) {
      const jabatan = await this.repo.findJabatanUntukKepalaUnit(data.jabatanKepalaId);
      if (!jabatan) {
        return err(new ValidationError("Jabatan kepala tidak ditemukan di katalog."));
      }
      if (!jabatan.aktif || !jabatan.pimpinanUnit) {
        return err(
          new ValidationError(
            "Jabatan kepala harus jabatan aktif yang ditandai pimpinan unit di katalog."
          )
        );
      }
    }
```

`src/shared/validations/unit-kerja.validation.ts` — `updateUnitKerjaSchema` tambahkan di dalam `.object({...})`:

```ts
    wilayah: z.string().trim().min(1).max(100).nullable().optional(),
    jabatanKepalaId: z.string().uuid().nullable().optional(),
```

- [ ] **Step 7: Perbarui fixture `UnitKerja.reconstitute` di test lain**

Run: `pnpm type-check`
Expected: galat di setiap test/kode yang memanggil `UnitKerja.reconstitute` tanpa `wilayah`/`jabatanKepalaId`. Tambahkan `wilayah: null, jabatanKepalaId: null,` pada setiap fixture tersebut (mis. `tests/kepala-satker.test.ts`, `tests/delete-unit-kerja-guard.test.ts`). Setiap fake `IUnitKerjaRepository` di test juga butuh `async findJabatanUntukKepalaUnit() { return null; }`.

- [ ] **Step 8: Seed pohon Pasal 8 dan Bagian/Subbagian**

`prisma/seed-data/satker.json` — tambahkan pada setiap objek `"jabatanKepala"`: `"Kepala BPS Provinsi"` untuk 6500 dan `"Kepala BPS Kabupaten Kota"` untuk lima lainnya; tambahkan `"induk": "6500"` pada lima BPS Kabupaten/Kota.

Create `prisma/seed-data/bagian-subbagian.json`:

```json
[
  { "kodeBpsSatker": "6500", "kodeOrg": "92100", "nama": "Bagian Umum", "wilayah": "Prov. Kalimantan Utara", "jabatanKepala": "Kepala Bagian Umum" },
  { "kodeBpsSatker": "6501", "kodeOrg": "92810", "nama": "Subbagian Umum", "wilayah": "Kab. Malinau", "jabatanKepala": "Kepala Subbagian Umum" },
  { "kodeBpsSatker": "6502", "kodeOrg": "92810", "nama": "Subbagian Umum", "wilayah": "Kab. Bulungan", "jabatanKepala": "Kepala Subbagian Umum" },
  { "kodeBpsSatker": "6503", "kodeOrg": "92810", "nama": "Subbagian Umum", "wilayah": "Kab. Tana Tidung", "jabatanKepala": "Kepala Subbagian Umum" },
  { "kodeBpsSatker": "6504", "kodeOrg": "92810", "nama": "Subbagian Umum", "wilayah": "Kab. Nunukan", "jabatanKepala": "Kepala Subbagian Umum" },
  { "kodeBpsSatker": "6571", "kodeOrg": "92810", "nama": "Subbagian Umum", "wilayah": "Kota Tarakan", "jabatanKepala": "Kepala Subbagian Umum" }
]
```

`prisma/seed.ts`:
- `SatkerRow` tambah `jabatanKepala: string; induk?: string;`.
- Langkah 2 (upsert satker): tambahkan `wilayah: s.wilayah` pada `update` dan `create`. Induk belum di-set di sini karena satker induk mungkin belum ada.
- Setelah `await seedDefaultAbk();` (langkah 8), tambahkan langkah baru:

```ts
  // 8b. Pohon unit Peraturan BPS 5/2023 (Pasal 5, 8, 11) + jabatan kepala unit.
  type BagianRow = {
    kodeBpsSatker: string;
    kodeOrg: string;
    nama: string;
    wilayah: string;
    jabatanKepala: string;
  };
  const jabatanIdByNama = async (nama: string) => {
    const row = await prisma.jabatan.findUnique({ where: { nama }, select: { id: true } });
    if (!row) throw new Error(`Seed: jabatan kepala "${nama}" belum ada di katalog.`);
    return row.id;
  };
  const satkerIdByKodeBps = new Map(
    (
      await prisma.unitKerja.findMany({
        where: { kodeBps: { not: null }, deletedAt: null },
        select: { id: true, kodeBps: true },
      })
    ).map((u) => [u.kodeBps!, u.id])
  );
  for (const s of satker) {
    await prisma.unitKerja.update({
      where: { id: satkerIdByKodeBps.get(s.kodeBps)! },
      data: {
        jabatanKepalaId: await jabatanIdByNama(s.jabatanKepala),
        parentId: s.induk ? satkerIdByKodeBps.get(s.induk)! : null,
        level: s.induk ? 2 : 1,
      },
    });
  }
  const bagian = load<BagianRow[]>("bagian-subbagian.json");
  for (const b of bagian) {
    const induk = satkerIdByKodeBps.get(b.kodeBpsSatker)!;
    const code = `${b.kodeBpsSatker}-${b.kodeOrg}`;
    const data = {
      name: b.nama,
      parentId: induk,
      level: b.kodeBpsSatker === "6500" ? 2 : 3,
      kodeOrg: b.kodeOrg,
      wilayah: b.wilayah,
      jabatanKepalaId: await jabatanIdByNama(b.jabatanKepala),
    };
    const ada = await prisma.unitKerja.findFirst({ where: { code, deletedAt: null }, select: { id: true } });
    if (ada) {
      await prisma.unitKerja.update({ where: { id: ada.id }, data });
    } else {
      await prisma.unitKerja.create({ data: { code, createdById: admin.id, ...data } });
    }
  }
  console.log(`  ✓ pohon unit: ${satker.length} satker + ${bagian.length} Bagian/Subbagian`);
```

Pastikan variabel `admin` dan `satker` (dari langkah 1–2) masih dalam cakupan pada titik ini. Bila langkah 2 memakai nama variabel lain, sesuaikan.

- [ ] **Step 9: Jalankan test**

Run: `pnpm vitest run tests/unit-kerja-jabatan-kepala.test.ts`
Expected: PASS.

- [ ] **Step 10: Gerbang dan commit**

Run: `pnpm db:generate && pnpm type-check && pnpm lint && pnpm test`

```bash
git add prisma/schema.prisma prisma/migrations/20260922090000_unit_kerja_wilayah_jabatan_kepala \
  prisma/seed-data/satker.json prisma/seed-data/bagian-subbagian.json prisma/seed.ts \
  src/core/entities/UnitKerja.ts src/core/repositories/IUnitKerjaRepository.ts \
  src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts \
  src/core/use-cases/unit-kerja/UpdateUnitKerja.ts src/shared/validations/unit-kerja.validation.ts \
  tests/
git commit -m "feat(unit-kerja): wilayah, jabatan kepala, dan pohon unit Peraturan BPS 5/2023"
```

---

### Task 4: Helper scope pegawai dan penerapannya pada query

`pegawai.unitKerjaId` selalu satker; Bagian/Subbagian ada di `pegawai.bagianId` (Task 3). Pegawai berada dalam scope KEPALA bila **satkernya atau bagiannya** ada di scope. Untuk kepala satker hasilnya sama persis seperti hari ini; untuk Kepala Bagian/Subbagian inilah yang membuat pegawai bagiannya terlihat.

**Files:**
- Create: `src/core/services/scope-pegawai.ts`
- Create: `src/infrastructure/database/scope-pegawai.ts`
- Modify: `src/infrastructure/database/repositories/PrismaPegawaiRepository.ts:117-118`
- Modify: `src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts:99-101`
- Modify: `src/infrastructure/database/repositories/PrismaKelayakanQuery.ts:28-30,72-74`
- Modify: `src/infrastructure/database/repositories/PrismaDashboardQuery.ts:58,74,98,121`
- Modify: `src/infrastructure/database/repositories/PrismaAbkQuery.ts:152-154`
- Modify: `src/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository.ts:74-76`
- Test: `tests/scope-pegawai.test.ts` (baru)

**Interfaces:**
- Consumes: kolom `Pegawai.bagianId` (Task 3)
- Produces:
  - `pegawaiDalamScope(pegawai: { unitKerjaId: string; bagianId: string | null }, scope: readonly string[]): boolean` di `src/core/services/scope-pegawai.ts`
  - `wherePegawaiDalamScope(scope: readonly string[]): Prisma.PegawaiWhereInput` di `src/infrastructure/database/scope-pegawai.ts`

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/scope-pegawai.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { pegawaiDalamScope } from "../src/core/services/scope-pegawai";
import { wherePegawaiDalamScope } from "../src/infrastructure/database/scope-pegawai";

const scopeKepalaNunukan = ["nnk", "nnk-sub"];
const scopeKasubbagNunukan = ["nnk-sub"];

describe("pegawaiDalamScope", () => {
  it("pegawai BPS Nunukan tanpa bagian: terlihat Kepala BPS Nunukan, tidak terlihat Kepala Subbagian Umum", () => {
    const p = { unitKerjaId: "nnk", bagianId: null };
    assert.equal(pegawaiDalamScope(p, scopeKepalaNunukan), true);
    assert.equal(pegawaiDalamScope(p, scopeKasubbagNunukan), false);
  });
  it("pegawai Subbagian Umum Nunukan: terlihat keduanya", () => {
    const p = { unitKerjaId: "nnk", bagianId: "nnk-sub" };
    assert.equal(pegawaiDalamScope(p, scopeKepalaNunukan), true);
    assert.equal(pegawaiDalamScope(p, scopeKasubbagNunukan), true);
  });
  it("pegawai satker lain tidak terlihat", () => {
    assert.equal(pegawaiDalamScope({ unitKerjaId: "trk", bagianId: "trk-sub" }, scopeKepalaNunukan), false);
  });
  it("scope kosong tidak pernah memuat siapa pun", () => {
    assert.equal(pegawaiDalamScope({ unitKerjaId: "nnk", bagianId: null }, []), false);
  });
});

describe("wherePegawaiDalamScope", () => {
  it("OR antara satker dan bagian", () => {
    assert.deepEqual(wherePegawaiDalamScope(["nnk-sub"]), {
      OR: [{ unitKerjaId: { in: ["nnk-sub"] } }, { bagianId: { in: ["nnk-sub"] } }],
    });
  });
});
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `pnpm vitest run tests/scope-pegawai.test.ts`
Expected: FAIL — modul tidak ada.

- [ ] **Step 3: Implementasi helper**

Create `src/core/services/scope-pegawai.ts`:

```ts
/**
 * Satu aturan "pegawai ini berada dalam scope KEPALA": satkernya
 * (`unitKerjaId`) ATAU Bagian/Subbagiannya (`bagianId`) termasuk daftar unit
 * scope. Scope sendiri = subtree unit yang dipimpin (`resolveKepalaUnitScope`).
 * `[]` adalah scope kosong yang sah — tidak memuat siapa pun.
 */
export function pegawaiDalamScope(
  pegawai: { unitKerjaId: string; bagianId: string | null },
  scope: readonly string[]
): boolean {
  return (
    scope.includes(pegawai.unitKerjaId) ||
    (pegawai.bagianId !== null && scope.includes(pegawai.bagianId))
  );
}
```

Create `src/infrastructure/database/scope-pegawai.ts`:

```ts
import type { Prisma } from "@/generated/prisma/client";

/**
 * Padanan query dari `pegawaiDalamScope`. Menghasilkan `OR` — gabungkan lewat
 * `AND` bila `where` di tingkat yang sama sudah punya `OR` (mis. pencarian).
 */
export function wherePegawaiDalamScope(
  scope: readonly string[]
): Prisma.PegawaiWhereInput {
  return {
    OR: [{ unitKerjaId: { in: [...scope] } }, { bagianId: { in: [...scope] } }],
  };
}
```

Run: `pnpm vitest run tests/scope-pegawai.test.ts` → PASS.

- [ ] **Step 4: Terapkan di query scope**

Impor `wherePegawaiDalamScope` dari `@/infrastructure/database/scope-pegawai` di setiap berkas berikut, lalu ganti persis:

| Berkas:baris | Sebelum | Sesudah |
|---|---|---|
| `PrismaPegawaiRepository.ts:118` | `if (unitKerjaIds) where.unitKerjaId = { in: unitKerjaIds };` | `if (unitKerjaIds) where.AND = [wherePegawaiDalamScope(unitKerjaIds)];` |
| `PrismaUsulanKenaikanPangkatRepository.ts:100` | `pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },` | `pegawai: wherePegawaiDalamScope(filter.unitKerjaIds),` |
| `PrismaKelayakanQuery.ts:29` | `? { pegawai: { unitKerjaId: { in: unitKerjaIds } } }` | `? { pegawai: wherePegawaiDalamScope(unitKerjaIds) }` |
| `PrismaKelayakanQuery.ts:73` | `? { pegawai: { unitKerjaId: { in: unitKerjaIds } } }` | `? { pegawai: wherePegawaiDalamScope(unitKerjaIds) }` |
| `PrismaDashboardQuery.ts:58` | `...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),` | `...(unitKerjaIds ? wherePegawaiDalamScope(unitKerjaIds) : {}),` |
| `PrismaDashboardQuery.ts:74` | `...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),` | `...(unitKerjaIds ? wherePegawaiDalamScope(unitKerjaIds) : {}),` |
| `PrismaDashboardQuery.ts:98` | `...(unitKerjaIds && { pegawai: { unitKerjaId: { in: unitKerjaIds } } }),` | `...(unitKerjaIds && { pegawai: wherePegawaiDalamScope(unitKerjaIds) }),` |
| `PrismaDashboardQuery.ts:121` | `...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),` | `...(unitKerjaIds ? wherePegawaiDalamScope(unitKerjaIds) : {}),` |
| `PrismaAbkQuery.ts:153` | `? { unitKerjaId: { in: filter.unitKerjaIds } }` | `? wherePegawaiDalamScope(filter.unitKerjaIds)` |
| `PrismaRekomendasiKepalaRepository.ts:75` | `pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },` | `pegawai: wherePegawaiDalamScope(filter.unitKerjaIds),` |

`PrismaDashboardQuery.ts:110` (`listSatker`, `{ id: { in: unitKerjaIds } }`) memfilter **unit**, bukan pegawai — jangan diubah.

Sebelum mengganti, periksa bahwa objek `where` di tingkat yang sama tidak punya `OR` lain. Satu-satunya yang punya adalah `PrismaPegawaiRepository` (pencarian), karena itu memakai `AND`. Bila berkas lain ternyata punya `OR` di tingkat yang sama, pakai pola `AND` yang sama.

Catatan perilaku `PrismaPegawaiRepository`: sebelumnya `unitKerjaIds` **menimpa** filter `unitKerjaId`; dengan `AND` keduanya berlaku bersamaan (irisan). Untuk KEPALA yang memfilter satu satker di dalam scope-nya, hasilnya kini benar.

- [ ] **Step 5: Test repository scope**

Tambahkan di test adapter yang sudah ada untuk `PrismaPegawaiRepository` (atau di `tests/scope-pegawai.test.ts` dengan fake Prisma yang merekam argumen `findMany`): panggil `findAll({ unitKerjaIds: ["nnk-sub"], search: "x" })` dan pastikan argumen `where` memuat `AND: [{ OR: [...unitKerjaId..., ...bagianId...] }]` **dan** `OR` pencarian tetap ada.

- [ ] **Step 6: Gerbang dan commit**

Run: `pnpm type-check && pnpm lint && pnpm test`

```bash
git add src/core/services/scope-pegawai.ts src/infrastructure/database/scope-pegawai.ts \
  src/infrastructure/database/repositories tests/scope-pegawai.test.ts
git commit -m "feat(kepala): scope pegawai mencakup satker atau Bagian/Subbagian"
```

---

### Task 5: Pemeriksaan scope di memori dan halaman unit Bagian/Subbagian

**Files:**
- Modify: `src/core/entities/Pegawai.ts` (tambah `bagianId`)
- Modify: `src/infrastructure/database/repositories/PrismaPegawaiRepository.ts` (`mapToEntity`, `PegawaiFilter.bagianId`)
- Modify: `src/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository.ts` (pemanggil `Pegawai.reconstitute`)
- Modify: `src/core/repositories/IPegawaiRepository.ts` (`PegawaiFilter.bagianId`)
- Modify: `src/core/repositories/IUsulanKpStore.ts:89`, `src/infrastructure/database/repositories/PrismaUsulanKpStore.ts:40-46`, `src/core/use-cases/usulan-kp/UbahStatusUsulan.ts:62-66`
- Modify: `src/core/repositories/IRekomendasiKepalaStore.ts`, `src/infrastructure/database/repositories/PrismaRekomendasiKepalaStore.ts:19-31`, `src/core/use-cases/rekomendasi/UpsertRekomendasiKepala.ts:47-51`, `DeleteRekomendasiKepala.ts:36-39`
- Modify: `src/core/use-cases/tim-kerja/ListRiwayatTimPegawai.ts:33-36`
- Modify: `src/core/use-cases/tim-kerja/GetTimKerja.ts:104-125`
- Modify: `src/core/repositories/IKeanggotaanTimRepository.ts` (`RiwayatTimRow.pegawaiBagianId`) dan adapter `findRiwayatByTim`
- Modify: `src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx:148-150`
- Modify: `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx` (daftar pegawai unit Bagian/Subbagian)
- Test: `tests/scope-pegawai.test.ts`, test usulan KP, `tests/rekomendasi-kepala.test.ts`, `tests/tim-kerja-scope.test.ts`, fixture `Pegawai.reconstitute`

**Interfaces:**
- Consumes: `pegawaiDalamScope` (Task 4)
- Produces:
  - `Pegawai.bagianId: string | null`
  - `PegawaiFilter.bagianId?: string`
  - `IUsulanKpStore.findUnitKerjaPegawai(pegawaiId) → Promise<{ unitKerjaId: string; bagianId: string | null } | null>`
  - `IRekomendasiKepalaStore.findUnitKerjaPegawaiAktif/findUnitKerjaPegawai → Promise<{ unitKerjaId: string; bagianId: string | null } | null>`
  - `RiwayatTimRow.pegawaiBagianId: string | null`

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan pada test `UbahStatusUsulan` yang sudah ada (cari dengan `grep -rl UbahStatusUsulan tests`), memakai fake store di berkas itu:

```ts
it("Kepala Subbagian Umum dapat memutuskan usulan pegawai bagiannya (G7)", async () => {
  const store = fakeStore({ pegawaiUnit: { unitKerjaId: "nnk", bagianId: "nnk-sub" } });
  const hasil = await new UbahStatusUsulan(store /* + dependensi lain seperti di berkas */).execute({
    ...inputDasar,
    actorRole: AppRole.KEPALA,
    actorAllowedUnitIds: ["nnk-sub"],
  });
  assert.equal(hasil.ok, true);
});

it("Kepala Subbagian Umum tidak dapat memutuskan usulan pegawai BPS Nunukan di luar bagiannya", async () => {
  const store = fakeStore({ pegawaiUnit: { unitKerjaId: "nnk", bagianId: null } });
  const hasil = await new UbahStatusUsulan(store).execute({
    ...inputDasar,
    actorRole: AppRole.KEPALA,
    actorAllowedUnitIds: ["nnk-sub"],
  });
  assert.equal(hasil.ok, false);
});
```

Dan pada `tests/rekomendasi-kepala.test.ts`: `UpsertRekomendasiKepala` dengan `allowedUnitIds: ["nnk-sub"]` untuk pegawai `{ unitKerjaId: "nnk", bagianId: "nnk-sub" }` → sukses; untuk `{ unitKerjaId: "nnk", bagianId: null }` → `AuthorizationError`.

Sesuaikan nama fake/helper dengan yang sudah ada di tiap berkas test; bila fake store saat ini mengembalikan `string` untuk `findUnitKerjaPegawai`, ubah menjadi objek `{ unitKerjaId, bagianId }`.

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `pnpm vitest run tests/rekomendasi-kepala.test.ts` dan test `UbahStatusUsulan`
Expected: FAIL (tipe store dan/atau kasus Kepala Subbagian ditolak).

- [ ] **Step 3: Entity dan filter pegawai**

`Pegawai.ts`: tambahkan pada props setelah `unitKerjaId`:

```ts
  /** Bagian/Subbagian tempat pegawai bertugas (Bagian Umum/Subbagian Umum); `null` bila langsung di satker. */
  bagianId: string | null;
```

dan getter `get bagianId(): string | null { return this.props.bagianId; }`.

`PrismaPegawaiRepository.ts`: tambahkan `bagianId: raw.bagianId,` di `mapToEntity` (dan `bagianId: string | null` di tipe `PegawaiRow` bila tipenya ditulis eksplisit). Tambahkan filter:

```ts
    if (bagianId) where.bagianId = bagianId;
```

dengan `bagianId` didestrukturisasi dari `filter`. `IPegawaiRepository.ts` → `PegawaiFilter` tambah `/** Pegawai Bagian/Subbagian tertentu. */ bagianId?: string;`.

`PrismaKebutuhanPegawaiRepository.ts`: tambahkan `bagianId` pada `Pegawai.reconstitute` (dari `select` yang dipakai; tambahkan `bagianId: true` pada select bila ada).

Fixture test yang memanggil `Pegawai.reconstitute` (`tests/get-detail-pegawai.test.ts`, `tests/pegawai-crud.test.ts`, `tests/tim-kerja-crud.test.ts`): tambahkan `bagianId: null`.

- [ ] **Step 4: Pemeriksaan di memori**

| Berkas | Sebelum | Sesudah |
|---|---|---|
| `IUsulanKpStore.ts:89` | `findUnitKerjaPegawai(pegawaiId: string): Promise<string \| null>;` | `findUnitKerjaPegawai(pegawaiId: string): Promise<{ unitKerjaId: string; bagianId: string \| null } \| null>;` |
| `PrismaUsulanKpStore.ts:40-46` | `select: { unitKerjaId: true }` … `return pegawai?.unitKerjaId ?? null;` | `select: { unitKerjaId: true, bagianId: true }` … `return pegawai ?? null;` |
| `UbahStatusUsulan.ts:64-65` | `const unitKerjaId = await this.store.findUnitKerjaPegawai(usulan.pegawaiId);`<br>`if (unitKerjaId === null \|\| !input.actorAllowedUnitIds.includes(unitKerjaId)) {` | `const penempatan = await this.store.findUnitKerjaPegawai(usulan.pegawaiId);`<br>`if (penempatan === null \|\| !pegawaiDalamScope(penempatan, input.actorAllowedUnitIds)) {` |
| `IRekomendasiKepalaStore.ts` (dua metode) | `Promise<{ unitKerjaId: string } \| null>` | `Promise<{ unitKerjaId: string; bagianId: string \| null } \| null>` |
| `PrismaRekomendasiKepalaStore.ts:22,29` | `select: { unitKerjaId: true },` | `select: { unitKerjaId: true, bagianId: true },` |
| `UpsertRekomendasiKepala.ts:50` | `!input.allowedUnitIds.includes(pegawai.unitKerjaId)` | `!pegawaiDalamScope(pegawai, input.allowedUnitIds)` |
| `DeleteRekomendasiKepala.ts:39` | `if (!pegawai \|\| !input.allowedUnitIds.includes(pegawai.unitKerjaId)) {` | `if (!pegawai \|\| !pegawaiDalamScope(pegawai, input.allowedUnitIds)) {` |
| `ListRiwayatTimPegawai.ts:35` | `if (!pegawai \|\| !input.unitKerjaIds.includes(pegawai.unitKerjaId)) {` | `if (!pegawai \|\| !pegawaiDalamScope(pegawai, input.unitKerjaIds)) {` |

Impor `pegawaiDalamScope` dari `@/core/services/scope-pegawai` di setiap use case yang disentuh.

`GetTimKerja.ts:118-125` — ganti penyaringan baris sebelum loop dan pindahkan ke dalam loop setelah pegawai dimuat:

```ts
    const scope = allowedUnitIds === null ? null : [...allowedUnitIds];
    const anggota: AnggotaTimDetail[] = [];
    for (const keanggotaan of anggotaRows) {
      const pegawai = await this.pegawaiRepo.findById(keanggotaan.pegawaiId);
      // Keanggotaan melekat pada satker; pegawai Bagian/Subbagian juga
      // terlihat oleh kepala bagiannya.
      if (
        scope !== null &&
        !pegawaiDalamScope(
          { unitKerjaId: keanggotaan.unitKerjaId, bagianId: pegawai?.bagianId ?? null },
          scope
        )
      ) {
        continue;
      }
      if (!pegawai) {
        // … blok PEGAWAI_DIHAPUS yang sudah ada, tidak berubah
```

Hapus variabel `scopeFilter`/`scopedRows` yang tidak lagi dipakai. Isi loop selebihnya tidak berubah.

`IKeanggotaanTimRepository.ts` — `RiwayatTimRow` tambah `/** Bagian/Subbagian pegawai — untuk scope Kepala Bagian/Subbagian. */ pegawaiBagianId: string | null;`. Di adapter `findRiwayatByTim` (`grep -rn "findRiwayatByTim" src/infrastructure`), tambahkan `bagianId: true` pada `select` pegawai dan isi `pegawaiBagianId: row.pegawai.bagianId`.

`tim-kerja/[id]/page.tsx:148-150`:

```ts
  const riwayatScoped = Array.isArray(unitKerjaIds)
    ? riwayatRows.filter((r) =>
        pegawaiDalamScope(
          { unitKerjaId: r.keanggotaan.unitKerjaId, bagianId: r.pegawaiBagianId },
          unitKerjaIds
        )
      )
    : riwayatRows;
```

(`pegawaiDalamScope` adalah fungsi murni domain; halaman boleh mengimpornya.)

- [ ] **Step 5: Halaman unit Bagian/Subbagian menampilkan pegawainya**

`unit-kerja/[id]/page.tsx`: pemanggilan `resolveListPegawaiUseCase().execute({ unitKerjaId: unit.id, status: StatusPegawai.AKTIF })` menjadi:

```ts
      resolveListPegawaiUseCase().execute({
        // Satker: pegawai ber-unitKerjaId satker ini. Bagian/Subbagian: pegawai ber-bagianId unit ini.
        ...(unit.jenisSatker !== null ? { unitKerjaId: unit.id } : { bagianId: unit.id }),
        status: StatusPegawai.AKTIF,
      }),
```

Tautan "Lihat semua" (`/pegawai?unitKerjaId=...`) hanya ditampilkan untuk satker (`unit.jenisSatker !== null`).

- [ ] **Step 6: Jalankan, gerbang, commit**

Run: `pnpm vitest run tests/scope-pegawai.test.ts tests/rekomendasi-kepala.test.ts tests/tim-kerja-scope.test.ts && pnpm db:generate && pnpm type-check && pnpm lint && pnpm test`

Tambahkan juga di `tests/tim-kerja-scope.test.ts` satu kasus `GetTimKerja` dengan `unitKerjaIds: ["nnk-sub"]`: anggota yang pegawainya ber-`bagianId: "nnk-sub"` tampil, anggota BPS Nunukan tanpa bagian tidak.

```bash
git add src tests
git commit -m "feat(kepala): pemeriksaan scope di memori dan halaman unit memakai bagianId"
```

---

### Task 6: Aturan penetapan kepala unit

**Files:**
- Create: `src/core/services/kelayakan-kepala.ts`
- Create: `src/core/use-cases/unit-kerja/TetapkanKepalaUnit.ts`; Delete: `src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts`
- Modify: `src/core/repositories/IUnitKerjaKepalaStore.ts`, `src/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore.ts`
- Modify: `src/application/composition/unit-kerja.ts:43-48`
- Modify: `src/shared/validations/unit-kerja.validation.ts` (rename schema)
- Modify: `src/app/api/v1/unit-kerja/[id]/kepala/route.ts`
- Modify: `src/shared/lib/kepemimpinan-unit.ts`
- Test: `tests/kelayakan-kepala.test.ts`, `tests/kepala-unit.test.ts` (menggantikan `tests/kepala-satker.test.ts`), `tests/kepemimpinan-unit.test.ts`, `tests/unit-kerja-kepala-routes.test.ts`

**Interfaces:**
- Consumes: `UnitKerja.jabatanKepalaId` (Task 3)
- Produces:
  - `type AlasanKepalaTidakLayak = "JABATAN_KEPALA_BELUM_DITENTUKAN" | "TIDAK_AKTIF" | "UNIT_BERBEDA" | "JABATAN_BERBEDA"`
  - `nilaiKelayakanKepala(unit: { id: string; jabatanKepalaId: string | null }, pegawai: { status: StatusPegawai; unitKerjaId: string; bagianId: string | null; jabatanId: string | null }): AlasanKepalaTidakLayak[]` — "terdaftar di unit itu" = `(bagianId ?? unitKerjaId) === unit.id`
  - `LABEL_ALASAN_KEPALA: Record<AlasanKepalaTidakLayak, string>`
  - `class TetapkanKepalaUnit` dengan input `TetapkanKepalaUnitInput { unitKerjaId: string; pegawaiId: string | null; actorId?: string | null }`
  - `resolveTetapkanKepalaUnitUseCase()`
  - `tetapkanKepalaUnitSchema` (bentuk sama: `{ pegawaiId: string | null }`)
  - `KepemimpinanUnit` baru: `{ namaKepala: string | null; namaJabatanKepala: string | null; calonKepala: Array<{ id: string; namaLengkap: string }>; alasanDrift: AlasanKepalaTidakLayak[] }`
  - `IUnitKerjaKepalaStore.findUnitKerjaAktif` → `{ id; kepalaId; jabatanKepalaId } | null`; `findPegawai` → `{ id; namaLengkap; status; unitKerjaId; bagianId; jabatanId } | null`; `findKursiKepalaSatker` dan `findPenugasanKursi` **dihapus**.

- [ ] **Step 1: Test fungsi kelayakan (gagal)**

Create `tests/kelayakan-kepala.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { nilaiKelayakanKepala } from "../src/core/services/kelayakan-kepala";
import { StatusPegawai } from "../src/generated/prisma/enums";

const unit = { id: "nnk", jabatanKepalaId: "jab-kepala-kab" };
const layak = { status: StatusPegawai.AKTIF, unitKerjaId: "nnk", bagianId: null, jabatanId: "jab-kepala-kab" };

describe("nilaiKelayakanKepala", () => {
  it("layak → tanpa alasan", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, layak), []);
  });
  it("unit tanpa jabatan kepala", () => {
    assert.deepEqual(
      nilaiKelayakanKepala({ id: "nnk", jabatanKepalaId: null }, layak),
      ["JABATAN_KEPALA_BELUM_DITENTUKAN"]
    );
  });
  it("tidak aktif", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, { ...layak, status: StatusPegawai.PENSIUN }), ["TIDAK_AKTIF"]);
  });
  it("Kepala Subbagian Umum yang masih tercatat di BPS Nunukan tidak layak memimpin BPS Nunukan", () => {
    assert.deepEqual(
      nilaiKelayakanKepala(unit, { ...layak, jabatanId: "jab-kasubbag" }),
      ["JABATAN_BERBEDA"]
    );
  });
  it("pegawai Subbagian Umum Nunukan tidak terdaftar tepat di BPS Nunukan", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, { ...layak, bagianId: "nnk-sub" }), ["UNIT_BERBEDA"]);
  });
  it("Kepala Subbagian Umum layak memimpin Subbagian Umum lewat bagianId", () => {
    assert.deepEqual(
      nilaiKelayakanKepala(
        { id: "nnk-sub", jabatanKepalaId: "jab-kasubbag" },
        { status: StatusPegawai.AKTIF, unitKerjaId: "nnk", bagianId: "nnk-sub", jabatanId: "jab-kasubbag" }
      ),
      []
    );
  });
  it("mengembalikan semua alasan sekaligus", () => {
    assert.deepEqual(
      nilaiKelayakanKepala(unit, { status: StatusPegawai.PINDAH, unitKerjaId: "trk", bagianId: null, jabatanId: null }),
      ["TIDAK_AKTIF", "UNIT_BERBEDA", "JABATAN_BERBEDA"]
    );
  });
});
```

Run: `pnpm vitest run tests/kelayakan-kepala.test.ts` → FAIL (modul tidak ada).

- [ ] **Step 2: Implementasi fungsi kelayakan**

Create `src/core/services/kelayakan-kepala.ts`:

```ts
import { StatusPegawai } from "@/generated/prisma/enums";

/**
 * Satu-satunya aturan "siapa yang layak menjadi kepala unit". Dipakai use case
 * penetapan (menolak) dan pembaca drift (memperingatkan), supaya syarat
 * penetapan dan syarat drift tidak dapat berbeda.
 *
 * Dasar: Peraturan BPS 5/2023 Pasal 25 — keempat jabatan kepala diangkat
 * dengan SK Kepala BPS, sehingga jabatan resmi adalah pegangannya. Syarat
 * jabatan definitif (bukan penugasan/Plt) menyusul di Fondasi Bagian 3.
 */
export type AlasanKepalaTidakLayak =
  | "JABATAN_KEPALA_BELUM_DITENTUKAN"
  | "TIDAK_AKTIF"
  | "UNIT_BERBEDA"
  | "JABATAN_BERBEDA";

export const LABEL_ALASAN_KEPALA: Record<AlasanKepalaTidakLayak, string> = {
  JABATAN_KEPALA_BELUM_DITENTUKAN: "jabatan kepala unit ini belum ditentukan",
  TIDAK_AKTIF: "sudah tidak berstatus aktif",
  UNIT_BERBEDA: "tercatat di unit lain",
  JABATAN_BERBEDA: "jabatan resminya bukan jabatan kepala unit ini",
};

export function nilaiKelayakanKepala(
  unit: { id: string; jabatanKepalaId: string | null },
  pegawai: { status: StatusPegawai; unitKerjaId: string; bagianId: string | null; jabatanId: string | null }
): AlasanKepalaTidakLayak[] {
  if (unit.jabatanKepalaId === null) return ["JABATAN_KEPALA_BELUM_DITENTUKAN"];
  const alasan: AlasanKepalaTidakLayak[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) alasan.push("TIDAK_AKTIF");
  // unitKerjaId selalu satker; pegawai Bagian/Subbagian terdaftar di bagianId.
  if ((pegawai.bagianId ?? pegawai.unitKerjaId) !== unit.id) alasan.push("UNIT_BERBEDA");
  if (pegawai.jabatanId !== unit.jabatanKepalaId) alasan.push("JABATAN_BERBEDA");
  return alasan;
}
```

Run: `pnpm vitest run tests/kelayakan-kepala.test.ts` → PASS.

- [ ] **Step 3: Test use case (gagal)**

`git mv tests/kepala-satker.test.ts tests/kepala-unit.test.ts`, lalu tulis ulang isinya:

```ts
/**
 * Unit test: TetapkanKepalaUnit — `unit_kerja.kepala_id` menentukan scope
 * data role KEPALA, jadi setiap jalan pintas yang memberi akses ke orang yang
 * salah diuji. Pencabutan selalu boleh; setiap penulisan beraudit.
 */
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { TetapkanKepalaUnit } from "../src/core/use-cases/unit-kerja/TetapkanKepalaUnit";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import type { IUnitKerjaKepalaStore } from "../src/core/repositories/IUnitKerjaKepalaStore";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import { ConflictError, NotFoundError, ValidationError } from "../src/core/errors/domain-error";
import { StatusPegawai } from "../src/generated/prisma/enums";

const UNIT = "nnk";
const JABATAN_KEPALA = "jab-kepala-kab";

function unitEntity() {
  return UnitKerja.reconstitute({
    id: UNIT, code: "6504", name: "BPS Kabupaten Nunukan", level: 2, parentId: "prov",
    kepalaId: null, sortOrder: 1, kodeBps: "6504", kodeOrg: "92800", wilayah: "Kab. Nunukan",
    jabatanKepalaId: JABATAN_KEPALA, jenisSatker: "KABUPATEN", createdById: null,
    createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), deletedAt: null,
  });
}

function fakeRepo(): IUnitKerjaRepository {
  return {
    async findById() { return unitEntity(); },
    async findByCode() { return null; },
    async findAll() { return { data: [], total: 0 }; },
    async create() { throw new Error("tidak dipakai"); },
    async update() { throw new Error("tidak dipakai"); },
    async delete() {},
    async findActiveDependents() { return { hasChildUnit: false, hasPegawai: false }; },
    async findJabatanUntukKepalaUnit() { return null; },
  };
}

type Pegawai = NonNullable<Awaited<ReturnType<IUnitKerjaKepalaStore["findPegawai"]>>>;

function fakeStore(opts: {
  unit?: { id: string; kepalaId: string | null; jabatanKepalaId: string | null } | null;
  pegawai?: Pegawai | null;
}) {
  const tulis: Array<{ kepalaId: string | null; audit: unknown }> = [];
  const store: IUnitKerjaKepalaStore = {
    async findUnitKerjaAktif() {
      return opts.unit === undefined ? { id: UNIT, kepalaId: null, jabatanKepalaId: JABATAN_KEPALA } : opts.unit;
    },
    async findPegawai() {
      return opts.pegawai === undefined
        ? { id: "p1", namaLengkap: "Kepala", status: StatusPegawai.AKTIF, unitKerjaId: UNIT, bagianId: null, jabatanId: JABATAN_KEPALA }
        : opts.pegawai;
    },
    async tetapkanKepalaDenganAudit(_unit, kepalaId, audit) { tulis.push({ kepalaId, audit }); },
  };
  return { store, tulis };
}

describe("TetapkanKepalaUnit", () => {
  it("menetapkan pegawai aktif yang terdaftar di unit dan berjabatan kepala unit", async () => {
    const { store, tulis } = fakeStore({});
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1", actorId: "u1" });
    assert.equal(hasil.ok, true);
    assert.equal(tulis.length, 1);
    assert.equal(tulis[0].kepalaId, "p1");
  });

  it("unit tidak ada → NotFound", async () => {
    const { store } = fakeStore({ unit: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("unit belum punya jabatan kepala → Validation", async () => {
    const { store, tulis } = fakeStore({ unit: { id: UNIT, kepalaId: null, jabatanKepalaId: null } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.equal(tulis.length, 0);
  });

  it("pegawai tidak ada → NotFound", async () => {
    const { store } = fakeStore({ pegawai: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("pegawai tidak aktif → Validation", async () => {
    const { store } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.PENSIUN, unitKerjaId: UNIT, bagianId: null, jabatanId: JABATAN_KEPALA } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
  });

  it("pegawai Subbagian Umum (bagianId) tidak dapat memimpin BPS Nunukan → Conflict", async () => {
    const { store } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.AKTIF, unitKerjaId: UNIT, bagianId: "nnk-sub", jabatanId: JABATAN_KEPALA } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
  });

  it("jabatan resmi bukan jabatan kepala unit → Conflict", async () => {
    const { store, tulis } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.AKTIF, unitKerjaId: UNIT, bagianId: null, jabatanId: "jab-kasubbag" } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(tulis.length, 0);
  });

  it("pencabutan tanpa syarat, meski unit belum punya jabatan kepala", async () => {
    const { store, tulis } = fakeStore({ unit: { id: UNIT, kepalaId: "p-lama", jabatanKepalaId: null }, pegawai: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: null });
    assert.equal(hasil.ok, true);
    assert.equal(tulis[0].kepalaId, null);
  });
});
```

Run: `pnpm vitest run tests/kepala-unit.test.ts` → FAIL (modul `TetapkanKepalaUnit` tidak ada).

- [ ] **Step 4: Port, store, use case**

`IUnitKerjaKepalaStore.ts` — ganti isi port menjadi (hapus `PenugasanKursiRow`, `findKursiKepalaSatker`, `findPenugasanKursi`):

```ts
import type { AuditAction, StatusPegawai } from "@/generated/prisma/enums";

export interface UnitKerjaKepalaRow {
  id: string;
  kepalaId: string | null;
  jabatanKepalaId: string | null;
}

export interface PegawaiKepalaRow {
  id: string;
  namaLengkap: string;
  status: StatusPegawai;
  unitKerjaId: string;
  bagianId: string | null;
  jabatanId: string | null;
}

/** Payload audit dihitung use case — `entity`/`entityId` diisi implementasi. */
export interface UnitKerjaKepalaAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
  catatan?: string | null;
}

/** Port penetapan kepala unit. Mutasi `kepalaId` dan audit log satu transaksi. */
export interface IUnitKerjaKepalaStore {
  findUnitKerjaAktif(unitKerjaId: string): Promise<UnitKerjaKepalaRow | null>;
  /** Pegawai belum soft-deleted, status apa pun — status diperiksa use case. */
  findPegawai(pegawaiId: string): Promise<PegawaiKepalaRow | null>;
  tetapkanKepalaDenganAudit(
    unitKerjaId: string,
    kepalaId: string | null,
    audit: UnitKerjaKepalaAuditInput
  ): Promise<void>;
}
```

`PrismaUnitKerjaKepalaStore.ts` — hapus `findKursiKepalaSatker` dan `findPenugasanKursi`; ubah dua select:

```ts
  findUnitKerjaAktif(unitKerjaId: string) {
    return this.prisma.unitKerja.findFirst({
      where: { id: unitKerjaId, deletedAt: null },
      select: { id: true, kepalaId: true, jabatanKepalaId: true },
    });
  }

  findPegawai(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, namaLengkap: true, status: true, unitKerjaId: true, bagianId: true, jabatanId: true },
    });
  }
```

Create `src/core/use-cases/unit-kerja/TetapkanKepalaUnit.ts`:

```ts
import type { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import type { IUnitKerjaKepalaStore } from "@/core/repositories/IUnitKerjaKepalaStore";
import type { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import {
  LABEL_ALASAN_KEPALA,
  nilaiKelayakanKepala,
} from "@/core/services/kelayakan-kepala";

export interface TetapkanKepalaUnitInput {
  unitKerjaId: string;
  /** `null` mencabut kepala. */
  pegawaiId: string | null;
  /** User id aktor untuk audit log. */
  actorId?: string | null;
}

/**
 * Menetapkan kepala unit (satker maupun Bagian/Subbagian) — kolom yang
 * menentukan scope data role KEPALA. Syarat: pegawai aktif, terdaftar tepat di
 * unit itu, dan jabatan resminya sama dengan jabatan kepala unit
 * (`nilaiKelayakanKepala`). Pencabutan sengaja tanpa syarat: pencabutan akses
 * tidak boleh terhalang keadaan data. Mutasi + audit satu transaksi (store).
 */
export class TetapkanKepalaUnit {
  constructor(
    private readonly repo: IUnitKerjaRepository,
    private readonly store: IUnitKerjaKepalaStore
  ) {}

  async execute(
    input: TetapkanKepalaUnitInput
  ): Promise<Result<UnitKerja, DomainError>> {
    const unit = await this.store.findUnitKerjaAktif(input.unitKerjaId);
    if (!unit) {
      return err(new NotFoundError(`Unit kerja "${input.unitKerjaId}" tidak ditemukan.`));
    }

    if (input.pegawaiId !== null) {
      if (unit.jabatanKepalaId === null) {
        return err(new ValidationError("Tentukan jabatan kepala unit ini dulu."));
      }
      const pegawai = await this.store.findPegawai(input.pegawaiId);
      if (!pegawai) {
        return err(new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`));
      }
      const alasan = nilaiKelayakanKepala(unit, pegawai);
      if (alasan.includes("TIDAK_AKTIF")) {
        return err(
          new ValidationError("Hanya pegawai berstatus aktif yang dapat ditetapkan sebagai kepala unit.")
        );
      }
      if (alasan.length > 0) {
        return err(
          new ConflictError(
            `${pegawai.namaLengkap} tidak dapat ditetapkan: ${alasan
              .map((a) => LABEL_ALASAN_KEPALA[a])
              .join("; ")}.`
          )
        );
      }
    }

    await this.store.tetapkanKepalaDenganAudit(input.unitKerjaId, input.pegawaiId, {
      action: "UPDATE",
      actorId: input.actorId ?? null,
      before: { kepalaId: unit.kepalaId },
      after: { kepalaId: input.pegawaiId },
      catatan: input.pegawaiId === null ? "Kepala unit dicabut." : "Kepala unit ditetapkan.",
    });

    const saved = await this.repo.findById(input.unitKerjaId);
    return ok(saved!);
  }
}
```

Hapus `src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts` (`git rm`).

`composition/unit-kerja.ts` — ganti import dan resolver:

```ts
import { TetapkanKepalaUnit } from "@/core/use-cases/unit-kerja/TetapkanKepalaUnit";

export function resolveTetapkanKepalaUnitUseCase() {
  return new TetapkanKepalaUnit(buildRepository(), new PrismaUnitKerjaKepalaStore(prisma));
}
```

`unit-kerja.validation.ts` — ganti nama `tetapkanKepalaSatkerSchema` → `tetapkanKepalaUnitSchema` (komentar: `/** Penetapan kepala unit — \`null\` mencabut kepala. */`) dan tipe `TetapkanKepalaSatkerInput` → `TetapkanKepalaUnitInput`.

Route `src/app/api/v1/unit-kerja/[id]/kepala/route.ts` — ganti import/pemakaian ke `resolveTetapkanKepalaUnitUseCase` dan `tetapkanKepalaUnitSchema`; ubah komentar modul menjadi "Menetapkan atau mencabut kepala unit (satker atau Bagian/Subbagian)…". Urutan guard → parse → execute → unwrap → `ok` tidak berubah.

- [ ] **Step 5: `ringkasKepemimpinanUnit` di atas aturan yang sama**

Tulis ulang `src/shared/lib/kepemimpinan-unit.ts`:

```ts
import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import {
  nilaiKelayakanKepala,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";

export interface KepemimpinanUnit {
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  /** Nama jabatan kepala unit dari katalog; `null` bila belum ditentukan. */
  namaJabatanKepala: string | null;
  /** Pegawai aktif yang terdaftar di unit dan berjabatan kepala unit — pilihan penetapan. */
  calonKepala: Array<{ id: string; namaLengkap: string }>;
  /**
   * Kepala tercatat yang tidak lagi memenuhi syarat penetapan. Akses tidak
   * dicabut otomatis (keputusan fondasi no. 10) — hanya diperingatkan.
   */
  alasanDrift: AlasanKepalaTidakLayak[];
}

type UnitRingkas = { id: string; kepalaId: string | null; jabatanKepalaId: string | null };

// Prisma client di-import dinamis supaya test bisa menyuntikkan fake.
export async function ringkasKepemimpinanUnit(
  units: UnitRingkas[],
  dbOverride?: PrismaClient
): Promise<Map<string, KepemimpinanUnit>> {
  const db = dbOverride ?? (await import("@/infrastructure/database/prisma/client")).prisma;
  const kepalaIds = units.map((u) => u.kepalaId).filter((id): id is string => id !== null);
  const jabatanIds = units.map((u) => u.jabatanKepalaId).filter((id): id is string => id !== null);

  const [kepalaRows, jabatanRows, calonRows] = await Promise.all([
    kepalaIds.length
      ? db.pegawai.findMany({
          where: { id: { in: kepalaIds } },
          select: { id: true, namaLengkap: true, status: true, unitKerjaId: true, bagianId: true, jabatanId: true },
        })
      : Promise.resolve([]),
    jabatanIds.length
      ? db.jabatan.findMany({ where: { id: { in: jabatanIds } }, select: { id: true, nama: true } })
      : Promise.resolve([]),
    jabatanIds.length
      ? db.pegawai.findMany({
          where: {
            deletedAt: null,
            status: StatusPegawai.AKTIF,
            jabatanId: { in: jabatanIds },
            OR: [
              { bagianId: { in: units.map((u) => u.id) } },
              { unitKerjaId: { in: units.map((u) => u.id) }, bagianId: null },
            ],
          },
          select: { id: true, namaLengkap: true, unitKerjaId: true, bagianId: true, jabatanId: true },
          orderBy: { namaLengkap: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const kepalaById = new Map(kepalaRows.map((r) => [r.id, r]));
  const namaJabatanById = new Map(jabatanRows.map((r) => [r.id, r.nama]));

  const hasil = new Map<string, KepemimpinanUnit>();
  for (const unit of units) {
    const kepala = unit.kepalaId ? kepalaById.get(unit.kepalaId) ?? null : null;
    hasil.set(unit.id, {
      namaKepala: kepala?.namaLengkap ?? null,
      namaJabatanKepala: unit.jabatanKepalaId ? namaJabatanById.get(unit.jabatanKepalaId) ?? null : null,
      calonKepala: calonRows
        .filter((r) => (r.bagianId ?? r.unitKerjaId) === unit.id && r.jabatanId === unit.jabatanKepalaId)
        .map((r) => ({ id: r.id, namaLengkap: r.namaLengkap })),
      alasanDrift: kepala ? nilaiKelayakanKepala(unit, kepala) : [],
    });
  }
  return hasil;
}
```

Parameter `pada` lama hilang (penugasan kursi tidak lagi dibaca). Tulis ulang `tests/kepemimpinan-unit.test.ts` untuk bentuk baru dengan fake `db` berisi `pegawai.findMany` dan `jabatan.findMany`: kasus (a) kepala layak → `alasanDrift: []`, (b) kepala berjabatan lain → `["JABATAN_BERBEDA"]`, (c) unit tanpa kepala → `namaKepala: null`, `alasanDrift: []`, (d) `calonKepala` hanya pegawai unit itu berjabatan kepala unit.

- [ ] **Step 6: Perbarui test route**

Di `tests/unit-kerja-kepala-routes.test.ts`, ganti mock `resolveTetapkanKepalaSatkerUseCase` menjadi `resolveTetapkanKepalaUnitUseCase`. Kasus status (401/403/400/404/409/200) tetap; tambahkan kasus 409 dengan `ConflictError` dari use case bila belum ada.

- [ ] **Step 7: Jalankan, gerbang, commit**

Run: `pnpm vitest run tests/kelayakan-kepala.test.ts tests/kepala-unit.test.ts tests/kepemimpinan-unit.test.ts tests/unit-kerja-kepala-routes.test.ts && pnpm type-check && pnpm lint && pnpm test`

`pnpm type-check` akan menunjuk pemanggil `ringkasKepemimpinanUnit` lama di halaman detail unit — biarkan galat itu; ditangani Task 7. Bila ingin gerbang hijau di task ini, ubah pemanggil di `unit-kerja/[id]/page.tsx` menjadi `ringkasKepemimpinanUnit([{ id: unit.id, kepalaId: unit.kepalaId, jabatanKepalaId: unit.jabatanKepalaId }])` dan sesuaikan `KepemimpinanBody` minimal agar terkompilasi (Task 7 menulisnya ulang).

```bash
git add src/core/services/kelayakan-kepala.ts src/core/use-cases/unit-kerja \
  src/core/repositories/IUnitKerjaKepalaStore.ts \
  src/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore.ts \
  src/application/composition/unit-kerja.ts src/shared/validations/unit-kerja.validation.ts \
  "src/app/api/v1/unit-kerja/[id]/kepala/route.ts" src/shared/lib/kepemimpinan-unit.ts \
  "src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx" tests
git commit -m "feat(unit-kerja): kepala unit ditetapkan dari jabatan resmi untuk semua unit"
```

---

### Task 7: UI penetapan kepala di halaman detail Unit Kerja; Peta Jabatan hanya-baca

Sebelum menyentuh UI, buka skill `impeccable` (aturan repo). Perubahan ini **refinement**: ikuti komponen dan pola yang sudah ada (`SectionCard`, `FormSheet`, `FormField`, `SelectInput`, `StatusBadge`, `Alert`, `useApiSubmit`), tanpa gaya baru.

**Files:**
- Create: `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/kepala-unit-panel.tsx`
- Modify: `src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx`
- Modify: `src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx` (jadi hanya-baca)
- Modify: `src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx:305-312`

**Interfaces:**
- Consumes: `KepemimpinanUnit` (Task 6), `LABEL_ALASAN_KEPALA` (Task 6), `PATCH /api/v1/unit-kerja/[id]` dengan `{ wilayah, jabatanKepalaId }` (Task 3), `PUT /api/v1/unit-kerja/[id]/kepala` (Task 6)
- Produces: komponen `KepalaUnitPanel`

- [ ] **Step 1: Panel kepala unit (client component)**

Create `kepala-unit-panel.tsx`:

```tsx
"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, Button, FormSheet, StatusBadge } from "@bpsprovkaltara/design-system";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput, TextInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import {
  LABEL_ALASAN_KEPALA,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";

const KOSONG = "";

export function KepalaUnitPanel({
  unitId,
  unitNama,
  wilayah,
  kepalaId,
  namaKepala,
  jabatanKepalaId,
  namaJabatanKepala,
  calonKepala,
  alasanDrift,
  opsiJabatanKepala,
}: {
  unitId: string;
  unitNama: string;
  wilayah: string | null;
  kepalaId: string | null;
  namaKepala: string | null;
  jabatanKepalaId: string | null;
  namaJabatanKepala: string | null;
  calonKepala: Array<{ id: string; namaLengkap: string }>;
  alasanDrift: AlasanKepalaTidakLayak[];
  opsiJabatanKepala: Array<{ id: string; nama: string }>;
}) {
  return (
    <div className="space-y-4">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Kepala unit</dt>
          <dd className="mt-1 text-sm font-medium text-content-primary">
            {namaKepala ?? <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Jabatan kepala</dt>
          <dd className="mt-1 text-sm text-content-primary">
            {namaJabatanKepala ?? <StatusBadge variant="outline">Belum ditentukan</StatusBadge>}
          </dd>
        </div>
      </dl>

      {alasanDrift.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          <AlertDescription>
            Kepala tercatat tidak lagi memenuhi syarat:{" "}
            {alasanDrift.map((a) => LABEL_ALASAN_KEPALA[a]).join("; ")}. Selama
            belum diperbarui, akses data unit ini masih mengikuti kepala tercatat.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        <FormSheet
          trigger={<Button variant="outline" size="sm">Wilayah & Jabatan Kepala</Button>}
          title={`Wilayah & Jabatan Kepala — ${unitNama}`}
          description="Jabatan resmi yang harus dipegang kepala unit ini (Peraturan BPS 5/2023 Pasal 24–25)."
        >
          {(close) => (
            <JabatanKepalaForm
              unitId={unitId}
              wilayah={wilayah}
              jabatanKepalaId={jabatanKepalaId}
              opsi={opsiJabatanKepala}
              onDone={close}
            />
          )}
        </FormSheet>
        <FormSheet
          trigger={<Button variant="outline" size="sm">Kelola Kepala Unit</Button>}
          title={`Kepala Unit — ${unitNama}`}
          description="Kepala unit menentukan data apa yang dapat dilihat role KEPALA untuk unit ini."
        >
          {(close) => (
            <KepalaForm
              unitId={unitId}
              unitNama={unitNama}
              kepalaId={kepalaId}
              namaKepala={namaKepala}
              adaJabatanKepala={jabatanKepalaId !== null}
              calon={calonKepala}
              onDone={close}
            />
          )}
        </FormSheet>
      </div>
    </div>
  );
}

function JabatanKepalaForm({
  unitId,
  wilayah,
  jabatanKepalaId,
  opsi,
  onDone,
}: {
  unitId: string;
  wilayah: string | null;
  jabatanKepalaId: string | null;
  opsi: Array<{ id: string; nama: string }>;
  onDone: () => void;
}) {
  const [wilayahIsian, setWilayahIsian] = useState(wilayah ?? "");
  const [dipilih, setDipilih] = useState(jabatanKepalaId ?? KOSONG);
  const submit = useApiSubmit<{ wilayah: string | null; jabatanKepalaId: string | null }>({
    url: `/api/v1/unit-kerja/${unitId}`,
    method: "PATCH",
    refresh: true,
    onSuccess: onDone,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit.submit({
          wilayah: wilayahIsian.trim() === "" ? null : wilayahIsian.trim(),
          jabatanKepalaId: dipilih === KOSONG ? null : dipilih,
        });
      }}
      className="space-y-6"
    >
      <StatusBanner status={submit.status} error={submit.error} />
      <FormField
        label="Wilayah (SIMPEG)"
        hint="Tulis persis seperti kolom Wilayah pada daftar pegawai SIMPEG, mis. “Kab. Nunukan”. Bersama Kode.Org menjadi kunci impor."
      >
        <TextInput value={wilayahIsian} onChange={(e) => setWilayahIsian(e.target.value)} />
      </FormField>
      <FormField label="Jabatan kepala" hint="Hanya jabatan aktif yang ditandai pimpinan unit di katalog.">
        <SelectInput value={dipilih} onChange={(e) => setDipilih(e.target.value)}>
          <option value={KOSONG}>— Belum ditentukan —</option>
          {opsi.map((j) => (
            <option key={j.id} value={j.id}>{j.nama}</option>
          ))}
        </SelectInput>
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={submit.status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}

function KepalaForm({
  unitId,
  unitNama,
  kepalaId,
  namaKepala,
  adaJabatanKepala,
  calon,
  onDone,
}: {
  unitId: string;
  unitNama: string;
  kepalaId: string | null;
  namaKepala: string | null;
  adaJabatanKepala: boolean;
  calon: Array<{ id: string; namaLengkap: string }>;
  onDone: () => void;
}) {
  const kepalaMasihCalon = kepalaId !== null && calon.some((c) => c.id === kepalaId);
  // Seed dari opsi yang ada: bila kepala tercatat tidak lagi layak, state jatuh
  // ke "— Belum ditetapkan —", yang bila disimpan mencabut kepala tercatat.
  const [dipilih, setDipilih] = useState(kepalaMasihCalon ? kepalaId! : KOSONG);
  const submit = useApiSubmit<{ pegawaiId: string | null }>({
    url: `/api/v1/unit-kerja/${unitId}/kepala`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });
  const calonTerpilih = calon.find((c) => c.id === dipilih) ?? null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit.submit({ pegawaiId: dipilih === KOSONG ? null : dipilih });
      }}
      className="space-y-6"
    >
      <StatusBanner status={submit.status} error={submit.error} />
      <FormField
        label="Kepala unit"
        hint={
          !adaJabatanKepala
            ? "Tentukan jabatan kepala unit ini lebih dulu."
            : calon.length === 0
              ? "Belum ada pegawai aktif di unit ini yang jabatan resminya jabatan kepala unit."
              : "Hanya pegawai aktif yang terdaftar di unit ini dan jabatan resminya jabatan kepala unit."
        }
      >
        <SelectInput
          value={dipilih}
          disabled={kepalaId === null && calon.length === 0}
          onChange={(e) => setDipilih(e.target.value)}
        >
          <option value={KOSONG}>— Belum ditetapkan —</option>
          {kepalaId !== null && !kepalaMasihCalon && (
            <option value={kepalaId} disabled>
              {namaKepala ?? "Kepala tercatat"} (tidak lagi memenuhi syarat)
            </option>
          )}
          {calon.map((c) => (
            <option key={c.id} value={c.id}>{c.namaLengkap}</option>
          ))}
        </SelectInput>
      </FormField>
      <p className="text-xs text-muted-foreground">
        {calonTerpilih
          ? `${calonTerpilih.namaLengkap} akan dapat melihat data ${unitNama} beserta unit di bawahnya.`
          : `Kepala ${unitNama} akan dikosongkan; akses KEPALA untuk unit ini dicabut.`}
      </p>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={submit.status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}
```

Catatan: `kelayakan-kepala.ts` tidak mengimpor apa pun selain enum Prisma, sehingga aman diimpor ke client component. Bila bundler menolak impor `@/generated/prisma/enums` dari client, pindahkan `LABEL_ALASAN_KEPALA` dan tipe `AlasanKepalaTidakLayak` ke `src/shared/constants/kelayakan-kepala.ts` dan impor keduanya dari sana di `kelayakan-kepala.ts` dan panel ini.

- [ ] **Step 2: Halaman detail unit**

Di `unit-kerja/[id]/page.tsx`:
- Ganti komentar dokumen halaman: halaman ini kini juga tempat mengelola jabatan kepala dan kepala unit.
- Ganti `ringkasKepemimpinanUnit([{ id: unit.id, kepalaId: unit.kepalaId }])` menjadi `ringkasKepemimpinanUnit([{ id: unit.id, kepalaId: unit.kepalaId, jabatanKepalaId: unit.jabatanKepalaId }])`.
- Tambahkan pada `Promise.all`: `resolveListKatalogJabatanUseCase().execute()` (impor dari `@/application/composition/jabatan`), lalu:

```ts
  const opsiJabatanKepala = unwrap(katalogResult)
    .filter((j) => j.aktif && j.pimpinanUnit)
    .map((j) => ({ id: j.id, nama: j.nama }));
```

Sesuaikan pemanggilan `execute()` dengan signature `ListKatalogJabatan` yang sebenarnya (baca `src/core/use-cases/jabatan/KatalogJabatan.ts`); bila hasilnya berbentuk `{ data }`, ambil `.data`.
- Ganti `SectionCard` "Kepemimpinan": hapus `action` "Kelola di Peta Jabatan", deskripsi menjadi `"Kepala unit menentukan data apa yang dapat dilihat role KEPALA untuk unit ini dan unit di bawahnya."`, dan isinya:

```tsx
        {pimpinan ? (
          <KepalaUnitPanel
            unitId={unit.id}
            unitNama={unit.name}
            wilayah={unit.wilayah}
            kepalaId={unit.kepalaId}
            namaKepala={pimpinan.namaKepala}
            jabatanKepalaId={unit.jabatanKepalaId}
            namaJabatanKepala={pimpinan.namaJabatanKepala}
            calonKepala={pimpinan.calonKepala}
            alasanDrift={pimpinan.alasanDrift}
            opsiJabatanKepala={opsiJabatanKepala}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Data kepemimpinan tidak dapat dimuat.</p>
        )}
```

- Hapus fungsi `KepemimpinanBody` dan import yang tidak lagi terpakai (`Alert`, `AlertDescription`, `AlertTriangle` bila tidak dipakai di tempat lain).
- `DetailHero` subtitle: tambahkan `unit.wilayah` ke array `[unit.kodeBps ?? unit.code, unit.kodeOrg, unit.wilayah]`.

- [ ] **Step 3: Peta Jabatan hanya-baca**

Tulis ulang `kepala-satker-panel.tsx` menjadi komponen server-kompatibel tanpa form:

```tsx
import { AlertTriangle, Crown } from "lucide-react";
import { StatusBadge } from "@bpsprovkaltara/design-system";
import { AppLinkButton } from "@/presentation/lib/ds-link";

/**
 * Ringkasan kepala satker di Peta Jabatan — hanya-baca. Penetapan kepala dan
 * jabatan kepala unit dikelola di halaman detail Unit Kerja (Fondasi Bagian 2).
 */
export function KepalaSatkerPanel({
  satkerId,
  namaKepala,
  namaJabatanKepala,
  adaDrift,
}: {
  satkerId: string;
  namaKepala: string | null;
  namaJabatanKepala: string | null;
  adaDrift: boolean;
}) {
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
      {namaJabatanKepala && (
        <span className="text-xs text-muted-foreground">Jabatan kepala: {namaJabatanKepala}</span>
      )}
      {adaDrift && (
        <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          Kepala tercatat tidak lagi memenuhi syarat
        </span>
      )}
      <AppLinkButton href={`/unit-kerja/${satkerId}`} variant="outline" size="sm">
        Kelola di Unit Kerja
      </AppLinkButton>
    </div>
  );
}
```

Periksa signature `AppLinkButton` di `src/presentation/lib/ds-link.tsx` dan sesuaikan nama prop (`href`/`variant`/`size`). Data `namaJabatanKepala` dan `adaDrift` datang dari `PetaSatker` (Task 8 Step 3); di task ini, sementara isi pemanggil di `peta-jabatan-view.tsx:305-312`:

```tsx
        <KepalaSatkerPanel
          satkerId={satker.id}
          namaKepala={satker.namaKepala}
          namaJabatanKepala={satker.namaJabatanKepala}
          adaDrift={satker.alasanDriftKepala.length > 0}
        />
```

Karena `PetaSatker.namaJabatanKepala`/`alasanDriftKepala` baru ada setelah Task 8, **kerjakan Step 3 ini bersama Task 8**; di Task 7 cukup Step 1–2 dan biarkan panel Peta Jabatan lama.

- [ ] **Step 4: Pemeriksaan manual dan gerbang**

Run: `pnpm type-check && pnpm lint && pnpm test`
Pemeriksaan manual (bila server dev tersedia): halaman `/unit-kerja/<id>` — state tanpa jabatan kepala, tanpa calon, dengan drift; navigasi keyboard pada kedua FormSheet; tampilan lebar ponsel.

```bash
git add "src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]"
git commit -m "feat(unit-kerja): kelola jabatan kepala dan kepala unit dari halaman detail unit"
```

---

### Task 8: Kursi kepala dari `jabatanKepalaId`; cabut `jabatan.kepalaSatker`

**Files:**
- Modify: `src/core/repositories/IPetaJabatanRepository.ts` (`PetaJabatanFormasiSnapshot.kepalaSatker` dihapus; satker snapshot + `jabatanKepalaId`, `kepala`)
- Modify: `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts:37,95-140,187,237`
- Modify: `src/core/use-cases/abk/PetaJabatan.ts:102-120,436-470`
- Modify: `src/core/use-cases/unit-kerja/PohonUnitKerja.ts:251-277`
- Modify: `src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx`, `peta-jabatan-view.tsx` (Task 7 Step 3)
- Modify (hapus `kepalaSatker`): `prisma/schema.prisma`, `src/shared/utils/jabatan.ts` (`deriveKepalaSatker`), `src/core/repositories/IKatalogJabatanStore.ts`, `src/core/use-cases/jabatan/KatalogJabatan.ts`, `src/core/use-cases/jabatan/katalog-jabatan-plan.ts`, `src/shared/validations/jabatan.validation.ts`, `src/infrastructure/database/repositories/PrismaKatalogJabatanStore.ts`, `src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view.tsx`, `scripts/backfill-katalog-jabatan.ts`, `prisma/seed.ts`
- Create: `prisma/migrations/20260922093000_jabatan_cabut_kepala_satker/migration.sql`
- Test: `tests/peta-jabatan.test.ts`, `tests/pohon-unit-kerja.test.ts`, `tests/katalog-jabatan.test.ts`, `tests/katalog-jabatan-plan.test.ts`, `tests/nama-jabatan.test.ts`, `tests/proyeksi-perencanaan.test.ts`

**Interfaces:**
- Consumes: `nilaiKelayakanKepala` (Task 6), `UnitKerja.jabatanKepalaId` (Task 3)
- Produces:
  - `PetaSatker` (di `PetaJabatan.ts`) tambah `jabatanKepalaId: string | null`, `namaJabatanKepala: string | null`, `alasanDriftKepala: AlasanKepalaTidakLayak[]`; field `kepalaOptions` **dihapus**.
  - Satker snapshot repository tambah `jabatanKepalaId: string | null` dan `kepala: { id: string; namaLengkap: string; status: StatusPegawai; unitKerjaId: string; bagianId: string | null; jabatanId: string | null } | null`.

- [ ] **Step 1: Test kursi kepala dan drift (gagal)**

Di `tests/peta-jabatan.test.ts`, ubah fixture satker menjadi punya `jabatanKepalaId` dan fixture formasi tanpa `kepalaSatker`, lalu tambahkan:

```ts
it("kursi kepala = formasi satker berjabatan kepala satker itu, bukan formasi Kepala Subbagian Umum", async () => {
  // satker nnk: jabatanKepalaId "jab-kepala-kab"; dua formasi di nnk:
  // f-kepala (jab-kepala-kab) dan f-kasubbag (jab-kasubbag).
  const hasil = await jalankanPetaJabatan(snapshotDenganDuaFormasiKepala());
  assert.equal(hasil.satker[0].formasiKepalaId, "f-kepala");
});

it("drift kepala memakai aturan kelayakan yang sama dengan penetapan", async () => {
  // kepala tercatat berjabatan jab-kasubbag di satker ber-jabatanKepala jab-kepala-kab
  const hasil = await jalankanPetaJabatan(snapshotKepalaBerjabatanLain());
  assert.deepEqual(hasil.satker[0].alasanDriftKepala, ["JABATAN_BERBEDA"]);
});
```

Bangun `jalankanPetaJabatan`, `snapshotDenganDuaFormasiKepala`, dan `snapshotKepalaBerjabatanLain` dari fake repository yang sudah ada di berkas itu.

Run: `pnpm vitest run tests/peta-jabatan.test.ts` → FAIL.

- [ ] **Step 2: Repository Peta Jabatan**

Di `PrismaPetaJabatanRepository.ts`:
- Query satker (±baris 95): tambahkan pada `select` `jabatanKepalaId: true` dan
  `kepala: { select: { id: true, namaLengkap: true, status: true, unitKerjaId: true, bagianId: true, jabatanId: true } },`
  lalu teruskan kedua field itu ke objek satker hasil.
- Query formasi: hapus `kepalaSatker: true` dari `jabatan.select` (±baris 119) dan dari pemetaan (±baris 187, 237).
- Tipe lokal di baris 37: hapus `kepalaSatker: boolean`.

`IPetaJabatanRepository.ts`: hapus `kepalaSatker` dari `PetaJabatanFormasiSnapshot`; tambahkan pada tipe satker snapshot:

```ts
  /** Jabatan resmi kepala satker ini (katalog). */
  jabatanKepalaId: string | null;
  /** Kepala tercatat — untuk menghitung drift dengan aturan penetapan. */
  kepala: {
    id: string;
    namaLengkap: string;
    status: StatusPegawai;
    unitKerjaId: string;
    bagianId: string | null;
    jabatanId: string | null;
  } | null;
```

- [ ] **Step 3: `PetaJabatan` dan `PohonUnitKerja`**

`PetaJabatan.ts` — di `PetaSatker`: hapus `kepalaOptions`; ubah komentar `formasiKepalaId` menjadi "Formasi kepala satker: formasi di satker ini yang jabatannya sama dengan `jabatanKepalaId` satker."; tambahkan:

```ts
  jabatanKepalaId: string | null;
  namaJabatanKepala: string | null;
  /** Alasan kepala tercatat tidak lagi layak (`nilaiKelayakanKepala`); kosong = layak/tanpa kepala. */
  alasanDriftKepala: AlasanKepalaTidakLayak[];
```

Ganti perhitungan `formasiKepalaId` (±baris 436–445):

```ts
    const formasiKepalaId =
      satker.jabatanKepalaId === null
        ? null
        : snapshot.formasi
            .filter((row) => row.satkerId === satker.id && row.jabatanId === satker.jabatanKepalaId)
            .map((row) => row.id)
            .sort()[0] ?? null;
    const namaJabatanKepala =
      snapshot.formasi.find((row) => row.jabatanId === satker.jabatanKepalaId)?.namaJabatan ?? null;
```

dan pada objek hasil: hapus `kepalaOptions: …`, `namaKepala: satker.kepala?.namaLengkap ?? null,` (menggantikan pencarian di `employees`), dan tambahkan:

```ts
      jabatanKepalaId: satker.jabatanKepalaId,
      namaJabatanKepala,
      alasanDriftKepala: satker.kepala ? nilaiKelayakanKepala(satker, satker.kepala) : [],
```

`PohonUnitKerja.ts` — ganti `ringkasKepalaSatker` (baris 251–277):

```ts
/** Kepala satker dari `PetaSatker` — drift memakai aturan kelayakan yang sama dengan penetapan. */
function ringkasKepalaSatker(satker: PetaSatker): {
  kepalaId: string | null;
  kepalaNama: string | null;
  namaSlot: string | null;
  drift: boolean;
} {
  return {
    kepalaId: satker.kepalaId,
    kepalaNama: satker.namaKepala,
    namaSlot: satker.namaJabatanKepala,
    drift: satker.alasanDriftKepala.length > 0,
  };
}
```

Kerjakan juga Task 7 Step 3 (panel Peta Jabatan hanya-baca) di sini.

- [ ] **Step 4: Cabut `kepalaSatker` dari katalog**

Run: `grep -rn "kepalaSatker\|deriveKepalaSatker\|kepala_satker" src prisma/seed.ts scripts tests --include='*.ts' --include='*.tsx' | grep -v generated`

Untuk setiap hit:
- `src/shared/utils/jabatan.ts`: hapus `deriveKepalaSatker` beserta set nama pendukungnya; `derivePimpinanUnit` tetap.
- Port/use case/Zod/store katalog: hapus field `kepalaSatker` dari tipe, input, schema, `select`, dan mapper. `BuatJabatan` tidak lagi menulis `kepalaSatker`.
- `katalog-jabatan-plan.ts` dan `scripts/backfill-katalog-jabatan.ts`: hapus `kepalaSatker` (biarkan `pimpinanUnit`).
- `prisma/seed.ts`: hapus `kepalaSatker: deriveKepalaSatker(...)` pada upsert jabatan (create dan update) dan import-nya.
- `katalog-jabatan-view.tsx`: hapus badge "Kepala satker"; badge "Pimpinan unit" menjadi tanpa syarat `!jabatan.kepalaSatker`.
- Test: hapus assertion/field `kepalaSatker` pada fixture dan harapan (`deepEqual`). Test `deriveKepalaSatker` di `tests/nama-jabatan.test.ts` dihapus. Jangan melemahkan assertion lain.

`prisma/schema.prisma` model `Jabatan`: hapus baris `kepalaSatker`.

Create `prisma/migrations/20260922093000_jabatan_cabut_kepala_satker/migration.sql`:

```sql
-- Fondasi Bagian 2: kursi dan syarat kepala kini diturunkan dari
-- unit_kerja.jabatan_kepala_id. Flag lama tidak lagi dibaca kode mana pun.
ALTER TABLE "jabatan" DROP COLUMN "kepala_satker";
```

- [ ] **Step 5: Jalankan, gerbang, commit**

Run: `pnpm prisma validate && pnpm db:generate && pnpm vitest run tests/peta-jabatan.test.ts tests/pohon-unit-kerja.test.ts tests/katalog-jabatan.test.ts tests/katalog-jabatan-plan.test.ts tests/nama-jabatan.test.ts tests/proyeksi-perencanaan.test.ts && pnpm type-check && pnpm lint && pnpm test`

Pastikan `grep -rn "kepalaSatker\|kepala_satker" src prisma/schema.prisma prisma/seed.ts scripts` tidak menyisakan hit di luar `src/generated` dan migrasi lama.

```bash
git add prisma src scripts tests
git commit -m "refactor(katalog): kursi kepala dari jabatan kepala unit; cabut jabatan.kepalaSatker"
```

---

### Task 9: Akses KEPALA pada pohon Pasal 8

Scope KEPALA tidak berubah bentuk (`resolveKepalaUnitScope` = subtree penuh). Yang diuji dan disesuaikan: scope Kepala BPS Provinsi kini seluruh Kaltara, dan Kondisi ABK memetakan scope ke satker.

**Files:**
- Modify: `src/application/composition/unit-kerja.ts` — `resolveSatkerUntukScope`
- Modify: `src/app/(dashboard)/kepala/abk/page.tsx:50-55` (berkas ini sudah punya perubahan lain — pertahankan)
- Test: `tests/authz.test.ts`, `tests/kepala-scope-pohon.test.ts` (baru)

**Interfaces:**
- Consumes: `kumpulkanSubtreeUnit`, `naikkanKeSatker`, `loadUnitSatkerGraph` (Task 1)
- Produces: `resolveSatkerUntukScope(unitIds: string[]): Promise<string[]>`

- [ ] **Step 1: Test scope pohon (gagal untuk Kondisi ABK)**

Create `tests/kepala-scope-pohon.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { kumpulkanSubtreeUnit } from "../src/shared/lib/kepala-scope";
import { naikkanKeSatker } from "../src/shared/lib/pohon-satker";

const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "bagum", parentId: "prov", jenisSatker: null },
  { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" as const },
  { id: "nnk-sub", parentId: "nnk", jenisSatker: null },
  { id: "trk", parentId: "prov", jenisSatker: "KOTA" as const },
];

describe("scope KEPALA pada pohon Peraturan BPS 5/2023 Pasal 8", () => {
  it("Kepala BPS Provinsi melihat seluruh Kaltara", () => {
    assert.deepEqual(kumpulkanSubtreeUnit(units, "prov").sort(), ["bagum", "nnk", "nnk-sub", "prov", "trk"]);
  });
  it("Kepala BPS Nunukan tidak melihat satker lain", () => {
    assert.deepEqual(kumpulkanSubtreeUnit(units, "nnk").sort(), ["nnk", "nnk-sub"]);
  });
  it("Kepala Subbagian Umum hanya bagiannya", () => {
    assert.deepEqual(kumpulkanSubtreeUnit(units, "nnk-sub"), ["nnk-sub"]);
  });
});

describe("satker untuk Kondisi ABK", () => {
  const satkerUntuk = (scope: string[]) =>
    [...new Set(scope.map((id) => naikkanKeSatker(units, id)?.id).filter((id): id is string => !!id))].sort();
  it("Kepala Subbagian Umum → satker induknya", () => {
    assert.deepEqual(satkerUntuk(["nnk-sub"]), ["nnk"]);
  });
  it("Kepala BPS Provinsi → keenam satker dalam scope", () => {
    assert.deepEqual(satkerUntuk(kumpulkanSubtreeUnit(units, "prov")), ["nnk", "prov", "trk"]);
  });
});
```

Run: `pnpm vitest run tests/kepala-scope-pohon.test.ts`
Expected: PASS untuk blok pertama (fungsi lama), dan blok kedua PASS karena memakai `naikkanKeSatker` langsung — test ini adalah spesifikasi untuk resolver di Step 2. Tambahkan juga di `tests/authz.test.ts` kasus `resolveKepalaUnitScope` dengan fake Prisma berpohon di atas: kepala `prov` → 5 unit; kepala `nnk-sub` → 1 unit; pegawai tanpa penetapan → `[]`.

- [ ] **Step 2: Resolver dan Kondisi ABK**

`composition/unit-kerja.ts`:

```ts
import { loadUnitSatkerGraph } from "@/infrastructure/database/unit-satker-graph";
import { naikkanKeSatker } from "@/shared/lib/pohon-satker";

/**
 * Satker yang relevan untuk scope unit KEPALA: satker dari setiap unit dalam
 * scope (naik ke satker pertama). Kepala Subbagian Umum → satker induknya;
 * Kepala BPS Provinsi → keenam satker. Formasi melekat pada satker.
 */
export async function resolveSatkerUntukScope(unitIds: string[]): Promise<string[]> {
  const units = await loadUnitSatkerGraph(prisma);
  return [
    ...new Set(unitIds.map((id) => naikkanKeSatker(units, id)?.id).filter((id): id is string => !!id)),
  ];
}
```

`kepala/abk/page.tsx` — ganti `satkerIds: unitKerjaIds,` pada `resolveRekapSelisihUseCase().execute(...)` menjadi `satkerIds: await resolveSatkerUntukScope(unitKerjaIds),` dan impor resolver dari `@/application/composition/unit-kerja`. Pemeriksaan scope kosong (`unitKerjaIds.length === 0`) di atasnya tetap.

- [ ] **Step 3: Persetujuan KP dan rekomendasi**

Tidak ada perubahan kode: `UbahStatusUsulan` dan rekomendasi memeriksa `allowedUnitIds.includes(pegawai.unitKerjaId)` terhadap subtree penuh, yang sudah mencakup Bagian/Subbagian dan (untuk Kepala BPS Provinsi) seluruh Kaltara. Tambahkan satu test di test `UbahStatusUsulan` yang sudah ada: aktor dengan scope `["nnk-sub"]` dapat mengubah status usulan pegawai `unitKerjaId: "nnk-sub"`, dan aktor dengan scope `["nnk","nnk-sub"]` juga dapat (G7: siapa pun di antara keduanya).

- [ ] **Step 4: Gerbang dan commit**

Run: `pnpm vitest run tests/kepala-scope-pohon.test.ts tests/authz.test.ts && pnpm type-check && pnpm lint && pnpm test`

```bash
git add src/application/composition/unit-kerja.ts "src/app/(dashboard)/kepala/abk/page.tsx" tests
git commit -m "feat(kepala): Kondisi ABK memetakan scope ke satker; uji scope pohon Pasal 8"
```

---

### Task 10: Rekomendasi Mutasi & TB dari semua kepala di jalur

**Files:**
- Create: `src/core/services/status-rekomendasi.ts`
- Modify: `prisma/schema.prisma` (model `RekomendasiKepala`)
- Create: `prisma/migrations/20260922092000_rekomendasi_kepala_per_pengusul/migration.sql`
- Modify: `src/core/repositories/IRekomendasiKepalaRepository.ts`, `src/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository.ts`, `src/infrastructure/database/repositories/PrismaRekomendasiKepalaStore.ts`
- Modify: `src/core/use-cases/rekomendasi/UpsertRekomendasiKepala.ts`, `DeleteRekomendasiKepala.ts`, `ListRekomendasiKepala.ts`
- Modify: `src/application/composition/rekomendasi.ts`
- Modify: `src/app/api/v1/rekomendasi/[id]/route.ts`
- Modify: `src/app/(dashboard)/kepala/kandidat/page.tsx`, `rekomendasi-button.tsx`; `src/app/(dashboard)/mutasi/page.tsx` (berkas sudah punya perubahan lain — pertahankan)
- Test: `tests/status-rekomendasi.test.ts` (baru), `tests/rekomendasi-kepala.test.ts`

**Interfaces:**
- Consumes: `jalurKeAkar` (Task 1)
- Produces:
  - `jalurKepalaPegawai(units: ReadonlyArray<{ id: string; parentId: string | null; kepalaId: string | null }>, pegawai: { id: string; unitKerjaId: string; bagianId: string | null }): Array<{ unitId: string; kepalaId: string }>` — jalur dimulai dari `bagianId ?? unitKerjaId`
  - `type StatusRekomendasi = { status: "BERLAKU" } | { status: "MENUNGGU"; menunggu: Array<{ unitId: string; kepalaId: string }> } | { status: "TIDAK_ADA" }`
  - `statusRekomendasi(jalur: Array<{ unitId: string; kepalaId: string }>, pemberiIds: readonly string[]): StatusRekomendasi`
  - `ListRekomendasiKepala.execute(filter)` → `Result<RekomendasiPegawai[], DomainError>` dengan `RekomendasiPegawai = { pegawaiId: string; status: StatusRekomendasi; pemberi: RekomendasiKepala[] }`
  - `IRekomendasiKepalaRepository.findOne(pegawaiId, periode, modul, pengusulId)`
  - `DeleteRekomendasiKepalaInput.pengusulId: string | null` (null = SUPER_ADMIN)

- [ ] **Step 1: Test status rekomendasi (gagal)**

Create `tests/status-rekomendasi.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { jalurKepalaPegawai, statusRekomendasi } from "../src/core/services/status-rekomendasi";

const units = [
  { id: "prov", parentId: null, kepalaId: "k-prov" },
  { id: "nnk", parentId: "prov", kepalaId: "k-nnk" },
  { id: "nnk-sub", parentId: "nnk", kepalaId: "k-sub" },
  { id: "trk", parentId: "prov", kepalaId: null },
];

describe("jalurKepalaPegawai", () => {
  it("pegawai Subbagian Umum Nunukan: tiga kepala sampai BPS Provinsi", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "p1", unitKerjaId: "nnk", bagianId: "nnk-sub" }).map((j) => j.kepalaId),
      ["k-sub", "k-nnk", "k-prov"]
    );
  });
  it("unit tanpa kepala dilewati (kekosongan tidak membekukan usul — SE BKN 1/SE/I/2021)", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "p2", unitKerjaId: "trk", bagianId: null }).map((j) => j.kepalaId),
      ["k-prov"]
    );
  });
  it("kepala tidak menilai dirinya sendiri", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "k-sub", unitKerjaId: "nnk", bagianId: "nnk-sub" }).map((j) => j.kepalaId),
      ["k-nnk", "k-prov"]
    );
  });
});

describe("statusRekomendasi", () => {
  const jalur = jalurKepalaPegawai(units, { id: "p1", unitKerjaId: "nnk", bagianId: "nnk-sub" });
  it("belum ada yang memberi → TIDAK_ADA", () => {
    assert.deepEqual(statusRekomendasi(jalur, []), { status: "TIDAK_ADA" });
  });
  it("sebagian → MENUNGGU dengan daftar kepala yang ditunggu", () => {
    const s = statusRekomendasi(jalur, ["k-sub"]);
    assert.equal(s.status, "MENUNGGU");
    if (s.status === "MENUNGGU") assert.deepEqual(s.menunggu.map((m) => m.kepalaId), ["k-nnk", "k-prov"]);
  });
  it("semua kepala di jalur → BERLAKU", () => {
    assert.deepEqual(statusRekomendasi(jalur, ["k-prov", "k-sub", "k-nnk"]), { status: "BERLAKU" });
  });
  it("pemberi di luar jalur (kepala yang sudah dicabut) tidak dihitung", () => {
    assert.equal(statusRekomendasi(jalur, ["k-lama"]).status, "TIDAK_ADA");
  });
  it("jalur kosong tanpa pemberi → TIDAK_ADA", () => {
    assert.deepEqual(statusRekomendasi([], []), { status: "TIDAK_ADA" });
  });
});
```

Run: `pnpm vitest run tests/status-rekomendasi.test.ts` → FAIL.

- [ ] **Step 2: Implementasi status**

Create `src/core/services/status-rekomendasi.ts`:

```ts
import { jalurKeAkar } from "@/shared/lib/pohon-satker";

/**
 * Rekomendasi Kandidat Mutasi & TB berlaku bila setiap kepala yang sedang
 * menjabat di jalur pegawai (unit pegawai → induk → … → BPS Provinsi) sudah
 * memberikannya. Kebijakan internal Menara (keputusan G9); jalur mengikuti
 * Peraturan BPS 5/2023 Pasal 8. Unit tanpa kepala dilewati.
 */
export type StatusRekomendasi =
  | { status: "BERLAKU" }
  | { status: "MENUNGGU"; menunggu: Array<{ unitId: string; kepalaId: string }> }
  | { status: "TIDAK_ADA" };

export function jalurKepalaPegawai(
  units: ReadonlyArray<{ id: string; parentId: string | null; kepalaId: string | null }>,
  pegawai: { id: string; unitKerjaId: string; bagianId: string | null }
): Array<{ unitId: string; kepalaId: string }> {
  const byId = new Map(units.map((u) => [u.id, u]));
  // unitKerjaId selalu satker; pegawai Bagian/Subbagian mulai dari bagiannya.
  return jalurKeAkar(units, pegawai.bagianId ?? pegawai.unitKerjaId).flatMap((unitId) => {
    const kepalaId = byId.get(unitId)?.kepalaId ?? null;
    return kepalaId !== null && kepalaId !== pegawai.id ? [{ unitId, kepalaId }] : [];
  });
}

export function statusRekomendasi(
  jalur: Array<{ unitId: string; kepalaId: string }>,
  pemberiIds: readonly string[]
): StatusRekomendasi {
  const pemberi = new Set(pemberiIds);
  const sudah = jalur.filter((j) => pemberi.has(j.kepalaId));
  if (sudah.length === 0) return { status: "TIDAK_ADA" };
  const menunggu = jalur.filter((j) => !pemberi.has(j.kepalaId));
  return menunggu.length === 0 ? { status: "BERLAKU" } : { status: "MENUNGGU", menunggu };
}
```

Run: `pnpm vitest run tests/status-rekomendasi.test.ts` → PASS.

- [ ] **Step 3: Schema dan migrasi**

Model `RekomendasiKepala`: ganti `@@unique([pegawaiId, periode, modul])` dengan `@@unique([pegawaiId, periode, modul, pengusulId])`.

Create `prisma/migrations/20260922092000_rekomendasi_kepala_per_pengusul/migration.sql`:

```sql
-- Fondasi Bagian 2 (G9): satu baris rekomendasi per kepala. Baris lama tetap
-- sah karena setiap baris sudah punya pengusul.
DROP INDEX IF EXISTS "rekomendasi_kepala_pegawai_id_periode_modul_key";

CREATE UNIQUE INDEX "rekomendasi_kepala_pegawai_id_periode_modul_pengusul_id_key"
  ON "rekomendasi_kepala"("pegawai_id", "periode", "modul", "pengusul_id");
```

Run: `pnpm prisma validate && pnpm db:generate`.

- [ ] **Step 4: Port, adapter, use case**

- `IRekomendasiKepalaRepository.findOne(pegawaiId, periode, modul, pengusulId: string)`; adapter memakai `where: { pegawaiId_periode_modul_pengusulId: { pegawaiId, periode, modul, pengusulId } }`.
- `PrismaRekomendasiKepalaStore.upsertDenganAudit`: kunci `where` upsert ikut `pengusulId`.
- `UpsertRekomendasiKepala`: `this.repo.findOne(input.pegawaiId, input.periode, input.modul, input.pengusulId)` — upsert hanya menyentuh baris milik pengusul.
- `DeleteRekomendasiKepala`: tambahkan pada input `pengusulId: string | null` (dokumentasi: "`null` = SUPER_ADMIN, boleh menghapus baris siapa pun dalam scope"), dan setelah pemeriksaan scope:

```ts
    if (input.pengusulId !== null && existing.pengusulId !== input.pengusulId) {
      return err(
        new AuthorizationError("Anda hanya dapat menarik rekomendasi yang Anda berikan sendiri.")
      );
    }
```

- Route `DELETE /api/v1/rekomendasi/[id]`: kirim `pengusulId: session.user.activeRole === AppRole.SUPER_ADMIN ? null : (session.user.pegawaiId ?? "")`. Periksa nama field role aktif pada tipe session di `src/shared/lib/authz.ts` dan pakai nama yang benar. KEPALA tanpa `pegawaiId` → string kosong tidak pernah cocok, sehingga ditolak.
- `ListRekomendasiKepala`: konstruktor menerima tambahan `loadUnitKepala: () => Promise<Array<{ id: string; parentId: string | null; kepalaId: string | null }>>` dan `loadUnitPegawai: (pegawaiIds: string[]) => Promise<Map<string, { unitKerjaId: string; bagianId: string | null }>>`. `execute(filter)` mengelompokkan baris per `pegawaiId` dan mengembalikan:

```ts
export interface RekomendasiPegawai {
  pegawaiId: string;
  status: StatusRekomendasi;
  pemberi: RekomendasiKepala[];
}
```

dengan `status = statusRekomendasi(jalurKepalaPegawai(units, { id: pegawaiId, ...penempatan }), pemberi.map((r) => r.pengusulId))` dengan `penempatan` dari `loadUnitPegawai`.
- `composition/rekomendasi.ts`: `resolveListRekomendasiKepalaUseCase` menyuntikkan dua loader itu (Prisma: `unitKerja.findMany({ where: { deletedAt: null }, select: { id, parentId, kepalaId } })` dan `pegawai.findMany({ where: { id: { in } }, select: { id, unitKerjaId, bagianId } })`).
- Route `GET /api/v1/rekomendasi`: kembalikan `data.map((r) => ({ pegawaiId: r.pegawaiId, status: r.status, pemberi: r.pemberi.map((p) => p.toJSON()) }))`.

Tulis ulang `tests/rekomendasi-kepala.test.ts` untuk: (a) upsert kedua kepala menghasilkan dua baris terpisah; (b) KEPALA tidak dapat menghapus baris pengusul lain (AuthorizationError); (c) SUPER_ADMIN (`pengusulId: null`) dapat; (d) List mengembalikan `MENUNGGU` lalu `BERLAKU` setelah kepala kedua memberi.

- [ ] **Step 5: UI**

- `kepala/kandidat/page.tsx`: ganti `direkomendasikanIds` dengan dua peta: `statusById = new Map(rekomendasi.map((r) => [r.pegawaiId, r.status]))` dan `sayaSudahMemberi = new Set(rekomendasi.filter((r) => r.pemberi.some((p) => p.pengusulId === session.user.pegawaiId)).map((r) => r.pegawaiId))`. `RekomendasiButton` menerima `sudahDirekomendasikan={sayaSudahMemberi.has(b.pegawaiId)}`. Di sampingnya tampilkan status:
  - `BERLAKU` → `<StatusBadge variant="success">Berlaku</StatusBadge>`
  - `MENUNGGU` → `<StatusBadge variant="outline">Menunggu {nama kepala yang ditunggu}</StatusBadge>`; nama diambil dari `resolveOpsiSatkerUseCase().execute(unitIds)` untuk nama unit ("Menunggu Kepala BPS Nunukan" = `Menunggu kepala ${namaUnit}`).
  Pakai varian `StatusBadge` yang tersedia di DS (periksa tipe prop `variant`).
- `rekomendasi-button.tsx`: saat menarik rekomendasi, tombol hanya menghapus baris milik pengguna (API sudah menegakkan).
- `mutasi/page.tsx`: `direkomendasikanIds = new Set(rekomendasi.filter((r) => r.status.status === "BERLAKU").map((r) => r.pegawaiId))`. Label "Direkomendasikan" tidak berubah.

- [ ] **Step 6: Jalankan, gerbang, commit**

Run: `pnpm vitest run tests/status-rekomendasi.test.ts tests/rekomendasi-kepala.test.ts && pnpm db:generate && pnpm type-check && pnpm lint && pnpm test`

```bash
git add prisma src tests
git commit -m "feat(rekomendasi): rekomendasi berlaku bila semua kepala di jalur memberikannya"
```

---

### Task 11: Dokumen keputusan

**Files:**
- Create: `docs/decisions/0014-kepala-unit-dari-jabatan-resmi.md`
- Modify: `docs/decisions/0012-kepala-satker-dari-katalog-jabatan.md` (status → digantikan)
- Modify: `docs/superpowers/specs/2026-09-18-fondasi-pegawai-jabatan-keputusan.md`
- Modify: `CLAUDE.md`

- [ ] **Step 1: ADR 0014**

Ikuti format ADR 0012/0013 yang ada. Isi: konteks (kepala bersandar pada kursi formasi; flag tidak menyebut unit; Peraturan BPS 5/2023 Pasal 5, 8, 11, 24–25); keputusan (12 unit dalam pohon Pasal 8; `pegawai.unit_kerja_id` tetap satker dan Bagian/Subbagian di `pegawai.bagian_id` (G11), dengan scope pegawai = satker ATAU bagian dalam subtree yang dipimpin; `unit_kerja.jabatan_kepala_id`; syarat penetapan = `nilaiKelayakanKepala`; drift dihitung saat dibaca; `jabatan.kepalaSatker` dicabut; scope KEPALA subtree penuh sehingga Kepala BPS Provinsi melihat seluruh Kaltara; rekomendasi berlaku bila semua kepala di jalur memberi); konsekuensi (syarat definitif menyusul Bagian 3; impor (Kode.Org, Wilayah) di Bagian 4; dua pemutus KP — tindakan terakhir berlaku, audit sebagai jejak); menggantikan ADR 0012.

- [ ] **Step 2: ADR 0012**

Ubah status menjadi `Digantikan oleh 0014 (2026-09-22)` dan tambahkan satu paragraf rujukan.

- [ ] **Step 3: Catatan keputusan induk**

Di `2026-09-18-fondasi-pegawai-jabatan-keputusan.md`:
- Ganti setiap "sub-unit" dengan "Bagian/Subbagian".
- Keputusan no. 9: tambahkan kalimat "Syarat definitif ditegakkan mulai Bagian 3 (grill 2026-09-22, G3)."
- Keputusan no. 11: tulis ulang menjadi: "Kepala Bagian/Subbagian memiliki Dashboard, Pegawai Unit, Tim Kerja, Persetujuan kenaikan pangkat, Kondisi ABK (satker induknya), dan Kandidat Mutasi & TB untuk bagiannya. Persetujuan KP: siapa pun di antara kepala berwenang, tindakan terakhir berlaku, pelaku tercatat audit. Rekomendasi Mutasi & TB berlaku bila semua kepala yang menjabat di jalur pegawai memberikannya. BPS Kabupaten/Kota berada di bawah BPS Provinsi (Peraturan BPS 5/2023 Pasal 8). Lihat spec Bagian 2, G5–G10."
- Bagian 6 (ADR terdampak): tambahkan baris ADR 0014.
- Keputusan no. 7–8: tambahkan "Unit kerja pegawai selalu satker; Bagian/Subbagian dicatat terpisah di `bagianId` (G11)."

- [ ] **Step 4: CLAUDE.md**

- Bagian "Auth, role, dan scope KEPALA": ganti kalimat `unit_kerja.kepala_id` hanya ditulis lewat `TetapkanKepalaSatker` … menjadi: "`unit_kerja.kepala_id` hanya ditulis lewat `TetapkanKepalaUnit` (aksi admin tercatat audit). Syarat: pegawai aktif, terdaftar tepat di unit itu, dan jabatan resminya sama dengan `unit_kerja.jabatan_kepala_id` (`nilaiKelayakanKepala`). Pohon unit mengikuti Peraturan BPS 5/2023: BPS Kab/Kota di bawah BPS Provinsi, sehingga scope Kepala BPS Provinsi mencakup seluruh Kaltara. `pegawai.unitKerjaId` selalu satker; Bagian/Subbagian di `pegawai.bagianId`. Scope KEPALA atas pegawai wajib lewat `pegawaiDalamScope`/`wherePegawaiDalamScope` (satker ATAU bagian dalam scope) — lihat ADR 0014."
- Bagian "Katalog jabatan": hapus paragraf `Jabatan.kepalaSatker …`; ganti dengan "`Jabatan.pimpinanUnit` menandai empat jabatan kepala. Kursi kepala satker = formasi di satker yang `jabatanId === unit_kerja.jabatan_kepala_id`."

- [ ] **Step 5: Commit**

```bash
git add docs CLAUDE.md
git commit -m "docs: ADR 0014 kepala unit dari jabatan resmi; perbarui keputusan fondasi"
```

---

## Verifikasi akhir Bagian 2

- [ ] `pnpm prisma validate` dan `pnpm db:generate` — sukses
- [ ] `pnpm type-check` — 0 error; `pnpm lint` — 0 error; `pnpm test` — seluruh test lulus
- [ ] `pnpm build` — sukses
- [ ] `grep -rn "kepalaSatker\|kepala_satker\|TetapkanKepalaSatker\|sub-unit" src prisma/schema.prisma prisma/seed.ts scripts CLAUDE.md` — tidak ada hit di luar `src/generated` dan migrasi lama
- [ ] Verifikasi migrasi offline: `prisma migrate diff --from-schema <schema sebelum Bagian 2> --to-schema prisma/schema.prisma --script` cocok dengan tiga migrasi tangan (unit kerja, rekomendasi, cabut kepala satker)

## Langkah pemilik repo (tidak dijalankan agent)

1. Pastikan `DATABASE_URL` dan buat backup.
2. Pemeriksaan baca-saja sebelum migrasi unit kerja: `SELECT kode_org, wilayah, count(*) FROM unit_kerja WHERE deleted_at IS NULL GROUP BY 1,2 HAVING count(*) > 1;` → harus kosong.
3. Terapkan migrasi berurutan, lalu `pnpm db:seed` untuk membentuk pohon Pasal 8 dan enam Bagian/Subbagian. **Menjalankan seed ini langsung memperluas scope akun Kepala BPS Provinsi ke seluruh Kaltara.**
4. Periksa `SELECT name, level, parent_id IS NOT NULL AS punya_induk, jabatan_kepala_id IS NOT NULL AS ada_jabatan FROM unit_kerja WHERE deleted_at IS NULL ORDER BY level, name;` — 12 unit, lima Kab/Kota ber-induk, semua ber-jabatan kepala.
5. Buka halaman Unit Kerja tiap satker: kepala tercatat yang tidak lagi memenuhi syarat tampil dengan peringatan; tetapkan ulang bila perlu.

## Catatan untuk bagian berikutnya

- Bagian 3: penanda definitif/penugasan pada jabatan pegawai → tambahkan `BUKAN_DEFINITIF` ke `nilaiKelayakanKepala`; status TB empat jenis (Peraturan BPS 1/2025).
- Bagian 4: pemetaan impor lewat kunci `(kode_org, wilayah)` mengisi `unitKerjaId` (satker) dan `bagianId` sekaligus, dengan invarian "bagian berinduk satker pegawai"; setelah itu test scope Task 4–5 menjadi jaring pengamannya. Cabut penulisan `unitKerjaId` pada realisasi rencana (K1). `bagianId` masuk kontrak Sync di Bagian 6.
- Visualisasi Pohon Unit Kerja (`PohonUnitKerja`) masih menampilkan satker sebagai simpul sejajar; menampilkannya bersarang mengikuti Pasal 8 adalah pekerjaan tampilan terpisah.
