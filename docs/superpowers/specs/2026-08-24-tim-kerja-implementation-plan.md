# Modul Tim Kerja — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development`
> to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking. Each task ends with a commit and a reviewer gate.

**Goal:** Tambah modul Tim Kerja (fungsi tim, tim, keanggotaan berperiode
PRIMARY/SECONDARY) sebagai sumbu kedua penempatan pegawai, tanpa menyentuh
kontrak Sync API maupun tabel `pegawai`.

**Architecture:** Clean Architecture berlapis — domain (entity + port + use
case) bebas framework; adapter Prisma memetakan record → entity; composition
root memasangkan use case; route V2 (`guard → Zod → resolve → unwrap →
response helper`); UI Server Component + client drawer. Mutasi keanggotaan
bertransaksi `prisma.$transaction` dan menulis `audit_log` di transaksi yang
sama, mengikuti preseden `TetapkanKepalaSatker`.

**Tech Stack:** Next.js 16.2.6 (App Router), React 19.2.4, TypeScript strict,
Prisma 7.8 (`@/generated/prisma/client`), NextAuth v5, Zod v4, react-hook-form,
Vitest 4, `@bpsprovkaltera/design-system` + Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-08-24-tim-kerja-design.md` (v2,
disetujui). Plan ini mengimplementasikan spec; **SQL migrasi, schema Prisma,
dan tabel kontrak use case adalah verbatim di spec §4.1, §4.2, §5.3, §8, §9**
dan tidak diduplikasi di sini — eksekutor membaca spec bersama plan.

## Global Constraints

- **Repo mandatory order:** entity/port → test use case → adapter Prisma →
  Zod → composition → route → UI. Task di bawah sudah urut ini.
- **TDD:** reproduksi gagal → implementasi minimum → refactor tanpa ubah
  perilaku. Setiap task tulis test dulu kecuali dinyatakan eksplisit.
- **Route V2:** tidak mengimpor `NextResponse`. Sukses `ok`/`created`/
  `noContent` dari `@/interface-adapters/http/api-response`; error lewat
  `withErrorMapping` dari `@/interface-adapters/http/with-error-mapping`;
  query diparse
  `schema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`; entity
  diserialisasi `toJSON()`.
- **Guard:** `requireWrite()` = `[SUPER_ADMIN, ADMIN]` untuk semua mutasi;
  `requireDashboardRead()` = `[SUPER_ADMIN, ADMIN, KEPALA]` untuk GET
  (lihat Spec Deviations #1). Scope KEPALA lewat
  `resolveUnitScopeForSession(session)` → `unitKerjaIds`.
- **Transaksi & audit:** mutasi keanggotaan, tim, dan fungsi menulis
  `recordAuditLog(tx, …)` di `prisma.$transaction` yang sama.
- **Tanggal:** kolom `@db.Date`; boundary konversi `YYYY-MM-DD` → `Date` UTC
  midnight. Pakai ulang `effectiveOnDate` + `formatAbkSnapshotDate` dari
  `src/core/use-cases/abk/workforce-snapshot.ts:51,64` — jangan bikin varian.
- **DB:** agent **tidak** menjalankan `db:migrate`/`db:push`/`db:seed`.
  Hanya `pnpm db:generate` bila schema berubah. Migrasi & verifikasi manual
  diserahkan pemilik repo. Integration test hanya ke `menara_test` di
  localhost.
- **Coverage:** target ≥80% kode baru/berubah. Gate 80% `vitest.sync.config.ts`
  tidak tersentuh (hanya berkas sync). Regresi `tests/pegawai-sync-contract.test.ts`
  wajib tetap hijau.
- **Keamanan:** error publik tanpa NIP/PII/stack/SQL. Partial unique index
  menjaga invariant aktif; overlap historis dicegah di use case.
- **Komentar:** header docblock `Modul:` / `Tanggung jawab:` wajib di setiap
  route dan composition (spec §9); komentar in-line hanya untuk keputusan
  non-obvious (mengikuti gaya `TetapkanKepalaSatker.ts`).
- **Commit:** per task, conventional, contoh repo:
  `feat(tim-kerja): tambah entity dan port keanggotaan`.

## Spec Deviations (tercatat, bukan judgment)

1. **Guard GET bukan `requireHrRead()`.** Spec §9 tabel route menulis
   `requireHrRead()` untuk GET, tapi `HR_READ_ROLES = [SUPER_ADMIN, ADMIN]`
   (`src/shared/lib/roles.ts`) — KEPALA ditolak. Ini bertentangan dengan
   spec §3.7 ("KEPALA baca saja") dan §10.1 (`requirePageRole([SUPER_ADMIN,
   ADMIN, KEPALA])`). Resolusi mengikuti pola established di
   `src/app/api/v1/dashboard/statistik-sdm/route.ts:18` dan
   `src/app/api/v1/rekomendasi/route.ts:25`: GET memakai
   `requireDashboardRead()` + `resolveUnitScopeForSession(session)`. Ini
   koreksi typo internal spec, bukan keputusan arsitektur. GET `fungsi-tim`
   juga `requireDashboardRead()` (tanpa scope — fungsi adalah referensi global
   yang dipakai `TimFilterBar` di halaman tim).
2. **WORKFLOW.md tidak ada di repo.** AGENTS.md menyuruh baca
   `../../WORKFLOW.md` sebelum memulai perubahan, tapi berkas tidak ditemukan
   di root maupun maxdepth 3. Catat untuk pemilik repo sebagai dokumen basi.
   Skill `superpowers:using-git-worktrees` dipakai untuk isolasi worktree.

## File Structure

Berkas baru / dimodifikasi (22 baru, 9 modifikasi, 1 migrasi, 1 seed fixture):

| Lapisan | Berkas baru | Pola acuan (file:line) |
|---|---|---|
| Prisma | `prisma/schema.prisma` (modifikasi), `prisma/migrations/20260824000000_add_tim_kerja/migration.sql`, `prisma/seed-data/fungsi-tim.json`, `prisma/seed.ts` (modifikasi) | `20260818000000_add_periode_perencanaan/migration.sql`; `seed.ts:38,141` |
| Domain entity | `src/core/entities/{FungsiTim,TimKerja,KeanggotaanTim}.ts` | `PeriodePerencanaan.ts:13`; `UnitKerja.ts:27` |
| Domain port | `src/core/repositories/I{FungsiTim,TimKerja,KeanggotaanTim}Repository.ts` | `IUnitKerjaRepository.ts` |
| Use case | `src/core/use-cases/tim-kerja/{List,Create,Update,Delete}FungsiTim.ts`, `{List,Get,Create,Update,Delete}TimKerja.ts`, `TambahkanAnggotaTim.ts`, `KeluarkanPegawaiDariTim.ts`, `UbahPeranAnggota.ts`, `ListRiwayatTimPegawai.ts` | `TetapkanKepalaSatker.ts:38-131` |
| Shared lib | `src/shared/lib/anomali-tim.ts`, `src/shared/lib/kepala-scope.ts` (modifikasi — ekstrak `kumpulkanSubtreeUnit`) | `kepemimpinan-unit.ts:32`; `kepala-scope.ts:3` |
| Audit | `src/core/services/audit-log.ts` (modifikasi — `AuditEntityName` +3 nilai) | `audit-log.ts:3` |
| Infra repo | `src/infrastructure/database/repositories/Prisma{FungsiTim,TimKerja,KeanggotaanTim}Repository.ts` | `PrismaUnitKerjaRepository.ts:48` |
| Composition | `src/application/composition/tim-kerja.ts` | `application/composition/unit-kerja.ts:16` |
| Validation | `src/shared/validations/tim-kerja.validation.ts` | `unit-kerja.validation.ts` |
| Route | `src/app/api/v1/fungsi-tim/route.ts`, `fungsi-tim/[id]/route.ts`, `tim-kerja/route.ts`, `tim-kerja/[id]/route.ts`, `tim-kerja/[id]/anggota/route.ts`, `tim-kerja/[id]/anggota/[keanggotaanId]/route.ts`, `pegawai/[id]/riwayat-tim/route.ts` | `api/v1/unit-kerja/route.ts` |
| UI | `src/app/(dashboard)/(kepegawaian)/tim-kerja/page.tsx`, `[id]/page.tsx`, `fungsi/page.tsx`, `fungsi-form-drawer.tsx`, `tim-filter-bar.tsx`, `tim-form-drawer.tsx`, `tim-form-shared.ts`, `anggota-drawer.tsx`, `anggota-row-actions.tsx`; modifikasi `pegawai/[id]/` (panel riwayat) | `(kepegawaian)/pegawai/page.tsx`; `pegawai/unit-kerja/page.tsx` |
| Nav (5 modifikasi) | `src/app/(dashboard)/layout.tsx`, `src/components/layout/{nav-config.tsx,section-tab-config.ts,breadcrumb-config.ts,global-search-config.ts}` | grep `unit-kerja` di berkas tsb |
| Test | `tests/{tim-kerja,tim-kerja-crud,tim-kerja-scope,tim-kerja-routes,fungsi-tim-routes,anomali-tim,tim-kerja-form-shared}.test.ts`; modifikasi `tests/section-tab-config.test.ts` | `tests/kepala-satker.test.ts:82-129`; `tests/periode-perencanaan-routes.test.ts:15-33` |

---

## Task 0: Worktree isolasi

**Files:** none (git operation).

**Interfaces:** none.

- [ ] **Step 1: Buat worktree `feat/tim-kerja` dari `main`**

  Gunakan skill `superpowers:using-git-worktrees`. Working tree `main` saat ini
  punya perubahan pihak lain (`PRODUCT.md`, `kesehatan-data/*`, `docs/audits/`,
  `docs/superpowers/feat/periode-perencanaan`) — worktree mengisolasi fitur ini.

  ```bash
  git worktree add ../menara-tim-kerja -b feat/tim-kerja main
  ```

- [ ] **Step 2: Install dependensi**

  ```bash
  pnpm install
  ```

- [ ] **Step 3: Verifikasi tree bersih**

  ```bash
  git status --short
  pnpm type-check
  ```

  Expected: clean, type-check lulus.

- [ ] **Step 4: Commit checkpoint kosong (opsional, skip bila tak ada perubahan)**

  Tidak ada commit — task 1 commit pertama.

---

## Task 1: Prisma schema + migrasi + seed fixture

**Files:**
- Modify: `prisma/schema.prisma` (3 enum baru, 3 model baru, 2 relasi balik)
- Create: `prisma/migrations/20260824000000_add_tim_kerja/migration.sql`
- Create: `prisma/seed-data/fungsi-tim.json`
- Modify: `prisma/seed.ts` (langkah upsert bernomor)

**Interfaces:** none (schema is the interface).

- [ ] **Step 1: Tambah enum + model ke `prisma/schema.prisma`**

  Salin verbatim dari **spec §4.1** (enum `PeranTim`, `JenisKeanggotaan`,
  `SumberKeanggotaan`; model `FungsiTim`, `TimKerja`, `KeanggotaanTim`).
  Tambah relasi balik `UnitKerja.timKerja TimKerja[]` dan
  `Pegawai.keanggotaanTim KeanggotaanTim[]`.

- [ ] **Step 2: Generate client**

  ```bash
  pnpm db:generate
  ```

  Expected: sukses, tipe `timKerja`/`keanggotaanTim`/`fungsiTim` + enum terbangun
  di `src/generated/prisma/`.

- [ ] **Step 3: Tulis migrasi SQL tangan**

  Buat `prisma/migrations/20260824000000_add_tim_kerja/migration.sql`. Salin
  verbatim **3 `CREATE TABLE` + 6 partial unique index + 1 CHECK constraint**
  dari **spec §4.2**. Gaya mengikuti
  `20260818000000_add_periode_perencanaan/migration.sql` (`CREATE TABLE` manual,
  `ON DELETE RESTRICT ON UPDATE CASCADE`, komentar SQL keputusan desain).

  Invariant DB yang harus ada (lihat spec §4.2 untuk SQL verbatim):
  - `keanggotaan_tim_primary_aktif_key` (1 PRIMARY aktif per pegawai)
  - `keanggotaan_tim_pegawai_tim_aktif_key` (1 keanggotaan aktif per pegawai+tim)
  - `keanggotaan_tim_ketua_aktif_key` (1 ketua aktif per tim)
  - `tim_kerja_unit_fungsi_key` (1 fungsi per unit)
  - `tim_kerja_kode_eksternal_key` (kode eksternal unik bila diisi)
  - `fungsi_tim_kode_key` (kode fungsi unik)
  - `keanggotaan_tim_periode_check` (`tgl_selesai IS NULL OR >= tgl_mulai`)

- [ ] **Step 4: Review manual SQL** — verifikasi 6 partial index + 1 CHECK,
  semua `WHERE` clause benar (`tgl_selesai IS NULL`, `deleted_at IS NULL`).

- [ ] **Step 5: Buat seed fixture `prisma/seed-data/fungsi-tim.json`**

  ```json
  [
    { "kode": "SOSIAL", "nama": "Tim Sosial", "sortOrder": 10 },
    { "kode": "PRODUKSI", "nama": "Tim Produksi", "sortOrder": 20 },
    { "kode": "NERWILIS", "nama": "Tim Neraca Wilayah dan Statistik", "sortOrder": 30 },
    { "kode": "IPDS", "nama": "Tim Integrasi Pengolahan Data dan Statistik", "sortOrder": 40 },
    { "kode": "HUMAS", "nama": "Tim Hubungan Masyarakat", "sortOrder": 50 },
    { "kode": "TATA_KELOLA", "nama": "Tim Tata Kelola", "sortOrder": 60 },
    { "kode": "UMUM", "nama": "Tim Umum", "sortOrder": 70 }
  ]
  ```

- [ ] **Step 6: Tambah langkah upsert bernomor ke `prisma/seed.ts`**

  Sisipkan setelah langkah referensi lain, sebelum langkah operasional. Pakai
  `load<T>()` (`seed.ts:38`) + `stableUuid()` (`seed.ts:141`), upsert by natural
  key `kode`:

  ```ts
  // --- Fungsi tim (referensi) ---
  type FungsiTimRow = { kode: string; nama: string; sortOrder?: number };
  const fungsiTimRows = load<FungsiTimRow[]>("fungsi-tim.json");
  for (const row of fungsiTimRows) {
    await prisma.fungsiTim.upsert({
      where: { kode: row.kode },
      create: {
        id: stableUuid("fungsi-tim", row.kode),
        kode: row.kode,
        nama: row.nama,
        sortOrder: row.sortOrder ?? 65535,
      },
      update: { nama: row.nama, sortOrder: row.sortOrder ?? 65535 },
    });
  }
  ```

- [ ] **Step 7: Jangan jalankan `db:migrate`/`db:seed`** — serahkan pemilik repo.
  Verifikasi hanya `pnpm db:generate` lulus.

- [ ] **Step 8: Commit**

  ```bash
  git add prisma/schema.prisma prisma/migrations/20260824000000_add_tim_kerja/ prisma/seed-data/fungsi-tim.json prisma/seed.ts src/generated/prisma
  git commit -m "feat(tim-kerja): schema, migrasi, dan seed fungsi tim"
  ```

---

## Task 2: Entity + repository port

**Files:**
- Create: `src/core/entities/FungsiTim.ts`, `TimKerja.ts`, `KeanggotaanTim.ts`
- Create: `src/core/repositories/IFungsiTimRepository.ts`, `ITimKerjaRepository.ts`, `IKeanggotaanTimRepository.ts`

**Interfaces:**
- Produces: `FungsiTim`, `TimKerja`, `KeanggotaanTim` entity (dengan
  `reconstitute` + `toJSON`); `FungsiTimProps`/`TimKerjaProps`/
  `KeanggotaanTimProps`; port interface persis spec §5.2.
- Consumes: enum `PeranTim`/`JenisKeanggotaan`/`SumberKeanggotaan` dari
  `@/generated/prisma/client` (type-only import, pola `UnitKerja.ts:1`);
  `effectiveOnDate` dari `@/core/use-cases/abk/workforce-snapshot`.

- [ ] **Step 1: Tulis `FungsiTim.ts` dan `TimKerja.ts`**

  Pola persis `src/core/entities/PeriodePerencanaan.ts:13`:
  `export interface XProps`, `private constructor`, `static reconstitute`,
  satu getter per field, `toJSON(): XProps`. Field sesuai spec §4.1.

- [ ] **Step 2: Tulis `KeanggotaanTim.ts` dengan computed getter**

  ```ts
  import type {
    PeranTim,
    JenisKeanggotaan,
    SumberKeanggotaan,
  } from "@/generated/prisma/client";
  import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

  export interface KeanggotaanTimProps {
    id: string;
    timKerjaId: string;
    pegawaiId: string;
    peran: PeranTim;
    jenis: JenisKeanggotaan;
    sumber: SumberKeanggotaan;
    tglMulai: Date;
    tglSelesai: Date | null;
    keterangan: string | null;
    createdAt: Date;
    updatedAt: Date;
  }

  export class KeanggotaanTim {
    private constructor(private readonly props: KeanggotaanTimProps) {}

    static reconstitute(props: KeanggotaanTimProps): KeanggotaanTim {
      return new KeanggotaanTim(props);
    }

    get id(): string { return this.props.id; }
    get timKerjaId(): string { return this.props.timKerjaId; }
    get pegawaiId(): string { return this.props.pegawaiId; }
    get peran(): PeranTim { return this.props.peran; }
    get jenis(): JenisKeanggotaan { return this.props.jenis; }
    get sumber(): SumberKeanggotaan { return this.props.sumber; }
    get tglMulai(): Date { return this.props.tglMulai; }
    get tglSelesai(): Date | null { return this.props.tglSelesai; }
    get keterangan(): string | null { return this.props.keterangan; }
    get createdAt(): Date { return this.props.createdAt; }
    get updatedAt(): Date { return this.props.updatedAt; }

    get aktif(): boolean { return this.props.tglSelesai === null; }
    get utama(): boolean { return this.props.jenis === "PRIMARY"; }

    berlakuPada(tanggal: Date): boolean {
      return effectiveOnDate(
        { tglMulai: this.props.tglMulai, tglSelesai: this.props.tglSelesai },
        tanggal,
      );
    }

    toJSON(): KeanggotaanTimProps { return { ...this.props }; }
  }
  ```

- [ ] **Step 3: Tulis 3 port interface** — verbatim dari **spec §5.2**
  (`IFungsiTimRepository`, `ITimKerjaRepository` dengan `TimKerjaFilter`,
  `IKeanggotaanTimRepository`). Tipe DTO (`CreateFungsiTimDTO` dst.) didefinisikan
  di file port masing-masing.

- [ ] **Step 4: Type-check**

  ```bash
  pnpm type-check
  ```

  Expected: lulus.

- [ ] **Step 5: Commit**

  ```bash
  git add src/core/entities/FungsiTim.ts src/core/entities/TimKerja.ts src/core/entities/KeanggotaanTim.ts src/core/repositories/IFungsiTimRepository.ts src/core/repositories/ITimKerjaRepository.ts src/core/repositories/IKeanggotaanTimRepository.ts
  git commit -m "feat(tim-kerja): entity dan port domain"
  ```

---

## Task 3: Ekstrak `kumpulkanSubtreeUnit` dari `kepala-scope.ts`

**Files:**
- Modify: `src/shared/lib/kepala-scope.ts:3-37`

**Interfaces:**
- Produces: `kumpulkanSubtreeUnit(units, rootId): string[]` (fungsi murni,
  tidak terikat sesi).
- Consumes: `UnitKerja` record ringkas `{ id, parentId }`.

- [ ] **Step 1: Refactor tanpa ubah perilaku**

  Ekstrak BFS `kepala-scope.ts:18-35` jadi fungsi modul-level murni, lalu
  `resolveKepalaUnitScope` delegasi. Refactor terarah — bukan perombakan.

  ```ts
  export function kumpulkanSubtreeUnit(
    units: Array<{ id: string; parentId: string | null }>,
    rootId: string,
  ): string[] {
    const childrenByParent = new Map<string, string[]>();
    for (const unit of units) {
      if (!unit.parentId) continue;
      childrenByParent.set(unit.parentId, [
        ...(childrenByParent.get(unit.parentId) ?? []),
        unit.id,
      ]);
    }
    const scoped = new Set<string>();
    const queue = [rootId];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (scoped.has(id)) continue;
      scoped.add(id);
      queue.push(...(childrenByParent.get(id) ?? []));
    }
    return [...scoped];
  }
  ```

  `resolveKepalaUnitScope` tetap memfilter `kepalaId === pegawaiId`, lalu untuk
  setiap root panggil `kumpulkanSubtreeUnit(units, root.id)` dan gabung.

- [ ] **Step 2: Verifikasi tidak ada perubahan perilaku**

  ```bash
  pnpm vitest run tests/authz.test.ts tests/roles.test.ts
  pnpm type-check
  ```

  Expected: hijau (regresi scope lama).

- [ ] **Step 3: Commit**

  ```bash
  git add src/shared/lib/kepala-scope.ts
  git commit -m "refactor(kepala-scope): ekstrak kumpulkanSubtreeUnit murni"
  ```

---

## Task 4: `ringkasAnomaliTim` + test

**Files:**
- Create: `src/shared/lib/anomali-tim.ts`
- Test: `tests/anomali-tim.test.ts`

**Interfaces:**
- Produces: `ringkasAnomaliTim(anggota, tim, pegawai): AnomaliTim[]` dengan
  `AnomaliTim = { kode: "LUAR_SATKER" | "PEGAWAI_TIDAK_AKTIF" | "PEGAWAI_DIHAPUS" }`.
- Consumes: `KeanggotaanTim` entity; `TimKerja` entity; `Pegawai` (field
  `unitKerjaId`, `status`, `deletedAt`); `kumpulkanSubtreeUnit`.

- [ ] **Step 1: Tulis test gagal dulu**

  `tests/anomali-tim.test.ts`, pola `node:assert/strict` + vitest. Kasus dari
  spec §12 (anomali): tiap kode + kombinasi + **pembuktian `LUAR_SATKER` tidak
  pernah muncul untuk baris `SECONDARY`**.

  ```ts
  import assert from "node:assert/strict";
  import { describe, it } from "vitest";
  import { ringkasAnomaliTim } from "../src/shared/lib/anomali-tim";
  import { KeanggotaanTim } from "../src/core/entities/KeanggotaanTim";
  // helper bikin entity ringkas — lihat tests/kepala-satker.test.ts:35 pola reconstitute

  describe("ringkasAnomaliTim", () => {
    it("LUAR_SATKER muncul hanya untuk PRIMARY lintas satker", () => {
      // anggota PRIMARY, pegawai.unitKerjaId di luar subtree tim → [LUAR_SATKER]
    });
    it("SECONDARY lintas satker tidak menghasilkan anomali", () => {
      // anggota SECONDARY, pegawai.unitKerjaId di luar subtree tim → []
    });
    it("PEGAWAI_TIDAK_AKTIF saat status !== AKTIF", () => { /* ... */ });
    it("PEGAWAI_DIHAPUS saat deletedAt !== null", () => { /* ... */ });
    it("kombinasi LUAR_SATKER + PEGAWAI_TIDAK_AKTIF", () => { /* ... */ });
  });
  ```

- [ ] **Step 2: Run, verifikasi fail** — `pnpm vitest run tests/anomali-tim.test.ts`

- [ ] **Step 3: Implementasi `anomali-tim.ts`**

  Bentuk mengikuti `src/shared/lib/kepemimpinan-unit.ts:32`. Fungsi murni;
  untuk cek `LUAR_SATKER` pada `PRIMARY`, terima `subtreeUnitIds: Set<string>`
  (hasil `kumpulkanSubtreeUnit`) sebagai argumen supaya fungsi tetap murni dan
  testable tanpa DB.

  ```ts
  import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
  import type { TimKerja } from "@/core/entities/TimKerja";
  import { StatusPegawai } from "@/generated/prisma/client";

  export type KodeAnomaliTim =
    | "LUAR_SATKER"
    | "PEGAWAI_TIDAK_AKTIF"
    | "PEGAWAI_DIHAPUS";

  export interface AnomaliTim { kode: KodeAnomaliTim; }

  export function ringkasAnomaliTim(
    anggota: KeanggotaanTim,
    tim: { unitKerjaId: string },
    pegawai: { unitKerjaId: string; status: StatusPegawai; deletedAt: Date | null },
    subtreeUnitIds: ReadonlySet<string>,
  ): AnomaliTim[] {
    const hasil: AnomaliTim[] = [];
    // SECONDARY lintas satker sah — tidak pernah LUAR_SATKER (keputusan spec §5.4).
    if (anggota.utama && !subtreeUnitIds.has(pegawai.unitKerjaId)) {
      hasil.push({ kode: "LUAR_SATKER" });
    }
    if (pegawai.status !== StatusPegawai.AKTIF) {
      hasil.push({ kode: "PEGAWAI_TIDAK_AKTIF" });
    }
    if (pegawai.deletedAt !== null) {
      hasil.push({ kode: "PEGAWAI_DIHAPUS" });
    }
    return hasil;
  }
  ```

- [ ] **Step 4: Run, verifikasi pass** — `pnpm vitest run tests/anomali-tim.test.ts`

- [ ] **Step 5: Commit**

  ```bash
  git add src/shared/lib/anomali-tim.ts tests/anomali-tim.test.ts
  git commit -m "feat(tim-kerja): deteksi anomali keanggotaan"
  ```

---

## Task 5: Use case FungsiTim + `AuditEntityName`

**Files:**
- Create: `src/core/use-cases/tim-kerja/ListFungsiTim.ts`, `CreateFungsiTim.ts`, `UpdateFungsiTim.ts`, `DeleteFungsiTim.ts`
- Modify: `src/core/services/audit-log.ts:3` (`AuditEntityName` +3 nilai)

**Interfaces:**
- Produces: 4 use case, kontrak verbatim **spec §5.3 tabel Fungsi tim**.
- Consumes: `IFungsiTimRepository`; `Result` dari `@/shared-kernel/result`;
  `ConflictError`/`NotFoundError`/`ValidationError` dari `@/core/errors/domain-error`.

- [ ] **Step 1: Perluas `AuditEntityName`**

  ```ts
  export type AuditEntityName =
    | "ak_bulanan"
    | "usulan_kp"
    | "penetapan_pak"
    | "pak_import_batch"
    | "unit_kerja"
    | "rekomendasi_kepala"
    | "fungsi_tim"
    | "tim_kerja"
    | "keanggotaan_tim";
  ```

- [ ] **Step 2: Tulis 4 use case** — pola `src/core/use-cases/periode-perencanaan/ListPeriodePerencanaan.ts`:
  `class X { constructor(private repo: IFungsiTimRepository) {} async execute(input): Promise<Result<T, DomainError>> }`.
  Kontrak per spec §5.3:
  - `ListFungsiTim`: `{ search? }` → `FungsiTim[]`
  - `CreateFungsiTim`: `{ kode, nama, deskripsi?, sortOrder? }` → `FungsiTim`;
    kode duplikat → `ConflictError`
  - `UpdateFungsiTim`: `{ id, nama?, deskripsi?, sortOrder? }`; `kode` tidak
    boleh diubah (schema Zod sudah tidak menyertakan `kode`)
  - `DeleteFungsiTim`: `{ id }`; masih dipakai tim non-deleted → `ConflictError`
    (cek `countTimAktif(fungsiTimId)` > 0)

- [ ] **Step 3: Type-check** — `pnpm type-check`

- [ ] **Step 4: Commit**

  ```bash
  git add src/core/services/audit-log.ts src/core/use-cases/tim-kerja/ListFungsiTim.ts src/core/use-cases/tim-kerja/CreateFungsiTim.ts src/core/use-cases/tim-kerja/UpdateFungsiTim.ts src/core/use-cases/tim-kerja/DeleteFungsiTim.ts
  git commit -m "feat(tim-kerja): use case CRUD fungsi tim"
  ```

---

## Task 6: Use case TimKerja CRUD

**Files:**
- Create: `src/core/use-cases/tim-kerja/ListTimKerja.ts`, `GetTimKerja.ts`, `CreateTimKerja.ts`, `UpdateTimKerja.ts`, `DeleteTimKerja.ts`
- Test: `tests/tim-kerja-crud.test.ts`

**Interfaces:**
- Produces: 5 use case, kontrak verbatim **spec §5.3 tabel Tim kerja**.
- Consumes: `ITimKerjaRepository` (+ `TimKerjaFilter`); `Result`; error domain.

- [ ] **Step 1: Tulis test `tim-kerja-crud.test.ts`** — kasus spec §12 (CRUD):
  hapus tim masih ada anggota aktif → `ConflictError`; hapus fungsi masih
  dipakai → `ConflictError`; kombinasi unit+fungsi duplikat → `ConflictError`;
  `nama` kosong diturunkan dari fungsi+unit; `countAnggotaAktif` memisahkan
  primary/secondary. Pakai fake repo in-memory, pola `tests/kepala-satker.test.ts:56`.

- [ ] **Step 2: Run, verifikasi fail**

- [ ] **Step 3: Implementasi 5 use case**

  - `CreateTimKerja`: `nama` kosong → diturunkan dari `fungsi.nama` + nama unit
    (query unit lewat repo atau prisma). Kombinasi unit+fungsi sudah ada
    (non-deleted) → `ConflictError`.
  - `UpdateTimKerja`: hanya `nama`/`deskripsi`; `unitKerjaId` & `fungsiTimId`
    tidak bisa diubah.
  - `DeleteTimKerja`: `countAnggotaAktif` > 0 (jenis apa pun) → `ConflictError`.
  - `GetTimKerja`: `{ id, pada? }` → tim + anggota berlaku pada tanggal acuan +
    daftar anomali (pakai `ringkasAnomaliTim`).
  - `ListTimKerja`: `{ ..., page }` → `{ rows, total }` dengan ringkasan ketua +
    jumlah anggota aktif (total, primary, secondary).

- [ ] **Step 4: Run, verifikasi pass** — `pnpm vitest run tests/tim-kerja-crud.test.ts`

- [ ] **Step 5: Type-check** — `pnpm type-check`

- [ ] **Step 6: Commit**

  ```bash
  git add src/core/use-cases/tim-kerja/ListTimKerja.ts src/core/use-cases/tim-kerja/GetTimKerja.ts src/core/use-cases/tim-kerja/CreateTimKerja.ts src/core/use-cases/tim-kerja/UpdateTimKerja.ts src/core/use-cases/tim-kerja/DeleteTimKerja.ts tests/tim-kerja-crud.test.ts
  git commit -m "feat(tim-kerja): use case CRUD tim kerja"
  ```

---

## Task 7: `TambahkanAnggotaTim` — inti fitur

**Files:**
- Create: `src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts`
- Test: `tests/tim-kerja.test.ts` (14 kasus spec §12)

**Interfaces:**
- Produces: `TambahkanAnggotaTim` dengan
  `execute({ timKerjaId, pegawaiId, peran, jenis, tanggalEfektif, keterangan?, actorId }): Promise<Result<KeanggotaanTim, DomainError>>`.
- Consumes: `PrismaClient` langsung (transaksi, pola `TetapkanKepalaSatker.ts:38`);
  `effectiveOnDate`; `kumpulkanSubtreeUnit`; `recordAuditLog`;
  `StatusPegawai` dari `@/generated/prisma/client`.

- [ ] **Step 1: Tulis test `tim-kerja.test.ts`** — 14 kasus dari spec §12. Pakai
  fake prisma dengan `$transaction` stub persis pola
  `tests/kepala-satker.test.ts:82-129` (written.updates + written.audits).

  ```ts
  import assert from "node:assert/strict";
  import { describe, it } from "vitest";
  import { TambahkanAnggotaTim } from "../src/core/use-cases/tim-kerja/TambahkanAnggotaTim";
  import { ConflictError, NotFoundError, ValidationError } from "../src/core/errors/domain-error";
  import { StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

  // fakePrisma: tim, pegawai, unitKerja subtree, keanggotaan aktif existing,
  // $transaction stub menangkap create + update + auditLog.create.
  // Lihat tests/kepala-satker.test.ts:82-129 untuk stub $transaction.

  describe("TambahkanAnggotaTim", () => {
    it("pindah tim utama menutup keanggotaan lama di tanggalEfektif-1 hari", async () => { /* ... */ });
    it("effectiveOnDate tidak pernah cocok dua tim PRIMARY pada hari perpindahan", async () => { /* ... */ });
    it("tanggalEfektif <= tglMulai PRIMARY aktif → ValidationError", async () => { /* ... */ });
    it("PRIMARY lintas satker → ValidationError", async () => { /* ... */ });
    it("SECONDARY lintas satker → sukses", async () => { /* ... */ });
    it("pindah tim utama tidak menutup baris SECONDARY pegawai", async () => { /* ... */ });
    it("dua SECONDARY aktif di dua tim berbeda → sukses", async () => { /* ... */ });
    it("pegawai ditambah ke tim yang sudah diikutinya → ConflictError", async () => { /* ... */ });
    it("pegawai NON_AKTIF/soft-deleted → ValidationError", async () => { /* ... */ });
    it("peran KETUA dengan jenis SECONDARY → ValidationError", async () => { /* ... */ });
    it("audit log tercatat di transaksi yang sama", async () => { /* ... */ });
  });
  ```

  Lengkapnya 14 kasus — lihat spec §12 daftar.

- [ ] **Step 2: Run, verifikasi fail**

- [ ] **Step 3: Implementasi `TambahkanAnggotaTim.ts`**

  10 langkah dalam satu `prisma.$transaction`, verbatim algoritma **spec §5.3
  `TambahkanAnggotaTim`**. Helper tanggal:

  ```ts
  /** Tambah/mundur hari di UTC midnight — konsisten dgn effectiveOnDate. */
  function tambahHari(tanggal: Date, deltaHari: number): Date {
    const t = new Date(tanggal.getTime());
    t.setUTCDate(t.getUTCDate() + deltaHari);
    return t;
  }
  ```

  Kerangka inti (lihat `TetapkanKepalaSatker.ts:69-86` pola `$transaction` +
  `recordAuditLog`):

  ```ts
  async execute(input: TambahkanAnggotaTimInput): Promise<Result<KeanggotaanTim, DomainError>> {
    const tim = await this.prisma.timKerja.findFirst({
      where: { id: input.timKerjaId, deletedAt: null },
      select: { id: true, unitKerjaId: true, fungsiTimId: true, nama: true },
    });
    if (!tim) return err(new NotFoundError(`Tim tidak ditemukan.`));

    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      select: { id: true, unitKerjaId: true, status: true, namaLengkap: true },
    });
    if (!pegawai) return err(new NotFoundError(`Pegawai tidak ditemukan.`));
    if (pegawai.status !== StatusPegawai.AKTIF) {
      return err(new ValidationError("Hanya pegawai aktif yang dapat ditambahkan ke tim."));
    }

    // Validasi satker bercabang per jenis (spec §5.3 langkah 4).
    if (input.jenis === "PRIMARY") {
      const units = await this.prisma.unitKerja.findMany({
        where: { deletedAt: null }, select: { id: true, parentId: true },
      });
      const subtree = new Set(kumpulkanSubtreeUnit(units, tim.unitKerjaId));
      subtree.add(tim.unitKerjaId);
      if (!subtree.has(pegawai.unitKerjaId)) {
        return err(new ValidationError("Keanggotaan utama lintas satker tidak diizinkan."));
      }
    }

    // Ketua harus dari PRIMARY (keputusan #6).
    if (input.peran === "KETUA" && input.jenis !== "PRIMARY") {
      return err(new ValidationError("Ketua tim harus keanggotaan utama."));
    }

    // Sudah anggota aktif tim ini → ConflictError (no-op eksplisit).
    const existing = await this.prisma.keanggotaanTim.findFirst({
      where: { timKerjaId: input.timKerjaId, pegawaiId: input.pegawaiId, tglSelesai: null },
    });
    if (existing) return err(new ConflictError("Pegawai sudah menjadi anggota tim ini."));

    let closedId: string | null = null;
    if (input.jenis === "PRIMARY") {
      const primaryAktif = await this.prisma.keanggotaanTim.findFirst({
        where: { pegawaiId: input.pegawaiId, jenis: "PRIMARY", tglSelesai: null },
      });
      if (primaryAktif) {
        if (input.tanggalEfektif <= primaryAktif.tglMulai) {
          return err(new ValidationError("Tanggal efektif harus setelah tanggal mulai keanggotaan utama aktif."));
        }
        const tglTutup = tambahHari(input.tanggalEfektif, -1);
        await this.prisma.$transaction(async (tx) => {
          await tx.keanggotaanTim.update({
            where: { id: primaryAktif.id },
            data: { tglSelesai: tglTutup },
          });
          closedId = primaryAktif.id;
        });
        // NOTE: baris SECONDARY tidak disentuh (spec §5.3 langkah 7).
      }
    }

    // Ketua ganda → ConflictError.
    if (input.peran === "KETUA") {
      const ketuaAktif = await this.prisma.keanggotaanTim.findFirst({
        where: { timKerjaId: input.timKerjaId, peran: "KETUA", tglSelesai: null },
      });
      if (ketuaAktif) return err(new ConflictError("Tim sudah memiliki ketua aktif."));
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.keanggotaanTim.create({
        data: {
          timKerjaId: input.timKerjaId,
          pegawaiId: input.pegawaiId,
          peran: input.peran,
          jenis: input.jenis,
          sumber: "MANUAL",
          tglMulai: input.tanggalEfektif,
          keterangan: input.keterangan ?? null,
        },
      });
      await recordAuditLog(tx, {
        entity: "keanggotaan_tim",
        entityId: row.id,
        action: "CREATE",
        actorId: input.actorId ?? null,
        after: { timKerjaId: input.timKerjaId, pegawaiId: input.pegawaiId, peran: input.peran, jenis: input.jenis, tglMulai: input.tanggalEfektif },
        catatan: "Anggota ditambahkan ke tim.",
      });
      if (closedId) {
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: closedId,
          action: "UPDATE",
          actorId: input.actorId ?? null,
          before: { tglSelesai: null },
          after: { tglSelesai: tambahHari(input.tanggalEfektif, -1) },
          catatan: "Keanggotaan utama ditutup karena pindah tim.",
        });
      }
      return row;
    });

    return ok(mapToEntity(created));
  }
  ```

  Catatan implementasi: validasi tanggal mundur `input.tanggalEfektif <= primaryAktif.tglMulai`
  bandingkan `Date` UTC; `effectiveOnDate` pakai string YYYY-MM-DD sehingga
  perbandingan konsisten. Utamakan 1 transaksi untuk close+create+audit bila
  memungkinkan; kerangka di atas terpisah untuk kejelasan — eksekutor boleh
  menggabung ke 1 `$transaction` asal audit tetap satu transaksi dengan mutasi.

- [ ] **Step 4: Run, verifikasi pass** — `pnpm vitest run tests/tim-kerja.test.ts`

- [ ] **Step 5: Type-check** — `pnpm type-check`

- [ ] **Step 6: Commit**

  ```bash
  git add src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts tests/tim-kerja.test.ts
  git commit -m "feat(tim-kerja): tambah anggota + pindah tim utama"
  ```

---

## Task 8: `KeluarkanPegawaiDariTim`, `UbahPeranAnggota`, `ListRiwayatTimPegawai`

**Files:**
- Create: `src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim.ts`, `UbahPeranAnggota.ts`, `ListRiwayatTimPegawai.ts`
- Test: `tests/tim-kerja.test.ts` (lanjutan)

**Interfaces:**
- Produces: 3 use case, kontrak verbatim **spec §5.3**.
- Consumes: `PrismaClient`; `recordAuditLog`; `IKeanggotaanTimRepository`.

- [ ] **Step 1: Tambah test** — kasus spec §12: `UbahPeranAnggota` hasil baris
  baru mewarisi `jenis`, baris lama tertutup; ketua kedua → `ConflictError`;
  `KeluarkanPegawaiDariTim` pada baris sudah tertutup → `ConflictError`.

- [ ] **Step 2: Run, verifikasi fail**

- [ ] **Step 3: Implementasi**

  - `KeluarkanPegawaiDariTim`: set `tglSelesai = tanggalEfektif` (bukan −1 hari
    — spec §5.3 eksplisit), tanpa baris baru. `tanggalEfektif < tglMulai` →
    `ValidationError`; baris sudah tertutup → `ConflictError`. Berlaku sama
    PRIMARY & SECONDARY. Audit `UPDATE` di transaksi.
  - `UbahPeranAnggota`: tutup baris lama di `tanggalEfektif − 1`, buka baris
    baru di tim sama dengan peran baru; `jenis` & `sumber` diwarisi. Naik ke
    `KETUA` saat ketua aktif lain ada → `ConflictError`; naik `KETUA` dari
    `SECONDARY` → `ValidationError`. Audit `UPDATE` (lama) + `CREATE` (baru).
  - `ListRiwayatTimPegawai`: `{ pegawaiId }` → `KeanggotaanTim[]` urut
    `tglMulai desc`, disertai nama tim, fungsi, jenis, peran (join di repo).

- [ ] **Step 4: Run, verifikasi pass** — `pnpm vitest run tests/tim-kerja.test.ts`

- [ ] **Step 5: Type-check**

- [ ] **Step 6: Commit**

  ```bash
  git add src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim.ts src/core/use-cases/tim-kerja/UbahPeranAnggota.ts src/core/use-cases/tim-kerja/ListRiwayatTimPegawai.ts tests/tim-kerja.test.ts
  git commit -m "feat(tim-kerja): keluarkan, ubah peran, riwayat pegawai"
  ```

---

## Task 9: Prisma repository + composition root

**Files:**
- Create: `src/infrastructure/database/repositories/PrismaFungsiTimRepository.ts`, `PrismaTimKerjaRepository.ts`, `PrismaKeanggotaanTimRepository.ts`
- Create: `src/application/composition/tim-kerja.ts`

**Interfaces:**
- Produces: 3 repo implement `I{FungsiTim,TimKerja,KeanggotaanTim}Repository`;
  composition `resolveXxxUseCase()` per use case.
- Consumes: pola `PrismaUnitKerjaRepository.ts:48` (`mapToEntity`, tipe row
  diturunkan `Awaited<ReturnType<PrismaClient["timKerja"]["findFirstOrThrow"]>>`,
  `withPrismaErrorMapping`); `prisma` dari
  `@/infrastructure/database/prisma/client`.

- [ ] **Step 1: Tulis 3 repo**

  Pola wajib (spec §6):
  - Tipe row diturunkan, bukan ditulis tangan.
  - Fungsi modul-level `mapToEntity(raw)` → `reconstitute()`.
  - Mutasi dibungkus `withPrismaErrorMapping()` dari
    `src/infrastructure/database/prisma/map-prisma-error.ts` → unique
    violation keluar sebagai `ConflictError`.
  - Query list mulai `{ deletedAt: null }`; search `OR` + `contains` +
    `mode: "insensitive"`.
  - `PrismaTimKerjaRepository.findAll` menerima `unitKerjaIds?: string[]`
    (scope KEPALA) terpisah dari `unitKerjaId?` — `unitKerjaIds.length === 0`
    berarti scope kosong sah (return `{ rows: [], total: 0 }`, **bukan**
    query tak terbatas).
  - `countAnggotaAktif` return `{ total, primary, secondary }` (group by `jenis`,
    `tglSelesai: null`, pegawai non-deleted).

- [ ] **Step 2: Tulis composition `tim-kerja.ts`**

  Pola `src/application/composition/unit-kerja.ts:16`. Use case bertransaksi
  (`TambahkanAnggotaTim`, `KeluarkanPegawaiDariTim`, `UbahPeranAnggota`) terima
  instance `prisma` + repo:

  ```ts
  /**
   * Modul: Composition: tim-kerja.ts
   * Tanggung jawab: Wiring use case + repository (composition root).
   */
  import { prisma } from "@/infrastructure/database/prisma/client";
  import { PrismaFungsiTimRepository } from "@/infrastructure/database/repositories/PrismaFungsiTimRepository";
  import { PrismaTimKerjaRepository } from "@/infrastructure/database/repositories/PrismaTimKerjaRepository";
  import { PrismaKeanggotaanTimRepository } from "@/infrastructure/database/repositories/PrismaKeanggotaanTimRepository";
  import { ListFungsiTim } from "@/core/use-cases/tim-kerja/ListFungsiTim";
  // ... import semua use case

  function buildFungsiTimRepository() { return new PrismaFungsiTimRepository(prisma); }
  function buildTimKerjaRepository() { return new PrismaTimKerjaRepository(prisma); }
  function buildKeanggotaanTimRepository() { return new PrismaKeanggotaanTimRepository(prisma); }

  export function resolveListFungsiTimUseCase() { return new ListFungsiTim(buildFungsiTimRepository()); }
  // ... resolve lainnya, termasuk:
  export function resolveTambahkanAnggotaTimUseCase() {
    return new TambahkanAnggotaTim(prisma, buildKeanggotaanTimRepository());
  }
  ```

- [ ] **Step 3: Type-check + lint** — `pnpm type-check && pnpm lint`

- [ ] **Step 4: Commit**

  ```bash
  git add src/infrastructure/database/repositories/PrismaFungsiTimRepository.ts src/infrastructure/database/repositories/PrismaTimKerjaRepository.ts src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository.ts src/application/composition/tim-kerja.ts
  git commit -m "feat(tim-kerja): adapter prisma dan composition root"
  ```

---

## Task 10: Zod validation

**Files:**
- Create: `src/shared/validations/tim-kerja.validation.ts`

**Interfaces:**
- Produces: 8 schema + infer type. Kontrak verbatim **spec §8 tabel**.

- [ ] **Step 1: Tulis schema**

  Pola `src/shared/validations/unit-kerja.validation.ts` (`.strict()`). Tanggal
  `YYYY-MM-DD` → transform `Date` UTC midnight:

  ```ts
  import { z } from "zod";

  const tanggalEfektif = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD")
    .transform((s) => new Date(`${s}T00:00:00.000Z`));

  export const createFungsiTimSchema = z.object({
    kode: z.string().regex(/^[A-Z_]{2,32}$/),
    nama: z.string().min(1).max(120),
    deskripsi: z.string().max(500).optional(),
    sortOrder: z.number().optional(),
  }).strict();

  export const updateFungsiTimSchema = z.object({
    nama: z.string().min(1).max(120).optional(),
    deskripsi: z.string().max(500).optional(),
    sortOrder: z.number().optional(),
  }).strict(); // kode tidak ada

  export const createTimKerjaSchema = z.object({
    unitKerjaId: z.string().uuid(),
    fungsiTimId: z.string().uuid(),
    nama: z.string().max(160).optional(),
    deskripsi: z.string().optional(),
  }).strict();

  export const updateTimKerjaSchema = z.object({
    nama: z.string().max(160).optional(),
    deskripsi: z.string().optional(),
  }).strict();

  export const tambahAnggotaSchema = z.object({
    pegawaiId: z.string().uuid(),
    peran: z.enum(["KETUA", "WAKIL", "ANGGOTA"]),
    jenis: z.enum(["PRIMARY", "SECONDARY"]).default("PRIMARY"),
    tanggalEfektif,
    keterangan: z.string().optional(),
  }).strict();

  export const ubahPeranSchema = z.object({
    peran: z.enum(["KETUA", "WAKIL", "ANGGOTA"]),
    tanggalEfektif,
  }).strict();

  export const keluarkanAnggotaSchema = z.object({
    tanggalEfektif,
    keterangan: z.string().optional(),
  }).strict();

  export const listTimKerjaQuerySchema = z.object({
    unitKerjaId: z.string().uuid().optional(),
    fungsiTimId: z.string().uuid().optional(),
    q: z.string().optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
  }).strict();
  ```

- [ ] **Step 2: Type-check** — `pnpm type-check`

- [ ] **Step 3: Commit**

  ```bash
  git add src/shared/validations/tim-kerja.validation.ts
  git commit -m "feat(tim-kerja): schema zod"
  ```

---

## Task 11: Route fungsi-tim + test

**Files:**
- Create: `src/app/api/v1/fungsi-tim/route.ts`, `src/app/api/v1/fungsi-tim/[id]/route.ts`
- Test: `tests/fungsi-tim-routes.test.ts`

**Interfaces:**
- Produces: `GET`, `POST` di `fungsi-tim/route.ts`; `PATCH`, `DELETE` di
  `fungsi-tim/[id]/route.ts`.
- Consumes: `requireDashboardRead` (GET) / `requireWrite` (mutasi) — lihat
  Spec Deviations #1; schema Task 10; composition Task 9.

- [ ] **Step 1: Tulis route `fungsi-tim/route.ts`**

  Pola `src/app/api/v1/unit-kerja/route.ts`. GET pakai
  `requireDashboardRead()` (KEPALA baca untuk filter UI), POST pakai
  `requireWrite()`. Header docblock `Modul:`/`Tanggung jawab:`.

- [ ] **Step 2: Tulis route `fungsi-tim/[id]/route.ts`** — PATCH + DELETE.

- [ ] **Step 3: Tulis test `fungsi-tim-routes.test.ts`**

  Pola `vi.hoisted` + `vi.mock` persis `tests/periode-perencanaan-routes.test.ts:15-33`.
  Kasus spec §12: status + envelope tiap endpoint; body tak dikenal ditolak
  400 (`.strict()`); `PEGAWAI` & `KEPALA` ditolak endpoint tulis (403);
  `KEPALA` lulus GET (200, scoped bila perlu — fungsi global, tanpa scope).

- [ ] **Step 4: Run** — `pnpm vitest run tests/fungsi-tim-routes.test.ts`

- [ ] **Step 5: Lint** — `pnpm lint`

- [ ] **Step 6: Commit**

  ```bash
  git add "src/app/api/v1/fungsi-tim/route.ts" "src/app/api/v1/fungsi-tim/[id]/route.ts" tests/fungsi-tim-routes.test.ts
  git commit -m "feat(tim-kerja): route fungsi tim"
  ```

---

## Task 12: Route tim-kerja + anggota + riwayat + scope test

**Files:**
- Create: `src/app/api/v1/tim-kerja/route.ts`, `tim-kerja/[id]/route.ts`, `tim-kerja/[id]/anggota/route.ts`, `tim-kerja/[id]/anggota/[keanggotaanId]/route.ts`, `pegawai/[id]/riwayat-tim/route.ts`
- Test: `tests/tim-kerja-routes.test.ts`, `tests/tim-kerja-scope.test.ts`

**Interfaces:**
- Produces: endpoint spec §9 tabel (dengan koreksi guard Deviations #1).
- Consumes: composition Task 9; schema Task 10; `resolveUnitScopeForSession`.

- [ ] **Step 1: Tulis route `tim-kerja/route.ts`** — GET (scoped) + POST.

  ```ts
  export async function GET(req: NextRequest) {
    return withErrorMapping(async () => {
      const session = await requireDashboardRead();
      const { searchParams } = req.nextUrl;
      const parsed = listTimKerjaQuerySchema.safeParse(Object.fromEntries(searchParams));
      if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);

      const unitKerjaIds = await resolveUnitScopeForSession(session);
      // null = tidak dibatasi (SUPER_ADMIN/ADMIN); [] = scope kosong sah.
      const useCase = resolveListTimKerjaUseCase();
      const { rows, total } = unwrap(await useCase.execute({
        ...parsed.data,
        unitKerjaIds,
      }));
      return ok(rows.map((t) => t.toJSON()), { total });
    });
  }
  ```

  `[]` → repo return `{ rows: [], total: 0 }` (bukan query tak terbatas).

- [ ] **Step 2: Tulis route `tim-kerja/[id]/route.ts`** — GET + PATCH + DELETE.
  GET object-level scope: `tim.unitKerjaId` tidak dalam scope KEPALA →
  `NotFoundError` (bukan 403, supaya keberadaan tim tidak bocor, spec §9.2).

- [ ] **Step 3: Tulis route anggota**

  `tim-kerja/[id]/anggota/route.ts` — POST `tambahAnggotaSchema` →
  `resolveTambahkanAnggotaTimUseCase`. Ini aksi pindah tim bila `jenis: PRIMARY`
  (spec §9 catatan).

  `tim-kerja/[id]/anggota/[keanggotaanId]/route.ts` — PATCH `ubahPeranSchema` +
  DELETE `keluarkanAnggotaSchema` (DELETE dengan body; `req.json()`).

- [ ] **Step 4: Tulis route `pegawai/[id]/riwayat-tim/route.ts`** — GET scoped.

- [ ] **Step 5: Tulis test `tim-kerja-routes.test.ts`**

  Pola `vi.hoisted` (Task 11). Kasus spec §12: status + envelope; `jenis` tak
  dikenal ditolak 400; `PEGAWAI`/`KEPALA` ditolak endpoint tulis (403).

- [ ] **Step 6: Tulis test `tim-kerja-scope.test.ts`**

  Kasus spec §12 (scope):
  - KEPALA hanya lihat tim di subtree unitnya
  - tim provinsi yang menarik pegawai KEPALA sebagai SECONDARY **tidak** muncul
    di daftar KEPALA (scope dihitung dari `tim.unitKerjaId`, bukan unit anggota)
  - scope `[]` tidak pernah jadi query tak terbatas
  - `GET /tim-kerja/[id]` di luar scope → 404, bukan 403

- [ ] **Step 7: Run** — `pnpm vitest run tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts`

- [ ] **Step 8: Lint** — `pnpm lint`

- [ ] **Step 9: Commit**

  ```bash
  git add "src/app/api/v1/tim-kerja/" "src/app/api/v1/pegawai/[id]/riwayat-tim/" tests/tim-kerja-routes.test.ts tests/tim-kerja-scope.test.ts
  git commit -m "feat(tim-kerja): route tim, anggota, riwayat + scope"
  ```

---

## Task 13: UI daftar tim + filter + form drawer

**Files:**
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/page.tsx`, `tim-filter-bar.tsx`, `tim-form-drawer.tsx`, `tim-form-shared.ts`
- Test: `tests/tim-kerja-form-shared.test.ts`

