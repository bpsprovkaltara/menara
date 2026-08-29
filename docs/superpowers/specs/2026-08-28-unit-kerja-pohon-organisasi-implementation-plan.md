# Bagan Pohon Unit Kerja — Rebase ke `main` & Implementation Plan

- **Tanggal:** 2026-08-28
- **Status:** Disetujui, siap dieksekusi
- **Branch/base:** commit sumber `c3bbfcf` di branch `feat/unit-kerja-pohon-organisasi`; base target `main` (`12e917d`)
- **Lingkup:** Halaman `/unit-kerja` baca-saja. Penetapan kepala satker TIDAK dikembalikan ke halaman ini.

Dokumen ini ditulis untuk dieksekusi tanpa konteks percakapan apa pun. Setiap
klaim faktual di bawah sudah diverifikasi langsung terhadap kode di repositori,
lengkap dengan rujukan berkas dan perintah verifikasinya.

---

## 1. Latar dan tujuan

Branch `feat/unit-kerja-pohon-organisasi` menyimpan **satu** commit yang belum
masuk `main`:

```
c3bbfcf feat(unit-kerja): ganti tabel datar jadi bagan pohon organisasi   (2026-08-24 12:11 +0800)
```

Verifikasi:

```bash
git rev-list --left-right --count main...feat/unit-kerja-pohon-organisasi   # → 33   1
git merge-base main feat/unit-kerja-pohon-organisasi                        # → 362a21c
git diff --stat main...feat/unit-kerja-pohon-organisasi
```

Isi commit (7 berkas, +2200/−91):

| Berkas | Peran |
|---|---|
| `src/core/use-cases/unit-kerja/PohonUnitKerja.ts` | baru, 286 baris — transformasi `PetaJabatanResult` → pohon |
| `src/app/(dashboard)/unit-kerja/pohon-unit-kerja-view.tsx` | baru, 527 baris — Client Component bagan + panel detail |
| `tests/pohon-unit-kerja.test.ts` | baru, 426 baris — 12 test unit |
| `src/app/(dashboard)/unit-kerja/page.tsx` | Server Component, tabel datar → bagan |
| `src/application/composition/unit-kerja.ts` | +`resolvePohonUnitKerjaUseCase` |
| `src/components/charts/echart.tsx` | +`TreeChart`, +`onNodeClick` |
| `docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md` | design doc |

**Tujuan pekerjaan ini:** memindahkan commit tersebut ke atas `main` sambil
menyesuaikannya pada tiga pergeseran yang terjadi di `main` sesudahnya — bukan
menghidupkan kembali desain lama.

### Tiga pergeseran di `main` yang memengaruhi commit ini

1. **`6672fd6`** memindahkan modul kepegawaian ke route group
   `(kepegawaian)`. Halaman kini di
   `src/app/(dashboard)/(kepegawaian)/unit-kerja/page.tsx`; direktori
   `src/app/(dashboard)/unit-kerja/` **sudah tidak ada**.

2. **`359791b`** memindahkan penetapan kepala satker **keluar** dari halaman
   unit kerja ke Peta Jabatan:
   - menambah `src/app/(dashboard)/perencanaan/peta-jabatan/kepala-satker-panel.tsx`
   - **menghapus** `src/app/(dashboard)/unit-kerja/kepala-edit-drawer.tsx`
   - menambah use case `TandaiSlotKepala` + `TetapkanKepalaSatker`, route
     `PATCH /api/v1/unit-kerja/[id]/kepala` dan `.../slot-kepala`
   - menambah helper `src/shared/lib/kepemimpinan-unit.ts`
     (`ringkasKepemimpinanUnit` → `namaKepala`, `namaSlot`, `pengisiSlot`, `drift`)
   - menambah halaman detail `(kepegawaian)/unit-kerja/[id]/page.tsx`
   - memperluas tipe `PetaSatker` dan `PetaFormasi`
   Keputusan itu terekam di `docs/decisions/2026-08-23-penetapan-kepala-satker.md`
   dan dinyatakan ulang di komentar modul `page.tsx` `main`:
   *"Penetapan kepala satker TIDAK ada di sini — kolomnya hanya menampilkan
   keadaan. Penetapan dilakukan dari Peta Jabatan."*

