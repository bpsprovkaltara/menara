import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildPayload,
  mapApiToFormValues,
  type PegawaiFormOptions,
} from "../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-form-shared";

const options: PegawaiFormOptions = {
  unitKerja: [{ id: "unit-1", nama: "BPS Provinsi" }],
  jenjang: [{ id: "jenjang-1", nama: "Ahli Muda" }],
  golongan: [{ id: "golongan-1", kode: "III/c" }],
  atasan: [{ id: "atasan-1", nama: "Kepala BPS" }],
};

describe("pegawai form helpers", () => {
  it("maps complete pegawai data into editable form values", () => {
    const values = mapApiToFormValues({
      nip: "198801012010011001",
      nipBps: "340012345",
      namaLengkap: "Sari Statistik",
      email: "sari@bps.go.id",
      nomorHp: "08123456789",
      username: "sari",
      jenisKelamin: "PR",
      tempatLahir: "Tarakan",
      tanggalLahir: new Date(Date.UTC(1988, 0, 1)),
      agama: "Islam",
      alamatAsal: "Tarakan",
      unitKerjaId: "unit-1",
      atasanId: "atasan-1",
      jabatan: "Statistisi Ahli Muda",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: "jenjang-1",
      golongan: "III/c",
      golonganId: "golongan-1",
      eselon: "III.a",
      statusKepegawaian: "PNS",
      status: "AKTIF",
      pendidikanTerakhir: "S2",
      tglIjazah: "2018-08-31T00:00:00.000Z",
      tmtCpns: "2010-01-01T00:00:00.000Z",
      tmtGolongan: "2024-04-01T00:00:00.000Z",
      tmtJabatan: "2022-06-01T00:00:00.000Z",
      tanggalMasuk: "2010-01-01T00:00:00.000Z",
    });

    assert.deepEqual(values, {
      nip: "198801012010011001",
      nipBps: "340012345",
      namaLengkap: "Sari Statistik",
      email: "sari@bps.go.id",
      nomorHp: "08123456789",
      username: "sari",
      jenisKelamin: "PR",
      tempatLahir: "Tarakan",
      tanggalLahir: "1988-01-01",
      agama: "Islam",
      alamatAsal: "Tarakan",
      unitKerjaId: "unit-1",
      atasanId: "atasan-1",
      jabatan: "Statistisi Ahli Muda",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: "jenjang-1",
      golongan: "III/c",
      golonganId: "golongan-1",
      eselon: "III.a",
      statusKepegawaian: "PNS",
      status: "AKTIF",
      pendidikanTerakhir: "S2",
      tglIjazah: "2018-08-31",
      tmtCpns: "2010-01-01",
      tmtGolongan: "2024-04-01",
      tmtJabatan: "2022-06-01",
      tanggalMasuk: "2010-01-01",
    });
  });

  it("builds an edit payload without nip and normalizes optional blanks", () => {
    const payload = buildPayload(
      {
        nip: "198801012010011001",
        nipBps: "",
        namaLengkap: "Sari Statistik",
        email: "sari@bps.go.id",
        nomorHp: "",
        username: "",
        jenisKelamin: "",
        tempatLahir: "",
        tanggalLahir: "",
        agama: "",
        alamatAsal: "",
        unitKerjaId: "unit-1",
        atasanId: "",
        jabatan: "Statistisi Ahli Muda",
        jenisJabatan: "FUNGSIONAL",
        jenjangJabatanId: "",
        golongan: "III/c",
        golonganId: "",
        eselon: "",
        statusKepegawaian: "",
        status: "AKTIF",
        pendidikanTerakhir: "",
        tglIjazah: "",
        tmtCpns: "",
        tmtGolongan: "",
        tmtJabatan: "",
        tanggalMasuk: "2010-01-01",
      },
      true,
      options
    );

    assert.equal("nip" in payload, false);
    assert.equal("jabatanPenugasan" in payload, false);
    assert.deepEqual(payload, {
      nipBps: null,
      namaLengkap: "Sari Statistik",
      email: "sari@bps.go.id",
      nomorHp: null,
      username: null,
      jenisKelamin: null,
      tempatLahir: null,
      tanggalLahir: null,
      agama: null,
      alamatAsal: null,
      unitKerjaId: "unit-1",
      atasanId: null,
      jabatan: "Statistisi Ahli Muda",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: null,
      golongan: "III/c",
      golonganId: "golongan-1",
      eselon: null,
      statusKepegawaian: null,
      status: "AKTIF",
      pendidikanTerakhir: null,
      tglIjazah: null,
      tmtCpns: null,
      tmtGolongan: null,
      tmtJabatan: null,
      tanggalMasuk: "2010-01-01",
    });
  });
});
