/**
 * Test scope KEPALA: GET /api/v1/tim-kerja (list) + GET /tim-kerja/[id] +
 * GET /pegawai/[id]/riwayat-tim. Pola vi.hoisted. Spec §9.2 + §12 (scope):
 * - KEPALA hanya lihat definisi yang cakupannya beririsan jenis satker scope;
 * - UKK/PROVINSI tidak muncul bagi KEPALA kabupaten (bukan query tak terbatas);
 * - scope [] tidak pernah jadi query tak terbatas;
 * - GET /tim-kerja/[id] di luar cakupan jenis → 404, bukan 403.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { NotFoundError } from "../src/core/errors/domain-error";

const mocks = vi.hoisted(() => ({
  requireScoped: vi.fn(),
  listExecute: vi.fn(),
  getExecute: vi.fn(),
  riwayatExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScoped: mocks.requireScoped,
}));

/** Sesi KEPALA dengan scope pilihan — bentuk balikan `requireScoped`. */
const scopedKepala = (scope: string[] | null) => ({
  session: { user: { id: "k-1", role: "KEPALA" } },
  scope,
});

vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListTimKerjaUseCase: () => ({ execute: mocks.listExecute }),
  resolveGetTimKerjaUseCase: () => ({ execute: mocks.getExecute }),
  resolveListRiwayatTimPegawaiUseCase: () => ({ execute: mocks.riwayatExecute }),
}));

import { GET as LIST_GET } from "../src/app/api/v1/tim-kerja/route";
import { GET as DETAIL_GET } from "../src/app/api/v1/tim-kerja/[id]/route";
import { GET as RIWAYAT_GET } from "../src/app/api/v1/pegawai/[id]/riwayat-tim/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScoped.mockResolvedValue(scopedKepala(null));
  mocks.listExecute.mockResolvedValue({ ok: true, value: { rows: [], total: 0 } });
  mocks.getExecute.mockResolvedValue({ ok: true, value: { tim: { toJSON: () => ({ id: "tim-1" }) }, anggota: [] } });
  mocks.riwayatExecute.mockResolvedValue({ ok: true, value: { rows: [] } });
});

describe("KEPALA scope list — GET /api/v1/tim-kerja", () => {
  it("KEPALA scoped meneruskan unitKerjaIds (subtree) ke use case", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala(["unit-bulungan", "unit-child"]));
    await LIST_GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ unitKerjaIds: ["unit-bulungan", "unit-child"] }),
    );
  });

  it("scope [] tidak pernah jadi query tak terbatas (unitKerjaIds=[] diteruskan)", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala([]));
    await LIST_GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ unitKerjaIds: [] }),
    );
    // repo mengembalikan rows kosong untuk [] — bukan mengabaikan scope.
    expect(mocks.listExecute.mock.calls[0][0].unitKerjaIds).toEqual([]);
  });

  it("ADMIN (null) meneruskan unitKerjaIds undefined (tak terbatas)", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala(null));
    await LIST_GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ unitKerjaIds: undefined }),
    );
  });
});

describe("KEPALA scope detail — GET /api/v1/tim-kerja/[id]", () => {
  it("GetTimKerja di luar cakupan jenis → 404, bukan 403", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala(["unit-bulungan"]));
    mocks.getExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "tim-provinsi" }) });
    expect(res.status).toBe(404);
    expect(mocks.getExecute).toHaveBeenCalledWith(
      expect.objectContaining({ id: "tim-provinsi", unitKerjaIds: ["unit-bulungan"] }),
    );
  });

  it("tim di dalam scope → 200", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala(["unit-bulungan"]));
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "tim-1" }) });
    expect(res.status).toBe(200);
  });
});

describe("KEPALA scope riwayat — GET /api/v1/pegawai/[id]/riwayat-tim", () => {
  it("pegawai di luar scope → 404", async () => {
    mocks.requireScoped.mockResolvedValue(scopedKepala(["unit-bulungan"]));
    mocks.riwayatExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
    const res = await RIWAYAT_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "p-luar" }) });
    expect(res.status).toBe(404);
    expect(mocks.riwayatExecute).toHaveBeenCalledWith(
      expect.objectContaining({ pegawaiId: "p-luar", unitKerjaIds: ["unit-bulungan"] }),
    );
  });
});

