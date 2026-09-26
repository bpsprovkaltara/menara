import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  buildKatalogJabatanPlan,
  type KatalogJabatanInput,
} from "../src/core/use-cases/jabatan/katalog-jabatan-plan";
import abkFixture from "../prisma/seed-data/kepka-182-abk.json";
import roster from "../prisma/seed-data/pegawai.json";

const jenjang = [
  { id: "j-pertama", nama: "Ahli Pertama" },
  { id: "j-muda", nama: "Ahli Muda" },
  { id: "j-terampil", nama: "Terampil" },
];

function input(over: Partial<KatalogJabatanInput> = {}): KatalogJabatanInput {
  return {
    namaKanonis: ["Statistisi Ahli Pertama", "Pengolah Data"],
    jenjang,
    jabatanTerdaftar: [],
    aliasTerdaftar: [],
    formasi: [],
    pegawai: [],
    ...over,
  };
}

describe("rencana katalog jabatan", () => {
  it("mengisi katalog dari nama kanonis beserta jenis dan jenjangnya", () => {
    const plan = buildKatalogJabatanPlan(input());
    assert.deepEqual(plan.jabatanBaru, [
      {
        nama: "Pengolah Data",
        rumpun: "Pengolah Data",
        jenisJabatan: "PELAKSANA",
        jenjangJabatanId: null,
        pimpinanUnit: false,
      },
      {
        nama: "Statistisi Ahli Pertama",
        rumpun: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        jenjangJabatanId: "j-pertama",
        pimpinanUnit: false,
      },
    ]);
  });

  it("menandai jabatan pimpinan unit dari nama kanonisnya", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        namaKanonis: [
          "Kepala BPS Provinsi",
          "Kepala BPS Kabupaten/Kota",
          "Statistisi Ahli Muda",
        ],
      })
    );
    const pimpinanUnitByNama = new Map(
      plan.jabatanBaru.map((row) => [row.nama, row.pimpinanUnit])
    );
    assert.equal(pimpinanUnitByNama.get("Kepala BPS Provinsi"), true);
    assert.equal(pimpinanUnitByNama.get("Kepala BPS Kabupaten Kota"), true);
    assert.equal(pimpinanUnitByNama.get("Statistisi Ahli Muda"), false);
  });

  it("tidak membuat ulang nama yang sudah punya alias", () => {
    // Mengoreksi nama kanonis (mis. ejaan workbook diperbaiki jadi ejaan
    // resmi) tidak boleh membuat impor berikutnya menghidupkan lagi ejaan
    // lama sebagai jabatan terpisah.
    const plan = buildKatalogJabatanPlan(
      input({
        namaKanonis: ["Analis Pengelola Keuangan APBN Ahli Muda"],
        jabatanTerdaftar: [
          { id: "j1", nama: "Analis Pengelolaan Keuangan APBN Ahli Muda" },
        ],
        aliasTerdaftar: [
          { alias: "analis pengelola keuangan apbn ahli muda" },
          { alias: "analis pengelolaan keuangan apbn ahli muda" },
        ],
      })
    );
    assert.deepEqual(plan.jabatanBaru, []);
  });

  it("mengisi rumpun untuk jabatan baru", () => {
    const plan = buildKatalogJabatanPlan(input());
    assert.deepEqual(
      plan.jabatanBaru.map((row) => [row.nama, row.rumpun]),
      [
        ["Pengolah Data", "Pengolah Data"],
        ["Statistisi Ahli Pertama", "Statistisi"],
      ]
    );
  });

  it("melaporkan rumpun katalog lama yang belum sesuai penurunan terbaru", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        jabatanTerdaftar: [
          { id: "j1", nama: "Statistisi Ahli Pertama", rumpun: "Statistisi Ahli Pertama" },
          { id: "j2", nama: "Pengolah Data", rumpun: "Pengolah Data" },
        ],
      })
    );
    assert.deepEqual(plan.rumpunDiperbaiki, [
      { nama: "Statistisi Ahli Pertama", rumpun: "Statistisi" },
    ]);
  });

  it("tidak membuat ulang jabatan yang sudah terdaftar", () => {
    const plan = buildKatalogJabatanPlan(
      input({ jabatanTerdaftar: [{ id: "x", nama: "Pengolah Data" }] })
    );
    assert.deepEqual(
      plan.jabatanBaru.map((row) => row.nama),
      ["Statistisi Ahli Pertama"]
    );
  });

  it("menautkan pegawai bersufiks unit lewat alias", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        pegawai: [
          { id: "p1", jabatan: "Statistisi Ahli Pertama BPS Kabupaten/Kota", jabatanId: null },
        ],
      })
    );
    assert.deepEqual(plan.pegawaiTautan, [
      { id: "p1", namaJabatan: "Statistisi Ahli Pertama" },
    ]);
    assert.ok(
      plan.aliasBaru.some(
        (row) =>
          row.alias === "statistisi ahli pertama bps kabupaten kota" &&
          row.namaJabatan === "Statistisi Ahli Pertama" &&
          row.sumber === "SIMPEG"
      )
    );
  });

  it("melaporkan Staf sebagai bukan nama jabatan, tanpa menebak", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        pegawai: [
          { id: "p1", jabatan: "Staf Subbagian Umum", jabatanId: null },
          { id: "p2", jabatan: "Staf Subbagian Umum", jabatanId: null },
        ],
      })
    );
    assert.deepEqual(plan.pegawaiTautan, []);
    assert.deepEqual(plan.pegawaiTakTeresolusi, [
      { nilai: "Staf Subbagian Umum", jumlah: 2, sebab: "BUKAN_NAMA_JABATAN" },
    ]);
    // Yang paling penting: tidak ada baris katalog karangan.
    assert.deepEqual(
      plan.jabatanBaru.map((row) => row.nama).filter((n) => n.includes("Staf")),
      []
    );
  });

  it("membedakan nama sah yang belum ada di katalog dari keterangan kosong", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        pegawai: [
          { id: "p1", jabatan: "Analis Pengelolaan Keuangan APBN Ahli Muda", jabatanId: null },
        ],
      })
    );
    assert.deepEqual(plan.pegawaiTakTeresolusi, [
      {
        nilai: "Analis Pengelolaan Keuangan APBN Ahli Muda",
        jumlah: 1,
        sebab: "BELUM_ADA_DI_KATALOG",
      },
    ]);
    assert.deepEqual(plan.jabatanBaru.map((row) => row.nama), [
      "Pengolah Data",
      "Statistisi Ahli Pertama",
    ]);
  });

  it("menandai formasi tanpa padanan sebagai tak teresolusi", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        formasi: [
          { id: "f1", namaJabatan: "Statistisi Ahli Pertama", jabatanId: null },
          { id: "f2", namaJabatan: "Jabatan Yang Tidak Ada", jabatanId: null },
        ],
      })
    );
    assert.deepEqual(plan.formasiTautan, [
      { id: "f1", namaJabatan: "Statistisi Ahli Pertama" },
    ]);
    assert.deepEqual(plan.formasiTakTeresolusi, [
      { id: "f2", namaJabatan: "Jabatan Yang Tidak Ada" },
    ]);
  });

  it("melewati baris yang sudah tertaut — dasar idempotensi", () => {
    const plan = buildKatalogJabatanPlan(
      input({
        formasi: [{ id: "f1", namaJabatan: "Statistisi Ahli Pertama", jabatanId: "sudah" }],
        pegawai: [{ id: "p1", jabatan: "Statistisi Ahli Pertama", jabatanId: "sudah" }],
      })
    );
    assert.deepEqual(plan.formasiTautan, []);
    assert.deepEqual(plan.pegawaiTautan, []);
    assert.deepEqual(plan.formasiTakTeresolusi, []);
    assert.deepEqual(plan.pegawaiTakTeresolusi, []);
  });

  it("idempoten — jalannya yang kedua tidak mengusulkan apa pun", () => {
    const awal = input({
      formasi: [{ id: "f1", namaJabatan: "Statistisi Ahli Pertama", jabatanId: null }],
      pegawai: [
        { id: "p1", jabatan: "Statistisi Ahli Pertama BPS Provinsi", jabatanId: null },
      ],
    });
    const pertama = buildKatalogJabatanPlan(awal);

    const sesudah = buildKatalogJabatanPlan({
      ...awal,
      jabatanTerdaftar: pertama.jabatanBaru.map((row, i) => ({
        id: `id-${i}`,
        nama: row.nama,
      })),
      aliasTerdaftar: pertama.aliasBaru.map((row) => ({ alias: row.alias })),
      formasi: awal.formasi.map((row) => ({ ...row, jabatanId: "terisi" })),
      pegawai: awal.pegawai.map((row) => ({ ...row, jabatanId: "terisi" })),
    });

    assert.deepEqual(sesudah.jabatanBaru, []);
    assert.deepEqual(sesudah.aliasBaru, []);
    assert.deepEqual(sesudah.formasiTautan, []);
    assert.deepEqual(sesudah.pegawaiTautan, []);
  });
});

