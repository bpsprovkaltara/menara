# Halaman Unit Kerja — Bagan Pohon Satker → Jabatan → Pegawai

- **Tanggal:** 2026-08-24
- **Status:** Disetujui, siap dieksekusi
- **Branch/base:** `worktree-feat-unit-kerja`, base `origin/main` (`362a21c`)
- **Lingkup:** Baca-saja. Kepala satker ditampilkan read-only beserta penanda
  drift; penetapannya ada di `/perencanaan/peta-jabatan` sesuai
  `docs/decisions/2026-08-23-penetapan-kepala-satker.md`. Pembaruan 2026-08-28
  oleh rebase ke `main`: rujukan drawer di bagian bawah dokumen ini adalah
  keadaan historis base `362a21c`, bukan desain akhir — lihat
  `2026-08-28-unit-kerja-pohon-organisasi-implementation-plan.md`.

Dokumen ini ditulis untuk dieksekusi tanpa konteks percakapan apa pun. Semua
klaim faktual di bawah sudah diverifikasi langsung terhadap kode di worktree,
lengkap dengan rujukan berkas dan baris.

---

## 1. Latar dan tujuan

### Kenapa perubahan ini dikerjakan

Halaman `/unit-kerja` (`src/app/(dashboard)/unit-kerja/page.tsx`, 101 baris)
nyaris tidak berfungsi:

- Satu tabel datar seluruh unit kerja. Tanpa filter, tanpa pencarian, tanpa
  paginasi.
- Kolomnya hanya Nama, Kode, Level, Kepala Satker, Aksi. Atribut satker yang
  ada di schema — `kodeBps`, `kodeOrg`, `jenisSatker` — tidak ditampilkan sama
  sekali, begitu juga jumlah pegawai dan jumlah formasi.
- Satu-satunya aksi adalah drawer penetapan kepala satker, dengan dropdown
  berisi **seluruh** pegawai aktif (193 orang) tanpa pencarian.
- **Indentasinya menyesatkan.** `page.tsx:70` menghitung
  `paddingLeft: (u.level - 1) * 1.25rem`, sementara query di `page.tsx:26`
  memakai `orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }]`.
  Akibatnya seluruh baris level-1 tampil lebih dulu, baru seluruh level-2. Anak
  tidak pernah berada tepat di bawah induknya — indentasi menampilkan
  kedalaman, bukan hierarki.
- `CreateUnitKerja`, `UpdateUnitKerja`, dan `DeleteUnitKerja` sudah ada lengkap
  dengan route-nya, tetapi **tidak ada UI** yang memanggilnya.

### Hasil yang dituju

`/unit-kerja` menjadi bagan organisasi yang bisa ditelusuri — dari satker,
turun ke pengelompokan jabatan, ke formasi, sampai ke nama pegawai — dengan
panel detail di sampingnya dan daftar pendamping yang terbaca screen reader.

---

## 2. Dua asumsi yang terbukti salah — baca sebelum mulai

### (a) Penetapan kepala lewat Peta Jabatan TIDAK ada di base ini

`formasiKepalaId`, use case `TandaiSlotKepala` dan `TetapkanKepalaSatker`,
serta route `PUT /api/v1/unit-kerja/[id]/slot-kepala` dan `/kepala` lahir di
commit `359791b` pada branch `feat/periode-perencanaan`. Worktree ini berbasis
`origin/main` (`362a21c`), dan di sini:

| Pemeriksaan | Hasil |
|---|---|
| `grep -n "kepala" src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx` | nol hasil |
| `grep -n "formasiKepala" prisma/schema.prisma` | nol hasil |
| `ls src/app/api/v1/unit-kerja/` | hanya `route.ts` dan `[id]/route.ts` |

Satu-satunya jalur penetapan kepala di base ini adalah drawer di `/unit-kerja`
yang mengirim `PATCH /api/v1/unit-kerja/:id` dengan body `{ kepalaId }`.
Menghapus drawer itu berarti menghilangkan kemampuan, bukan menundanya.

### (b) Pohon `UnitKerja.parentId` praktis kosong

Baris `UnitKerja` hanya lahir dari dua tempat:

- `prisma/seed.ts:933` — `prisma.unitKerja.upsert`, membuat 6 satker dari
  `prisma/seed-data/satker.json`, semuanya `level: 1`. `grep -n "level:"
  prisma/seed.ts` hanya menemukan satu kemunculan, di baris 939.
- `PrismaUnitKerjaRepository.ts:98` — `prisma.unitKerja.create`, dipanggil
  `CreateUnitKerja`, yang tidak punya UI.

Jadi struktur nyatanya datar: 6 akar, nol anak. Lebih jauh, `Pegawai.unitKerjaId`
adalah kolom wajib (`schema.prisma:304`) dan seluruh 193 pegawai
(`prisma/seed-data/pegawai.json`) menunjuk ke satker level-1. Tidak ada UI untuk
memindahkannya.