**Interfaces:**
- Produces: halaman daftar Server Component; client filter/drawer; pure
  `buildPayload`.
- Consumes: pola `(kepegawaian)/pegawai/page.tsx`; `SatkerFilterChips`
  (`src/components/ui/satker-filter-chips.tsx:38`); `DataTableCard`
  (`src/components/ui/data-table-card.tsx:9`); `TablePagination`;
  `useFilterNavigation` (`src/shared/hooks/use-filter-navigation.ts:13`);
  `useApiSubmit` (`src/components/forms/useApiSubmit.ts:22`); `FormDrawer`
  (`src/components/ui/form-drawer.tsx:23`); `scope-empty-state`
  (`src/app/(dashboard)/kepala/scope-empty-state.tsx`).

- [ ] **Step 1: Tulis `tim-form-shared.ts` (pure)** — `EMPTY` defaults +
  `buildPayload(values, isEdit, options)`.

- [ ] **Step 2: Tulis test `tim-kerja-form-shared.test.ts`** — `buildPayload`
  happy + edge.

- [ ] **Step 3: Run** — `pnpm vitest run tests/tim-kerja-form-shared.test.ts`

- [ ] **Step 4: Tulis `tim-filter-bar.tsx`** — `"use client"`,
  `useFilterNavigation("/tim-kerja")`; hanya input search punya state lokal.