describe("rencana katalog terhadap data nyata", () => {
  const namaKanonis = [
    ...new Set(
      (abkFixture as { satker: Array<{ jabatan: Array<{ nama: string }> }> }).satker
        .flatMap((satker) => satker.jabatan)
        .map((jabatan) => jabatan.nama)
    ),
  ];

  it("memetakan seluruh roster kecuali yang memang bukan jabatan", () => {
    const plan = buildKatalogJabatanPlan({
      namaKanonis,
      jenjang: [
        { id: "j1", nama: "Ahli Pertama" },
        { id: "j2", nama: "Ahli Muda" },
        { id: "j3", nama: "Ahli Madya" },
        { id: "j4", nama: "Ahli Utama" },
        { id: "j5", nama: "Penyelia" },
        { id: "j6", nama: "Mahir" },
        { id: "j7", nama: "Terampil" },
        { id: "j8", nama: "Pemula" },
      ],
      jabatanTerdaftar: [],
      aliasTerdaftar: [],
      formasi: [],
      pegawai: (roster as Array<{ nip: string; jabatan: string }>).map((row) => ({
        id: row.nip,
        jabatan: row.jabatan,
        jabatanId: null,
      })),
    });

    assert.equal(plan.jabatanBaru.length, 50);
    assert.equal(plan.pegawaiTautan.length, 151);

    const bukanJabatan = plan.pegawaiTakTeresolusi.filter(
      (row) => row.sebab === "BUKAN_NAMA_JABATAN"
    );
    const belumAda = plan.pegawaiTakTeresolusi.filter(
      (row) => row.sebab === "BELUM_ADA_DI_KATALOG"
    );
    assert.equal(
      bukanJabatan.reduce((total, row) => total + row.jumlah, 0),
      38
    );
    assert.deepEqual(
      belumAda.map((row) => row.nilai),
      [
        "Analis Pengelolaan Keuangan APBN Ahli Madya",
        "Analis Pengelolaan Keuangan APBN Ahli Muda",
        "Pengelola Pengadaan Barang dan Jasa Ahli Muda",
        "Pengelola Pengadaan Barang dan Jasa Ahli Pertama",
      ]
    );
  });
});
