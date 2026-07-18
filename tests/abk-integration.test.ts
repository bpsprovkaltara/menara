import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { RekapSelisih } from "../src/core/use-cases/abk/RekapSelisih";
import {
  buildRekomendasiPenugasan,
  type RekomendasiPegawaiInput,
} from "../src/core/use-cases/abk/RekomendasiPenugasan";
import {
  countExistingAktualByFormasi,
  isPenugasanEffectiveInYear,
} from "../src/core/use-cases/abk/effective-assignment";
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
  it("counts assignments effective inside the requested year only for active employees", () => {
    assert.equal(
      isPenugasanEffectiveInYear(
        { tglMulai: date("2024-06-01"), tglSelesai: date("2026-02-01") },
        2025
      ),
      true
    );
    assert.equal(
      isPenugasanEffectiveInYear(
        { tglMulai: date("2023-01-01"), tglSelesai: date("2024-12-31") },
        2025
      ),
      false
    );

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
      2025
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
