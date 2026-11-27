import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";
import type { PrismaClient } from "../src/generated/prisma/client";
import { NilaiGerbangLayanan } from "../src/core/use-cases/layanan/NilaiGerbangLayanan";
import type { IGerbangLayananQuery } from "../src/core/repositories/IGerbangLayananQuery";
import type { KonteksGerbang } from "../src/core/services/gerbang-layanan";
import {
  petakanKonteksGerbang,
  PrismaGerbangLayananQuery,
} from "../src/infrastructure/database/repositories/PrismaGerbangLayananQuery";

function query(konteks: KonteksGerbang | null): IGerbangLayananQuery {
  return { muatKonteks: async () => konteks };
}

function buatPrismaMock() {
  const unitKerjaFindFirst = vi.fn();
  const petugasFindMany = vi.fn();
  const prisma = {
    unitKerja: { findFirst: unitKerjaFindFirst },
    petugasLayanan: { findMany: petugasFindMany },
  } as unknown as PrismaClient;

  return { prisma, unitKerjaFindFirst, petugasFindMany };
}

describe("NilaiGerbangLayanan", () => {
  it("meneruskan satkerId persis ke query", async () => {
    let satkerIdDiterima: string | undefined;
    const queryPerekam: IGerbangLayananQuery = {
      muatKonteks: async (satkerId) => {
        satkerIdDiterima = satkerId;
        return null;
      },
    };

    await new NilaiGerbangLayanan(queryPerekam).execute({
      satkerId: "satker-tujuan",
    });

    assert.equal(satkerIdDiterima, "satker-tujuan");
  });

  it("satuan kerja yang tidak ada menghasilkan NOT_FOUND", async () => {
    const hasil = await new NilaiGerbangLayanan(query(null)).execute({
      satkerId: "tidak-ada",
    });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "NOT_FOUND");
  });

  it("mengembalikan gerbang dari konteks", async () => {
    const hasil = await new NilaiGerbangLayanan(
      query({
        jenisSatker: "PROVINSI",
        petugasLayanan: [{ pegawaiId: "anggota", berlaku: true }],
      }),
    ).execute({ satkerId: "kaltara" });
    assert.deepEqual(hasil.ok ? hasil.value : hasil, {
      terbuka: true,
      petugas: [{ pegawaiId: "anggota", kapasitas: "PETUGAS_LAYANAN" }],
    });
  });

  it("tanpa petugas berlaku menghasilkan gerbang tertutup PETUGAS_KOSONG", async () => {
    const hasil = await new NilaiGerbangLayanan(
      query({ jenisSatker: "KABUPATEN", petugasLayanan: [] }),
    ).execute({ satkerId: "kabupaten" });

    assert.deepEqual(hasil.ok ? hasil.value : hasil, {
      terbuka: false,
      alasan: "PETUGAS_KOSONG",
      petugas: [],
    });
  });
});

