import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { kelompokGolongan } from "../src/core/use-cases/dashboard/RingkasanStatistikSDM";
import { bupTahun, hitungTanggalPensiun } from "../src/shared/utils/masa-kerja";
import { pisahkanRumpunJenjang } from "../src/shared/utils/jabatan";

describe("kelompokGolongan (dashboard komposisi)", () => {
  it("mengambil angka romawi sebelum '/'", () => {
    assert.equal(kelompokGolongan("III/a"), "III");
    assert.equal(kelompokGolongan("IV/e"), "IV");
    assert.equal(kelompokGolongan("I/b"), "I");
  });
});

describe("bupTahun (Agenda Kepegawaian)", () => {
  it("JPT → 60 tahun, selain itu → 58 tahun", () => {
    assert.equal(bupTahun("JPT"), 60);
    assert.equal(bupTahun("PELAKSANA"), 58);
    assert.equal(bupTahun("FUNGSIONAL"), 58);
  });
});

describe("hitungTanggalPensiun (Agenda Kepegawaian)", () => {
  it("menambahkan BUP tahun ke tanggal lahir", () => {
    const lahir = new Date("1968-03-15T00:00:00.000Z");
    const tglPensiunNonJpt = hitungTanggalPensiun(lahir, "PELAKSANA");
    assert.equal(tglPensiunNonJpt.getUTCFullYear(), 1968 + 58);

    const tglPensiunJpt = hitungTanggalPensiun(lahir, "JPT");
    assert.equal(tglPensiunJpt.getUTCFullYear(), 1968 + 60);
  });
});

describe("pisahkanRumpunJenjang (Rincian Jabatan Fungsional)", () => {
  it("memisahkan rumpun dua kata dari jenjang 'Ahli Muda'", () => {
    assert.deepEqual(pisahkanRumpunJenjang("Pranata Komputer Ahli Muda BPS Provinsi"), {
      rumpun: "Pranata Komputer",
      jenjang: "Ahli Muda",
    });
  });

  it("memisahkan rumpun satu kata dari jenjang 'Terampil'", () => {
    assert.deepEqual(pisahkanRumpunJenjang("Statistisi Terampil BPS Provinsi"), {
      rumpun: "Statistisi",
      jenjang: "Terampil",
    });
  });

  it("jenjang relasional menang atas hasil parse teks", () => {
    assert.deepEqual(
      pisahkanRumpunJenjang("Pranata Komputer Ahli Muda BPS Provinsi", "Ahli Madya"),
      { rumpun: "Pranata Komputer", jenjang: "Ahli Madya" }
    );
  });

  it("null bila jabatan tidak mengandung keyword jenjang (non-fungsional)", () => {
    assert.equal(pisahkanRumpunJenjang("Kepala Bidang Statistik Produksi"), null);
  });

  it("null bila prefix rumpun kosong (keyword di awal string)", () => {
    assert.equal(pisahkanRumpunJenjang("Ahli Muda"), null);
  });
});
