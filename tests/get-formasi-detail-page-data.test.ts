/**
 * Use case GetFormasiDetailPageData — bundel halaman detail formasi dengan
 * "existing aktual" lewat classifyWorkforceSnapshot (rumus Peta Jabatan).
 * Query memakai objek biasa (fake); tahun referensi 2030 deterministik
 * (bukan tahun berjalan, jadi tanggal acuan 31 Desember 2030).
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetFormasiDetailPageData } from "../src/core/use-cases/perencanaan/GetFormasiDetailPageData";
import type { IPerencanaanPageQuery } from "../src/core/repositories/IPerencanaanPageQuery";

const FORMASI_ID = "formasi-1";

const formasiHeader = {
  id: FORMASI_ID,
  satkerId: "satker-1",
  jabatanId: "jab-1",
  satkerNama: "BPS Kalimantan Utara",
  satkerKodeBps: "5300",
  jabatanNama: "Statistisi",
  jenisJabatan: "KEAHLIAN",
  jenjangNama: "Ahli Pertama",
};

const kebutuhanRows = [
  {
    id: "k-1",
    tahun: 2030,
    kebutuhan: 2,
    detail: [{ jenjangNama: "Ahli Pertama", jumlah: 2 }],
  },
];

/** Satu pegawai PNS aktif terpetakan di formasi ini sejak 2020 tanpa akhir. */
const penugasanTerpetakan = [
  {
    id: "pj-1",
    pegawaiId: "peg-1",
    formasiJabatanId: FORMASI_ID,
    tglMulai: new Date("2020-01-01"),
    tglSelesai: null,
    pegawai: {
      id: "peg-1",
      unitKerjaId: "satker-1",
      status: "AKTIF",
      deletedAt: null,
      statusKepegawaian: "PNS",
    },
    formasiJabatan: { id: FORMASI_ID, satkerId: "satker-1" },
  },
];

function queryFake(opsi: {
  formasi?: unknown;
  aktual?: unknown[];
}): IPerencanaanPageQuery {
  return {
    // null sah (formasi tidak ada) — jangan pakai ?? yang menelan null.
    findFormasiHeader: async () =>
      opsi.formasi === undefined ? formasiHeader : opsi.formasi,
    findKebutuhanPaged: async () => ({ rows: kebutuhanRows, total: 1 }),
    findPenugasanPaged: async () => ({
      rows: [
        {
          id: "pj-1",
          pegawaiId: "peg-1",
          pegawaiNama: "Budi",
          pegawaiNip: "123",
          statusPengisian: "DEFINITIF",
          tglMulai: new Date("2020-01-01"),
          tglSelesai: null,
        },
      ],
      total: 1,
    }),
    findPenugasanAktual: async () => opsi.aktual ?? [],
    listJabatanKatalogAktif: async () => [
      { id: "jab-1", nama: "Statistisi", jenisJabatan: "KEAHLIAN", jenjangNama: "Ahli Pertama" },
    ],
  } as unknown as IPerencanaanPageQuery;
}

const input = {
  formasiId: FORMASI_ID,
  kebutuhanSkip: 0,
  kebutuhanTake: 10,
  penugasanSkip: 0,
  penugasanTake: 10,
};

describe("GetFormasiDetailPageData", () => {
  it("ok — pegawai terpetakan dihitung sebagai existingAktual", async () => {
    const hasil = await new GetFormasiDetailPageData(
      queryFake({ aktual: penugasanTerpetakan }),
    ).execute(input);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.formasi?.id, FORMASI_ID);
    assert.equal(hasil.value.kebutuhan.length, 1);
    assert.equal(hasil.value.kebutuhan[0]?.existingAktual, 1);
    assert.equal(hasil.value.totalKebutuhan, 1);
    assert.equal(hasil.value.totalPenugasan, 1);
    assert.equal(hasil.value.penugasan[0]?.pegawaiNama, "Budi");
    assert.equal(hasil.value.jabatanKatalog.length, 1);
  });

  it("ok — tanpa penugasan aktual, existingAktual 0 dan formasi null lolos", async () => {
    const hasil = await new GetFormasiDetailPageData(
      queryFake({ formasi: null, aktual: [] }),
    ).execute(input);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.formasi, null);
    assert.equal(hasil.value.kebutuhan[0]?.existingAktual, 0);
  });

  it("ok — pegawai satker berbeda bukan existing formasi ini", async () => {
    const salahSatker = penugasanTerpetakan.map((row) => ({
      ...row,
      pegawai: { ...row.pegawai, unitKerjaId: "satker-lain" },
    }));
    const hasil = await new GetFormasiDetailPageData(
      queryFake({ aktual: salahSatker }),
    ).execute(input);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.kebutuhan[0]?.existingAktual, 0);
  });
});