3. **`ff5592c`** menambah `PieChart` ke `src/components/charts/echart.tsx`
   pada baris yang sama dengan tempat `c3bbfcf` menambah `TreeChart`
   (`echart.tsx:6`, `:14`, `:19-22`, `:29-30`).

### Asumsi yang ternyata salah — jangan diulang

- **Salah:** "branch tinggal di-rebase, konfliknya cuma path."
  **Benar:** ada konflik desain. Commit `c3bbfcf` memindahkan
  `KepalaEditDrawer` ke panel detail bagan (lihat pesan commit-nya), sedangkan
  `main` sudah menghapus drawer itu dan memindahkan penetapan ke Peta Jabatan.
  Yang menang adalah `main`.
- **Salah:** "33 commit branch perlu direplay."
  **Benar:** 32 dari 33 commit sudah ada di `main`; merge-base `362a21c` ada di
  kedua sisi. Rebase hanya memutar ulang `c3bbfcf`.
- **Salah:** "spec-nya belum ada."
  **Benar:** `docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md`
  sudah ada di working tree `main` sebagai berkas untracked dan **identik byte**
  dengan versi di branch. Verifikasi:
  ```bash
  diff <(git show feat/unit-kerja-pohon-organisasi:docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md) \
       docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md
  ```

---

## 2. Baseline sebelum perubahan

Dijalankan pada `main` `12e917d` (2026-08-28), working tree dalam keadaan
sekarang:

```
pnpm vitest run tests/peta-jabatan.test.ts tests/kepala-satker.test.ts tests/global-search.test.ts
  → PASS (36) FAIL (0)

pnpm type-check
  → bersih (tsc --noEmit tanpa keluaran error)
```

Peringatan `.npmrc`: `Failed to replace env in config: ${GITHUB_TOKEN}` sudah
ada sebelum perubahan dan bukan regresi.

**Working tree `main` sedang kotor** oleh pekerjaan lain: `DESIGN.md`,
`PRODUCT.md`, `AGENTS.md`, `.env.test.example`, `src/app/globals.css`,
`(kepegawaian)/pegawai/kesehatan-data/*`, `(kepegawaian)/tim-kerja/tim-filter-bar.tsx`,
`dashboard/dashboard-{client,hero,presenters}.*`, `tests/dashboard-redesign.test.ts`,
plus `plans/` dan `docs/audits/` untracked. **Tidak satu pun beririsan dengan
berkas rencana ini.** Jangan ikut membawanya.

---

## 3. Prasyarat eksekusi

Kerjakan di worktree terpisah supaya tree kotor `main` tidak tercampur:

```bash
git worktree add ../menara-pohon feat/unit-kerja-pohon-organisasi
cd ../menara-pohon
git rebase main            # hanya c3bbfcf yang direplay
```

Konflik yang pasti muncul saat rebase: `src/components/charts/echart.tsx`
(lihat §4.5) dan `src/application/composition/unit-kerja.ts` (§4.4). Berkas
`src/app/(dashboard)/unit-kerja/page.tsx` akan muncul sebagai
*modify/delete* karena direktorinya sudah pindah (§4.1).

Alternatif setara: `git switch -c feat/unit-kerja-pohon-v2 main && git cherry-pick c3bbfcf`.

---

## 4. Perubahan per berkas

### 4.1 Pindah lokasi halaman

`src/app/(dashboard)/unit-kerja/` → `src/app/(dashboard)/(kepegawaian)/unit-kerja/`

- `page.tsx` — versi `c3bbfcf` **menggantikan** versi `main` (tabel datar).
  Isi versi branch dapat diambil utuh:
  ```bash
  git show c3bbfcf:"src/app/(dashboard)/unit-kerja/page.tsx"
  ```
  Halaman ini Server Component, `requirePageRole([SUPER_ADMIN, ADMIN])`,
  memanggil `resolvePohonUnitKerjaUseCase().execute({ tahun })` lewat `unwrap`,
  membaca `searchParams.tahun` (validasi `2000..2200`), merender empat
  `StatCard` (`src/components/ui/stat-card.tsx`) lalu `PohonUnitKerjaView`,
  dengan `EmptyState` bila `hasil.pohon.length === 0`.
