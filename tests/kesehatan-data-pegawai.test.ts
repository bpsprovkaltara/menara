import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { KesehatanDataPegawai } from "../src/core/use-cases/pegawai/KesehatanDataPegawai";
import type { PetaJabatanResult } from "../src/core/use-cases/abk/PetaJabatan";
import type { PrismaClient } from "../src/generated/prisma/client";
import { JenisJabatan, StatusPegawai } from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const satker = { id: "satker-1", nama: "BPS Provinsi", kode: "6500" };

const petaJabatan: PetaJabatanResult = {
  tahun: 2026,
  tahunTersedia: [2026],
  satkerOptions: [{ ...satker, totalKebutuhan: 1, totalAktual: 1 }],
  jenjangOptions: [],
  jabatanOptions: [],
  satkerAktif: satker.id,
  lintasSatker: false,
  ringkasan: {
    pegawaiAktif: 3,
    terpetakan: 1,
    belumTerpetakan: 1,
    konflik: 1,
    tugasBelajar: 0,
    statusTidakLengkap: 0,
  },
  satker: [
    {
      id: satker.id,
      nama: satker.nama,
      kode: satker.kode,
      formasiKepalaId: null,
      kepalaId: null,
      namaKepala: null,
      kepalaOptions: [],
      formasi: [
        {
          id: "formasi-1",
          jabatanId: "jabatan-1",
          namaJabatan: "Statistisi Ahli Muda",
          jenisJabatan: JenisJabatan.FUNGSIONAL,
          jenjangJabatanId: null,
          jenjangJabatan: "Ahli Muda",
          kebutuhan: 1,
          adaKebutuhanTahunIni: true,
          existingManual: 1,
          existingAktual: 1,
          gapManual: 0,
          gapAktual: 0,
          pegawai: [
            {
              id: "pegawai-siap",
              namaLengkap: "Ayu Siap",
              nip: "111",
              jabatan: "Statistisi Ahli Muda",
              status: "TERPETAKAN",
              satkerId: satker.id,
              satkerNama: satker.nama,
              satkerKode: satker.kode,
              statusPengisian: null,
            },
          ],
        },
      ],
      belumTerpetakan: [
        {
          id: "pegawai-kurang",
          namaLengkap: "Budi Kurang",
          nip: "222",
          jabatan: "Statistisi Ahli Pertama",
          status: "BELUM_TERPETAKAN",
          satkerId: satker.id,
          satkerNama: satker.nama,
          satkerKode: satker.kode,
          statusPengisian: null,
        },
      ],
      konflik: [
        {
          id: "pegawai-konflik",
          namaLengkap: "Citra Konflik",
          nip: "333",
          jabatan: "Statistisi Ahli Pertama",
          status: "KONFLIK",
          satkerId: satker.id,
          satkerNama: satker.nama,
          satkerKode: satker.kode,
          statusPengisian: null,
        },
      ],
      tugasBelajar: [],
      statusTidakLengkap: [],
    },
  ],
};

function pegawai(overrides: Record<string, unknown>) {
  return {
    id: "pegawai-siap",
    namaLengkap: "Ayu Siap",
    nip: "111",
    jabatan: "Statistisi Ahli Muda",
    unitKerjaId: satker.id,
    unitKerja: { name: satker.nama },
    jenisJabatan: JenisJabatan.FUNGSIONAL,
    jenjangJabatanId: "jenjang-1",
    jenjangJabatan: { nama: "Ahli Muda" },
    golonganId: "golongan-1",
    golonganRef: { kode: "III/b" },
    tmtCpns: new Date("2018-01-01T00:00:00.000Z"),
    tmtGolongan: new Date("2024-04-01T00:00:00.000Z"),
    tmtJabatan: new Date("2024-01-01T00:00:00.000Z"),
    status: StatusPegawai.AKTIF,
    profilPengembangan: { id: "profil-1" },
    userAkun: { id: "user-1", isActive: true, deletedAt: null },
    _count: { penetapanPak: 1, akBulanan: 12 },
    ...overrides,
  };
}

function makePrisma(rows: ReturnType<typeof pegawai>[]) {
  return {
    pegawai: {
      findMany: async () => rows,
    },
  } as unknown as PrismaClient;
}

describe("KesehatanDataPegawai", () => {
  it("marks a complete employee as ready across modules", async () => {
    const useCase = new KesehatanDataPegawai(
      makePrisma([pegawai({})]),
      async () => petaJabatan
    );

    const result = unwrap(await useCase.execute({ tahun: 2026 }));

    assert.equal(result.summary.total, 1);
    assert.equal(result.summary.masterSiap, 1);
    assert.equal(result.summary.abkSiap, 1);
    assert.equal(result.summary.pakSiap, 1);
    assert.equal(result.summary.mutasiTbSiap, 1);
    assert.equal(result.summary.akunSiap, 1);
    assert.deepEqual(result.rows[0].issues, []);
  });

  it("surfaces missing master, PAK, profile, account, and ABK mapping data", async () => {
    const useCase = new KesehatanDataPegawai(
      makePrisma([
        pegawai({
          id: "pegawai-kurang",
          namaLengkap: "Budi Kurang",
          nip: "222",
          jenjangJabatanId: null,
          jenjangJabatan: null,
          golonganId: null,
          golonganRef: null,
          tmtCpns: null,
          tmtGolongan: null,
          tmtJabatan: null,
          profilPengembangan: null,
          userAkun: null,
          _count: { penetapanPak: 1, akBulanan: 4 },
        }),
      ]),
      async () => petaJabatan
    );

    const result = unwrap(await useCase.execute({ tahun: 2026 }));
    const row = result.rows[0];

    assert.equal(row.masterStatus, "PERLU_DATA");
    assert.equal(row.abkStatus, "PERLU_DATA");
    assert.equal(row.pakStatus, "PERLU_DATA");
    assert.equal(row.mutasiTbStatus, "PERLU_DATA");
    assert.equal(row.akunStatus, "PERLU_DATA");
    assert.ok(row.issues.some((issue) => issue.message.includes("4/12")));
  });

  it("filters by module status after calculating summaries", async () => {
    const useCase = new KesehatanDataPegawai(
      makePrisma([
        pegawai({}),
        pegawai({
          id: "pegawai-konflik",
          namaLengkap: "Citra Konflik",
          nip: "333",
        }),
      ]),
      async () => petaJabatan
    );

    const result = unwrap(
      await useCase.execute({
        tahun: 2026,
        modul: "ABK",
        status: "PERLU_AKSI",
      })
    );

    assert.equal(result.summary.total, 2);
    assert.equal(result.pagination.total, 1);
    assert.deepEqual(
      result.rows.map((row) => row.pegawaiId),
      ["pegawai-konflik"]
    );
  });

  it("marks an inactive employee account as requiring action", async () => {
    const useCase = new KesehatanDataPegawai(
      makePrisma([
        pegawai({ userAkun: { id: "user-1", isActive: false, deletedAt: null } }),
      ]),
      async () => petaJabatan
    );

    const result = unwrap(await useCase.execute({ tahun: 2026 }));

    assert.equal(result.rows[0].akunStatus, "PERLU_AKSI");
    assert.ok(
      result.rows[0].issues.some((issue) =>
        issue.message.includes("dinonaktifkan")
      )
    );
  });
});
