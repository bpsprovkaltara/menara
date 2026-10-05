# Gerbang Petugas Layanan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menara dapat memutuskan, untuk satu satuan kerja pada satu tanggal, apakah antrean layanan kepegawaian terbuka dan siapa petugasnya; menetapkan jalur tiket baru (satuan kerja atau provinsi) beserta petugas yang dikecualikan; dan menilai siapa yang boleh melihat atau menjawab tiket.

**Architecture:** Aturan gerbang dan akses adalah fungsi murni di `src/core/services/gerbang-layanan.ts`. Use case `NilaiGerbangLayanan` memuat konteks satu satuan kerja lewat port lalu memanggil fungsi itu. Adapter Prisma membaca jabatan Kepala Subbagian Umum dari `jabatanKetuaId` tim organik Subbagian Umum (ADR 0014), pemangku jabatan itu dari `Pegawai.jabatanId`, dan keanggotaan Tim SDM yang berlaku. Tim SDM adalah baris `tim_kerja` berfungsi `SDM`, cakupan provinsi, tanpa `jabatanKetuaId`, dibuat lewat seed idempoten. Irisan ini tidak membuat tabel tiket dan tidak menambah halaman.

**Tech Stack:** Next.js 16.3.3 App Router, React 19.2.8, TypeScript strict, Prisma 7.8 + `@prisma/adapter-pg`, PostgreSQL, Vitest 4 (environment Node), pnpm 10.30.0.

**Spec:** `docs/superpowers/specs/2026-09-26-layanan-kepegawaian-keputusan.md` bagian 3, 4 (termasuk tambahan keputusan 26 September 2026), dan 9 butir 1. Bagian 2, 5, 6, 7, dan 9 butir 2–3 tidak dikerjakan di rencana ini.

## Global Constraints

- Satker = satuan kerja = unit kerja = BPS Provinsi dan BPS Kabupaten/Kota. Alamat pegawai hanya `Pegawai.unitKerjaId`. Baris `unit_kerja` dengan `jenisSatker` null bukan satuan kerja.
- Bagian Umum dan Subbagian Umum tetap tim organik. Jangan jadikan mereka baris `unit_kerja`.
- Kata "sub-unit" dilarang di layar, dokumen, dan komentar baru.
- Tim SDM adalah tim fungsi di BPS Provinsi saja. Dasarnya **tidak diatur**. Kabupaten dan kota tidak punya Tim SDM.
- Petugas kabupaten/kota adalah pegawai berstatus `AKTIF` yang beralamat di satuan kerja itu dan `jabatanId`-nya sama dengan `jabatanKetuaId` tim organik Subbagian Umum. Anggota lain Subbagian Umum bukan petugas. Jangan mencari jabatan lewat string nama.
- Petugas provinsi adalah anggota Tim SDM yang keanggotaannya dan timnya berlaku pada tanggal itu, pegawainya `AKTIF`, dan masih beralamat di BPS Provinsi. Ketua tidak wajib ada.
- Status `CUTI` bukan `AKTIF`. Petugas yang sedang cuti tidak dihitung, sama seperti `nilaiKelayakanKetuaTim`. Satuan kerja yang Kepala Subbagian Umumnya sedang cuti antreannya tertutup.
- **ADMIN provinsi** = peran ADMIN dan pegawainya beralamat di satuan kerja `PROVINSI`. Akun ADMIN tanpa pegawai atau beralamat di kabupaten/kota bukan ADMIN provinsi.
- ADMIN provinsi melihat tiket jalur satuan kerja dan tidak menjawabnya. Tiket jalur provinsi dilihat dan dijawab ADMIN provinsi yang bukan petugas dikecualikan.
- Petugas yang dikecualikan = snapshot petugas saat tiket dibuat, digabung dengan petugas saat ini. Snapshot tidak pernah dikurangi.
- Pemilik selalu melihat tiketnya dan tidak pernah menjawabnya.
- Tiket yang pemiliknya petugas antrean satuan kerjanya otomatis menjadi jalur provinsi.
- SUPER_ADMIN, Kepala BPS Provinsi, Kepala BPS Kabupaten/Kota, dan Kepala Bagian Umum tidak membaca tiket orang lain, walaupun akunnya juga ADMIN provinsi.
- Antrean tertutup berarti tiket tidak dapat dibuat. Tidak ada jalur provinsi pengganti.
- Domain (`src/core/`) tidak mengimpor Prisma Client. Enum dari `@/generated/prisma/enums` boleh (lihat `eslint.legacy-allowlist.mjs`).
- Jangan jalankan `pnpm db:migrate`, `db:push`, `db:seed`, atau SQL. Jangan membaca `.env`.
- Jangan mencetak nama atau NIP pegawai.
- TDD: tes ditulis lebih dulu dan terlihat gagal sebelum implementasi.
- Vitest tidak memeriksa tipe. Setiap task wajib lulus `pnpm type-check`, bukan hanya tes.
- Langkah commit di bawah dijalankan pemilik repo. Agent tidak commit, push, atau merge kecuali pemilik meminta eksplisit pada langkah itu.
- Gerbang tiap task: perintah tes yang disebut task itu, lalu `pnpm type-check`. `pnpm lint` pada task yang menyentuh `src/`.

---

## Di luar rencana ini

- Irisan 2 (konsultasi, permintaan, pemberitahuan) dan irisan 3 (pustaka) punya rencana sendiri. Jangan membuat `Tiket`, route `/saya`, atau entri peraturan di sini.
- Irisan 2 wajib menyimpan `jalur` dan `dikecualikanPegawaiIds` hasil `tetapkanJalurTiket` pada tiket saat dibuat, dan membangun pemuat `PembacaTiket` (turunan `adminProvinsi`, `kepalaSatker`, `kepalaBagianUmum` dari data akun dan jabatan). Irisan ini hanya menyediakan aturannya.
- Batas yang diketahui: ADMIN dapat memasukkan Kepala Bagian Umum ke Tim SDM. Orang itu lalu dihitung sebagai petugas, tetapi `bolehMelihatTiket` menolaknya. Penjagaan saat menambah anggota diputuskan di irisan 2.

## Identitas Tim SDM terlindungi oleh kode yang sudah ada

Tidak perlu penjaga baru:

- `CreateTimKerja` tidak menerima `kodeEksternal`, dan `UpdateTimKerja` tidak mengubah `kodeEksternal` maupun `fungsiTimId`. Tim yang dibuat lewat UI tidak bisa menyamar sebagai `TIM_SDM`.
- Indeks unik parsial `tim_kerja_kode_eksternal_key` mencegah dua `TIM_SDM` yang hidup.
- `DeleteTimKerja` menolak bila masih ada anggota aktif. Bila tim kosong dihapus, gerbang provinsi tertutup (`TIM_SDM_KOSONG`), dan seed berikutnya memulihkannya. Gagalnya tertutup, bukan terbuka.
- `TambahkanAnggotaTim` hanya menerima satuan kerja dalam cakupan tim, dan pegawai yang beralamat di satuan kerja itu.