- `pohon-unit-kerja-view.tsx` — berkas baru, ikut ke lokasi yang sama.

`(kepegawaian)/unit-kerja/[id]/page.tsx` milik `main` **tidak disentuh**.

**Tambahan wajib (tidak ada di `c3bbfcf`, karena halaman detail belum ada saat
itu):** panel detail node `SATKER` harus menautkan ke `/unit-kerja/<unitKerjaId>`.
Versi `main` menyediakan pintu masuk itu lewat `RowDetailLink`
(`src/components/ui/row-detail-link.tsx`); mengganti tabel dengan bagan tanpa
tautan ini akan memutus akses ke halaman profil unit.

### 4.2 `pohon-unit-kerja-view.tsx` — kepala satker jadi read-only

Ambil berkas dari `git show c3bbfcf:"src/app/(dashboard)/unit-kerja/pohon-unit-kerja-view.tsx"`,
lalu ubah:

1. **Hapus** baris `import { KepalaEditDrawer } from "./kepala-edit-drawer";`
   (baris 25 versi branch). Berkas itu dihapus `359791b`.
2. **Hapus** blok `<KepalaEditDrawer ... />` di `PanelDetail`, cabang
   `node.kind === "SATKER"` (baris ~235–241 versi branch).
3. Ganti blok "Kepala satker" pada cabang yang sama sehingga menampilkan
   keadaan saja, sejajar dengan kolom "Kepala Satker" tabel `main`:
   - nama kepala, atau `<StatusBadge variant="outline">Belum ditetapkan</StatusBadge>`
   - ikon peringatan `AlertTriangle` + `<span className="sr-only">` bila
     `meta.drift` (teks sama dengan `main`: *"Kepala tercatat bukan pengisi
     jabatan kepala saat ini"*)
   - `<Link href="/perencanaan/peta-jabatan">` sebagai tempat mengubahnya
   - `<Link href={`/unit-kerja/${meta.unitKerjaId}`}>` sebagai pintu ke profil unit (§4.1)

Sisanya dipertahankan apa adanya, termasuk:

- `DaftarNode` dengan `<details>`/`<summary>` — jalur keyboard dan screen
  reader, sekaligus pembawa anchor `id={`unit-${satkerId}`}` (§4.6)
- `PilihBaris` sebagai `<button>` dengan `aria-current` dan
  `focus-visible:outline-2`
- `useEffect` pembaca token warna `--chart-1..5` lewat `readChartColorVar` +
  `hslUntukECharts` (SSR-guard; pola sama dipakai `top-skor-chart.tsx`)
- `nodeById` (`useMemo`) yang menerjemahkan klik bagan → node panel detail
- blok `unitTanpaData` beserta anchor `id={`unit-${unit.id}`}`

### 4.3 `PohonUnitKerja.ts` — satu sumber kebenaran untuk kepala

Berkas baru dari `c3bbfcf`. Tiga perubahan terhadap versi branch:

**a. Buang `pegawaiOptions`.** Satu-satunya konsumennya adalah drawer yang
dibuang di §4.2. Hapus juga fungsi `kumpulkanPegawaiOptions` (baris ~217–230
versi branch) dan interface `PohonPegawaiOption`.

**b. Ambil kepala dari `PetaSatker`, bukan dari loader unit kerja.** Sejak
`359791b`, `PetaSatker` sudah membawa `kepalaId`, `namaKepala`, dan
`formasiKepalaId` (`src/core/use-cases/abk/PetaJabatan.ts:96-112`). Memakai
dua sumber untuk fakta yang sama membuka celah tidak sinkron.

**c. Bawa penanda drift ke `satkerMeta`.** `PetaSatker.formasiKepalaId` +
`kepalaOptions` sudah cukup untuk menghitungnya di dalam use case tanpa query
tambahan: drift berarti `kepalaId` tidak ada di antara `pengisi` pada
`kepalaOptions` yang `id`-nya sama dengan `formasiKepalaId`. Definisi ini
harus sepadan dengan `ringkasKepemimpinanUnit`
(`src/shared/lib/kepemimpinan-unit.ts:98-104`), termasuk aturan
**tanpa slot bukan drift** — itu keadaan "belum disiapkan".

Bentuk tipe sesudah perubahan:

```ts
export interface PohonSatkerMeta {
  unitKerjaId: string;
  nama: string;
  kode: string | null;
  kepalaId: string | null;
  kepalaNama: string | null;
  /** Nama jabatan yang ditandai slot kepala; null bila belum ditandai. */
  namaSlot: string | null;
  /**
   * Kepala tercatat bukan (lagi) pengisi slot kepala. Sengaja hanya
   * ditampilkan, tidak diperbaiki otomatis — lihat kepemimpinan-unit.ts.
   */
  drift: boolean;
}
```

`UnitKerjaLoader` dan `UnitKerjaRingkas` **tetap dipertahankan**: keduanya
masih dipakai untuk `unitTanpaData`, yaitu unit yang tidak muncul di
`peta.satker` (tanpa `kodeBps` dan tanpa pegawai aktif). Cabang itu yang
menjaga kontrak anchor tetap utuh (§4.6). Field `kepalaId`/`kepalaNama` boleh
dicabut dari `UnitKerjaRingkas` karena sudah tidak dipakai — sekaligus
menyederhanakan `select` Prisma di composition root.

Yang **tidak** berubah dan tidak boleh diubah diam-diam:

- pemetaan pita: `JPT`/`ADMINISTRATOR`/`PENGAWAS` melebur jadi satu pita
  `Struktural` (urutan 0); `FUNGSIONAL` pecah per `jenjangJabatan` (urutan 1),
  jenjang kosong/spasi jatuh ke *"Fungsional (jenjang belum diisi)"* (urutan 2);
  sisanya `Pelaksana` (urutan 3)
- formasi tanpa pegawai dilewati (`if (row.pegawai.length === 0) continue`)
- `jumlahPegawai` dihitung dari agregasi daun, bukan dari angka ringkasan
- id node membawa jalur induk (`pegawai:<formasiId>:<pegawaiId>`,
  `pegawai:<satkerId>:<keranjang>:<pegawaiId>`) supaya satu pegawai yang muncul
  di dua cabang tetap punya id unik
- empat keranjang luar formasi dengan label dan urutan tetap: Belum terpetakan,
  Konflik, Tugas belajar, Status tidak lengkap

### 4.4 `src/application/composition/unit-kerja.ts` — merge additif

Pertahankan seluruh isi `main`, termasuk `resolveTandaiSlotKepalaUseCase` dan
`resolveTetapkanKepalaSatkerUseCase` (keduanya menerima `prisma` + repository).
Tambahkan resolver baru:

```ts
export function resolvePohonUnitKerjaUseCase() {
  return new PohonUnitKerja(
    async (tahun) => {
      const result = await new PetaJabatan(
        new PrismaPetaJabatanRepository(prisma)
      ).execute({ tahun, allSatker: true });
      if (!result.ok) throw result.error;
      return result.value;
    },
    async () => {
      const rows = await prisma.unitKerja.findMany({
        where: { deletedAt: null },
        select: { id: true, code: true, name: true, level: true },
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      });
      return rows;
    }
  );
}
```

`select` sudah dipangkas mengikuti §4.3.b — relasi `kepala` tidak lagi diambil.
`allSatker: true` wajib: tanpa itu `PetaJabatan` mengunci hasil ke satu satker
aktif (`PetaJabatan.ts:585-592`).

### 4.5 `src/components/charts/echart.tsx` — union, bukan pilih salah satu

Konflik rebase di sini **harus diselesaikan sebagai gabungan**. Hasil akhir
memuat `PieChart` (dari `main`) **dan** `TreeChart` (dari `c3bbfcf`) di tiga
tempat plus union tipe:

```ts
import { BarChart, LineChart, PieChart, TreeChart } from "echarts/charts";
import type {
  BarSeriesOption, LineSeriesOption, PieSeriesOption, TreeSeriesOption,
} from "echarts/charts";

// Modul minimal saja (bukan echarts/all) — bar + line + pie + tree + markline
// + grid + tooltip + canvas, jauh di bawah bundle penuh.
echarts.use([BarChart, LineChart, PieChart, TreeChart, GridComponent, TooltipComponent, MarkLineComponent, /* ... */]);

export type EChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | TreeSeriesOption
  | GridComponentOption
  | TooltipComponentOption
>;
```

Menjatuhkan `PieChart` akan mematikan chart dashboard yang memakainya; menjatuhkan
`TreeChart` mematikan bagan ini.

Prop `onNodeClick` dari `c3bbfcf` dipertahankan apa adanya, **termasuk pola
`onNodeClickRef`**: listener `chart.on("click", ...)` didaftarkan sekali di
`useEffect` inisialisasi, jadi menutup langsung atas `onNodeClick` akan
membekukan callback versi render pertama.

```ts
const onNodeClickRef = useRef(onNodeClick);
useEffect(() => { onNodeClickRef.current = onNodeClick; }, [onNodeClick]);
// di dalam useEffect init:
chart.on("click", (params) => {
  const nodeId = (params.data as { id?: string } | undefined)?.id;
  if (nodeId) onNodeClickRef.current?.(nodeId);
});
```

### 4.6 Kontrak deep link `/unit-kerja#unit-<id>`

`src/components/layout/global-search-config.ts:87` membangun
`` href: `/unit-kerja#unit-${id}` `` dan `tests/global-search.test.ts:81`
menguncinya (`assert.equal(targets[0]?.href, "/unit-kerja#unit-abc")`).
`global-search-config.ts` **jangan diubah**.

Bagan harus tetap menyediakan target anchor yang bisa di-scroll untuk **setiap**
unit kerja:

- unit yang muncul di pohon → `<summary id={`unit-${satkerId}`} className="scroll-mt-24">`
  di `DaftarNode` (sudah ada di `c3bbfcf`)
- unit di `unitTanpaData` → `<li id={`unit-${unit.id}`} className="scroll-mt-24">`
  (sudah ada di `c3bbfcf`)

### 4.7 Test — `tests/pohon-unit-kerja.test.ts`

Berkas baru dari `c3bbfcf`, 12 test. Factory di dalamnya membangun objek
`PetaFormasi`/`PetaSatker`/`PetaJabatanResult` secara manual, dan tipe-tipe itu
**bertambah field wajib** di `main`. Tanpa penyesuaian, `pnpm type-check` gagal.

Perbandingan `362a21c` → `main` (`git diff 362a21c main -- src/core/use-cases/abk/PetaJabatan.ts`):

| Tipe | Field baru wajib |
|---|---|
| `PetaFormasi` | `jenjangJabatanId: string \| null`, `adaKebutuhanTahunIni: boolean` |
| `PetaSatker` | `formasiKepalaId: string \| null`, `kepalaId: string \| null`, `namaKepala: string \| null`, `kepalaOptions: PetaKepalaOption[]` |
| `PetaJabatanResult` | `jenjangOptions: Array<{ id, nama }>`, `lintasSatker: boolean` |

Selain itu **tanda `gap` dibalik** di `main`: sekarang
`gapManual = existing - kebutuhan` dan `gapAktual = mapped.length - kebutuhan`
(`PetaJabatan.ts:401-402`), kebalikan dari yang dipakai factory branch. Field
ini tidak dibaca `PohonUnitKerja`, tapi fixture yang salah tanda menyesatkan
pembaca berikutnya — ikuti konvensi `main`.

Penyesuaian factory:

```ts
function formasi(/* ...argumen lama... */): PetaFormasi {
  return {
    id, namaJabatan, jenisJabatan,
    jenjangJabatanId: null,
    jenjangJabatan,
    kebutuhan,
    adaKebutuhanTahunIni: true,
    existingManual: isi.length,
    existingAktual: isi.length,
    gapManual: isi.length - kebutuhan,
    gapAktual: isi.length - kebutuhan,
    pegawai: isi,
  };
}

function satkerNode(satker, formasi, buckets = {}, kepala = {}): PetaSatker {
  return {
    id: satker.id, nama: satker.nama, kode: satker.kode,
    formasiKepalaId: kepala.formasiKepalaId ?? null,
    kepalaId: kepala.kepalaId ?? null,
    namaKepala: kepala.namaKepala ?? null,
    kepalaOptions: kepala.kepalaOptions ?? [],
    formasi,
    belumTerpetakan: buckets.belumTerpetakan ?? [],
    konflik: buckets.konflik ?? [],
    tugasBelajar: buckets.tugasBelajar ?? [],
    statusTidakLengkap: buckets.statusTidakLengkap ?? [],
  };
}
```

`petaJabatanPalsu` juga perlu `jenjangOptions: []` dan `lintasSatker: true`.

Test yang harus **diubah**:

- `"mengisi satkerMeta dari loadUnitKerja dan null-kan kepala satker yang tidak ada di daftar"`
  → sumbernya kini `PetaSatker`, bukan `loadUnitKerja`. Ganti judul dan
  fixture: satker A diberi `kepalaId: "pegawai-andi"` + `namaKepala: "Andi Saputra"`,
  satker B dan C dibiarkan `null`. Assertion `kepalaId`/`kepalaNama` tetap.
- `"mendeduplikasi dan mengurutkan pegawaiOptions per satker"` → **dihapus**;
  `pegawaiOptions` tidak ada lagi.

Test yang harus **ditambah** (menutup logika baru §4.3.c):

1. `"menandai drift saat kepala tercatat bukan pengisi slot kepala"` —
   satker dengan `formasiKepalaId: "f-jpt"`, `kepalaId: "pegawai-andi"`,
   `kepalaOptions: [{ id: "f-jpt", namaJabatan: "Kepala BPS Provinsi", pengisi: [{ id: "pegawai-budi", ... }] }]`
   → `satkerMeta[...].drift === true`, `namaSlot === "Kepala BPS Provinsi"`.
2. `"tidak menandai drift saat kepala tercatat masih mengisi slot"` —
   `pengisi` memuat `pegawai-andi` → `drift === false`.
3. `"tidak menandai drift saat slot kepala belum ditandai"` —
   `formasiKepalaId: null`, `kepalaId: "pegawai-andi"` → `drift === false`,
   `namaSlot === null`. Membuktikan aturan "belum disiapkan ≠ tidak sinkron"
   yang sama dengan `kepemimpinan-unit.ts:98-100`.

Sepuluh test lain dipertahankan apa adanya — masing-masing membuktikan:

| Test | Yang dibuktikan |
|---|---|
| melebur JPT/ADMINISTRATOR/PENGAWAS | tiga jenis struktural jatuh ke satu pita |
| memecah FUNGSIONAL per jenjang | satu pita per jenjang, bukan satu pita fungsional |
| jenjang null maupun spasi kosong | `"   "` diperlakukan sama dengan `null` |
| urutan pita deterministik | hasil tidak bergantung urutan formasi masukan |
| tidak merender formasi/pita/keranjang kosong | tidak ada cabang hampa di bagan |
| empat keranjang luar formasi | label dan urutan tetap |
| konservasi `jumlahPegawai` | agregat = jumlah daun, bukan angka use case |
| satker kosong tetap bernode | satker tanpa pegawai tidak hilang dari bagan |
| `unitTanpaData` | unit tanpa kodeBps & pegawai aktif tetap terdaftar (kontrak anchor) |
| id node unik lintas cabang | satu pegawai di dua cabang tidak bertabrakan kunci React |
| ringkasan sesuai hitungan manual | angka `StatCard` benar |

### 4.8 Perbarui design doc

`docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md` masih
menyatakan drawer kepala dipertahankan dan dipindah ke panel detail (lihat baris
**Lingkup** di headernya). Perbarui menjadi: kepala satker ditampilkan
read-only beserta penanda drift, penetapannya di `/perencanaan/peta-jabatan`,
dengan rujukan ke `docs/decisions/2026-08-23-penetapan-kepala-satker.md`.
Berkas ini saat ini masih untracked di `main` — ikut sertakan dalam commit hasil.

---

## 5. Verifikasi

```bash
pnpm vitest run tests/pohon-unit-kerja.test.ts
pnpm vitest run tests/peta-jabatan.test.ts tests/kepala-satker.test.ts tests/global-search.test.ts
pnpm type-check
pnpm lint
pnpm test        # penuh — echart.tsx adalah wrapper bersama
```

Pembanding: baseline §2 (36 pass / 0 fail pada tiga berkas test itu, type-check
bersih). Setiap kegagalan baru adalah regresi rencana ini, bukan bawaan.

Manual (`pnpm dev`, login `SUPER_ADMIN` atau `ADMIN`):

1. `/unit-kerja` — bagan tampil; klik node satker → pita → formasi → pegawai
   mengisi panel detail; scroll = zoom, drag = geser.
2. Panel detail satker: kepala tampil read-only; penanda drift muncul untuk
   satker yang kepalanya bukan pengisi slot; tautan ke `/perencanaan/peta-jabatan`
   dan ke `/unit-kerja/<id>` berfungsi; **tidak ada** drawer penetapan.
3. `/perencanaan/peta-jabatan` — penetapan kepala satker masih berjalan
   (jalur `359791b` tidak tersentuh).
4. Global search → hasil unit kerja → `/unit-kerja#unit-<id>` men-scroll ke unit
   yang benar, termasuk unit tanpa `kodeBps` di cabang "Tanpa pegawai dan tanpa
   kode BPS".
5. Keyboard saja (tanpa mouse): daftar `<details>` bisa ditelusuri Tab/Enter,
   fokus terlihat, panel detail ikut berubah.
6. `prefers-reduced-motion: reduce` aktif → bagan tidak beranimasi.
7. Dashboard masih normal — bukti `PieChart` tidak hilang dari bundle echarts.

---

## 6. Sengaja tidak dikerjakan

- **Mengembalikan penetapan kepala ke halaman unit kerja.** Sudah diputuskan
  sebaliknya di `docs/decisions/2026-08-23-penetapan-kepala-satker.md`.
  Bagian pesan commit `c3bbfcf` yang menyebut drawer dipindah ke panel detail
  kedaluwarsa.
- **Menyentuh `(kepegawaian)/unit-kerja/[id]/page.tsx`, `kepala-satker-panel.tsx`,
  `TandaiSlotKepala`, `TetapkanKepalaSatker`, route `kepala`/`slot-kepala`,
  atau `prisma/schema.prisma`.** Semuanya milik jalur `359791b` yang sudah hijau.
- **Mengubah `global-search-config.ts`.** Kontraknya dikunci test; halaman yang
  menyesuaikan diri, bukan sebaliknya.
- **Memperbaiki drift secara otomatis.** Alasannya tertulis di
  `kepemimpinan-unit.ts:11-17`: menurunkan `kepalaId` dari data penugasan sama
  saja menyerahkan scope akses role `KEPALA` ke import ABK.
- **Paginasi/pencarian di halaman unit kerja.** Jumlah satker segelintir;
  alasan yang sama sudah ditulis di komentar modul `page.tsx` `main`.
- **Commit, push, atau merge oleh agent.** Dilarang `CLAUDE.md`.
- **Membawa perubahan working tree `main` yang sedang berjalan** (dashboard
  redesign, kesehatan-data, tim-filter-bar, globals.css) ke dalam commit ini.

---

## 7. Definition of Done

- `pnpm test`, `pnpm type-check`, `pnpm lint` hijau; tidak ada regresi terhadap
  baseline §2.
- `tests/pohon-unit-kerja.test.ts` berisi 14 test (12 lama − 1 dihapus + 3 baru)
  dan seluruhnya lulus.
- `/unit-kerja` merender bagan, bukan tabel; tidak ada jalur penetapan kepala di
  halaman itu; `/unit-kerja/<id>` tetap terjangkau dari panel detail.
- Anchor `/unit-kerja#unit-<id>` bekerja untuk unit di pohon maupun di
  `unitTanpaData`.
- `echart.tsx` memuat `PieChart` **dan** `TreeChart`.
- Design doc §4.8 diperbarui.
- Diff hanya berisi berkas yang disebut rencana ini.