**Konsekuensi yang menutup jalan alternatif:** membuka CRUD unit saja tidak akan
mengisi pohon itu. Node sub-unit lahir kosong dan semua daun pegawai tetap
menggantung di akar.

Hierarki yang benar-benar terisi hari ini datang dari impor ABK, lewat
`FormasiJabatan` (`schema.prisma:426`) dan `PenugasanJabatan`
(`schema.prisma:477`). Itulah sumbu yang dipakai desain ini.

---

## 3. Keputusan yang sudah dikunci

Keputusan berikut sudah disepakati pemilik. **Jangan ditawar ulang saat
implementasi.**

| Hal | Keputusan |
|---|---|
| Sumbu pohon | `satker → pita jabatan → formasi → pegawai`, bersumber dari use case `PetaJabatan` |
| Bentuk visual | Bagan grafis ECharts `series.type: "tree"`, zoom + pan, klik node membuka panel detail |
| Pegawai | Daun sungguhan, dimekarkan per cabang — bukan semua terbuka sekaligus |
| Pita tengah | `JPT` + `ADMINISTRATOR` + `PENGAWAS` melebur jadi satu pita `Struktural`; `FUNGSIONAL` dipecah per `jenjangJabatan` (`Fungsional Ahli Madya`); `PELAKSANA` jadi `Pelaksana` |
| Pegawai luar formasi | Cabang khusus per satker (`Belum terpetakan`, `Konflik`, `Tugas belajar`, `Status tidak lengkap`), hanya muncul bila isinya ada |
| Lingkup tulis | **Baca-saja** — kepala satker read-only + penanda drift; penetapan di Peta Jabatan |

---

## 4. Arsitektur dan aliran data

Mengikuti urutan lapisan di `CLAUDE.md`:

```
page.tsx (Server Component)
  → requirePageRole([SUPER_ADMIN, ADMIN])
  → resolvePohonUnitKerjaUseCase()      // application/composition
      → PohonUnitKerja                   // core/use-cases (murni, tanpa Prisma)
          ← loadPetaJabatan()            // injeksi: PetaJabatan + allSatker
          ← loadUnitKerja()              // injeksi: query Prisma ringkas
  → unwrap()
  → <PohonUnitKerjaView />               // Client Component
      ├─ <EChart series.type="tree" />   // wrapper charts/echart.tsx
      ├─ panel detail  → kepala satker read-only + penanda drift + tautan Peta Jabatan
      └─ daftar pendamping <ul>/<details>      (a11y + anchor deep link)
```

### Reuse — jangan tulis query Prisma baru untuk pohonnya

`PetaJabatan` (`src/core/use-cases/abk/PetaJabatan.ts`) **sudah** menghasilkan
persis bentuk yang dibutuhkan. Kutipan verbatim tipe yang relevan:

```ts
export interface PetaSatker {
  id: string;
  nama: string;
  kode: string | null;
  formasi: PetaFormasi[];
  belumTerpetakan: PetaPegawai[];
  konflik: PetaPegawai[];
  tugasBelajar: PetaPegawai[];
  statusTidakLengkap: PetaPegawai[];
}

export interface PetaFormasi {
  id: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;    // JPT | ADMINISTRATOR | PENGAWAS | PELAKSANA | FUNGSIONAL
  jenjangJabatan: string | null; // hanya terisi untuk FUNGSIONAL
  kebutuhan: number;
  existingManual: number;
  existingAktual: number;
  gapManual: number;
  gapAktual: number;
  pegawai: PetaPegawai[];
}

export interface PetaPegawai {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  status: PetaPegawaiStatus;     // TERPETAKAN | BELUM_TERPETAKAN | KONFLIK | TUGAS_BELAJAR | STATUS_TIDAK_LENGKAP
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  statusPengisian: StatusPengisian | null;
  formasiAsal?: { namaJabatan: string; satkerNama: string; satkerKode: string | null };
}
```

Flag `allSatker: true` mengembalikan seluruh satker alih-alih satu satker aktif
saja — `PetaJabatan.ts:513-515`:

```ts
const scopedSatkerId = filter.allSatker
  ? filter.satkerId
  : (satkerAktif ?? undefined);
```

Dengan `allSatker: true` dan tanpa `satkerId`, `scopedSatkerId` menjadi
`undefined` sehingga `filterMap` tidak menyaring satker apa pun.

**Preseden injeksi sudah ada** di `KesehatanDataPegawai.ts:203-213` — tiru
persis pola ini, jangan bikin repository baru:

```ts
export class KesehatanDataPegawai {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly loadPetaJabatan: PetaJabatanLoader = async (tahun) => {
      const result = await new PetaJabatan(
        new PrismaPetaJabatanRepository(prisma)
      ).execute({ tahun, allSatker: true });
      if (!result.ok) throw result.error;
      return result.value;
    }
  ) {}
```