## File Structure

**Dibuat**

- `src/core/services/gerbang-layanan.ts` — aturan murni gerbang, jalur tiket, lihat, jawab, dan syarat pembaca tiket provinsi.
- `src/core/repositories/IGerbangLayananQuery.ts` — port konteks satu satuan kerja.
- `src/core/use-cases/layanan/NilaiGerbangLayanan.ts` — use case yang mengembalikan `GerbangAntrean`.
- `src/infrastructure/database/repositories/PrismaGerbangLayananQuery.ts` — query dan pemetaan baris Prisma ke konteks.
- `src/application/composition/layanan.ts` — `resolveNilaiGerbangLayananUseCase`.
- `prisma/seed-data/tim-sdm.json` — identitas Tim SDM.
- `tests/gerbang-layanan.test.ts`
- `tests/tim-sdm-seed.test.ts`
- `tests/nilai-gerbang-layanan.test.ts`

**Diubah**

- `prisma/seed-data/fungsi-tim.json` — tambah kode `SDM`.
- `prisma/seed.ts` — upsert Tim SDM setelah tim organik; slot KETUA/ANGGOTA ikut `petakanSlotTimOrganik`.

## Kosakata

| Nama | Arti |
|---|---|
| `KODE_FUNGSI_TIM_SDM` | `"SDM"` |
| `KODE_EKSTERNAL_TIM_SDM` | `"TIM_SDM"` |
| `KODE_EKSTERNAL_SUBBAGIAN_UMUM` | `"92810"`, tim organik Subbagian Umum di `prisma/seed-data/tim-organik.json` |
| `GerbangAntrean` | Antrean terbuka plus daftar petugas, atau tertutup plus alasan |
| `GerbangTerbuka` | Varian terbuka. Satu-satunya yang diterima `tetapkanJalurTiket` |
| `JalurTiket` | `"SATKER"` (dijawab petugas satuan kerja) atau `"PROVINSI"` (dijawab ADMIN provinsi) |
| `dikecualikanPegawaiIds` | Snapshot petugas saat tiket jalur provinsi dibuat |
| `adminProvinsi` | Peran ADMIN dan pegawainya beralamat di satuan kerja `PROVINSI` |

---

### Task 1: Gerbang antrean

**Files:**

- Create: `src/core/services/gerbang-layanan.ts`
- Test: `tests/gerbang-layanan.test.ts`

**Interfaces:**

- Consumes: `JenisSatker` dari `@/generated/prisma/enums`
- Produces: `gerbangAntrean(konteks: KonteksGerbang): GerbangAntrean`, tipe `KonteksGerbang`, `PetugasLayanan`, `GerbangAntrean`, `GerbangTerbuka`, dan tiga konstanta di tabel kosakata

- [ ] **Step 1: Write the failing test**

Buat `tests/gerbang-layanan.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  gerbangAntrean,
  type KonteksGerbang,
} from "../src/core/services/gerbang-layanan";

const kabupaten: KonteksGerbang = {
  jenisSatker: "KABUPATEN",
  jabatanKepalaSubbagianTerdata: true,
  pemangkuSubbagian: [],
  anggotaTimSdm: [],
};

describe("gerbangAntrean", () => {
  it("kabupaten tanpa pemangku aktif tertutup, anggota Tim SDM tidak mengisi", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        pemangkuSubbagian: [{ pegawaiId: "kasub-cuti", aktif: false }],
        anggotaTimSdm: [{ pegawaiId: "anggota-sdm", berlaku: true }],
      }),
      { terbuka: false, alasan: "KEPALA_SUBBAGIAN_KOSONG", petugas: [] },
    );
  });

  it("kabupaten tertutup bila jabatan Kepala Subbagian Umum tidak terdata", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        jabatanKepalaSubbagianTerdata: false,
        pemangkuSubbagian: [{ pegawaiId: "kasub", aktif: true }],
      }),
      {
        terbuka: false,
        alasan: "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA",
        petugas: [],
      },
    );
  });

  it("kota dijawab pemangku aktif, tanpa duplikat", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        jenisSatker: "KOTA",
        pemangkuSubbagian: [
          { pegawaiId: "kasub", aktif: true },
          { pegawaiId: "kasub", aktif: true },
          { pegawaiId: "nonaktif", aktif: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "kasub", kapasitas: "KEPALA_SUBBAGIAN_UMUM" }],
      },
    );
  });

  it("provinsi terbuka bila ada anggota berlaku, tanpa ketua, walau katalog tidak lengkap", () => {
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianTerdata: false,
        pemangkuSubbagian: [{ pegawaiId: "kasub-salah-tempat", aktif: true }],
        anggotaTimSdm: [
          { pegawaiId: "anggota", berlaku: true },
          { pegawaiId: "keluar", berlaku: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "anggota", kapasitas: "ANGGOTA_TIM_SDM" }],
      },
    );
  });

  it("provinsi tanpa anggota berlaku tertutup", () => {
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianTerdata: true,
        pemangkuSubbagian: [{ pegawaiId: "kasub", aktif: true }],
        anggotaTimSdm: [{ pegawaiId: "keluar", berlaku: false }],
      }),
      { terbuka: false, alasan: "TIM_SDM_KOSONG", petugas: [] },
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/gerbang-layanan.test.ts`

Expected: FAIL, modul `gerbang-layanan` tidak ditemukan.

- [ ] **Step 3: Write minimal implementation**

Buat `src/core/services/gerbang-layanan.ts`:

