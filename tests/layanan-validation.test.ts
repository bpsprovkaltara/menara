import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  balasTiketSchema,
  bukaPermintaanSchema,
  buatTiketSchema,
  ubahStatusTiketSchema,
} from "@/shared/validations/layanan.validation";

const sah = {
  laci: "KONSULTASI",
  judul: "Cara memakai SIPECUT",
  uraian: "Mohon penjelasan alur pengajuan cuti.",
  kirimKeProvinsi: false,
};

describe("buatTiketSchema (R1)", () => {
  it("menerima konsultasi yang sah dan memangkas spasi tepi", () => {
    const hasil = buatTiketSchema.safeParse({ ...sah, judul: "  Judul sah  " });
    assert.equal(hasil.success, true);
    assert.ok(hasil.data && "judul" in hasil.data);
    assert.equal(hasil.data.judul, "Judul sah");
  });

  it("menolak laci PERMINTAAN tanpa jenis", () => {
    assert.equal(
      buatTiketSchema.safeParse({ ...sah, laci: "PERMINTAAN" }).success,
      false,
    );
  });

  it("strict: menolak field yang tidak boleh dikirim klien", () => {
    for (const tambahan of [
      { pemilikPegawaiId: "x" },
      { satkerId: "x" },
      { jalur: "PROVINSI" },
      { status: "SELESAI" },
    ]) {
      assert.equal(
        buatTiketSchema.safeParse({ ...sah, ...tambahan }).success,
        false,
        JSON.stringify(tambahan),
      );
    }
  });

  it("judul 5 sampai 150 karakter", () => {
    assert.equal(buatTiketSchema.safeParse({ ...sah, judul: "abcd" }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...sah, judul: "abcde" }).success, true);
    assert.equal(buatTiketSchema.safeParse({ ...sah, judul: "a".repeat(150) }).success, true);
    assert.equal(buatTiketSchema.safeParse({ ...sah, judul: "a".repeat(151) }).success, false);
  });

  it("uraian maksimal 5000; kosong atau hanya spasi menjadi null (R4: boleh hanya-lampiran)", () => {
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "a".repeat(5000) }).success, true);
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "a".repeat(5001) }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "    " }).data?.uraian, null);
    const tanpaUraian = { laci: sah.laci, judul: sah.judul, kirimKeProvinsi: sah.kirimKeProvinsi };
    assert.equal(buatTiketSchema.safeParse(tanpaUraian).data?.uraian, null);
  });

  it("menolak karakter NUL", () => {
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "isi\u0000rusak" }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...sah, judul: "judul\u0000x" }).success, false);
  });

  it("kirimKeProvinsi wajib boolean", () => {
    assert.equal(
      buatTiketSchema.safeParse({ ...sah, kirimKeProvinsi: "ya" }).success,
      false,
    );
  });
});

describe("balasTiketSchema", () => {
  it("menerima isi, kosong menjadi null, dan menolak NUL atau field tambahan", () => {
    assert.equal(balasTiketSchema.safeParse({ isi: "Terima kasih" }).success, true);
    assert.equal(balasTiketSchema.safeParse({ isi: "  " }).data?.isi, null);
    assert.equal(balasTiketSchema.safeParse({}).data?.isi, null);
    assert.equal(balasTiketSchema.safeParse({ isi: "a\u0000" }).success, false);
    assert.equal(balasTiketSchema.safeParse({ isi: "ok", status: "SELESAI" }).success, false);
  });
});

describe("ubahStatusTiketSchema", () => {
  it("menerima DIPROSES dan lima status akhir, menolak TERBUKA", () => {
    for (const ke of ["DIPROSES", "SELESAI", "DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"]) {
      assert.equal(ubahStatusTiketSchema.safeParse({ ke }).success, true, ke);
    }
    assert.equal(ubahStatusTiketSchema.safeParse({ ke: "TERBUKA" }).success, false);
  });

  it("catatan opsional dan dibatasi", () => {
    assert.equal(
      ubahStatusTiketSchema.safeParse({ ke: "SELESAI", catatan: "Sudah dijawab" }).success,
      true,
    );
    assert.equal(
      ubahStatusTiketSchema.safeParse({ ke: "SELESAI", catatan: "a".repeat(2001) }).success,
      false,
    );
  });
});

