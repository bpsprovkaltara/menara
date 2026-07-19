import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  PetaJabatan,
  type PetaJabatanResult,
} from "../src/core/use-cases/abk/PetaJabatan";
import type {
  IPetaJabatanRepository,
  PetaJabatanSnapshot,
} from "../src/core/repositories/IPetaJabatanRepository";
import {
  JenisJabatan,
  StatusKepegawaian,
  StatusPengisian,
} from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const satkerProvinsi = {
  id: "satker-6500",
  kode: "6500",
  nama: "BPS Provinsi Kalimantan Utara",
};
const satkerTarakan = {
  id: "satker-6571",
  kode: "6571",
  nama: "BPS Kota Tarakan",
};

const snapshot: PetaJabatanSnapshot = {
  satker: [satkerProvinsi, satkerTarakan],
  formasi: [
    {
      id: "formasi-statistisi",
      satkerId: satkerProvinsi.id,
      namaJabatan: "Statistisi Ahli Muda",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Muda",
      kebutuhan: 2,
      existing: 2,
      penugasan: [
        {
          id: "penugasan-ayu",
          pegawaiId: "pegawai-ayu",
          statusPengisian: StatusPengisian.DEFINITIF,
          tglMulai: new Date("2024-01-01T00:00:00.000Z"),
          tglSelesai: null,
        },
      ],
    },
    {
      id: "formasi-pranata",
      satkerId: satkerTarakan.id,
      namaJabatan: "Pranata Komputer Ahli Pertama",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Pertama",
      kebutuhan: 1,
      existing: 1,
      penugasan: [
        {
          id: "penugasan-budi",
          pegawaiId: "pegawai-budi",
          statusPengisian: StatusPengisian.DEFINITIF,
          tglMulai: new Date("2025-01-01T00:00:00.000Z"),
          tglSelesai: null,
        },
      ],
    },
    {
      id: "formasi-pelaksana",
      satkerId: satkerTarakan.id,
      namaJabatan: "Pengadministrasi Perkantoran",
      jenisJabatan: JenisJabatan.PELAKSANA,
      jenjangJabatan: null,
      kebutuhan: 1,
      existing: 0,
      penugasan: [],
    },
  ],
  pegawai: [
    {
      id: "pegawai-ayu",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Ayu Lestari",
      nip: "198901012010012001",
      jabatan: "Statistisi Ahli Muda",
      statusKepegawaian: StatusKepegawaian.PNS,
    },
    {
      id: "pegawai-budi",
      unitKerjaId: satkerTarakan.id,
      namaLengkap: "Budi Pratama",
      nip: "199001012011011001",
      jabatan: "Pranata Komputer Ahli Pertama",
      statusKepegawaian: StatusKepegawaian.PNS,
    },
    {
      id: "pegawai-belum",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Citra Belum Terpetakan",
      nip: "199101012012012001",
      jabatan: "Statistisi Ahli Pertama",
      statusKepegawaian: StatusKepegawaian.PNS,
    },
    {
      id: "pegawai-konflik",
      unitKerjaId: satkerTarakan.id,
      namaLengkap: "Dian Konflik Satker",
      nip: "199201012013012001",
      jabatan: "Statistisi Ahli Muda",
      statusKepegawaian: StatusKepegawaian.PNS,
    },
    {
      id: "pegawai-tb",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Eka Tugas Belajar",
      nip: "199301012014012001",
      jabatan: "Statistisi Ahli Pertama",
      statusKepegawaian: StatusKepegawaian.PNS_TB,
    },
  ],
  conflicts: [
    {
      nip: "199201012013012001",
      kodeBpsSumber: "6500",
      namaJabatanSumber: "Statistisi Ahli Muda",
    },
  ],
};

function makeRepository(): IPetaJabatanRepository {
  return {
    async findTahunTersedia() {
      return [2025, 2026, 2027];
    },
    async loadSnapshot() {
      return snapshot;
    },
  };
}

function allEmployeeIds(result: PetaJabatanResult): string[] {
  return result.satker.flatMap((satker) => [
    ...satker.formasi.flatMap((formasi) =>
      formasi.pegawai.map((pegawai) => pegawai.id)
    ),
    ...satker.belumTerpetakan.map((pegawai) => pegawai.id),
    ...satker.konflik.map((pegawai) => pegawai.id),
    ...satker.tugasBelajar.map((pegawai) => pegawai.id),
    ...satker.statusTidakLengkap.map((pegawai) => pegawai.id),
  ]);
}

describe("peta jabatan", () => {
  it("places every active employee exactly once using employee satker as authority", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026).execute()
    );

    const employeeIds = allEmployeeIds(result);
    assert.equal(employeeIds.length, snapshot.pegawai.length);
    assert.equal(new Set(employeeIds).size, snapshot.pegawai.length);
    assert.deepEqual(result.ringkasan, {
      pegawaiAktif: 5,
      terpetakan: 2,
      belumTerpetakan: 1,
      konflik: 1,
      tugasBelajar: 1,
      statusTidakLengkap: 0,
    });

    const provinsi = result.satker.find((satker) => satker.id === satkerProvinsi.id);
    const tarakan = result.satker.find((satker) => satker.id === satkerTarakan.id);
    assert.deepEqual(provinsi?.belumTerpetakan.map((pegawai) => pegawai.id), [
      "pegawai-belum",
    ]);
    assert.deepEqual(provinsi?.tugasBelajar.map((pegawai) => pegawai.id), [
      "pegawai-tb",
    ]);
    assert.deepEqual(tarakan?.konflik.map((pegawai) => pegawai.id), [
      "pegawai-konflik",
    ]);
    assert.deepEqual(tarakan?.konflik[0].formasiAsal, {
      namaJabatan: "Statistisi Ahli Muda",
      satkerNama: "BPS Provinsi Kalimantan Utara",
      satkerKode: "6500",
    });
  });

  it("calculates actual headcount from valid mapped employees, not cross-satker assignments", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026).execute()
    );
    const formasi = result.satker
      .flatMap((satker) => satker.formasi)
      .find((row) => row.id === "formasi-statistisi");

    assert.equal(formasi?.kebutuhan, 2);
    assert.equal(formasi?.existingManual, 2);
    assert.equal(formasi?.existingAktual, 1);
    assert.equal(formasi?.gapAktual, 1);
    assert.equal(formasi?.gapManual, 0);
  });

  it("defaults to the current year and supports status, satker, and search filters", async () => {
    const useCase = new PetaJabatan(makeRepository(), () => 2026);

    const kosong = unwrap(await useCase.execute({ status: "KOSONG" }));
    assert.equal(kosong.tahun, 2026);
    assert.deepEqual(
      kosong.satker.flatMap((satker) => satker.formasi.map((formasi) => formasi.id)),
      ["formasi-pelaksana"]
    );

    const konflik = unwrap(
      await useCase.execute({
        satkerId: satkerTarakan.id,
        search: "Dian",
        status: "KONFLIK",
      })
    );
    assert.deepEqual(allEmployeeIds(konflik), ["pegawai-konflik"]);
    assert.equal(konflik.satker.length, 1);
  });
});