```ts
import type { JenisSatker } from "@/generated/prisma/enums";

export const KODE_FUNGSI_TIM_SDM = "SDM";
export const KODE_EKSTERNAL_TIM_SDM = "TIM_SDM";
/** Tim organik Subbagian Umum (ADR 0014). `jabatanKetuaId`-nya = jabatan Kepala Subbagian Umum. */
export const KODE_EKSTERNAL_SUBBAGIAN_UMUM = "92810";

export interface KonteksGerbang {
  jenisSatker: JenisSatker;
  /** Tim organik Subbagian Umum punya `jabatanKetuaId`. Hanya berarti bagi kabupaten/kota. */
  jabatanKepalaSubbagianTerdata: boolean;
  pemangkuSubbagian: Array<{ pegawaiId: string; aktif: boolean }>;
  anggotaTimSdm: Array<{ pegawaiId: string; berlaku: boolean }>;
}

export interface PetugasLayanan {
  pegawaiId: string;
  kapasitas: "KEPALA_SUBBAGIAN_UMUM" | "ANGGOTA_TIM_SDM";
}

export type AlasanAntreanTertutup =
  | "KEPALA_SUBBAGIAN_KOSONG"
  | "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA"
  | "TIM_SDM_KOSONG";

export type GerbangTerbuka = { terbuka: true; petugas: PetugasLayanan[] };

export type GerbangAntrean =
  | GerbangTerbuka
  | { terbuka: false; alasan: AlasanAntreanTertutup; petugas: [] };

function bentukGerbang(
  pegawaiIds: string[],
  kapasitas: PetugasLayanan["kapasitas"],
  alasanKosong: AlasanAntreanTertutup,
): GerbangAntrean {
  const petugas = [...new Set(pegawaiIds)].map((pegawaiId) => ({
    pegawaiId,
    kapasitas,
  }));
  return petugas.length > 0
    ? { terbuka: true, petugas }
    : { terbuka: false, alasan: alasanKosong, petugas: [] };
}

export function gerbangAntrean(konteks: KonteksGerbang): GerbangAntrean {
  if (konteks.jenisSatker === "PROVINSI") {
    return bentukGerbang(
      konteks.anggotaTimSdm.filter((a) => a.berlaku).map((a) => a.pegawaiId),
      "ANGGOTA_TIM_SDM",
      "TIM_SDM_KOSONG",
    );
  }
  if (!konteks.jabatanKepalaSubbagianTerdata) {
    return {
      terbuka: false,
      alasan: "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA",
      petugas: [],
    };
  }
  return bentukGerbang(
    konteks.pemangkuSubbagian.filter((p) => p.aktif).map((p) => p.pegawaiId),
    "KEPALA_SUBBAGIAN_UMUM",
    "KEPALA_SUBBAGIAN_KOSONG",
  );
}
```

Katalog yang tidak lengkap menutup antrean dengan alasan tersendiri, bukan `VALIDATION_ERROR`. Itu masalah data, bukan input pengguna, dan provinsi tidak ikut tertutup karenanya.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/gerbang-layanan.test.ts && pnpm type-check`

Expected: PASS, 5 tes. Type-check bersih.

- [ ] **Step 5: Commit**

```bash
git add src/core/services/gerbang-layanan.ts tests/gerbang-layanan.test.ts
git commit -m "feat: tentukan petugas dan gerbang antrean layanan"
```

---

### Task 2: Jalur tiket, melihat, menjawab, dan pembaca tiket provinsi

**Files:**

- Modify: `src/core/services/gerbang-layanan.ts`
- Test: `tests/gerbang-layanan.test.ts`

**Interfaces:**

- Consumes: `GerbangAntrean`, `GerbangTerbuka`
- Produces:
  - `tetapkanJalurTiket(input: { pemilikPegawaiId: string; kirimKeProvinsi: boolean; gerbang: GerbangTerbuka }): TiketRingkas`
  - `bolehMelihatTiket(tiket: TiketRingkas, pembaca: PembacaTiket, gerbang: GerbangAntrean): boolean`
  - `bolehMenjawabTiket(tiket: TiketRingkas, pembaca: PembacaTiket, gerbang: GerbangAntrean): boolean`
  - `adaPembacaTiketProvinsi(kandidat: readonly PembacaTiket[], gerbangProvinsi: GerbangAntrean): boolean`
  - `TiketRingkas`, `PembacaTiket`, `JalurTiket`

`gerbang` pada `bolehMelihatTiket`/`bolehMenjawabTiket` adalah gerbang **saat ini** dari satuan kerja pemilik tiket. `tiket.dikecualikanPegawaiIds` adalah snapshot dari `tetapkanJalurTiket` saat tiket dibuat.

- [ ] **Step 1: Write the failing test**

Ganti impor di atas `tests/gerbang-layanan.test.ts` menjadi satu impor gabungan:

```ts
import {
  adaPembacaTiketProvinsi,
  bolehMelihatTiket,
  bolehMenjawabTiket,
  gerbangAntrean,
  tetapkanJalurTiket,
  type GerbangTerbuka,
  type KonteksGerbang,
  type PembacaTiket,
  type TiketRingkas,
} from "../src/core/services/gerbang-layanan";
```

Tambahkan di akhir berkas:

```ts
const gerbangKab: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "kasub", kapasitas: "KEPALA_SUBBAGIAN_UMUM" }],
};
const gerbangProv: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "anggota-sdm", kapasitas: "ANGGOTA_TIM_SDM" }],
};

function pembaca(sebagian: Partial<PembacaTiket>): PembacaTiket {
  return {
    pegawaiId: null,
    adminProvinsi: false,
    superAdmin: false,
    kepalaSatker: false,
    kepalaBagianUmum: false,
    ...sebagian,
  };
}

const tiketKab = tetapkanJalurTiket({
  pemilikPegawaiId: "pegawai-kab",
  kirimKeProvinsi: false,
  gerbang: gerbangKab,
});
const tiketKabKeProvinsi = tetapkanJalurTiket({
  pemilikPegawaiId: "pegawai-kab",
  kirimKeProvinsi: true,
  gerbang: gerbangKab,
});
const adminProv = pembaca({ adminProvinsi: true, pegawaiId: "admin-prov" });

describe("tetapkanJalurTiket", () => {
  it("tiket biasa berjalur satuan kerja tanpa pengecualian", () => {
    assert.deepEqual(tiketKab, {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "SATKER",
      dikecualikanPegawaiIds: [],
    });
  });

  it("kirim ke provinsi mencatat petugas saat ini sebagai dikecualikan", () => {
    assert.deepEqual(tiketKabKeProvinsi, {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "PROVINSI",
      dikecualikanPegawaiIds: ["kasub"],
    });
  });

  it("tiket milik petugas otomatis ke provinsi", () => {
    assert.deepEqual(
      tetapkanJalurTiket({
        pemilikPegawaiId: "kasub",
        kirimKeProvinsi: false,
        gerbang: gerbangKab,
      }),
      { pemilikPegawaiId: "kasub", jalur: "PROVINSI", dikecualikanPegawaiIds: ["kasub"] },
    );
  });
});