const tanpaKategori = <T extends { kategoriPerubahanData?: unknown }>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k !== "kategoriPerubahanData"));

const permintaan = {
  ...sah,
  laci: "PERMINTAAN",
  jenisPermintaan: "PERUBAHAN_DATA",
  kategoriPerubahanData: "PRESENSI",
};

describe("buatTiketSchema (R2 permintaan)", () => {
  it("menerima PERUBAHAN_DATA dengan kategori dan SALINAN_SK tanpa kategori", () => {
    assert.equal(buatTiketSchema.safeParse(permintaan).success, true);
    assert.equal(
      buatTiketSchema.safeParse({ ...permintaan, kategoriPerubahanData: "DATA_KEPEGAWAIAN" }).success,
      true,
    );
    assert.equal(
      buatTiketSchema.safeParse({ ...tanpaKategori(permintaan), jenisPermintaan: "SALINAN_SK" }).success,
      true,
    );
  });

  it("PERMINTAAN_SK: judul dan uraian saja; menolak kategori dan bidang asing", () => {
    const sk = { ...tanpaKategori(permintaan), jenisPermintaan: "PERMINTAAN_SK" };
    assert.equal(buatTiketSchema.safeParse(sk).success, true);
    assert.equal(buatTiketSchema.safeParse({ ...sk, kategoriPerubahanData: "PRESENSI" }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...sk, nomorSk: "1" }).success, false);
  });
  it("PERUBAHAN_DATA wajib kategori; SALINAN_SK menolak kategori", () => {
    assert.equal(buatTiketSchema.safeParse(tanpaKategori(permintaan)).success, false);
    assert.equal(
      buatTiketSchema.safeParse({ ...permintaan, jenisPermintaan: "SALINAN_SK" }).success,
      false,
    );
  });

  it("jenis di luar daftar ditolak: CUTI_IZIN, PERBAIKAN_PRESENSI, NOMOR_SK (R3)", () => {
    for (const jenisPermintaan of ["CUTI_IZIN", "PERBAIKAN_PRESENSI", "NOMOR_SK"]) {
      assert.equal(buatTiketSchema.safeParse({ ...permintaan, jenisPermintaan }).success, false, jenisPermintaan);
    }
  });

  it("konsultasi menolak jenis permintaan", () => {
    assert.equal(buatTiketSchema.safeParse({ ...sah, jenisPermintaan: "PERUBAHAN_DATA" }).success, false);
  });
});

describe("bukaPermintaanSchema", () => {
  const sahBuka = {
    jenisPermintaan: "PERUBAHAN_DATA",
    kategoriPerubahanData: "PRESENSI",
    judul: "Perbaikan presensi",
    uraian: "Dinas luar.",
  };

  it("menerima perubahan data; uraian wajib", () => {
    assert.equal(bukaPermintaanSchema.safeParse(sahBuka).success, true);
    assert.equal(bukaPermintaanSchema.safeParse({ ...sahBuka, uraian: "  " }).success, false);
  });

  it("menolak SALINAN_SK, field tambahan, dan kategori kosong", () => {
    assert.equal(bukaPermintaanSchema.safeParse({ ...sahBuka, jenisPermintaan: "SALINAN_SK" }).success, false);
    assert.equal(bukaPermintaanSchema.safeParse({ ...sahBuka, jenisPermintaan: "PERMINTAAN_SK" }).success, false);
    assert.equal(bukaPermintaanSchema.safeParse({ ...sahBuka, pemilikPegawaiId: "x" }).success, false);
    assert.equal(bukaPermintaanSchema.safeParse(tanpaKategori(sahBuka)).success, false);
  });
});