describe("petakanKonteksGerbang", () => {
  const pada = new Date("2026-09-26T00:00:00.000Z");
  const awal = new Date("2026-01-01T00:00:00.000Z");
  const kemarin = new Date("2026-09-25T00:00:00.000Z");
  const diProvinsi = { status: "AKTIF" as const, unitKerjaId: "prov" };
  const baris = (
    pegawaiId: string,
    tanggalMulai: Date,
    tanggalSelesai: Date | null,
    pegawai: { status: "AKTIF" | "PENSIUN" | "CUTI"; unitKerjaId: string } = diProvinsi,
  ) => ({ pegawaiId, tanggalMulai, tanggalSelesai, pegawai });

  it("petugas berlaku hanya bila masa, status, dan alamat semuanya sah", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        petugas: [
          baris("sah", awal, null),
          baris("selesai", awal, kemarin),
          baris("terjadwal", new Date("2026-09-27T00:00:00.000Z"), null),
          baris("pensiun", awal, null, { status: "PENSIUN", unitKerjaId: "prov" }),
          baris("cuti", awal, null, { status: "CUTI", unitKerjaId: "prov" }),
          baris("pindah", awal, null, { status: "AKTIF", unitKerjaId: "kab" }),
        ],
      },
      "prov",
      pada,
    );

    assert.deepEqual(konteks.petugasLayanan, [
      { pegawaiId: "sah", berlaku: true },
      { pegawaiId: "selesai", berlaku: false },
      { pegawaiId: "terjadwal", berlaku: false },
      { pegawaiId: "pensiun", berlaku: false },
      { pegawaiId: "cuti", berlaku: false },
      { pegawaiId: "pindah", berlaku: false },
    ]);
  });

  it("tanggal selesai eksklusif: kehilangan hak baca sejak tanggal itu", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        petugas: [
          baris("hari-selesai", awal, new Date("2026-09-26T00:00:00.000Z")),
          baris("besok-selesai", awal, new Date("2026-09-27T00:00:00.000Z")),
          baris("mulai-hari-ini", pada, null),
        ],
      },
      "prov",
      pada,
    );

    assert.deepEqual(konteks.petugasLayanan, [
      { pegawaiId: "hari-selesai", berlaku: false },
      { pegawaiId: "besok-selesai", berlaku: true },
      { pegawaiId: "mulai-hari-ini", berlaku: true },
    ]);
  });

  it("rollover UTC memakai tanggal Asia/Makassar sebagai tanggal acuan", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        petugas: [
          baris("mulai-hari-lokal", new Date("2026-09-26T00:00:00.000Z"), null),
          baris("selesai-hari-lokal", awal, new Date("2026-09-26T00:00:00.000Z")),
        ],
      },
      "prov",
      new Date("2026-09-25T16:30:00.000Z"),
    );

    assert.deepEqual(konteks.petugasLayanan, [
      { pegawaiId: "mulai-hari-lokal", berlaku: true },
      { pegawaiId: "selesai-hari-lokal", berlaku: false },
    ]);
  });
});

describe("PrismaGerbangLayananQuery", () => {
  it("unit yang tidak ditemukan, dihapus, atau tanpa jenisSatker berhenti tanpa query lanjutan", async () => {
    for (const hasilUnit of [null, { jenisSatker: null }]) {
      const mock = buatPrismaMock();
      mock.unitKerjaFindFirst.mockResolvedValue(hasilUnit);

      const hasil = await new PrismaGerbangLayananQuery(
        mock.prisma,
      ).muatKonteks("unit-tidak-sah");

      assert.equal(hasil, null);
      assert.deepEqual(mock.unitKerjaFindFirst.mock.calls, [
        [
          {
            where: {
              id: "unit-tidak-sah",
              deletedAt: null,
              jenisSatker: { not: null },
            },
            select: { jenisSatker: true },
          },
        ],
      ]);
      assert.equal(mock.petugasFindMany.mock.calls.length, 0);
    }
  });

  it.each(["PROVINSI", "KABUPATEN", "KOTA"] as const)(
    "%s hanya membaca tabel petugas layanan satkernya",
    async (jenisSatker) => {
      const mock = buatPrismaMock();
      mock.unitKerjaFindFirst.mockResolvedValue({ jenisSatker });
      mock.petugasFindMany.mockResolvedValue([]);

      const hasil = await new PrismaGerbangLayananQuery(
        mock.prisma,
      ).muatKonteks("satker-x");

      assert.equal(hasil?.jenisSatker, jenisSatker);
      assert.deepEqual(hasil?.petugasLayanan, []);
      assert.deepEqual(mock.petugasFindMany.mock.calls, [
        [
          {
            where: { satkerId: "satker-x", pegawai: { deletedAt: null } },
            select: {
              pegawaiId: true,
              tanggalMulai: true,
              tanggalSelesai: true,
              pegawai: { select: { status: true, unitKerjaId: true } },
            },
          },
        ],
      ]);
    },
  );
});
