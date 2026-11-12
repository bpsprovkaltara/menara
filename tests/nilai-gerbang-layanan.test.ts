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
  const timKerjaFindFirst = vi.fn();
  const pegawaiFindMany = vi.fn();
  const keanggotaanTimFindMany = vi.fn();
  const prisma = {
    unitKerja: { findFirst: unitKerjaFindFirst },
    timKerja: { findFirst: timKerjaFindFirst },
    pegawai: { findMany: pegawaiFindMany },
    keanggotaanTim: { findMany: keanggotaanTimFindMany },
  } as unknown as PrismaClient;

  return {
    prisma,
    unitKerjaFindFirst,
    timKerjaFindFirst,
    pegawaiFindMany,
    keanggotaanTimFindMany,
  };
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
        jabatanKepalaSubbagianTerdata: true,
        pemangkuSubbagian: [],
        anggotaTimSdm: [{ pegawaiId: "anggota", berlaku: true }],
      }),
    ).execute({ satkerId: "kaltara" });
    assert.deepEqual(hasil.ok ? hasil.value : hasil, {
      terbuka: true,
      petugas: [{ pegawaiId: "anggota", kapasitas: "ANGGOTA_TIM_SDM" }],
    });
  });

  it("katalog jabatan yang belum lengkap menghasilkan gerbang tertutup", async () => {
    const hasil = await new NilaiGerbangLayanan(
      query({
        jenisSatker: "KABUPATEN",
        jabatanKepalaSubbagianTerdata: false,
        pemangkuSubbagian: [],
        anggotaTimSdm: [],
      }),
    ).execute({ satkerId: "kabupaten" });

    assert.deepEqual(hasil.ok ? hasil.value : hasil, {
      terbuka: false,
      alasan: "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA",
      petugas: [],
    });
  });
});

