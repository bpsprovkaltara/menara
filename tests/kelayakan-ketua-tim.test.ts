import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { StatusPegawai } from "../src/generated/prisma/enums";
import { nilaiKelayakanKetuaTim } from "../src/core/services/kelayakan-ketua-tim";

const timOrganik = { jabatanKetuaId: "jabatan-kasubbag" };
const penempatanKetua = { unitKerjaId: "satker-nunukan", peranKetua: true };
const pegawaiLayak = {
  status: StatusPegawai.AKTIF,
  unitKerjaId: "satker-nunukan",
  jabatanId: "jabatan-kasubbag",
};

describe("nilaiKelayakanKetuaTim", () => {
  it("tim teknis menerima ketua tanpa syarat katalog", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        { jabatanKetuaId: null },
        penempatanKetua,
        {
          status: StatusPegawai.NON_AKTIF,
          unitKerjaId: "satker-tarakan",
          jabatanId: "jabatan-statistisi",
        },
        true,
      ),
      [],
    );
  });

  it("peran selain ketua tidak terkena aturan ketua organik", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        { ...penempatanKetua, peranKetua: false },
        {
          status: StatusPegawai.NON_AKTIF,
          unitKerjaId: "satker-tarakan",
          jabatanId: "jabatan-statistisi",
        },
        true,
      ),
      [],
    );
  });

  it("menolak calon ketua dari satker lain", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        penempatanKetua,
        { ...pegawaiLayak, unitKerjaId: "satker-tarakan" },
        false,
      ),
      ["SATKER_BERBEDA"],
    );
  });

  it("menolak calon ketua dengan jabatan resmi berbeda", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        penempatanKetua,
        { ...pegawaiLayak, jabatanId: "jabatan-statistisi" },
        false,
      ),
      ["JABATAN_BERBEDA"],
    );
  });

  it("menolak calon ketua yang tidak aktif", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        penempatanKetua,
        { ...pegawaiLayak, status: StatusPegawai.NON_AKTIF },
        false,
      ),
      ["TIDAK_AKTIF"],
    );
  });

  it("menolak calon bila sudah ada ketua aktif lain", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        penempatanKetua,
        pegawaiLayak,
        true,
      ),
      ["SUDAH_ADA_KETUA"],
    );
  });

  it("mengembalikan seluruh alasan relevan dalam urutan kontrak", () => {
    assert.deepEqual(
      nilaiKelayakanKetuaTim(
        timOrganik,
        penempatanKetua,
        {
          status: StatusPegawai.NON_AKTIF,
          unitKerjaId: "satker-tarakan",
          jabatanId: null,
        },
        true,
      ),
      [
        "TIDAK_AKTIF",
        "SATKER_BERBEDA",
        "JABATAN_BERBEDA",
        "SUDAH_ADA_KETUA",
      ],
    );
  });
});