describe("bolehMelihatTiket dan bolehMenjawabTiket", () => {
  it("pemilik melihat dan tidak menjawab tiketnya; orang lain tidak melihat", () => {
    const pemilik = pembaca({ pegawaiId: "pegawai-kab" });
    for (const tiket of [tiketKab, tiketKabKeProvinsi]) {
      assert.equal(bolehMelihatTiket(tiket, pemilik, gerbangKab), true);
      assert.equal(bolehMenjawabTiket(tiket, pemilik, gerbangKab), false);
    }
    assert.equal(
      bolehMelihatTiket(tiketKab, pembaca({ pegawaiId: "orang-lain" }), gerbangKab),
      false,
    );
  });

  it("pemilik yang ADMIN provinsi tetap tidak menjawab tiket provinsinya", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "admin-prov",
      kirimKeProvinsi: true,
      gerbang: gerbangProv,
    });
    assert.equal(bolehMenjawabTiket(tiket, adminProv, gerbangProv), false);
  });

  it("jalur satuan kerja: petugas menjawab, ADMIN provinsi hanya melihat, ADMIN kabupaten tidak melihat", () => {
    const kasub = pembaca({ pegawaiId: "kasub" });
    const adminKab = pembaca({ pegawaiId: "admin-kab" });
    assert.equal(bolehMelihatTiket(tiketKab, kasub, gerbangKab), true);
    assert.equal(bolehMenjawabTiket(tiketKab, kasub, gerbangKab), true);
    assert.equal(bolehMelihatTiket(tiketKab, adminProv, gerbangKab), true);
    assert.equal(bolehMenjawabTiket(tiketKab, adminProv, gerbangKab), false);
    assert.equal(bolehMelihatTiket(tiketKab, adminKab, gerbangKab), false);
  });

  it("kepala satuan kerja, kepala bagian umum, dan super admin tertutup walau ADMIN provinsi", () => {
    for (const orang of [
      pembaca({ kepalaSatker: true, adminProvinsi: true, pegawaiId: "kepala-bps" }),
      pembaca({ kepalaBagianUmum: true, adminProvinsi: true, pegawaiId: "kabag" }),
      pembaca({ superAdmin: true, adminProvinsi: true, pegawaiId: "super" }),
    ]) {
      for (const tiket of [tiketKab, tiketKabKeProvinsi]) {
        assert.equal(bolehMelihatTiket(tiket, orang, gerbangKab), false);
        assert.equal(bolehMenjawabTiket(tiket, orang, gerbangKab), false);
      }
    }
  });

  it("jalur provinsi: tersembunyi dari kepala subbagian, dijawab ADMIN provinsi termasuk anggota Tim SDM", () => {
    const kasub = pembaca({ pegawaiId: "kasub" });
    const anggotaSdm = pembaca({ adminProvinsi: true, pegawaiId: "anggota-sdm" });
    assert.equal(bolehMelihatTiket(tiketKabKeProvinsi, kasub, gerbangKab), false);
    assert.equal(bolehMenjawabTiket(tiketKabKeProvinsi, kasub, gerbangKab), false);
    assert.equal(bolehMelihatTiket(tiketKabKeProvinsi, adminProv, gerbangKab), true);
    assert.equal(bolehMenjawabTiket(tiketKabKeProvinsi, adminProv, gerbangKab), true);
    assert.equal(bolehMelihatTiket(tiketKabKeProvinsi, anggotaSdm, gerbangKab), true);
  });

  it("tiket milik kepala subbagian dijawab ADMIN provinsi, bukan dirinya", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "kasub",
      kirimKeProvinsi: false,
      gerbang: gerbangKab,
    });
    assert.equal(bolehMenjawabTiket(tiket, pembaca({ pegawaiId: "kasub" }), gerbangKab), false);
    assert.equal(bolehMenjawabTiket(tiket, adminProv, gerbangKab), true);
  });

  it("petugas yang dikecualikan tetap tertutup setelah pindah menjadi ADMIN provinsi", () => {
    const tiket: TiketRingkas = {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "PROVINSI",
      dikecualikanPegawaiIds: ["kasub-lama"],
    };
    const gerbangSekarang: GerbangTerbuka = {
      terbuka: true,
      petugas: [{ pegawaiId: "kasub-baru", kapasitas: "KEPALA_SUBBAGIAN_UMUM" }],
    };
    const kasubLama = pembaca({ adminProvinsi: true, pegawaiId: "kasub-lama" });
    assert.equal(bolehMelihatTiket(tiket, kasubLama, gerbangSekarang), false);
    assert.equal(bolehMenjawabTiket(tiket, kasubLama, gerbangSekarang), false);
  });

  it("anggota Tim SDM yang masuk setelah tiket dibuat juga tertutup", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "pegawai-prov",
      kirimKeProvinsi: true,
      gerbang: gerbangProv,
    });
    const gerbangSekarang: GerbangTerbuka = {
      terbuka: true,
      petugas: [
        ...gerbangProv.petugas,
        { pegawaiId: "anggota-baru", kapasitas: "ANGGOTA_TIM_SDM" },
      ],
    };
    const anggotaBaru = pembaca({ adminProvinsi: true, pegawaiId: "anggota-baru" });
    assert.equal(bolehMelihatTiket(tiket, anggotaBaru, gerbangSekarang), false);
    assert.equal(bolehMelihatTiket(tiket, adminProv, gerbangSekarang), true);
  });
});