- [ ] **Step 5: Tulis `tim-form-drawer.tsx`** — `FormDrawer` + react-hook-form +
  `useApiSubmit` ke `/api/v1/tim-kerja` + `router.refresh()` + `StatusBanner` +
  `SubmitButton`.

- [ ] **Step 6: Tulis `page.tsx`**

  Struktur verbatim spec §10.1:
  ```
  <PageHeader title="Tim Kerja" ... action={canWrite && <TimCreateButton/>} />
  <SatkerFilterChips ... />
  <TimFilterBar />
  <DataTableCard footer={<TablePagination hideWhenSinglePage hrefForPage={pageHref} />}>
    <Table className="table-polished"> … <TableEmpty icon={SearchX}/> saat kosong </Table>
  </DataTableCard>
  ```
  `requirePageRole([SUPER_ADMIN, ADMIN, KEPALA])`; `canWrite = canWrite(role)`;
  scope `[]` → render `scope-empty-state`; `PAGE_SIZE = 20`; `pageHref(target)`
  rakit ulang `URLSearchParams` dari filter aktif. Kolom: Nama tim · Fungsi ·
  Satker · Ketua · Jumlah anggota (total aktif, angka SECONDARY kecil bila >0) ·
  aksi `RowDetailLink`.

- [ ] **Step 7: Type-check + lint** — `pnpm type-check && pnpm lint`

