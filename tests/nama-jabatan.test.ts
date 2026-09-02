import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  deriveJenisJabatan,
  deriveRumpunJabatan,
  deriveJenjang,
  deriveKepalaSatker,
  kandidatNamaJabatan,
  normalisasiAlias,
  normalisasiEjaanJabatan,
} from "../src/shared/utils/jabatan";
import abkFixture from "../prisma/seed-data/kepka-182-abk.json";
import roster from "../prisma/seed-data/pegawai.json";

type AbkFixture = { satker: Array<{ jabatan: Array<{ nama: string }> }> };

describe("normalisasi ejaan jabatan", () => {
  it("melipat spasi ganda dan merapikan tepi", () => {
    assert.equal(
      normalisasiEjaanJabatan("  Statistisi   Ahli  Pertama  "),
      "Statistisi Ahli Pertama"
    );
  });

  it("membuang awalan Penugasan", () => {
    assert.equal(
      normalisasiEjaanJabatan("Penugasan Pranata Keuangan APBN Terampil"),
      "Pranata Keuangan APBN Terampil"
    );
  });

  it("menyatukan Kabupaten/Kota dengan Kabupaten Kota", () => {
    assert.equal(
      normalisasiEjaanJabatan("Kepala BPS Kabupaten/Kota"),
      "Kepala BPS Kabupaten Kota"
    );
  });

  it("membetulkan Trampil, ejaan workbook ABK", () => {
    assert.equal(
      normalisasiEjaanJabatan("Penata Laksana Barang Trampil"),
      "Penata Laksana Barang Terampil"
    );
    assert.equal(
      normalisasiEjaanJabatan("Pranata Keuangan APBN Trampil"),
      "Pranata Keuangan APBN Terampil"
    );
  });

  it("tidak menyentuh kata yang memuat Trampil sebagai bagian kata lain", () => {
    assert.equal(normalisasiEjaanJabatan("Ketrampilan"), "Ketrampilan");
  });

  it("normalisasiAlias menurunkan huruf besar setelah ejaan disamakan", () => {
    assert.equal(
      normalisasiAlias("Statistisi Ahli Pertama BPS Kabupaten/Kota"),
      "statistisi ahli pertama bps kabupaten kota"
    );
  });
});

describe("kandidat nama jabatan kanonis", () => {
  it("membuang sufiks unit pada jabatan fungsional", () => {
    assert.equal(
      kandidatNamaJabatan("Statistisi Ahli Pertama BPS Kabupaten/Kota"),
      "Statistisi Ahli Pertama"
    );
    assert.equal(
      kandidatNamaJabatan("Statistisi Ahli Pertama BPS Provinsi"),
      "Statistisi Ahli Pertama"
    );
    assert.equal(
      kandidatNamaJabatan("Pranata Komputer Ahli Muda BPS Provinsi"),
      "Pranata Komputer Ahli Muda"
    );
    assert.equal(
      kandidatNamaJabatan("Statistisi Ahli Pertama Bagian Umum"),
      "Statistisi Ahli Pertama"
    );
  });

  it("membuang awalan Penugasan sekaligus sufiks unit", () => {
    assert.equal(
      kandidatNamaJabatan(
        "Penugasan Pranata Keuangan APBN Terampil BPS Kabupaten/Kota"
      ),
      "Pranata Keuangan APBN Terampil"
    );
  });

  it("TIDAK membuang sufiks pada jabatan struktural — sufiksnya adalah jabatannya", () => {
    assert.equal(
      kandidatNamaJabatan("Kepala Subbagian Umum"),
      "Kepala Subbagian Umum"
    );
    assert.equal(kandidatNamaJabatan("Kepala Bagian Umum"), "Kepala Bagian Umum");
    assert.equal(
      kandidatNamaJabatan("Kepala BPS Provinsi"),
      "Kepala BPS Provinsi"
    );
    assert.equal(
      kandidatNamaJabatan("Kepala BPS Kabupaten/Kota"),
      "Kepala BPS Kabupaten Kota"
    );
  });

  it("menolak keterangan kosong yang bukan nama jabatan", () => {
    assert.equal(kandidatNamaJabatan("Staf BPS Kabupaten/Kota"), null);
    assert.equal(kandidatNamaJabatan("Staf Subbagian Umum"), null);
    assert.equal(kandidatNamaJabatan("Staf Bagian Umum"), null);
    assert.equal(kandidatNamaJabatan("Staf BPS Provinsi"), null);
    assert.equal(kandidatNamaJabatan("Fungsional Umum BPS Kabupaten/Kota"), null);
  });

  it("mengembalikan null untuk teks kosong", () => {
    assert.equal(kandidatNamaJabatan(""), null);
    assert.equal(kandidatNamaJabatan("   "), null);
  });

  it("membiarkan utuh jabatan pelaksana yang tidak berjenjang", () => {
    assert.equal(kandidatNamaJabatan("Pengolah Data"), "Pengolah Data");
    assert.equal(kandidatNamaJabatan("Pengemudi"), "Pengemudi");
    assert.equal(
      kandidatNamaJabatan("Pengelola Barang Milik Negara"),
      "Pengelola Barang Milik Negara"
    );
  });

  it("membetulkan ejaan workbook sekaligus", () => {
    assert.equal(
      kandidatNamaJabatan("Penata Laksana Barang Trampil"),
      "Penata Laksana Barang Terampil"
    );
  });

  it("idempoten — nama yang sudah kanonis tidak berubah", () => {
    for (const nama of [
      "Statistisi Ahli Pertama",
      "Kepala Subbagian Umum",
      "Pengolah Data",
      "Pranata Komputer Terampil",
    ]) {
      assert.equal(kandidatNamaJabatan(nama), nama);
      assert.equal(kandidatNamaJabatan(kandidatNamaJabatan(nama)!), nama);
    }
  });
});