### Batasan cakupan satker yang harus diketahui

`PrismaPetaJabatanRepository.ts:33-43` mendefinisikan "satker" sebagai:

```ts
const satker = await tx.unitKerja.findMany({
  where: {
    deletedAt: null,
    OR: [
      { kodeBps: { not: null } },
      { pegawai: { some: { status: StatusPegawai.AKTIF, deletedAt: null } } },
    ],
  },
  ...
});
```

Artinya: unit dengan `kodeBps` non-null **atau** punya pegawai aktif. Tidak ada
pegawai yang hilang, tetapi unit tanpa `kodeBps` **dan** tanpa pegawai tidak
muncul di pohon. Ditangani di §5.6.

---

## 5. Rencana implementasi per berkas

### 5.1 BARU — `src/core/use-cases/unit-kerja/PohonUnitKerja.ts`

Use case murni transformasi. **Tidak boleh mengimpor Prisma** (lapisan domain).
Semua akses data masuk lewat dua loader di constructor.

**Tipe keluaran** — satu node rekursif supaya bagan dan daftar pendamping
membaca struktur yang sama:

```ts
export type PohonNodeKind =
  | "SATKER"
  | "PITA"
  | "FORMASI"
  | "PEGAWAI"
  | "LUAR_FORMASI"
  | "TANPA_DATA";

export interface PohonNode {
  /**
   * Unik lintas seluruh pohon — dipakai view sebagai kunci peta `id → node`
   * saat menerjemahkan klik pada bagan menjadi isi panel detail. Jalur induk
   * ikut masuk ke id karena satu pegawai bisa muncul di dua cabang sekaligus
   * (mis. konflik penugasan).
   */
  id: string;
  kind: PohonNodeKind;
  label: string;
  /** Baris kedua di panel detail; `null` bila tidak ada yang perlu disebut. */
  keterangan: string | null;
  /** Agregat jumlah daun PEGAWAI di subtree node ini. */
  jumlahPegawai: number;
  anak: PohonNode[];
}

export interface PohonPegawaiOption {
  id: string;
  namaLengkap: string;
}

export interface PohonSatkerMeta {
  unitKerjaId: string;
  nama: string;
  kode: string | null;
  kepalaId: string | null;
  kepalaNama: string | null;
  /** Kandidat kepala untuk drawer: pegawai satker ini saja. */
  pegawaiOptions: PohonPegawaiOption[];
}

export interface PohonUnitKerjaResult {
  tahun: number;
  tahunTersedia: number[];
  /** Satu node SATKER per satker; view membungkusnya dengan akar semu. */
  pohon: PohonNode[];
  /** Diindeks `unitKerjaId`, dipakai panel detail dan drawer kepala. */
  satkerMeta: Record<string, PohonSatkerMeta>;
  ringkasan: {
    totalSatker: number;
    totalFormasi: number;
    totalPegawai: number;
    totalLuarFormasi: number;
  };
  /** Unit kerja yang tidak muncul di pohon — lihat §5.6. */
  unitTanpaData: Array<{ id: string; code: string; name: string; level: number }>;
}
```

**Kontrak constructor:**

```ts
export type PetaJabatanLoader = (tahun?: number) => Promise<PetaJabatanResult>;

export interface UnitKerjaRingkas {
  id: string;
  code: string;
  name: string;
  level: number;
  kepalaId: string | null;
  kepalaNama: string | null;
}

export type UnitKerjaLoader = () => Promise<UnitKerjaRingkas[]>;

export class PohonUnitKerja {
  constructor(
    private readonly loadPetaJabatan: PetaJabatanLoader,
    private readonly loadUnitKerja: UnitKerjaLoader
  ) {}

  async execute(
    filter: { tahun?: number } = {}
  ): Promise<Result<PohonUnitKerjaResult, DomainError>> { ... }
}
```

`Result`, `ok` dari `@/shared-kernel/result`. `DomainError` dari
`@/core/errors/domain-error`. Use case ini tidak punya kegagalan bisnis yang
diharapkan, jadi selalu `ok(...)` — tetap kembalikan `Result` demi konsistensi
lapisan.

Kedua loader dipanggil paralel dengan `Promise.all`.

#### Aturan penyusunan pita

Dari `jenisJabatan` dan `jenjangJabatan`:

| Kondisi | Kunci pita | Label pita | Urutan |
|---|---|---|---|
| `jenisJabatan ∈ {JPT, ADMINISTRATOR, PENGAWAS}` | `struktural` | `Struktural` | 0 |
| `jenisJabatan === FUNGSIONAL`, `jenjangJabatan` terisi | `fungsional:<jenjang>` | `Fungsional <jenjang>` | 1 |
| `jenisJabatan === FUNGSIONAL`, `jenjangJabatan` kosong/`null` | `fungsional:tanpa-jenjang` | `Fungsional (jenjang belum diisi)` | 2 |
| `jenisJabatan === PELAKSANA` | `pelaksana` | `Pelaksana` | 3 |