- [ ] **Step 8: Commit**

  ```bash
  git add "src/app/(dashboard)/(kepegawaian)/tim-kerja/page.tsx" "src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-filter-bar.tsx" "src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-drawer.tsx" "src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-shared.ts" tests/tim-kerja-form-shared.test.ts
  git commit -m "feat(tim-kerja): ui daftar tim"
  ```

---

## Task 14: UI detail tim + aksi anggota

**Files:**
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx`, `anggota-drawer.tsx`, `anggota-row-actions.tsx`

**Interfaces:**
- Produces: halaman detail; drawer tambah anggota; row actions.
- Consumes: spec §10.2 struktur.

- [ ] **Step 1: Tulis `[id]/page.tsx`**

  Header: nama tim, badge fungsi, unit kerja, ketua aktif. Tabel anggota aktif
  kolom: Nama · NIP · Jabatan · Peran · **Jenis** (badge `Utama`/`Tambahan`,
  teks bukan warna saja) · TMT · aksi. Anggota beranomali badge
  (`Luar satker`/`Tidak aktif`) + tooltip, tidak disembunyikan. Anggota
  SECONDARY dari satker lain tampilkan nama satker asal di kolom Jabatan. Tab
  riwayat: seluruh keanggotaan termasuk tertutup, urut `tglMulai` desc,
  rentang + peran + jenis. Aksi hanya `canWrite`.

- [ ] **Step 2: Tulis `anggota-drawer.tsx`**

  Pilih jenis keanggotaan lebih dulu; `PRIMARY` batasi daftar pegawai ke
  subtree satker tim, `SECONDARY` buka seluruh Kaltara. Peringatan "pegawai
  sudah punya tim utama, keanggotaan itu akan ditutup" hanya `PRIMARY`, beserta
  nama tim asal. Pilihan `KETUA` dinonaktifkan saat `SECONDARY` + penjelasan
  teks. `useApiSubmit` ke `POST /api/v1/tim-kerja/[id]/anggota`.

- [ ] **Step 3: Tulis `anggota-row-actions.tsx`** — ubah peran, keluarkan.

- [ ] **Step 4: Type-check + lint** — `pnpm type-check && pnpm lint`

- [ ] **Step 5: Commit**

  ```bash
  git add "src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx" "src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-drawer.tsx" "src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-row-actions.tsx"
  git commit -m "feat(tim-kerja): ui detail tim + aksi anggota"
  ```

---

## Task 15: Panel riwayat tim di detail pegawai

**Files:**
- Modify: `src/app/(dashboard)/(kepegawaian)/pegawai/[id]/` (tambah panel)

**Interfaces:** read-only panel.

- [ ] **Step 1: Tambah panel "Riwayat Tim"** — spec §10.4: tim utama saat ini
  di atas, penugasan tambahan aktif di bawah, riwayat tertutup paling bawah.
  Tanpa aksi tulis (perpindahan dari halaman tim tujuan).

- [ ] **Step 2: Type-check + lint**

- [ ] **Step 3: Commit**

  ```bash
  git add "src/app/(dashboard)/(kepegawaian)/pegawai/[id]/"
  git commit -m "feat(tim-kerja): panel riwayat tim di detail pegawai"
  ```

---

## Task 16: UI master fungsi tim

**Files:**
- Create: `src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/page.tsx`, `fungsi-form-drawer.tsx`

- [ ] **Step 1: Tulis `fungsi/page.tsx`** — CRUD master fungsi, pola daftar
  sederhana. `requirePageRole([SUPER_ADMIN, ADMIN])` (hanya admin; KEPALA tidak
  kelola master fungsi).

- [ ] **Step 2: Tulis `fungsi-form-drawer.tsx`** — `FormDrawer` +
  `useApiSubmit` ke `/api/v1/fungsi-tim`.

- [ ] **Step 3: Type-check + lint**

- [ ] **Step 4: Commit**

  ```bash
  git add "src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/"
  git commit -m "feat(tim-kerja): ui master fungsi tim"
  ```

---

## Task 17: Registrasi navigasi (5 berkas) + test

**Files:**
- Modify: `src/app/(dashboard)/layout.tsx` (`NAV_DEFS`)
- Modify: `src/components/layout/nav-config.tsx`, `section-tab-config.ts`, `breadcrumb-config.ts`, `global-search-config.ts`
- Test: `tests/section-tab-config.test.ts` (perbarui), `tests/breadcrumb-config.test.ts`, `tests/global-search.test.ts` (perbarui bila perlu)

**Interfaces:**
- Produces: entri nav `/tim-kerja`; tab grup `kepegawaian` roles `[SUPER_ADMIN,
  ADMIN, KEPALA]`; breadcrumb label `Tim Kerja`; global search kind `tim-kerja`.

- [ ] **Step 1: Tambah `NAV_DEFS`** di `src/app/(dashboard)/layout.tsx`
  (entri `/tim-kerja`, grup kepegawaian, roles `[SUPER_ADMIN, ADMIN, KEPALA]`).

- [ ] **Step 2: Tambah ikon/grup di `nav-config.tsx`** (lucide icon, mis.
  `Users`/`Team`).

- [ ] **Step 3: Tambah tab `section-tab-config.ts`**

  Grup `kepegawaian` (sudah ada, `src/components/layout/section-tab-config.ts:33`)
  tambah:
  ```ts
  { href: "/tim-kerja", label: "Tim Kerja", roles: ["SUPER_ADMIN", "ADMIN", "KEPALA"] },
  ```
  Catatan: roles **bukan** `HR_ROLES` (yang = `[SUPER_ADMIN, ADMIN]`) — KEPALA
  harus lolos (spec §10.1).

- [ ] **Step 4: Tambah breadcrumb `breadcrumb-config.ts`** —
  `"tim-kerja": "Tim Kerja"`.

- [ ] **Step 5: Tambah global search `global-search-config.ts`**

  `EntityKind` union + `tim-kerja` kind dengan endpoint `/api/v1/tim-kerja`
  dan href `/tim-kerja#tim-${id}`.