describe("jenis jabatan dari nama kanonis", () => {
  it("memutuskan empat jabatan struktural secara eksplisit", () => {
    assert.equal(deriveJenisJabatan("Kepala BPS Provinsi"), "JPT");
    assert.equal(deriveJenisJabatan("Kepala Bagian Umum"), "ADMINISTRATOR");
    assert.equal(deriveJenisJabatan("Kepala BPS Kabupaten Kota"), "PENGAWAS");
    assert.equal(deriveJenisJabatan("Kepala Subbagian Umum"), "PENGAWAS");
  });

  it("menyamakan ejaan sumber sebelum memutuskan", () => {
    // Sebelum penyatuan ini, teks yang sama menghasilkan JPT di importer
    // pegawai dan PENGAWAS di importer ABK, untuk orang yang sama.
    assert.equal(deriveJenisJabatan("Kepala BPS Kabupaten/Kota"), "PENGAWAS");
  });

  it("memperlakukan Fungsional Umum sebagai pelaksana, bukan fungsional", () => {
    assert.equal(deriveJenisJabatan("Fungsional Umum"), "PELAKSANA");
  });

  it("menandai jabatan berjenjang sebagai fungsional", () => {
    assert.equal(deriveJenisJabatan("Statistisi Ahli Pertama"), "FUNGSIONAL");
    assert.equal(deriveJenisJabatan("Pranata Komputer Terampil"), "FUNGSIONAL");
    assert.equal(deriveJenisJabatan("Arsiparis Ahli Madya"), "FUNGSIONAL");
  });

  it("jatuh tempo ke pelaksana untuk sisanya", () => {
    assert.equal(deriveJenisJabatan("Pengolah Data"), "PELAKSANA");
    assert.equal(deriveJenisJabatan("Pengemudi"), "PELAKSANA");
    assert.equal(deriveJenisJabatan("Sekretaris"), "PELAKSANA");
  });
});

describe("kepala satker dari nama kanonis", () => {
  it("menandai dua jabatan kepala BPS", () => {
    assert.equal(deriveKepalaSatker("Kepala BPS Provinsi"), true);
    assert.equal(deriveKepalaSatker("Kepala BPS Kabupaten Kota"), true);
  });

  it("menerima ejaan dengan garis miring lewat normalisasi", () => {
    assert.equal(deriveKepalaSatker("Kepala BPS Kabupaten/Kota"), true);
    assert.equal(deriveKepalaSatker("  Kepala  BPS  Provinsi  "), true);
  });

  it("tidak menandai kepala bagian di dalam satker", () => {
    assert.equal(deriveKepalaSatker("Kepala Bagian Umum"), false);
    assert.equal(deriveKepalaSatker("Kepala Subbagian Umum"), false);
  });

  it("tidak menandai jabatan non-kepala", () => {
    assert.equal(deriveKepalaSatker("Statistisi Ahli Muda"), false);
    assert.equal(deriveKepalaSatker("Pranata Komputer Terampil"), false);
    assert.equal(deriveKepalaSatker("Pengolah Data"), false);
  });
});