describe("Scope use case langsung (tanpa route mock)", () => {
  it("GetTimKerja: tim di luar cakupan jenis satker → NotFoundError", async () => {
    const { GetTimKerja } = await import("../src/core/use-cases/tim-kerja/GetTimKerja");
    const { TimKerja } = await import("../src/core/entities/TimKerja");
    const tim = TimKerja.reconstitute({
      id: "tim-provinsi",
      fungsiTimId: "f1",
      nama: "Tim Provinsi",
      deskripsi: null,
      kodeEksternal: null,
      jabatanKetuaId: null,
      berlakuPadaJenisSatker: ["PROVINSI"],
      jabatanPenugasanIds: [],
      tglMulai: null,
      tglSelesai: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    const timRepo = {
      findById: async () => tim,
      findAll: async () => ({ rows: [], total: 0 }),
      create: async () => { throw new Error("x"); },
      update: async () => { throw new Error("x"); },
      softDelete: async () => {},
      countAnggotaAktif: async () => 0,
      countAnggotaAktifPerSlot: async () => 0,
    };
    const kosong = {
      findAktifByPegawai: async () => [],
      findAktifByPegawaiTimSatker: async () => null,
      findByTim: async () => [],
      findRiwayatByPegawai: async () => [],
      findAktifByTimDanJabatanPenugasan: async () => [],
    };
    const loadUnitGraph = async () => [
      {
        id: "unit-bulungan",
        parentId: null,
        jenisSatker: "KABUPATEN" as const,
      },
    ];

    const result = await new GetTimKerja(
      timRepo as never,
      kosong as never,
      {} as never,
      loadUnitGraph,
    ).execute({ id: "tim-provinsi", unitKerjaIds: ["unit-bulungan"] });

    const { NotFoundError: NF } = await import("../src/core/errors/domain-error");
    if (!(!result.ok && result.error instanceof NF)) throw new Error("harusnya NotFoundError");
  });
});

describe("ListRiwayatTimPegawai scope (unitKerjaId)", () => {
  function pegawaiScope(id: string, unitKerjaId: string) {
    return {
      id,
      kinaraUserId: null,
      unitKerjaId,
      atasanId: null,
      nip: `nip-${id}`,
      nipBps: null,
      namaLengkap: `Nama ${id}`,
      email: `${id}@example.test`,
      nomorHp: null,
      username: null,
      jabatan: "Staf",
      jabatanPenugasan: null,
      jenisJabatan: "PEMULA" as never,
      jenjangJabatanId: null,
      golongan: "III/a",
      golonganId: null,
      eselon: null,
      role: "PEGAWAI" as never,
      status: "AKTIF" as never,
      statusKepegawaian: null,
      tempatLahir: null,
      tanggalLahir: null,
      jenisKelamin: null,
      agama: null,
      alamatAsal: null,
      pendidikanTerakhir: null,
      tglIjazah: null,
      tmtCpns: null,
      tmtGolongan: null,
      tmtJabatan: null,
      tanggalMasuk: new Date("2020-01-01"),
      foto: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };
  }
  it("tolak: pegawai BPS Nunukan di luar scope satker aktor", async () => {
    const { ListRiwayatTimPegawai } = await import(
      "../src/core/use-cases/tim-kerja/ListRiwayatTimPegawai"
    );
    const { Pegawai } = await import("../src/core/entities/Pegawai");
    const { NotFoundError } = await import("../src/core/errors/domain-error");

    const pegawai = Pegawai.reconstitute(pegawaiScope("pegawai-nunukan", "nnk"));
    const keanggotaanRepo = {
      findAktifByPegawai: async () => [],
      findAktifByPegawaiTimSatker: async () => null,
      findByTim: async () => [],
      findRiwayatByPegawai: async () => {
        throw new Error("tidak boleh dipanggil — pegawai di luar scope harus ditolak lebih awal");
      },
      findRiwayatByTim: async () => [],
      findAktifByTimDanJabatanPenugasan: async () => [],
    };
    const pegawaiRepo = { findById: async () => pegawai };

    const hasil = await new ListRiwayatTimPegawai(
      keanggotaanRepo as never,
      pegawaiRepo as never,
    ).execute({ pegawaiId: "pegawai-nunukan", unitKerjaIds: ["trk"] });

    if (hasil.ok) throw new Error("harusnya ditolak — pegawai di luar scope satker");
    if (!(hasil.error instanceof NotFoundError)) {
      throw new Error("harusnya NotFoundError (object-level scope, bukan 403)");
    }
  });
});

describe("Adapter guard scope []", () => {
  it("PrismaTimKerjaRepository.findAll dengan unitKerjaIds [] → rows kosong TANPA query", async () => {
    const { PrismaTimKerjaRepository } = await import("../src/infrastructure/database/repositories/PrismaTimKerjaRepository");
    const boomPrisma = {
      timKerja: {
        findMany: async () => { throw new Error("findMany tidak boleh dipanggil untuk scope []"); },
        count: async () => { throw new Error("count tidak boleh dipanggil untuk scope []"); },
      },
      unitKerja: {
        findMany: async () => { throw new Error("unitKerja.findMany tidak boleh dipanggil untuk scope []"); },
      },
      $transaction: async () => { throw new Error("transaction tidak boleh dipanggil untuk scope []"); },
    };
    const repo = new PrismaTimKerjaRepository(boomPrisma as never);
    const hasil = await repo.findAll({ unitKerjaIds: [] });
    if (hasil.rows.length !== 0 || hasil.total !== 0) {
      throw new Error("harusnya {rows: [], total: 0}");
    }
  });
});