- [ ] **Step 6: Perbarui test nav** — `tests/section-tab-config.test.ts`
  minimal: `/tim-kerja` aktif untuk KEPALA; tambah kind di
  `tests/global-search.test.ts` bila ada enumerasi.

- [ ] **Step 7: Run + lint**

  ```bash
  pnpm vitest run tests/section-tab-config.test.ts tests/breadcrumb-config.test.ts tests/global-search.test.ts
  pnpm lint
  ```

- [ ] **Step 8: Commit**

  ```bash
  git add "src/app/(dashboard)/layout.tsx" src/components/layout/nav-config.tsx src/components/layout/section-tab-config.ts src/components/layout/breadcrumb-config.ts src/components/layout/global-search-config.ts tests/section-tab-config.test.ts tests/breadcrumb-config.test.ts tests/global-search.test.ts
  git commit -m "feat(tim-kerja): registrasi navigasi"
  ```

---

## Task 18: Verifikasi akhir + dokumentasi

**Files:**
- Modify: `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md` (new ADR)
- Modify: `docs/glossary.md`, `docs/data-model.md`, `docs/api.md`, `docs/README.md`

- [ ] **Step 1: Test terarah**

  ```bash
  pnpm vitest run tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts tests/tim-kerja-scope.test.ts tests/tim-kerja-routes.test.ts tests/fungsi-tim-routes.test.ts tests/anomali-tim.test.ts tests/tim-kerja-form-shared.test.ts
  ```

