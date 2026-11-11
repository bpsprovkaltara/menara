/**
 * RingkasanStatistikSDM: agregasi in-memory per satker dan total. Query fake,
 * tanggal dibekukan dengan fake timer supaya kelompok usia deterministik.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IDashboardQuery, PegawaiAgregatRow } from "../src/core/repositories/IDashboardQuery";
import {
  RingkasanStatistikSDM,
  kelompokGolongan,
} from "../src/core/use-cases/dashboard/RingkasanStatistikSDM";

function pegawai(overrides: Partial<PegawaiAgregatRow> = {}): PegawaiAgregatRow {
  return {
    unitKerjaId: "satker-1",
    jenisKelamin: "LK",
    statusKepegawaian: "PNS",
    jenisJabatan: "FUNGSIONAL",
    golongan: "III/a",
    tanggalLahir: new Date(1990, 0, 1),
    jabatan: "Statistisi Ahli Pertama",
    jenjangJabatan: { nama: "Ahli Pertama" },
    ...overrides,
  };
}

function makeQuery(rows: PegawaiAgregatRow[], satker = [
  { id: "satker-1", name: "BPS Prov", kodeBps: "6500" },
  { id: "satker-2", name: "BPS Kab", kodeBps: "6501" },
]) {
  return {
    listSatker: vi.fn().mockResolvedValue(satker),
    listPegawaiAgregat: vi.fn().mockResolvedValue(rows),
  } as unknown as IDashboardQuery & {
    listSatker: ReturnType<typeof vi.fn>;
    listPegawaiAgregat: ReturnType<typeof vi.fn>;
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15));
});
afterEach(() => vi.useRealTimers());

describe("kelompokGolongan", () => {
  it.each([
    ["III/a", "III"],
    [" iv / c ", "IV"],
    ["II", "II"],
  ])("%s → %s", (raw, utama) => {
    expect(kelompokGolongan(raw)).toBe(utama);
  });
});

describe("RingkasanStatistikSDM", () => {
  it("meneruskan scope unitKerjaIds ke kedua query", async () => {
    const query = makeQuery([]);
    await new RingkasanStatistikSDM(query).execute({ unitKerjaIds: ["satker-1"] });
    expect(query.listSatker).toHaveBeenCalledWith(["satker-1"]);
    expect(query.listPegawaiAgregat).toHaveBeenCalledWith(["satker-1"]);
  });

  it("scope kosong → total 0 dan semua kelompok usia tetap ada dengan nol", async () => {
    const query = makeQuery([], []);
    const result = await new RingkasanStatistikSDM(query).execute({ unitKerjaIds: [] });
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.total).toBe(0);
    expect(result.value.satkerList).toEqual([]);
    expect(result.value.perSatker).toEqual({});
    expect(result.value.totalAgregat.perUsiaGender).toEqual([
      { kelompok: "≤ 30 tahun", lk: 0, pr: 0 },
      { kelompok: "31–40 tahun", lk: 0, pr: 0 },
      { kelompok: "41–50 tahun", lk: 0, pr: 0 },
      { kelompok: "≥ 51 tahun", lk: 0, pr: 0 },
    ]);
  });

  it("mengagregasi total dan per satker secara terpisah", async () => {
    const query = makeQuery([
      pegawai({ unitKerjaId: "satker-1" }),
      pegawai({ unitKerjaId: "satker-1", jenisKelamin: "PR" }),
      pegawai({ unitKerjaId: "satker-2" }),
    ]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    const { totalAgregat, perSatker } = result.value;
    expect(totalAgregat.total).toBe(3);
    expect(perSatker["satker-1"].total).toBe(2);
    expect(perSatker["satker-2"].total).toBe(1);
    expect(totalAgregat.perJenisKelamin).toEqual(
      expect.arrayContaining([
        { kode: "LK", jumlah: 2 },
        { kode: "PR", jumlah: 1 },
      ]),
    );
  });

  it("pegawai dengan unit di luar daftar satker hanya masuk total", async () => {
    const query = makeQuery([pegawai({ unitKerjaId: "bukan-satker" })]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.total).toBe(1);
    expect(Object.values(result.value.perSatker).every((s) => s.total === 0)).toBe(true);
  });

  it("jenis kelamin dan status kosong dihitung sebagai 'Tidak diisi'", async () => {
    const query = makeQuery([pegawai({ jenisKelamin: null, statusKepegawaian: null })]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.perJenisKelamin).toEqual([{ kode: "Tidak diisi", jumlah: 1 }]);
    expect(result.value.totalAgregat.perStatusKepegawaian).toEqual([{ kode: "Tidak diisi", jumlah: 1 }]);
  });

  it("golongan: hanya I–IV yang masuk; sub tak dikenal menjadi '-' dan terurut per sub", async () => {
    const query = makeQuery([
      pegawai({ golongan: "III/b" }),
      pegawai({ golongan: "III/a" }),
      pegawai({ golongan: "III/<script>" }),
      pegawai({ golongan: "III" }),
      pegawai({ golongan: "V/a" }),
      pegawai({ golongan: "IV/e" }),
    ]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.golonganDetail).toEqual([
      { utama: "III", sub: "-", jumlah: 2 },
      { utama: "III", sub: "a", jumlah: 1 },
      { utama: "III", sub: "b", jumlah: 1 },
      { utama: "IV", sub: "e", jumlah: 1 },
    ]);
  });

  it("kelompok usia pada batas 30/31, 40/41, 50/51 dan per jenis kelamin", async () => {
    // Sekarang 15 Jun 2026; lahir 15 Jun menandai ulang tahun yang pas hari ini.
    const lahir = (usia: number) => new Date(2026 - usia, 5, 15);
    const query = makeQuery([
      pegawai({ tanggalLahir: lahir(30), jenisKelamin: "LK" }),
      pegawai({ tanggalLahir: lahir(31), jenisKelamin: "PR" }),
      pegawai({ tanggalLahir: lahir(40), jenisKelamin: "LK" }),
      pegawai({ tanggalLahir: lahir(41), jenisKelamin: "PR" }),
      pegawai({ tanggalLahir: lahir(50), jenisKelamin: "LK" }),
      pegawai({ tanggalLahir: lahir(51), jenisKelamin: "PR" }),
      pegawai({ tanggalLahir: null, jenisKelamin: "LK" }),
      pegawai({ tanggalLahir: lahir(35), jenisKelamin: null }),
    ]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.perUsiaGender).toEqual([
      { kelompok: "≤ 30 tahun", lk: 1, pr: 0 },
      { kelompok: "31–40 tahun", lk: 1, pr: 1 },
      { kelompok: "41–50 tahun", lk: 1, pr: 1 },
      { kelompok: "≥ 51 tahun", lk: 0, pr: 1 },
    ]);
  });

  it("rumpun/jenjang hanya dari jabatan FUNGSIONAL; jenjang relasional diutamakan", async () => {
    const query = makeQuery([
      pegawai({ jabatan: "Statistisi Ahli Pertama", jenjangJabatan: { nama: "Ahli Pertama" } }),
      pegawai({ jabatan: "Statistisi Ahli Muda", jenjangJabatan: null }),
      pegawai({ jabatan: "Statistisi Ahli Pertama", jenisJabatan: "PENGAWAS" }),
      pegawai({ jabatan: "Staf", jenjangJabatan: null }),
    ]);
    const result = await new RingkasanStatistikSDM(query).execute();
    if (!result.ok) throw result.error;
    expect(result.value.totalAgregat.rumpunJenjang).toEqual(
      expect.arrayContaining([
        { rumpun: "Statistisi", jenjang: "Ahli Pertama", jumlah: 1 },
        { rumpun: "Statistisi", jenjang: "Ahli Muda", jumlah: 1 },
      ]),
    );
    expect(result.value.totalAgregat.rumpunJenjang).toHaveLength(2);
    expect(result.value.totalAgregat.perJenisJabatan).toEqual(
      expect.arrayContaining([
        { kode: "FUNGSIONAL", jumlah: 3 },
        { kode: "PENGAWAS", jumlah: 1 },
      ]),
    );
  });
});
