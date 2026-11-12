/**
 * Use case SaveSkenarioProyeksi — simpan skenario (create/update) dengan
 * validasi keberadaan pegawai dan predikat asumsi; repository dan query
 * memakai objek biasa (fake), tanpa I/O nyata.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { SaveSkenarioProyeksi } from "../src/core/use-cases/skenario-proyeksi/SaveSkenarioProyeksi";
import type { ISkenarioProyeksiRepository } from "../src/core/repositories/ISkenarioProyeksiRepository";
import type { ISkenarioProyeksiQuery } from "../src/core/repositories/ISkenarioProyeksiQuery";
import type { SaveSkenarioDTO } from "../src/core/repositories/ISkenarioProyeksiRepository";
import { SkenarioProyeksi } from "../src/core/entities/SkenarioProyeksi";

const TANGGAL = new Date("2026-01-01");

const entityBaru = () =>
  SkenarioProyeksi.reconstitute({
    id: "sk-1",
    pegawaiId: "peg-1",
    nama: "Skenario A",
    jenis: "MANUAL_AK",
    tahunMulai: 2026,
    bulanMulai: 1,
    predikatAsumsiId: null,
    catatan: null,
    createdBy: null,
    createdAt: TANGGAL,
    updatedAt: TANGGAL,
    details: [],
  });

interface RepoFake {
  save: (dto: SaveSkenarioDTO) => Promise<SkenarioProyeksi>;
  simpanan: SaveSkenarioDTO[];
}

/** Fake repository: hanya save yang dipakai use case ini. */
function repoFake(hasil = entityBaru()): RepoFake {
  const simpanan: SaveSkenarioDTO[] = [];
  return {
    simpanan,
    save: async (dto) => {
      simpanan.push(dto);
      return hasil;
    },
  };
}

/** Fake query: hanya pegawaiAda dan findPredikatSkp yang dipakai. */
function queryFake(opsi: { pegawaiAda?: boolean; predikat?: unknown } = {}) {
  return {
    pegawaiAda: async () => opsi.pegawaiAda ?? true,
    findPredikatSkp: async () => opsi.predikat ?? null,
  } as unknown as ISkenarioProyeksiQuery;
}

const repo = (fake: RepoFake) => fake as unknown as ISkenarioProyeksiRepository;

const dasar = {
  pegawaiId: "peg-1",
  nama: "  Skenario A  ",
  jenis: "MANUAL_AK" as const,
  tahunMulai: 2026,
  bulanMulai: 1,
  createdBy: "user-1",
};

describe("SaveSkenarioProyeksi", () => {
  it("ok — menyimpan dengan nama dipangkas dan details dinormalisasi", async () => {
    const fake = repoFake();
    const hasil = await new SaveSkenarioProyeksi(repo(fake), queryFake()).execute({
      ...dasar,
      details: [
        { tahun: 2026, bulan: 5 },
        { tahun: 2026, bulan: 6, predikatSkpId: "pred-2", akManual: 0 },
      ],
    });
    assert.equal(hasil.ok, true);
    if (hasil.ok) assert.equal(hasil.value.id, "sk-1");
    assert.equal(fake.simpanan.length, 1);
    assert.deepEqual(fake.simpanan[0], {
      id: undefined,
      pegawaiId: "peg-1",
      nama: "Skenario A",
      jenis: "MANUAL_AK",
      tahunMulai: 2026,
      bulanMulai: 1,
      predikatAsumsiId: null,
      catatan: null,
      createdBy: "user-1",
      details: [
        { tahun: 2026, bulan: 5, predikatSkpId: null, akManual: null },
        { tahun: 2026, bulan: 6, predikatSkpId: "pred-2", akManual: 0 },
      ],
    });
  });

  it("err NOT_FOUND — pegawai tidak ada, save tidak dipanggil", async () => {
    const fake = repoFake();
    const hasil = await new SaveSkenarioProyeksi(
      repo(fake),
      queryFake({ pegawaiAda: false }),
    ).execute({ ...dasar });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "NOT_FOUND");
    assert.equal(fake.simpanan.length, 0);
  });

  it("err NOT_FOUND — predikat asumsi tidak ditemukan", async () => {
    const fake = repoFake();
    const hasil = await new SaveSkenarioProyeksi(repo(fake), queryFake()).execute({
      ...dasar,
      jenis: "FIXED_PREDIKAT",
      predikatAsumsiId: "pred-hilang",
    });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "NOT_FOUND");
    assert.equal(fake.simpanan.length, 0);
  });

  it("err VALIDATION_ERROR — nama kosong setelah trim", async () => {
    const fake = repoFake();
    const hasil = await new SaveSkenarioProyeksi(repo(fake), queryFake()).execute({
      ...dasar,
      nama: "   ",
    });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "VALIDATION_ERROR");
    assert.equal(fake.simpanan.length, 0);
  });

  it("ok — tanpa details disimpan sebagai daftar kosong", async () => {
    const fake = repoFake();
    await new SaveSkenarioProyeksi(repo(fake), queryFake()).execute({
      ...dasar,
      catatan: "catatan",
    });
    assert.deepEqual(fake.simpanan[0]?.details, []);
    assert.equal(fake.simpanan[0]?.catatan, "catatan");
  });
});