- [ ] **Step 2: Test menyeluruh**

  ```bash
  pnpm test
  pnpm type-check
  pnpm lint
  ```

- [ ] **Step 3: Regresi sync**

  ```bash
  pnpm vitest run tests/pegawai-sync-contract.test.ts
  ```

  Expected: hijau — kontrak sync tidak bergeser.

- [ ] **Step 4: Dokumentasi** (spec §15)

  - ADR `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md` — kenapa tim
    tabel terpisah, kenapa partial unique index, kenapa anomali dilaporkan,
    kenapa PRIMARY/SECONDARY split, kenapa integrasi Kinara ditunda.
  - `docs/glossary.md` — entri fungsi tim, tim kerja, keanggotaan utama,
    keanggotaan tambahan.
  - `docs/data-model.md` + `docs/api.md` — tabel + endpoint baru.
  - `docs/README.md` — indeks.

- [ ] **Step 5: Catat deviasi** di ADR: guard GET memakai
  `requireDashboardRead` (bukan `requireHrRead` per spec §9 — lihat Spec
  Deviations #1 di plan ini).

- [ ] **Step 6: Manual di `pnpm dev`** (9 skenario spec §14.4) — diserahkan
  pemilik repo; agent tidak menjalankan migrasi/seed.

- [ ] **Step 7: Commit**

  ```bash
  git add docs/
  git commit -m "docs(tim-kerja): ADR, glossary, data-model, api, readme"
  ```

---

## Verifikasi akhir (matriks spec §14)

| Perubahan | Verifikasi |
|---|---|
| Entity/port/helper pure | `pnpm vitest run tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts tests/anomali-tim.test.ts`; `pnpm type-check` |
| Route, validation, authz | `pnpm vitest run tests/tim-kerja-routes.test.ts tests/fungsi-tim-routes.test.ts tests/tim-kerja-scope.test.ts`; `pnpm type-check`; `pnpm lint` |
| Prisma repository/schema/migrasi | `pnpm db:generate`; review SQL migrasi; integration hanya ke `menara_test` (pemilik repo) |
| Role/scope KEPALA | `tests/tim-kerja-scope.test.ts` + empty-scope behavior |
| UI/chart/form | `tests/tim-kerja-form-shared.test.ts`; lint + type-check; manual §14.4 |
| Lintas fitur | `pnpm test`; `pnpm type-check`; `pnpm lint`; regresi `pegawai-sync-contract` |

## Definition of Done

- Requirement spec terpenuhi tanpa perubahan di luar lingkup.
- Boundary input, authorization (aktor + object-level scope), typed error,
  transaksi, PII ditangani sesuai risiko.
- Test baru/berubah mencakup happy path, invalid, edge case (spec §12).
- Target ≥80% kode baru; gate sync 80% tetap hijau.
- Test terarah lulus; type-check/lint/full test dijalankan sesuai matriks.
- Diff bebas whitespace error, secret, PII, generated noise, perubahan pihak lain.
- Dokumentasi/ADR diperbarui (spec §15).
- Tidak ada commit/push/merge/destruktif/mutasi DB oleh agent — kecuali
  commit per task di worktree fitur.
- Laporan akhir sebut berkas berubah + bukti verifikasi aktual.

## Execution Handoff

Plan disimpan di `docs/superpowers/specs/2026-08-24-tim-kerja-implementation-plan.md`.
Eksekusi: **subagent per task** (`superpowers:subagent-driven-development`).

Flow:
1. Task 0 (worktree) jalankan dulu via `superpowers:using-git-worktrees`.
2. Setiap task berikutnya dispatch subagent fresh — prompt berisi: path plan
   ini + nomor task + spec path. Subagent baca plan + spec, eksekusi TDD,
   commit, return receipt.
3. Review antar task: 2-stage review (code + spec compliance).
4. Task 18: verifikasi akhir sebelum merge.

Catatan eksekusi:
- Subagent tidak boleh menjalankan `db:migrate`/`db:push`/`db:seed`.
- `pnpm db:generate` wajib setelah Task 1 (schema berubah).
- Bila spec §4.1/§4.2/§5.3/§8/§9 verbatim dipakai, salin persis — jangan
  parafrase.
- Guard GET: `requireDashboardRead` + scope (Deviation #1).
