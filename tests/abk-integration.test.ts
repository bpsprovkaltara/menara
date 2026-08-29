import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { RekapSelisih } from "../src/core/use-cases/abk/RekapSelisih";
import {
  buildRekomendasiPenugasan,
  type RekomendasiPegawaiInput,
} from "../src/core/use-cases/abk/RekomendasiPenugasan";
import { countExistingAktualByFormasi } from "../src/core/use-cases/abk/effective-assignment";
import { CreatePenugasanJabatan } from "../src/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan";
import type {
  CreatePenugasanJabatanDTO,
  IPenugasanJabatanRepository,
} from "../src/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "../src/core/entities/PenugasanJabatan";
import { FormasiJabatan } from "../src/core/entities/FormasiJabatan";
import {
  JenisJabatan,
  StatusPegawai,
  StatusPengisian,
} from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

function makeRepo(overrides: {
  pegawai?: Awaited<ReturnType<IPenugasanJabatanRepository["findPegawaiSummary"]>>;
  formasi?: Awaited<ReturnType<IPenugasanJabatanRepository["findFormasiSummary"]>>;
  activeCount?: number;
}): IPenugasanJabatanRepository {
  return {
    async findById() {
      return null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async countAktifByFormasi() {
      return 0;
    },
    async countAktifByPegawai() {
      return overrides.activeCount ?? 0;
    },
    async findPegawaiSummary() {
      return overrides.pegawai ?? null;
    },
    async findFormasiSummary() {
      return overrides.formasi ?? null;
    },
    async create(dto: CreatePenugasanJabatanDTO) {
      return PenugasanJabatan.reconstitute({
        ...dto,
        createdAt: date("2026-01-01"),
        updatedAt: date("2026-01-01"),
      });
    },
    async update() {
      throw new Error("not implemented");
    },
    async delete() {},
  };
}

describe("ABK existing aktual", () => {
  it("counts assignments effective on the reference date, point-in-time, only for active employees", () => {
    // Snapshot titik-waktu 31 Des 2025: penugasan yang sudah selesai sebelum
    // tanggal acuan tidak dihitung, walau dulunya overlap dengan tahun 2025.
    const tanggalAcuan = date("2025-12-31");

    const counts = countExistingAktualByFormasi(
      [
        {
          formasiJabatanId: "formasi-1",
          tglMulai: date("2025-01-01"),
          tglSelesai: null,
          pegawai: { status: StatusPegawai.AKTIF, deletedAt: null },
        },
        {
          formasiJabatanId: "formasi-1",
          tglMulai: date("2023-01-01"),
          tglSelesai: date("2024-12-31"),
          pegawai: { status: StatusPegawai.AKTIF, deletedAt: null },
        },
        {
          formasiJabatanId: "formasi-1",
          tglMulai: null,
          tglSelesai: null,
          pegawai: { status: StatusPegawai.CUTI, deletedAt: null },
        },
        {
          formasiJabatanId: "formasi-1",
          tglMulai: null,
          tglSelesai: null,
          pegawai: { status: StatusPegawai.AKTIF, deletedAt: date("2025-01-01") },
        },
      ],
      tanggalAcuan
    );

    assert.equal(counts.get("formasi-1"), 1);
  });

  it("returns manual and actual fields in ABK recap", async () => {
    const prisma = {
      kebutuhanPegawai: {
        async findMany() {
          return [
            {
              tahun: 2026,
              kebutuhan: 4,
              existing: 1,
              formasiJabatan: {
                id: "formasi-1",
                satker: {
                  id: "satker-1",
                  name: "BPS Provinsi Kalimantan Utara",
                  kodeBps: "6500",
                },
                penugasan: [
                  {
                    formasiJabatanId: "formasi-1",
                    tglMulai: date("2026-01-01"),
                    tglSelesai: null,
                    pegawai: { status: StatusPegawai.AKTIF, deletedAt: null },
                  },
                  {
                    formasiJabatanId: "formasi-1",
                    tglMulai: null,
                    tglSelesai: null,
                    pegawai: { status: StatusPegawai.AKTIF, deletedAt: null },
                  },
                ],
              },
            },
          ];
        },
      },
      pegawai: {
        async findMany() {
          return [
            {
              id: "pegawai-1",
              unitKerjaId: "satker-1",
              status: StatusPegawai.AKTIF,
              statusKepegawaian: "PNS",
              deletedAt: null,
            },
            {
              id: "pegawai-2",
              unitKerjaId: "satker-1",
              status: StatusPegawai.AKTIF,
              statusKepegawaian: "PNS",
              deletedAt: null,
            },
          ];
        },
      },
      formasiJabatan: {
        async findMany() {
          return [{ id: "formasi-1", satkerId: "satker-1" }];
        },
      },
      penugasanJabatan: {
        async findMany() {
          return [
            {
              id: "assignment-1",
              pegawaiId: "pegawai-1",
              formasiJabatanId: "formasi-1",
              tglMulai: date("2026-01-01"),
              tglSelesai: null,
            },
            {
              id: "assignment-2",
              pegawaiId: "pegawai-2",
              formasiJabatanId: "formasi-1",
              tglMulai: null,
              tglSelesai: null,
            },
          ];
        },
      },
    };

    const result = unwrap(await new RekapSelisih(prisma as never).execute());

    assert.equal(result.baris[0].existing, 1);
    assert.equal(result.baris[0].existingAktual, 2);
    assert.equal(result.baris[0].selisihManual, 3);
    assert.equal(result.baris[0].selisihAktual, 2);
    assert.equal(result.total.existing, 1);
    assert.equal(result.total.existingAktual, 2);
    assert.equal(result.total.selisihAktual, 2);
  });

  it("uses tahunDipilih (not today) as the reference date for the point-in-time snapshot", async () => {
    const prisma = {
      kebutuhanPegawai: {
        async findMany() {
          return [
            {
              tahun: 2024,
              kebutuhan: 3,
              existing: 1,
              formasiJabatan: {
                id: "formasi-1",
                satker: {
                  id: "satker-1",
                  name: "BPS Provinsi Kalimantan Utara",
                  kodeBps: "6500",
                },
                penugasan: [],
              },
            },
          ];
        },
      },
      pegawai: {
        async findMany() {
          return [
            {
              id: "pegawai-1",
              nip: "1",
              unitKerjaId: "satker-1",
              status: StatusPegawai.AKTIF,
              statusKepegawaian: "PNS",
              deletedAt: null,
            },
          ];
        },
      },
      formasiJabatan: {
        async findMany() {
          return [{ id: "formasi-1", satkerId: "satker-1" }];
        },
      },
      penugasanJabatan: {
        async findMany() {
          return [
            {
              id: "assignment-1",
              pegawaiId: "pegawai-1",
              formasiJabatanId: "formasi-1",
              // Mulai setelah 31 Des 2024 — belum efektif pada snapshot tahun 2024,
              // walau "hari ini" (clock di-pin ke 2026) sudah lewat tanggal ini.
              tglMulai: date("2025-06-01"),
              tglSelesai: null,
            },
          ];
        },
      },
    };

    const result = unwrap(
      await new RekapSelisih(
        prisma as never,
        () => date("2026-06-15")
      ).execute({ tahun: 2024 })
    );

    assert.equal(result.tahunDipilih, 2024);
    assert.equal(result.tanggalAcuan, "2024-12-31");
    assert.equal(result.baris[0].existingAktual, 0);
    assert.equal(result.baris[0].belumTerpetakan, 1);
    assert.equal(result.baris[0].pegawaiTersedia, 1);
  });

  it("classifies each tahun in tahunTersedia against its own reference date, not tahunDipilih's", async () => {
    // Satu formasi, satu pegawai, dua baris kebutuhan (2024 dan 2027).
    // Penugasan mulai di tengah rentang (2025-06-01): belum efektif pada
    // snapshot 31 Des 2024, sudah efektif pada snapshot 31 Des 2027.
    const prisma = {
      kebutuhanPegawai: {
        async findMany() {
          return [
            {
              tahun: 2024,
              kebutuhan: 3,
              existing: 1,
              formasiJabatan: {
                id: "formasi-1",
                satker: {
                  id: "satker-1",
                  name: "BPS Provinsi Kalimantan Utara",
                  kodeBps: "6500",
                },
                penugasan: [],
              },
            },
            {
              tahun: 2027,
              kebutuhan: 5,
              existing: 1,
              formasiJabatan: {
                id: "formasi-1",
                satker: {
                  id: "satker-1",
                  name: "BPS Provinsi Kalimantan Utara",
                  kodeBps: "6500",
                },
                penugasan: [],
              },
            },
          ];
        },
      },
      pegawai: {
        async findMany() {
          return [
            {
              id: "pegawai-1",
              nip: "1",
              unitKerjaId: "satker-1",
              status: StatusPegawai.AKTIF,
              statusKepegawaian: "PNS",
              deletedAt: null,
            },
          ];
        },
      },
      formasiJabatan: {
        async findMany() {
          return [{ id: "formasi-1", satkerId: "satker-1" }];
        },
      },
      penugasanJabatan: {
        async findMany() {
          return [
            {
              id: "assignment-1",
              pegawaiId: "pegawai-1",
              formasiJabatanId: "formasi-1",
              tglMulai: date("2025-06-01"),
              tglSelesai: null,
            },
          ];
        },
      },
    };
    // Clock jauh dari 2024 dan 2027 supaya keduanya "bukan tahun berjalan"
    // dan dirender sebagai snapshot 31 Des lewat referenceDateForYear.
    const clock = () => date("2030-01-01");

    const hasil2024 = unwrap(
      await new RekapSelisih(prisma as never, clock).execute({ tahun: 2024 })
    );
    const hasil2027 = unwrap(
      await new RekapSelisih(prisma as never, clock).execute({ tahun: 2027 })
    );

    assert.equal(hasil2024.tanggalAcuan, "2024-12-31");
    assert.equal(hasil2024.baris[0].existingAktual, 0);
    assert.equal(hasil2024.baris[0].terpetakanFormasi, 0);
    assert.equal(hasil2024.baris[0].belumTerpetakan, 1);

    assert.equal(hasil2027.tanggalAcuan, "2027-12-31");
    assert.equal(hasil2027.baris[0].existingAktual, 1);
    assert.equal(hasil2027.baris[0].terpetakanFormasi, 1);
    assert.equal(hasil2027.baris[0].belumTerpetakan, 0);

    // tren mencakup kedua tahun dalam SATU response: kebutuhan (data mentah)
    // berbeda sesuai fixture, membuktikan tren memang menyusuri seluruh
    // tahunTersedia, bukan cuma tahunDipilih.
    const kebutuhanPerTahun = Object.fromEntries(
      hasil2024.tren.map((t) => [t.tahun, t.kebutuhan])
    );
    assert.equal(kebutuhanPerTahun[2024], 3);
    assert.equal(kebutuhanPerTahun[2027], 5);

    // Regresi utama: tren.existingAktual (headcount terpetakan per snapshot
    // 31 Des tahun itu) HARUS berbeda antar tahun dalam SATU response —
    // kalau klasifikasi kembali dipakai bersama untuk semua tahun, kedua
    // baris tren akan menunjukkan angka yang sama.
    const existingAktualPerTahun = Object.fromEntries(
      hasil2024.tren.map((t) => [t.tahun, t.existingAktual])
    );
    assert.equal(existingAktualPerTahun[2024], 0);
    assert.equal(existingAktualPerTahun[2027], 1);
  });
});

describe("create penugasan jabatan guardrails", () => {
  const activePegawai = {
    id: "pegawai-1",
    unitKerjaId: "satker-1",
    status: StatusPegawai.AKTIF,
    deletedAt: null,
  };
  const activeFormasi = {
    id: "formasi-1",
    satkerId: "satker-1",
    deletedAt: null,
  };

  it("creates assignment for active employee without another active assignment", async () => {
    const useCase = new CreatePenugasanJabatan(
      makeRepo({ pegawai: activePegawai, formasi: activeFormasi })
    );

    const created = unwrap(await useCase.execute({
      formasiJabatanId: "formasi-1",
      pegawaiId: "pegawai-1",
      statusPengisian: StatusPengisian.DEFINITIF,
      tglMulai: date("2026-01-01"),
      tglSelesai: null,
    }));

    assert.equal(created.formasiJabatanId, "formasi-1");
  });

  it("rejects non-active, satker mismatch, and duplicate active assignment", async () => {
    await assert.rejects(
      async () =>
        unwrap(await new CreatePenugasanJabatan(
          makeRepo({
            pegawai: { ...activePegawai, status: StatusPegawai.NON_AKTIF },
            formasi: activeFormasi,
          })
        ).execute({
          formasiJabatanId: "formasi-1",
          pegawaiId: "pegawai-1",
          statusPengisian: StatusPengisian.DEFINITIF,
        })),
      /aktif/i
    );

    await assert.rejects(
      async () =>
        unwrap(await new CreatePenugasanJabatan(
          makeRepo({
            pegawai: { ...activePegawai, unitKerjaId: "satker-2" },
            formasi: activeFormasi,
          })
        ).execute({
          formasiJabatanId: "formasi-1",
          pegawaiId: "pegawai-1",
          statusPengisian: StatusPengisian.DEFINITIF,
        })),
      /satuan kerja/i
    );

    await assert.rejects(
      async () =>
        unwrap(await new CreatePenugasanJabatan(
          makeRepo({
            pegawai: activePegawai,
            formasi: activeFormasi,
            activeCount: 1,
          })
        ).execute({
          formasiJabatanId: "formasi-1",
          pegawaiId: "pegawai-1",
          statusPengisian: StatusPengisian.DEFINITIF,
        })),
      /penugasan aktif/i
    );
  });
});

describe("rekomendasi penugasan", () => {
  it("suggests only active unassigned employees in the same satker", () => {
    const formasi = FormasiJabatan.reconstitute({
      id: "formasi-1",
      satkerId: "satker-1",
      jabatanId: "jabatan-statistisi-muda",
      namaJabatan: "Statistisi Ahli Muda",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatanId: "jenjang-muda",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    const pegawai: RekomendasiPegawaiInput[] = [
      {
        id: "pegawai-1",
        unitKerjaId: "satker-1",
        namaLengkap: "Ayu",
        nip: "1",
        jabatan: "Statistisi Ahli Muda",
        jabatanPenugasan: null,
        jenisJabatan: JenisJabatan.FUNGSIONAL,
        jenjangJabatanId: "jenjang-muda",
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        activeAssignmentCount: 0,
      },
      {
        id: "pegawai-2",
        unitKerjaId: "satker-2",
        namaLengkap: "Budi",
        nip: "2",
        jabatan: "Statistisi Ahli Muda",
        jabatanPenugasan: null,
        jenisJabatan: JenisJabatan.FUNGSIONAL,
        jenjangJabatanId: "jenjang-muda",
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        activeAssignmentCount: 0,
      },
      {
        id: "pegawai-3",
        unitKerjaId: "satker-1",
        namaLengkap: "Citra",
        nip: "3",
        jabatan: "Statistisi Ahli Muda",
        jabatanPenugasan: null,
        jenisJabatan: JenisJabatan.FUNGSIONAL,
        jenjangJabatanId: "jenjang-muda",
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        activeAssignmentCount: 1,
      },
    ];

    const recommendations = buildRekomendasiPenugasan(formasi, pegawai);

    assert.deepEqual(
      recommendations.map((r) => r.id),
      ["pegawai-1"]
    );
    assert.ok(recommendations[0].score > 0);
  });
});