Urutkan pita dengan `urutan` lebih dulu, lalu `label.localeCompare(label, "id-ID")`
sebagai pemecah seri. **Jangan bergantung pada urutan kemunculan data** —
urutan formasi dari repository tidak dijamin stabil, dan test akan mengacaknya.

Node formasi di dalam satu pita diurutkan menurut `label` dengan
`localeCompare("id-ID")`.

Perlakukan `jenjangJabatan` yang berisi spasi kosong (`"   "`) sama dengan
`null` — pakai `trim()` sebelum memutuskan.

#### Aturan cabang luar formasi

Empat keranjang `PetaSatker` menjadi node `LUAR_FORMASI` di bawah satker,
dengan urutan tetap sesudah semua pita:

| Sumber | Kunci | Label |
|---|---|---|
| `belumTerpetakan` | `belum-terpetakan` | `Belum terpetakan` |
| `konflik` | `konflik` | `Konflik` |
| `tugasBelajar` | `tugas-belajar` | `Tugas belajar` |
| `statusTidakLengkap` | `status-tidak-lengkap` | `Status tidak lengkap` |

Anak tiap cabang adalah node `PEGAWAI`.

#### Format `id` node

Harus unik lintas seluruh pohon — satu pegawai bisa muncul di dua cabang
sekaligus, jadi id pegawai saja tidak cukup:

| Kind | Format |
|---|---|
| `SATKER` | `satker:<satkerId>` |
| `PITA` | `pita:<satkerId>:<kunciPita>` |
| `FORMASI` | `formasi:<formasiId>` |
| `PEGAWAI` di bawah formasi | `pegawai:<formasiId>:<pegawaiId>` |
| `LUAR_FORMASI` | `luar:<satkerId>:<kunciKeranjang>` |
| `PEGAWAI` di bawah cabang luar formasi | `pegawai:<satkerId>:<kunciKeranjang>:<pegawaiId>` |

#### Aturan umum

- Node `PITA`, `FORMASI`, dan `LUAR_FORMASI` yang tidak punya anak **tidak
  dibuat**. Khusus `FORMASI`: formasi tanpa pengisi dilewati — bagan ini
  menjawab "siapa ada di mana", bukan "berapa kursi kosong"; itu tugas halaman
  Peta Jabatan.
- Node `SATKER` **tetap dibuat** walau kosong, supaya satker tetap terlihat dan
  anchor deep link tetap ada.
- `jumlahPegawai` dihitung bottom-up: daun `PEGAWAI` bernilai `1`, node lain
  adalah jumlah `jumlahPegawai` anak-anaknya.
- `keterangan` per kind: `SATKER` → kode satker; `PITA` → `null`; `FORMASI` →
  `"<existingAktual> dari <kebutuhan> kebutuhan terisi"`; `PEGAWAI` → `jabatan`
  (**bukan NIP**, lihat catatan PII di §5.5); `LUAR_FORMASI` → `null`.
- `label` node `PEGAWAI` adalah `namaLengkap` saja.
- Urutan satker mengikuti urutan `PetaJabatanResult.satker` — repository sudah
  mengurutkan `kodeBps asc, name asc`.
- `pegawaiOptions` pada `PohonSatkerMeta` dikumpulkan dari **semua** pegawai di
  satker itu (seluruh formasi + keempat keranjang), dideduplikasi berdasarkan
  `id`, diurutkan `namaLengkap` dengan `localeCompare("id-ID")`.
- `satkerMeta[unitKerjaId].kepalaId` / `kepalaNama` diambil dari hasil
  `loadUnitKerja()`, dicocokkan lewat `id`. Bila satker tidak ditemukan di
  daftar itu — misalnya dihapus lunak di antara dua query — isi `null`, jangan
  lempar error.
- `ringkasan.totalLuarFormasi` adalah jumlah daun pegawai di bawah node
  `LUAR_FORMASI`, bukan jumlah cabangnya.

`TANPA_DATA` tidak pernah diemit use case. Kind itu disediakan untuk view, yang
merender `unitTanpaData` sebagai baris daftar dengan panel detail sendiri.

### 5.2 UBAH — `src/application/composition/unit-kerja.ts`