describe("petakanKonteksGerbang", () => {
  const pada = new Date("2026-09-26T00:00:00.000Z");
  const awal = new Date("2026-01-01T00:00:00.000Z");
  const kemarin = new Date("2026-09-25T00:00:00.000Z");
  const timBerlaku = { tglMulai: null, tglSelesai: null };
  const diProvinsi = { status: "AKTIF" as const, unitKerjaId: "prov" };

  it("anggota Tim SDM berlaku hanya bila keanggotaan, tim, status, dan alamat semuanya sah", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianId: "jabatan-kasub",
        pemangku: [],
        keanggotaanTimSdm: [
          {
            pegawaiId: "sah",
            tglMulai: awal,
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: diProvinsi,
          },
          {
            pegawaiId: "selesai",
            tglMulai: awal,
            tglSelesai: kemarin,
            tim: timBerlaku,
            pegawai: diProvinsi,
          },
          {
            pegawaiId: "tim-berakhir",
            tglMulai: awal,
            tglSelesai: null,
            tim: { tglMulai: null, tglSelesai: kemarin },
            pegawai: diProvinsi,
          },
          {
            pegawaiId: "pensiun",
            tglMulai: awal,
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: { status: "PENSIUN", unitKerjaId: "prov" },
          },
          {
            pegawaiId: "pindah",
            tglMulai: awal,
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: { status: "AKTIF", unitKerjaId: "kab" },
          },
        ],
      },
      "prov",
      pada,
    );

    assert.deepEqual(konteks.anggotaTimSdm, [
      { pegawaiId: "sah", berlaku: true },
      { pegawaiId: "selesai", berlaku: false },
      { pegawaiId: "tim-berakhir", berlaku: false },
      { pegawaiId: "pensiun", berlaku: false },
      { pegawaiId: "pindah", berlaku: false },
    ]);
  });

  it("pemangku berstatus selain AKTIF, termasuk CUTI, bukan petugas", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "KABUPATEN",
        jabatanKepalaSubbagianId: "jabatan-kasub",
        pemangku: [
          { id: "masih", status: "AKTIF" },
          { id: "cuti", status: "CUTI" },
        ],
        keanggotaanTimSdm: [],
      },
      "kab",
      pada,
    );
    assert.equal(konteks.jabatanKepalaSubbagianTerdata, true);
    assert.deepEqual(konteks.pemangkuSubbagian, [
      { pegawaiId: "masih", aktif: true },
      { pegawaiId: "cuti", aktif: false },
    ]);
  });

  it("jabatan ketua tim organik yang kosong ditandai tidak terdata", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "KABUPATEN",
        jabatanKepalaSubbagianId: null,
        pemangku: [],
        keanggotaanTimSdm: [],
      },
      "kab",
      pada,
    );
    assert.equal(konteks.jabatanKepalaSubbagianTerdata, false);
  });

  it("tanggal selesai masih berlaku pada hari yang sama", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianId: null,
        pemangku: [],
        keanggotaanTimSdm: [
          {
            pegawaiId: "hari-terakhir",
            tglMulai: awal,
            tglSelesai: new Date("2026-09-26T00:00:00.000Z"),
            tim: timBerlaku,
            pegawai: diProvinsi,
          },
        ],
      },
      "prov",
      pada,
    );

    assert.equal(konteks.anggotaTimSdm[0]?.berlaku, true);
  });

  it("rollover UTC memakai tanggal Asia/Makassar sebagai tanggal acuan", () => {
    const konteks = petakanKonteksGerbang(
      {
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianId: null,
        pemangku: [],
        keanggotaanTimSdm: [
          {
            pegawaiId: "mulai-hari-lokal",
            tglMulai: new Date("2026-09-26T00:00:00.000Z"),
            tglSelesai: null,
            tim: timBerlaku,
            pegawai: diProvinsi,
          },
        ],
      },
      "prov",
      new Date("2026-09-25T16:30:00.000Z"),
    );

    assert.equal(konteks.anggotaTimSdm[0]?.berlaku, true);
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
      assert.equal(mock.timKerjaFindFirst.mock.calls.length, 0);
      assert.equal(mock.pegawaiFindMany.mock.calls.length, 0);
      assert.equal(mock.keanggotaanTimFindMany.mock.calls.length, 0);
    }
  });

  it("PROVINSI hanya membaca anggota Tim SDM dengan filter fungsi SDM", async () => {
    const mock = buatPrismaMock();
    mock.unitKerjaFindFirst.mockResolvedValue({ jenisSatker: "PROVINSI" });
    mock.keanggotaanTimFindMany.mockResolvedValue([]);

    const hasil = await new PrismaGerbangLayananQuery(mock.prisma).muatKonteks(
      "prov",
    );

    assert.equal(hasil?.jenisSatker, "PROVINSI");
    assert.equal(mock.timKerjaFindFirst.mock.calls.length, 0);
    assert.equal(mock.pegawaiFindMany.mock.calls.length, 0);
    assert.deepEqual(mock.keanggotaanTimFindMany.mock.calls, [
      [
        {
          where: {
            unitKerjaId: "prov",
            pegawai: { deletedAt: null },
            tim: {
              kodeEksternal: "TIM_SDM",
              deletedAt: null,
              fungsi: {
                is: { kode: "SDM", deletedAt: null },
              },
            },
          },
          select: {
            pegawaiId: true,
            tglMulai: true,
            tglSelesai: true,
            tim: { select: { tglMulai: true, tglSelesai: true } },
            pegawai: { select: { status: true, unitKerjaId: true } },
          },
        },
      ],
    ]);
  });

  it.each(["KABUPATEN", "KOTA"] as const)(
    "%s membaca jabatan ketua Subbagian Umum dan pemangkunya saja",
    async (jenisSatker) => {
      const mock = buatPrismaMock();
      mock.unitKerjaFindFirst.mockResolvedValue({ jenisSatker });
      mock.timKerjaFindFirst.mockResolvedValue({
        jabatanKetuaId: "jabatan-kasub",
      });
      mock.pegawaiFindMany.mockResolvedValue([]);

      const hasil = await new PrismaGerbangLayananQuery(
        mock.prisma,
      ).muatKonteks("kab-kota");

      assert.equal(hasil?.jenisSatker, jenisSatker);
      assert.deepEqual(mock.timKerjaFindFirst.mock.calls, [
        [
          {
            where: { kodeEksternal: "92810", deletedAt: null },
            select: { jabatanKetuaId: true },
          },
        ],
      ]);
      assert.deepEqual(mock.pegawaiFindMany.mock.calls, [
        [
          {
            where: {
              unitKerjaId: "kab-kota",
              jabatanId: "jabatan-kasub",
              deletedAt: null,
            },
            select: { id: true, status: true },
          },
        ],
      ]);
      assert.equal(mock.keanggotaanTimFindMany.mock.calls.length, 0);
    },
  );
});