describe("adaPembacaTiketProvinsi", () => {
  it("lolos bila ada ADMIN provinsi di luar Tim SDM", () => {
    assert.equal(
      adaPembacaTiketProvinsi(
        [pembaca({ adminProvinsi: true, pegawaiId: "anggota-sdm" }), adminProv],
        gerbangProv,
      ),
      true,
    );
  });

  it("gagal bila kandidat hanya anggota Tim SDM, kepala, atau bukan ADMIN provinsi", () => {
    assert.equal(
      adaPembacaTiketProvinsi(
        [
          pembaca({ adminProvinsi: true, pegawaiId: "anggota-sdm" }),
          pembaca({ adminProvinsi: true, kepalaBagianUmum: true, pegawaiId: "kabag" }),
          pembaca({ adminProvinsi: false, pegawaiId: "admin-kab" }),
          pembaca({ adminProvinsi: false, pegawaiId: null }),
        ],
        gerbangProv,
      ),
      false,
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/gerbang-layanan.test.ts`

Expected: FAIL, `tetapkanJalurTiket` tidak diekspor.

- [ ] **Step 3: Write minimal implementation**

Tambahkan di `src/core/services/gerbang-layanan.ts`:

```ts
export type JalurTiket = "SATKER" | "PROVINSI";

export interface TiketRingkas {
  pemilikPegawaiId: string;
  jalur: JalurTiket;
  /** Snapshot petugas saat tiket dibuat. Disimpan pada tiket, tidak pernah dikurangi. */
  dikecualikanPegawaiIds: readonly string[];
}

export interface PembacaTiket {
  pegawaiId: string | null;
  /** Peran ADMIN dan pegawainya beralamat di satuan kerja PROVINSI. Akun tanpa pegawai: false. */
  adminProvinsi: boolean;
  superAdmin: boolean;
  /** Pemangku Kepala BPS Provinsi atau Kepala BPS Kabupaten/Kota. */
  kepalaSatker: boolean;
  kepalaBagianUmum: boolean;
}

export function tetapkanJalurTiket(input: {
  pemilikPegawaiId: string;
  kirimKeProvinsi: boolean;
  gerbang: GerbangTerbuka;
}): TiketRingkas {
  const petugasIds = idPetugas(input.gerbang);
  const keProvinsi =
    input.kirimKeProvinsi || petugasIds.includes(input.pemilikPegawaiId);
  return {
    pemilikPegawaiId: input.pemilikPegawaiId,
    jalur: keProvinsi ? "PROVINSI" : "SATKER",
    dikecualikanPegawaiIds: keProvinsi ? petugasIds : [],
  };
}

function idPetugas(gerbang: GerbangAntrean): string[] {
  return gerbang.petugas.map((petugas) => petugas.pegawaiId);
}

function tertutupBagi(pembaca: PembacaTiket): boolean {
  return pembaca.superAdmin || pembaca.kepalaSatker || pembaca.kepalaBagianUmum;
}

function termasuk(pembaca: PembacaTiket, pegawaiIds: readonly string[]): boolean {
  return pembaca.pegawaiId !== null && pegawaiIds.includes(pembaca.pegawaiId);
}

function pembacaJalurProvinsi(
  pembaca: PembacaTiket,
  dikecualikan: readonly string[],
): boolean {
  return pembaca.adminProvinsi && !termasuk(pembaca, dikecualikan);
}

function dikecualikanSekarang(tiket: TiketRingkas, gerbang: GerbangAntrean): string[] {
  return [...tiket.dikecualikanPegawaiIds, ...idPetugas(gerbang)];
}

export function bolehMelihatTiket(
  tiket: TiketRingkas,
  pembaca: PembacaTiket,
  gerbang: GerbangAntrean,
): boolean {
  if (pembaca.pegawaiId === tiket.pemilikPegawaiId) return true;
  if (tertutupBagi(pembaca)) return false;
  if (tiket.jalur === "SATKER") {
    return pembaca.adminProvinsi || termasuk(pembaca, idPetugas(gerbang));
  }
  return pembacaJalurProvinsi(pembaca, dikecualikanSekarang(tiket, gerbang));
}

export function bolehMenjawabTiket(
  tiket: TiketRingkas,
  pembaca: PembacaTiket,
  gerbang: GerbangAntrean,
): boolean {
  if (pembaca.pegawaiId === tiket.pemilikPegawaiId) return false;
  if (tertutupBagi(pembaca)) return false;
  if (tiket.jalur === "SATKER") return termasuk(pembaca, idPetugas(gerbang));
  return pembacaJalurProvinsi(pembaca, dikecualikanSekarang(tiket, gerbang));
}

/** Syarat spec §4: tiket provinsi dari pegawai provinsi harus punya pembaca. */
export function adaPembacaTiketProvinsi(
  kandidat: readonly PembacaTiket[],
  gerbangProvinsi: GerbangAntrean,
): boolean {
  const dikecualikan = idPetugas(gerbangProvinsi);
  return kandidat.some(
    (orang) => !tertutupBagi(orang) && pembacaJalurProvinsi(orang, dikecualikan),
  );
}
```

Perilaku yang dikunci tes, jangan diubah saat merapikan:

- Pemilik selalu melihat tiketnya dan tidak pernah menjawabnya, apa pun perannya.
- `tertutupBagi` mengalahkan `adminProvinsi`.
- Jalur satuan kerja: petugas saat ini melihat dan menjawab. ADMIN provinsi hanya melihat. ADMIN lain tidak melihat.
- Jalur provinsi: pengecualian = snapshot ∪ petugas saat ini. ADMIN provinsi di luar pengecualian melihat dan menjawab, termasuk anggota Tim SDM untuk tiket kabupaten/kota.
- `adaPembacaTiketProvinsi` memakai aturan yang sama dengan `bolehMelihatTiket`, bukan logika terpisah.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/gerbang-layanan.test.ts && pnpm type-check`

Expected: PASS. Tes Task 1 tetap hijau.

- [ ] **Step 5: Commit**

```bash
git add src/core/services/gerbang-layanan.ts tests/gerbang-layanan.test.ts
git commit -m "feat: jalur tiket dan batas yang melihat serta menjawab tiket layanan"
```

---

### Task 3: Seed fungsi dan definisi Tim SDM

**Files:**

- Modify: `prisma/seed-data/fungsi-tim.json`
- Create: `prisma/seed-data/tim-sdm.json`
- Modify: `prisma/seed.ts`
- Test: `tests/tim-sdm-seed.test.ts`

**Interfaces:**

- Consumes: `KODE_EKSTERNAL_TIM_SDM`, `KODE_FUNGSI_TIM_SDM`, `KODE_EKSTERNAL_SUBBAGIAN_UMUM` dari Task 1. `putuskanUpsertTimOrganik` dan `petakanSlotTimOrganik` dari `prisma/seed-tim-organik.ts`. `stableUuid` dan `load` di `prisma/seed.ts`.
- Produces: baris `fungsi_tim` kode `SDM` dan baris `tim_kerja` `kodeEksternal = "TIM_SDM"` beserta slot KETUA/ANGGOTA, setelah seed dijalankan pemilik repo. Rencana ini tidak menjalankan seed.

Pemetaannya terlalu sederhana untuk modul sendiri. Tes cukup mengunci isi JSON terhadap konstanta domain, supaya seed dan gerbang tidak menyimpang.

- [ ] **Step 1: Write the failing test**

Buat `tests/tim-sdm-seed.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import fungsiTim from "../prisma/seed-data/fungsi-tim.json";
import timOrganik from "../prisma/seed-data/tim-organik.json";
import timSdm from "../prisma/seed-data/tim-sdm.json";
import {
  KODE_EKSTERNAL_SUBBAGIAN_UMUM,
  KODE_EKSTERNAL_TIM_SDM,
  KODE_FUNGSI_TIM_SDM,
} from "../src/core/services/gerbang-layanan";

describe("seed Tim SDM", () => {
  it("fungsi SDM ada di katalog fungsi", () => {
    assert.deepEqual(
      fungsiTim.find((row) => row.kode === KODE_FUNGSI_TIM_SDM),
      { kode: "SDM", nama: "Tim SDM", sortOrder: 80 },
    );
  });

  it("Tim SDM tim fungsi provinsi tanpa jabatan ketua", () => {
    assert.deepEqual(timSdm, {
      kodeEksternal: KODE_EKSTERNAL_TIM_SDM,
      nama: "Tim SDM",
      fungsiTim: KODE_FUNGSI_TIM_SDM,
      berlakuPadaJenisSatker: ["PROVINSI"],
    });
  });

  it("kode tim organik Subbagian Umum cocok dengan konstanta gerbang", () => {
    assert.equal(
      timOrganik.find((row) => row.nama === "Subbagian Umum")?.kodeEksternal,
      KODE_EKSTERNAL_SUBBAGIAN_UMUM,
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/tim-sdm-seed.test.ts`

Expected: FAIL, `tim-sdm.json` belum ada.

- [ ] **Step 3: Write minimal implementation**

Tambahkan objek terakhir di `prisma/seed-data/fungsi-tim.json`:

```json
{ "kode": "SDM", "nama": "Tim SDM", "sortOrder": 80 }
```

Buat `prisma/seed-data/tim-sdm.json`:

```json
{
  "kodeEksternal": "TIM_SDM",
  "nama": "Tim SDM",
  "fungsiTim": "SDM",
  "berlakuPadaJenisSatker": ["PROVINSI"]
}
```

Di `prisma/seed.ts`, sisipkan blok berikut tepat **setelah** loop tim organik (setelah `console.log(\`  ✓ tim_organik: ...\`)`) dan **sebelum** katalog jabatan penugasan (8e). Pastikan `JenisSatker` sudah diimpor dari `../src/generated/prisma/enums`; tambahkan bila belum.

```ts
  // 8d'. Tim SDM — tim fungsi provinsi tanpa jabatan ketua. Dasar: tidak diatur.
  const timSdmSeed = load<{
    kodeEksternal: string;
    nama: string;
    fungsiTim: string;
    berlakuPadaJenisSatker: JenisSatker[];
  }>("tim-sdm.json");
  const fungsiSdm = await prisma.fungsiTim.findFirst({
    where: { kode: timSdmSeed.fungsiTim, deletedAt: null },
    select: { id: true },
  });
  if (!fungsiSdm) {
    throw new Error(`Fungsi tim "${timSdmSeed.fungsiTim}" tidak ditemukan.`);
  }
  const timSdmSeedId = stableUuid("tim-kerja", timSdmSeed.kodeEksternal);
  const [timSdmAktif, timSdmDeterministik] = await Promise.all([
    prisma.timKerja.findFirst({
      where: { kodeEksternal: timSdmSeed.kodeEksternal, deletedAt: null },
      select: { id: true },
    }),
    prisma.timKerja.findUnique({
      where: { id: timSdmSeedId },
      select: { id: true },
    }),
  ]);
  const timSdmUpsert = putuskanUpsertTimOrganik({
    seedId: timSdmSeedId,
    activeRow: timSdmAktif,
    deterministicRow: timSdmDeterministik,
  });
  const timSdmData = {
    kodeEksternal: timSdmSeed.kodeEksternal,
    nama: timSdmSeed.nama,
    fungsiTimId: fungsiSdm.id,
    jabatanKetuaId: null,
    berlakuPadaJenisSatker: timSdmSeed.berlakuPadaJenisSatker,
    deletedAt: null,
  };
  if (timSdmUpsert.action === "update") {
    await prisma.timKerja.update({ where: { id: timSdmUpsert.id }, data: timSdmData });
  } else {
    await prisma.timKerja.create({ data: { id: timSdmUpsert.id, ...timSdmData } });
  }
  console.log("  ✓ tim_sdm: 1");
```

Lalu ubah argumen pertama `petakanSlotTimOrganik` yang sudah ada dari `timOrganikTersimpan` menjadi `[...timOrganikTersimpan, { id: timSdmUpsert.id }]`. Tim SDM memakai slot KETUA/ANGGOTA supaya ketua dapat ditunjuk kemudian. Gerbang tidak membaca slot itu.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/tim-sdm-seed.test.ts tests/tim-organik-seed.test.ts && pnpm type-check`

Expected: PASS. Tes tim organik yang sudah ada tetap hijau. Type-check bersih, termasuk `prisma/seed.ts`. Jangan menjalankan `pnpm db:seed`.

- [ ] **Step 5: Commit**

```bash
git add prisma/seed-data/fungsi-tim.json prisma/seed-data/tim-sdm.json prisma/seed.ts tests/tim-sdm-seed.test.ts
git commit -m "feat: seed Tim SDM sebagai tim fungsi provinsi"
```

---

### Task 4: Use case nilai gerbang

**Files:**

- Create: `src/core/repositories/IGerbangLayananQuery.ts`
- Create: `src/core/use-cases/layanan/NilaiGerbangLayanan.ts`
- Test: `tests/nilai-gerbang-layanan.test.ts`

**Interfaces:**

- Consumes: `gerbangAntrean`, `GerbangAntrean`, `KonteksGerbang`
- Produces:
  - `IGerbangLayananQuery.muatKonteks(satkerId: string): Promise<KonteksGerbang | null>`. `null` = tidak ada, sudah dihapus, atau bukan satuan kerja.
  - `new NilaiGerbangLayanan(query).execute({ satkerId }): Promise<Result<GerbangAntrean, DomainError>>`

- [ ] **Step 1: Write the failing test**

Buat `tests/nilai-gerbang-layanan.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { NilaiGerbangLayanan } from "../src/core/use-cases/layanan/NilaiGerbangLayanan";
import type { IGerbangLayananQuery } from "../src/core/repositories/IGerbangLayananQuery";
import type { KonteksGerbang } from "../src/core/services/gerbang-layanan";

function query(konteks: KonteksGerbang | null): IGerbangLayananQuery {
  return { muatKonteks: async () => konteks };
}

describe("NilaiGerbangLayanan", () => {
  it("satuan kerja yang tidak ada menghasilkan NOT_FOUND", async () => {
    const hasil = await new NilaiGerbangLayanan(query(null)).execute({
      satkerId: "tidak-ada",
    });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "NOT_FOUND");
  });

  it("mengembalikan gerbang dari konteks", async () => {
    const hasil = await new NilaiGerbangLayanan(
      query({
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianTerdata: true,
        pemangkuSubbagian: [],
        anggotaTimSdm: [{ pegawaiId: "anggota", berlaku: true }],
      }),
    ).execute({ satkerId: "kaltara" });
    assert.deepEqual(hasil.ok ? hasil.value : hasil, {
      terbuka: true,
      petugas: [{ pegawaiId: "anggota", kapasitas: "ANGGOTA_TIM_SDM" }],
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/nilai-gerbang-layanan.test.ts`

Expected: FAIL, modul use case tidak ditemukan.

- [ ] **Step 3: Write minimal implementation**

`src/core/repositories/IGerbangLayananQuery.ts`:

```ts
import type { KonteksGerbang } from "@/core/services/gerbang-layanan";

export interface IGerbangLayananQuery {
  /** `null` bila satuan kerja tidak ada, sudah dihapus, atau `jenisSatker`-nya kosong. */
  muatKonteks(satkerId: string): Promise<KonteksGerbang | null>;
}
```

`src/core/use-cases/layanan/NilaiGerbangLayanan.ts`:

```ts
import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import { NotFoundError, type DomainError } from "@/core/errors/domain-error";
import { gerbangAntrean, type GerbangAntrean } from "@/core/services/gerbang-layanan";
import { err, ok, type Result } from "@/shared-kernel/result";

export class NilaiGerbangLayanan {
  constructor(private readonly query: IGerbangLayananQuery) {}

  async execute(input: {
    satkerId: string;
  }): Promise<Result<GerbangAntrean, DomainError>> {
    const konteks = await this.query.muatKonteks(input.satkerId);
    if (!konteks) return err(new NotFoundError("Satuan kerja tidak ditemukan"));
    return ok(gerbangAntrean(konteks));
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/nilai-gerbang-layanan.test.ts && pnpm type-check && pnpm lint`

Expected: PASS, 2 tes. Type-check dan lint bersih.

- [ ] **Step 5: Commit**

```bash
git add src/core/repositories/IGerbangLayananQuery.ts src/core/use-cases/layanan/NilaiGerbangLayanan.ts tests/nilai-gerbang-layanan.test.ts
git commit -m "feat: nilai gerbang layanan dari konteks satuan kerja"
```

---

### Task 5: Query Prisma dan composition

**Files:**

- Create: `src/infrastructure/database/repositories/PrismaGerbangLayananQuery.ts`
- Create: `src/application/composition/layanan.ts`
- Test: `tests/nilai-gerbang-layanan.test.ts` (tambah tes pemetaan murni)

**Interfaces:**

- Consumes: `IGerbangLayananQuery`, `KonteksGerbang`, `effectiveOnDate` dari `src/core/use-cases/abk/workforce-snapshot.ts`, tiga konstanta kode dari Task 1
- Produces:
  - `petakanKonteksGerbang(baris: BarisKonteksGerbang, satkerId: string, pada: Date): KonteksGerbang`
  - `class PrismaGerbangLayananQuery implements IGerbangLayananQuery`
  - `resolveNilaiGerbangLayananUseCase(): NilaiGerbangLayanan`

- [ ] **Step 1: Write the failing test**

Tambahkan di `tests/nilai-gerbang-layanan.test.ts`:

```ts
import { petakanKonteksGerbang } from "../src/infrastructure/database/repositories/PrismaGerbangLayananQuery";

describe("petakanKonteksGerbang", () => {
  const pada = new Date("2026-09-26T00:00:00.000Z");
  const awal = new Date("2026-01-01T00:00:00.000Z");
  const kemarin = new Date("2026-09-25T00:00:00.000Z");
  const timBerlaku = { tglMulai: null, tglSelesai: null };
  const diProvinsi = { status: "AKTIF" as const, unitKerjaId: "prov" };

  it("anggota Tim SDM berlaku hanya bila keanggotaan, tim, status, dan alamat semuanya sah", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianId: "jabatan-kasub",
        pemangku: [],
        keanggotaanTimSdm: [
          { pegawaiId: "sah", tglMulai: awal, tglSelesai: null, tim: timBerlaku, pegawai: diProvinsi },
          { pegawaiId: "selesai", tglMulai: awal, tglSelesai: kemarin, tim: timBerlaku, pegawai: diProvinsi },
          {
            pegawaiId: "tim-berakhir",
            tglMulai: awal,
            tglSelesai: null,
            tim: { tglMulai: null, tglSelesai: kemarin },
            pegawai: diProvinsi,
          },
          {
            pegawaiId: "pensiun",
            tglMulai: awal,
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: { status: "PENSIUN", unitKerjaId: "prov" },
          },
          {
            pegawaiId: "pindah",
            tglMulai: awal,
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: { status: "AKTIF", unitKerjaId: "kab" },
          },
        ],
      },
      "prov",
      pada,
    );

    assert.deepEqual(konteks.anggotaTimSdm, [
      { pegawaiId: "sah", berlaku: true },
      { pegawaiId: "selesai", berlaku: false },
      { pegawaiId: "tim-berakhir", berlaku: false },
      { pegawaiId: "pensiun", berlaku: false },
      { pegawaiId: "pindah", berlaku: false },
    ]);
  });

  it("pemangku berstatus selain AKTIF, termasuk CUTI, bukan petugas", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "KABUPATEN",
        jabatanKepalaSubbagianId: "jabatan-kasub",
        pemangku: [
          { id: "masih", status: "AKTIF" },
          { id: "cuti", status: "CUTI" },
        ],
        keanggotaanTimSdm: [],
      },
      "kab",
      pada,
    );
    assert.equal(konteks.jabatanKepalaSubbagianTerdata, true);
    assert.deepEqual(konteks.pemangkuSubbagian, [
      { pegawaiId: "masih", aktif: true },
      { pegawaiId: "cuti", aktif: false },
    ]);
  });

  it("jabatan ketua tim organik yang kosong ditandai tidak terdata", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "KABUPATEN",
        jabatanKepalaSubbagianId: null,
        pemangku: [],
        keanggotaanTimSdm: [],
      },
      "kab",
      pada,
    );
    assert.equal(konteks.jabatanKepalaSubbagianTerdata, false);
  });
});
```

`effectiveOnDate` menganggap `tglSelesai` masih berlaku pada hari itu (zona Asia/Makassar). Tanggal selesai 25 September tidak berlaku pada 26 September. Jangan menulis ulang aturan tanggal. Panggil `effectiveOnDate`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/nilai-gerbang-layanan.test.ts`

Expected: FAIL, `petakanKonteksGerbang` tidak diekspor.

- [ ] **Step 3: Write minimal implementation**

`src/infrastructure/database/repositories/PrismaGerbangLayananQuery.ts`:

```ts
/**
 * Modul: Infrastructure: PrismaGerbangLayananQuery.ts
 * Tanggung jawab: Memuat konteks gerbang layanan satu satuan kerja.
 * Jabatan Kepala Subbagian Umum diambil dari `jabatanKetuaId` tim organik
 * Subbagian Umum (ADR 0014), bukan dari string nama.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type { JenisSatker, StatusPegawai } from "@/generated/prisma/enums";
import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import {
  KODE_EKSTERNAL_SUBBAGIAN_UMUM,
  KODE_EKSTERNAL_TIM_SDM,
  KODE_FUNGSI_TIM_SDM,
  type KonteksGerbang,
} from "@/core/services/gerbang-layanan";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

type Periode = { tglMulai: Date | null; tglSelesai: Date | null };

export interface BarisKonteksGerbang {
  jenisSatker: JenisSatker;
  jabatanKepalaSubbagianId: string | null;
  pemangku: Array<{ id: string; status: StatusPegawai }>;
  keanggotaanTimSdm: Array<{
    pegawaiId: string;
    tglMulai: Date;
    tglSelesai: Date | null;
    tim: Periode;
    pegawai: { status: StatusPegawai; unitKerjaId: string };
  }>;
}

export function petakanKonteksGerbang(
  baris: BarisKonteksGerbang,
  satkerId: string,
  pada: Date,
): KonteksGerbang {
  return {
    jenisSatker: baris.jenisSatker,
    jabatanKepalaSubbagianTerdata: baris.jabatanKepalaSubbagianId !== null,
    pemangkuSubbagian: baris.pemangku.map((p) => ({
      pegawaiId: p.id,
      aktif: p.status === "AKTIF",
    })),
    anggotaTimSdm: baris.keanggotaanTimSdm.map((k) => ({
      pegawaiId: k.pegawaiId,
      berlaku:
        effectiveOnDate(k, pada) &&
        effectiveOnDate(k.tim, pada) &&
        k.pegawai.status === "AKTIF" &&
        k.pegawai.unitKerjaId === satkerId,
    })),
  };
}

export class PrismaGerbangLayananQuery implements IGerbangLayananQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async muatKonteks(satkerId: string): Promise<KonteksGerbang | null> {
    const satker = await this.prisma.unitKerja.findFirst({
      where: { id: satkerId, deletedAt: null, jenisSatker: { not: null } },
      select: { jenisSatker: true },
    });
    if (!satker?.jenisSatker) return null;
    const provinsi = satker.jenisSatker === "PROVINSI";

    const subbagian = provinsi
      ? null
      : await this.prisma.timKerja.findFirst({
          where: { kodeEksternal: KODE_EKSTERNAL_SUBBAGIAN_UMUM, deletedAt: null },
          select: { jabatanKetuaId: true },
        });
    const jabatanKepalaSubbagianId = subbagian?.jabatanKetuaId ?? null;

    const [pemangku, keanggotaanTimSdm] = await Promise.all([
      jabatanKepalaSubbagianId
        ? this.prisma.pegawai.findMany({
            where: {
              unitKerjaId: satkerId,
              jabatanId: jabatanKepalaSubbagianId,
              deletedAt: null,
            },
            select: { id: true, status: true },
          })
        : [],
      provinsi
        ? this.prisma.keanggotaanTim.findMany({
            where: {
              unitKerjaId: satkerId,
              pegawai: { deletedAt: null },
              tim: {
                kodeEksternal: KODE_EKSTERNAL_TIM_SDM,
                deletedAt: null,
                fungsi: { is: { kode: KODE_FUNGSI_TIM_SDM, deletedAt: null } },
              },
            },
            select: {
              pegawaiId: true,
              tglMulai: true,
              tglSelesai: true,
              tim: { select: { tglMulai: true, tglSelesai: true } },
              pegawai: { select: { status: true, unitKerjaId: true } },
            },
          })
        : [],
    ]);

    return petakanKonteksGerbang(
      {
        jenisSatker: satker.jenisSatker,
        jabatanKepalaSubbagianId,
        pemangku,
        keanggotaanTimSdm,
      },
      satkerId,
      new Date(),
    );
  }
}
```

Catatan skema yang harus dipatuhi (sudah dicocokkan dengan `prisma/schema.prisma`):

- `Jabatan` tidak punya `deletedAt`. Jangan menyaring jabatan dengan `deletedAt`.
- Relasi `KeanggotaanTim` ke tim bernama `tim`, ke pegawai `pegawai`. Relasi `TimKerja` ke fungsi bernama `fungsi` dan opsional, jadi filternya memakai `is`.
- `UnitKerja.jenisSatker` nullable. Baris tanpa `jenisSatker` bukan satuan kerja dan menghasilkan `null`.
- Provinsi tidak membaca pemangku Subbagian Umum; kabupaten/kota tidak membaca keanggotaan Tim SDM.

`src/application/composition/layanan.ts`:

```ts
/**
 * Modul: Composition: layanan.ts
 * Tanggung jawab: Wiring use case gerbang layanan kepegawaian.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";
import { NilaiGerbangLayanan } from "@/core/use-cases/layanan/NilaiGerbangLayanan";

export function resolveNilaiGerbangLayananUseCase(): NilaiGerbangLayanan {
  return new NilaiGerbangLayanan(new PrismaGerbangLayananQuery(prisma));
}
```

Jangan menambah route atau halaman. Jangan menulis tes yang menyambung ke database.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/gerbang-layanan.test.ts tests/tim-sdm-seed.test.ts tests/nilai-gerbang-layanan.test.ts && pnpm type-check && pnpm lint`

Expected: ketiga berkas tes PASS. Type-check dan lint bersih. Bila type-check menolak bentuk filter `fungsi: { is: ... }` atau tipe `jenisSatker` setelah penyempitan, perbaiki sesuai tipe Prisma yang digenerate, tanpa mengubah perilaku yang dikunci tes.

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/database/repositories/PrismaGerbangLayananQuery.ts src/application/composition/layanan.ts tests/nilai-gerbang-layanan.test.ts
git commit -m "feat: muat konteks gerbang layanan dari satuan kerja"
```

---

## Cakupan spec

| Keputusan | Task |
|---|---|
| Petugas kabupaten/kota = pemangku aktif jabatan Kepala Subbagian Umum | 1, 5 |
| Jabatan itu diturunkan dari tim organik Subbagian Umum, bukan string nama | 5 |
| Anggota Subbagian lain bukan petugas | 1 (hanya pemangku jabatan yang masuk konteks) |
| Petugas provinsi = anggota Tim SDM yang berlaku, aktif, masih di provinsi; ketua tidak wajib | 1, 3, 5 |
| Antrean tertutup bila kursi kosong, tanpa pengganti ADMIN | 1, 2 (`tetapkanJalurTiket` hanya menerima `GerbangTerbuka`) |
| Pegawai melihat tiketnya sendiri dan tidak menjawabnya | 2 |
| Tiket milik petugas otomatis ke provinsi | 2 |
| ADMIN provinsi melihat antrean biasa, tidak menjawab; ADMIN lain tidak melihat | 2 (aturan); pemuat `adminProvinsi` di irisan 2 |
| Pengecualian = snapshot saat dibuat ∪ petugas saat ini | 2 (aturan); penyimpanan snapshot di irisan 2 |
| Kepala satuan kerja, Kepala Bagian Umum, SUPER_ADMIN tidak membaca isi | 2 (aturan); pemuat tanda di irisan 2 |
| Satu ADMIN provinsi di luar Tim SDM | 2 (`adaPembacaTiketProvinsi` saja, belum ada layar peringatan) |
| Tim SDM tim fungsi provinsi, tidak diatur | 3 |
| Identitas Tim SDM tidak bisa dipalsukan lewat UI | kode yang sudah ada, lihat bagian "Identitas Tim SDM" |
| Belum ada layar layanan | seluruh task tidak menambah `src/app/` |