Tambah satu resolver. Berkas ini sudah mengimpor `prisma` dari
`@/infrastructure/database/prisma/client` (baris 6), jadi query ringkas boleh
hidup di sini — composition root memang boleh menyentuh adapter konkret
(`CLAUDE.md`, tabel lapisan).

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
        select: {
          id: true,
          code: true,
          name: true,
          level: true,
          kepalaId: true,
          kepala: { select: { namaLengkap: true } },
        },
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      });
      return rows.map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        level: row.level,
        kepalaId: row.kepalaId,
        kepalaNama: row.kepala?.namaLengkap ?? null,
      }));
    }
  );
}
```

Satu query ini melayani dua kebutuhan sekaligus: nama kepala untuk panel
detail, dan daftar unit lengkap untuk cakupan anchor (§5.6).

**Jangan** pakai `resolveListUnitKerjaUseCase` untuk ini — entity `UnitKerja`
(`src/core/entities/UnitKerja.ts`) tidak membawa nama kepala, dan `findAll`
memakai paginasi (`limit` default 20, maksimum 100).

Resolver lain di berkas ini tidak disentuh.

### 5.3 UBAH — `src/components/charts/echart.tsx`

Tiga perubahan minimal. Jangan mengubah perilaku `EChart` yang sudah dipakai
tiga konsumen lain: `mutasi/top-skor-chart.tsx`,
`kenaikan-pangkat/distribusi-bulan-chart.tsx`, `perencanaan/abk-charts.tsx`.

1. **Daftarkan `TreeChart`.** Tambah `TreeChart` ke impor `echarts/charts` dan
   ke `echarts.use([...])` (baris 19-26). Wrapper ini sengaja memakai modul
   minimal, bukan `echarts/all` — pertahankan itu.

2. **Perluas tipe option.** Tambah `TreeSeriesOption` ke union `EChartOption`
   (baris 28-30):

   ```ts
   export type EChartOption = ComposeOption<
     | BarSeriesOption
     | LineSeriesOption
     | TreeSeriesOption
     | GridComponentOption
     | TooltipComponentOption
   >;
   ```

3. **Tambah prop `onNodeClick?: (nodeId: string) => void`.** Panel detail tidak
   punya cara lain untuk tahu node mana yang dipilih. Pasang lewat
   `chart.on("click", ...)` di `useEffect` init (baris 71-85), lepas saat
   dispose.

   Simpan handler di `useRef` dan baca dari ref di dalam listener, supaya
   listener tidak perlu dipasang ulang tiap render dan `useEffect` init tetap
   berdependensi `[]`. Payload klik ECharts membawa `params.data`; node data
   kita menyertakan `id`, jadi ambil dari situ.

`useReducedMotion` dan jalur `animation: false` yang sudah ada (baris 88-93)
otomatis berlaku untuk tree; tidak perlu diubah.

### 5.4 TULIS ULANG — `src/app/(dashboard)/unit-kerja/page.tsx`

Server Component. Hapus kedua query Prisma langsung yang ada sekarang
(`page.tsx:23-33`) — halaman tidak lagi menyentuh Prisma.

```tsx
export default async function UnitKerjaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const params = await searchParams;
  const hasil = unwrap(
    await resolvePohonUnitKerjaUseCase().execute({
      tahun: pickYear(pickString(params.tahun)),
    })
  );
  ...
}
```

Pola `pickString` / `pickYear` disalin dari
`src/app/(dashboard)/perencanaan/peta-jabatan/page.tsx:27-35`. `unwrap` dari
`@/interface-adapters/http/unwrap`. `requirePageRole` dari `@/shared/lib/authz`
— **tetap** `[AppRole.SUPER_ADMIN, AppRole.ADMIN]`, jangan diperluas.

Susunan halaman:

- `PageHeader` dari `@bpsprovkaltara/design-system` dengan
  `titleClassName="font-display"` (sama seperti sekarang), deskripsi diisi dari
  `ringkasan` — mis. `"6 satker · 41 formasi · 193 pegawai"`.
- Baris `StatCard` (`@/components/ui/stat-card`) untuk empat angka `ringkasan`.
  Ikuti pemakaian di `perencanaan/peta-jabatan/page.tsx`.
- `<PohonUnitKerjaView ... />`.
- Bila `hasil.pohon.length === 0`: render `EmptyState` dari design system dengan
  penjelasan jujur ("Belum ada satker dengan pegawai aktif maupun kode BPS").
  **Jangan** merender canvas kosong tanpa keterangan.

### 5.5 BARU — `src/app/(dashboard)/unit-kerja/pohon-unit-kerja-view.tsx`

Client Component (`"use client"`). Tiga bagian dalam satu grid responsif —
bagan dan daftar di kolom kiri, panel detail di kolom kanan; menumpuk vertikal
di layar sempit.

#### (a) Bagan ECharts

Ubah `PohonNode[]` menjadi data seri tree ECharts (`name`, `children`, plus
`id` kita di properti data supaya bisa dibaca `onNodeClick`). Bungkus seluruh
satker dengan satu akar semu.

```ts
const option: EChartOption = {
  tooltip: { trigger: "item", triggerOn: "mousemove" },
  series: [
    {
      type: "tree",
      data: [akar],
      layout: "orthogonal",
      orient: "LR",
      initialTreeDepth: 1,   // hanya satker terbuka di awal
      roam: true,            // zoom + pan
      expandAndCollapse: true,
      symbolSize: 8,
      label: { position: "left", verticalAlign: "middle", align: "right" },
      leaves: { label: { position: "right", align: "left" } },
      emphasis: { focus: "descendant" },
      animationDuration: 400,
    },
  ],
};
```

`initialTreeDepth: 1` + `expandAndCollapse: true` inilah yang memberi perilaku
"mekar per cabang" — ECharts menanganinya sendiri, tidak perlu state manual.

Warna dari helper yang sudah ada di wrapper: `readChartColorVar("--chart-1")`
dan seterusnya, lalu `hslUntukECharts(...)`. Token `--chart-1` sampai
`--chart-5` terdefinisi di `src/app/globals.css:80-84`. Baca warna di dalam
`useEffect` (butuh DOM) dan simpan ke state — persis pola
`src/app/(dashboard)/mutasi/top-skor-chart.tsx:30-37`, termasuk komentar
SSR-guard dan `eslint-disable-next-line react-hooks/set-state-in-effect`.

Beri warna berbeda per `kind` node lewat `itemStyle` di tiap data node.

`ariaLabel` diisi ringkasan angka, mis.
`"Bagan organisasi: 6 satker, 41 formasi, 193 pegawai"`.

Bungkus canvas dalam wadah `overflow-x: auto` dan beri tinggi eksplisit
(mis. `h-[560px]`) — canvas ECharts butuh tinggi dari induknya, dan `CLAUDE.md`
mewajibkan konten lebar menggulir di wadahnya sendiri, bukan memaksa body
menggulir horizontal.

#### (b) Panel detail

State `nodeTerpilih: PohonNode | null`, diisi dari `onNodeClick` lewat peta
`id → PohonNode` yang dibangun sekali dengan `useMemo`.

| Kind | Isi panel |
|---|---|
| `SATKER` | Nama, kode, jumlah pegawai, kepala saat ini (atau `StatusBadge variant="outline"` bertuliskan "Belum ditetapkan") beserta penanda drift, tautan ke Peta Jabatan dan profil unit |
| `PITA` | Label pita, jumlah formasi, jumlah pegawai |
| `FORMASI` | Nama jabatan, kebutuhan vs terisi, daftar pegawai pengisinya |
| `PEGAWAI` | Nama, jabatan, NIP, status pemetaan, tautan `/pegawai/<id>` |
| `LUAR_FORMASI` | Label cabang, jumlah pegawai, penjelasan singkat arti status itu |
| `TANPA_DATA` | Nama unit, kode, level, keterangan bahwa unit ini tidak punya pegawai aktif maupun kode BPS |

Bila belum ada node terpilih, tampilkan petunjuk singkat ("Pilih node pada
bagan untuk melihat detail") — bukan panel kosong.

Pakai `SectionCard` dari `@/components/ui/section-card` sebagai wadah panel.

**Catatan PII.** NIP boleh muncul di panel detail: halaman ini terkunci
`SUPER_ADMIN`/`ADMIN`, dan `peta-jabatan-view.tsx:36-38` sudah menampilkan NIP
di halaman setara. NIP **tidak** ditulis ke label node bagan maupun tooltip —
label bagan hanya nama.

#### (c) Daftar pendamping

Nested `<ul>` dengan `<details>`/`<summary>` per node bercabang, memuat pohon
yang sama.

Ini **bukan** hiasan. Isi canvas ECharts tidak terbaca screen reader dan tidak
bisa di-tab; daftar inilah yang memenuhi syarat aksesibilitas di `CLAUDE.md`
("Jaga semantic HTML, label, keyboard/focus"). Wrapper `EChart` memang memberi
`role="img"` + `aria-label`, tetapi itu hanya meringkas, tidak menggantikan
kemampuan menelusuri.

Node `SATKER` membawa `id={"unit-" + meta.unitKerjaId}` dan `scroll-mt-24` —
lihat §5.6.

Setiap baris daftar juga bisa diklik untuk mengisi panel detail, sehingga
pengguna keyboard punya jalur setara pengguna mouse.

### 5.6 Jaga kontrak deep link global search

`src/components/layout/global-search-config.ts:79-88` menautkan setiap hasil
unit kerja ke `/unit-kerja#unit-<id>`:

