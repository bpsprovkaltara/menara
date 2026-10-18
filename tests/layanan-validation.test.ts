import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  balasTiketSchema,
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
    assert.equal(hasil.data?.judul, "Judul sah");
  });

  it("menolak laci PERMINTAAN pada R1", () => {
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

  it("uraian maksimal 5000 dan tidak boleh hanya spasi", () => {
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "a".repeat(5000) }).success, true);
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "a".repeat(5001) }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...sah, uraian: "    " }).success, false);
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
  it("menerima isi dan menolak kosong, NUL, atau field tambahan", () => {
    assert.equal(balasTiketSchema.safeParse({ isi: "Terima kasih" }).success, true);
    assert.equal(balasTiketSchema.safeParse({ isi: "  " }).success, false);
    assert.equal(balasTiketSchema.safeParse({ isi: "a\u0000" }).success, false);
    assert.equal(balasTiketSchema.safeParse({ isi: "ok", status: "SELESAI" }).success, false);
  });
});

describe("ubahStatusTiketSchema (R1)", () => {
  it("hanya menerima ke: SELESAI", () => {
    assert.equal(ubahStatusTiketSchema.safeParse({ ke: "SELESAI" }).success, true);
    for (const ke of ["TERBUKA", "DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"]) {
      assert.equal(ubahStatusTiketSchema.safeParse({ ke }).success, false, ke);
    }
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