describe("jenjang dari nama kanonis", () => {
  it("mengenali jenjang fungsional", () => {
    assert.equal(deriveJenjang("Statistisi Ahli Pertama"), "Ahli Pertama");
    assert.equal(deriveJenjang("Pranata Komputer Terampil"), "Terampil");
  });

  it("mengembalikan null untuk struktural dan pelaksana", () => {
    assert.equal(deriveJenjang("Kepala Subbagian Umum"), null);
    assert.equal(deriveJenjang("Pengolah Data"), null);
  });
});

describe("rumpun jabatan", () => {
  it("mengelompokkan jenjang yang berbeda ke rumpun yang sama", () => {
    for (const nama of [
      "Statistisi Ahli Pertama",
      "Statistisi Ahli Muda",
      "Statistisi Terampil",
    ]) {
      assert.equal(deriveRumpunJabatan(nama), "Statistisi");
    }
    assert.equal(
      deriveRumpunJabatan("Pranata Komputer Ahli Muda"),
      "Pranata Komputer"
    );
  });

  it("membuang sufiks unit sekaligus", () => {
    assert.equal(
      deriveRumpunJabatan("Statistisi Ahli Pertama BPS Kabupaten/Kota"),
      "Statistisi"
    );
  });

  it("membuang awalan Penugasan pada rumpun", () => {
    assert.equal(
      deriveRumpunJabatan("Penugasan Pranata Keuangan APBN Terampil"),
      "Pranata Keuangan APBN"
    );
  });

  it("jabatan tanpa jenjang adalah rumpunnya sendiri", () => {
    // Bukan null: "Pengolah Data" tidak punya bentuk yang lebih umum, dan
    // memaksanya null justru mengeluarkannya dari pengelompokan.
    assert.equal(deriveRumpunJabatan("Pengolah Data"), "Pengolah Data");
    assert.equal(
      deriveRumpunJabatan("Kepala Subbagian Umum"),
      "Kepala Subbagian Umum"
    );
  });
});

describe("terhadap data nyata", () => {
  const namaFormasi = new Set<string>();
  for (const satker of (abkFixture as AbkFixture).satker) {
    for (const jabatan of satker.jabatan) namaFormasi.add(jabatan.nama);
  }

  it("tidak menggeser satu pun nama formasi ABK", () => {
    // Kanonisasi harus jadi operasi identitas pada nama yang sudah kanonis.
    // Kalau ada yang bergeser, impor ABK berikutnya akan menghasilkan
    // pembaruan formasi yang tidak diminta siapa pun.
    const bergeser = [...namaFormasi].filter(
      (nama) => kandidatNamaJabatan(nama) !== nama
    );
    assert.deepEqual(bergeser, []);
  });

  it("memetakan mayoritas roster ke nama formasi yang ada", () => {
    let cocok = 0;
    let bukanJabatan = 0;
    const sisa: string[] = [];
    for (const row of roster as Array<{ jabatan: string }>) {
      const kandidat = kandidatNamaJabatan(row.jabatan);
      if (kandidat === null) bukanJabatan += 1;
      else if (namaFormasi.has(kandidat)) cocok += 1;
      else sisa.push(kandidat);
    }

    assert.equal(cocok + bukanJabatan + sisa.length, roster.length);
    assert.equal(cocok, 151);
    // "Staf …" dan "Fungsional Umum …" — keterangan kosong, bukan jabatan.
    assert.equal(bukanJabatan, 38);
    // Varian ejaan sumber. Sengaja TIDAK dibereskan dengan aturan string
    // tambahan; keempatnya diselesaikan sebagai baris `JabatanAlias`.
    assert.deepEqual(new Set(sisa), new Set([
      "Analis Pengelolaan Keuangan APBN Ahli Madya",
      "Analis Pengelolaan Keuangan APBN Ahli Muda",
      "Pengelola Pengadaan Barang dan Jasa Ahli Muda",
      "Pengelola Pengadaan Barang dan Jasa Ahli Pertama",
    ]));
  });
});