```ts
targets.push({
  id: `unit-kerja:${id}`,
  href: `/unit-kerja#unit-${id}`,
  label,
  hint: str(record.code),
});
```

Sumbernya `/api/v1/unit-kerja` — **seluruh** unit kerja, sementara pohon hanya
memuat unit yang punya `kodeBps` atau pegawai aktif. Tanpa penanganan, tautan
untuk unit di luar pohon akan mendarat di halaman tanpa target gulir.

Penanganannya: `PohonUnitKerja` mengisi `unitTanpaData` dengan unit dari
`loadUnitKerja()` yang `id`-nya tidak muncul sebagai node `SATKER`. View
merender daftar itu sebagai cabang terpisah di **daftar pendamping** — judul
`Tanpa pegawai dan tanpa kode BPS` — tetap dengan `id="unit-<id>"` dan
`scroll-mt-24`. Cabang ini **tidak** masuk ke bagan.

Anchor `id="unit-<id>"` pada baris satker adalah kontrak yang sudah ada
(`page.tsx:66` saat ini). Pertahankan formatnya persis.

`tests/global-search.test.ts` menguji sisi konfigurasi pencarian dan harus tetap
hijau tanpa diubah.

### 5.7 TIDAK DIUBAH — `src/app/(dashboard)/unit-kerja/kepala-edit-drawer.tsx`

Berkas ini **tidak disentuh sama sekali**. Yang berubah hanya tempat
pemasangannya (panel detail, bukan sel tabel) dan nilai prop `pegawaiOptions`:
diisi `satkerMeta[unitKerjaId].pegawaiOptions` — pegawai satker terpilih saja,
bukan seluruh 193 pegawai aktif. Ini kebetulan memperbaiki pilihan yang
sebelumnya terlalu luas tanpa mengubah satu baris pun di komponennya.

Prop yang dibutuhkan komponen, verbatim dari berkasnya:

```ts
unitKerjaId: string;
unitKerjaName: string;
currentKepalaId: string | null;
pegawaiOptions: Array<{ id: string; namaLengkap: string }>;
```

Drawer mengirim `PATCH /api/v1/unit-kerja/:id` body `{ kepalaId }` dan memakai
`refresh: true`, jadi Server Component akan dimuat ulang setelah simpan — tidak
perlu penanganan state tambahan.

---

## 6. Yang sengaja TIDAK dikerjakan

- CRUD unit kerja, pindah induk, atur urutan. Ditunda ke iterasi tulis.
- Perbaikan tiga cacat berikut. Ketiganya nyata dan sudah diverifikasi, tetapi
  baru berbahaya saat UI tulis membukanya — kerjakan bersama iterasi itu, bukan
  sekarang:
  - `UpdateUnitKerja.ts` menerima `parentId` **tanpa cek siklus**. Menetapkan
    induk sebuah node ke keturunannya sendiri membentuk siklus; pembangun pohon
    rekursif akan menggantung.
  - `UpdateUnitKerja.ts` masih menerima `kepalaId`, artinya `PATCH` biasa bisa
    memberi scope KEPALA. Di `359791b` jalur itu sengaja dipersempit ke route
    `/kepala` tersendiri berikut audit log.
  - `DeleteUnitKerja.ts` **tanpa cek anak maupun pegawai**. Soft delete unit
    berisi pegawai meninggalkan orang yang menunjuk ke unit yang sudah hilang
    dari pohon.
- Menyelaraskan dengan `TandaiSlotKepala` / `TetapkanKepalaSatker` dari
  `feat/periode-perencanaan`.
- Test komponen React. `vitest.config.ts` hanya menyertakan
  `tests/**/*.test.ts` (bukan `.tsx`), jadi verifikasi UI dilakukan manual.

---

## 7. Risiko

Commit `359791b` di `feat/periode-perencanaan` **menghapus**
`src/app/(dashboard)/unit-kerja/page.tsx` dan
`src/app/(dashboard)/unit-kerja/kepala-edit-drawer.tsx`. Bila branch itu
di-merge, halaman yang dibangun desain ini bentrok tepat di kedua berkas
tersebut. Penyelesaiannya adalah keputusan produk — halaman mana yang menang —
bukan sesuatu yang boleh diputuskan sendiri saat resolusi konflik. **Laporkan,
jangan pilih sendiri.**

---

## 8. Test

Berkas baru `tests/pohon-unit-kerja.test.ts`, mengikuti pola
`tests/peta-jabatan.test.ts`: `node:assert/strict` + `describe`/`it` dari
`vitest`, objek fixture literal, tanpa database, tanpa mock framework.

Loader disuntik langsung sebagai fungsi:

```ts
const useCase = new PohonUnitKerja(
  async () => petaJabatanPalsu,
  async () => unitKerjaPalsu
);
const hasil = unwrap(await useCase.execute({ tahun: 2025 }));
```

`unwrap` dari `../src/interface-adapters/http/unwrap`.

Fixture minimum: dua satker, dengan formasi yang mencakup `JPT`,
`ADMINISTRATOR`, `PENGAWAS`, `FUNGSIONAL` (dua jenjang berbeda), `FUNGSIONAL`
dengan `jenjangJabatan: null`, dan `PELAKSANA`; ditambah isi di keempat
keranjang luar formasi pada salah satu satker.

Kasus yang wajib ada:

1. **Peleburan pita struktural** — formasi `JPT`, `ADMINISTRATOR`, dan
   `PENGAWAS` berakhir di satu node pita berlabel `Struktural`.
2. **Pemecahan fungsional per jenjang** — dua jenjang berbeda menghasilkan dua
   pita terpisah dengan label `Fungsional <jenjang>`.
3. **Jenjang kosong** — `jenjangJabatan: null` masuk pita
   `Fungsional (jenjang belum diisi)`, bukan digabung ke jenjang lain dan bukan
   dibuang.
4. **Urutan deterministik** — jalankan use case dua kali dengan urutan
   `formasi[]` masukan yang diacak; urutan pita keluaran identik dan sesuai
   tabel di §5.1.
5. **Node kosong tidak dirender** — formasi tanpa pegawai, pita yang seluruh
   formasinya kosong, dan cabang luar formasi tanpa pegawai tidak muncul di
   `anak`.
6. **Keempat keranjang muncul** — `belumTerpetakan`, `konflik`, `tugasBelajar`,
   `statusTidakLengkap` masing-masing jadi node `LUAR_FORMASI` dengan label
   sesuai tabel di §5.1.
7. **Konservasi pegawai** — `jumlahPegawai` pada node `SATKER` sama persis
   dengan jumlah daun berkind `PEGAWAI` di subtree-nya. Inilah yang membuktikan
   tidak ada pegawai yang jatuh dari pohon. Tulis helper rekursif penghitung
   daun di dalam test; jangan pakai angka dari use case untuk memverifikasi
   dirinya sendiri.
8. **Satker kosong** — satker tanpa formasi dan tanpa pegawai menghasilkan node
   `SATKER` dengan `anak: []` dan `jumlahPegawai: 0`, bukan error dan bukan
   dihilangkan.
9. **`satkerMeta`** — `kepalaNama` terisi dari `loadUnitKerja()`; satker yang
   tidak ada di daftar itu menghasilkan `kepalaId: null` dan `kepalaNama: null`
   tanpa melempar.
10. **`pegawaiOptions`** — terdeduplikasi (pegawai yang muncul di dua formasi
    hanya sekali) dan terurut menurut `namaLengkap`.
11. **`unitTanpaData`** — unit dari `loadUnitKerja()` yang tidak muncul sebagai
    node `SATKER` masuk ke daftar ini; unit yang muncul tidak masuk.
12. **Keunikan `id` node** — kumpulkan seluruh `id` di pohon, pastikan tidak ada
    duplikat. Ini yang menjaga peta `id → node` di view tetap benar. Sertakan
    fixture dengan satu pegawai yang muncul di dua cabang berbeda.
13. **`ringkasan`** — `totalSatker`, `totalFormasi`, `totalPegawai`, dan
    `totalLuarFormasi` cocok dengan hitungan manual atas fixture.

---

## 9. Verifikasi

Jalankan berurutan, dari yang paling sempit ke paling luas:

```bash
pnpm test tests/pohon-unit-kerja.test.ts
pnpm test tests/peta-jabatan.test.ts tests/global-search.test.ts tests/breadcrumb-config.test.ts
pnpm test
pnpm type-check
pnpm lint
```

Baseline worktree ini sebelum perubahan: **48 berkas lulus, 1 dilewati; 354
test lulus, 1 dilewati.** Angka itu tidak boleh turun.

### Pemeriksaan manual

`pnpm dev`, buka `/unit-kerja` sebagai `SUPER_ADMIN` atau `ADMIN`:

- Bagan tampil; hanya node satker terbuka di awal.
- Klik node memekarkan satu cabang **dan** mengisi panel detail.
- Zoom dan pan bekerja. Bagan tidak memaksa `body` menggulir horizontal.
- Tab keyboard menelusuri daftar pendamping; `<summary>` bisa dibuka dengan
  Enter dan Space; fokus terlihat jelas.
- `/unit-kerja#unit-<id>` menggulir ke satker yang benar. Uji juga untuk unit
  yang hanya ada di cabang "Tanpa pegawai dan tanpa kode BPS".
- Drawer kepala terbuka dari panel detail, menyimpan seperti sebelumnya, dan
  halaman menyegar sendiri. Pilihan pegawainya terbatas pada satker terpilih.
- Aktifkan `prefers-reduced-motion` di DevTools — animasi bagan mati lewat
  jalur `reducedMotion` yang sudah ada di wrapper.
- Periksa mode gelap dan terang: warna node terbaca di keduanya.
- Periksa lebar sempit (375px): panel detail menumpuk di bawah bagan, tidak ada
  konten terpotong.

### Definition of Done

Mengikuti `CLAUDE.md`:

- Requirement §3 terpenuhi tanpa perubahan di luar berkas yang disebut §5.
- Semua kasus test §8 ada dan lulus.
- `pnpm type-check` dan `pnpm lint` bersih.
- Diff tidak memuat secret, `.env`, PII, atau perubahan milik orang lain.
- Laporan akhir menyebut berkas yang berubah, perintah yang benar-benar
  dijalankan beserta hasilnya, dan setiap langkah yang dilewati beserta
  alasannya.
