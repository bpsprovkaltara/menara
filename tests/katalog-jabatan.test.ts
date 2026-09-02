import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  BuatJabatan,
  HapusAliasJabatan,
  TambahAliasJabatan,
  UbahAktifJabatan,
} from "../src/core/use-cases/jabatan/KatalogJabatan";
import type { PrismaClient } from "../src/generated/prisma/client";

type Fake = Record<string, unknown>;
const asPrisma = (fake: Fake) => fake as unknown as PrismaClient;

describe("buat jabatan", () => {
  it("menolak teks yang bukan nama jabatan", async () => {
    const useCase = new BuatJabatan(asPrisma({}));
    const hasil = await useCase.execute({ nama: "Staf Subbagian Umum" });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /bukan nama jabatan/i);
  });

  it("menolak nama yang sudah ada di katalog", async () => {
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => ({ id: "j1" }) },
      })
    );
    const hasil = await useCase.execute({ nama: "Statistisi Ahli Pertama" });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /sudah ada/i);
  });

  it("menormalkan nama bersufiks unit dan membuat alias kanonisnya", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => null },
        jenjangJabatan: { findUnique: async () => ({ id: "jenjang-pertama" }) },
        $transaction: async (fn: (tx: unknown) => unknown) =>
          fn({
            jabatan: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return { id: "j-baru" };
              },
            },
            jabatanAlias: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return data;
              },
            },
          }),
      })
    );

    const hasil = await useCase.execute({
      nama: "Statistisi Ahli Pertama BPS Kabupaten/Kota",
    });
    assert.equal(hasil.ok, true);
    assert.deepEqual(dibuat[0], {
      nama: "Statistisi Ahli Pertama",
      rumpun: "Statistisi",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: "jenjang-pertama",
      kepalaSatker: false,
    });
    assert.deepEqual(dibuat[1], {
      jabatanId: "j-baru",
      alias: "statistisi ahli pertama",
      sumber: "manual",
    });
  });

  it("menandai kepalaSatker turunan untuk jabatan kepala BPS", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => null },
        jenjangJabatan: { findUnique: async () => null },
        $transaction: async (fn: (tx: unknown) => unknown) =>
          fn({
            jabatan: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return { id: "j-kepala" };
              },
            },
            jabatanAlias: { create: async () => ({}) },
          }),
      })
    );

    const hasil = await useCase.execute({ nama: "Kepala BPS Kabupaten/Kota" });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].nama, "Kepala BPS Kabupaten Kota");
    assert.equal(dibuat[0].kepalaSatker, true);
  });

  it("menghormati override kepalaSatker eksplisit", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asPrisma({
        jabatan: { findUnique: async () => null },
        jenjangJabatan: { findUnique: async () => null },
        $transaction: async (fn: (tx: unknown) => unknown) =>
          fn({
            jabatan: {
              create: async ({ data }: { data: Record<string, unknown> }) => {
                dibuat.push(data);
                return { id: "j-x" };
              },
            },
            jabatanAlias: { create: async () => ({}) },
          }),
      })
    );

    const hasil = await useCase.execute({
      nama: "Kepala BPS Provinsi",
      kepalaSatker: false,
    });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].kepalaSatker, false);
  });
});

describe("nonaktifkan jabatan", () => {
  it("ditolak bila masih dipakai formasi, dengan menyebut satkernya", async () => {
    const useCase = new UbahAktifJabatan(
      asPrisma({
        jabatan: {
          findUnique: async () => ({
            id: "j1",
            nama: "Statistisi Ahli Pertama",
            formasiJabatan: [
              { satker: { name: "BPS Kabupaten Malinau" } },
              { satker: { name: "BPS Kota Tarakan" } },
            ],
            _count: { formasiJabatan: 2 },
          }),
        },
      })
    );
    const hasil = await useCase.execute("j1", false);
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /BPS Kabupaten Malinau/);
    assert.match(hasil.error.message, /BPS Kota Tarakan/);
  });

  it("berhasil bila tidak ada formasi yang memakainya", async () => {
    let tersimpan: unknown = null;
    const useCase = new UbahAktifJabatan(
      asPrisma({
        jabatan: {
          findUnique: async () => ({
            id: "j1",
            nama: "Statistisi Ahli Utama",
            formasiJabatan: [],
            _count: { formasiJabatan: 0 },
          }),
          update: async (args: unknown) => {
            tersimpan = args;
            return { id: "j1", aktif: false };
          },
        },
      })
    );
    const hasil = await useCase.execute("j1", false);
    assert.equal(hasil.ok, true);
    assert.deepEqual(tersimpan, {
      where: { id: "j1" },
      data: { aktif: false },
      select: { id: true, aktif: true },
    });
  });

  it("melaporkan NotFound untuk id yang tidak ada", async () => {
    const useCase = new UbahAktifJabatan(
      asPrisma({ jabatan: { findUnique: async () => null } })
    );
    const hasil = await useCase.execute("hilang", true);
    assert.equal(hasil.ok, false);
  });
});

describe("alias jabatan", () => {
  it("menolak alias yang sudah menunjuk jabatan lain", async () => {
    const useCase = new TambahAliasJabatan(
      asPrisma({
        jabatan: { findUnique: async () => ({ id: "j1" }) },
        jabatanAlias: {
          findUnique: async () => ({ jabatan: { nama: "Pranata Komputer Terampil" } }),
        },
      })
    );
    const hasil = await useCase.execute("j1", "Pranata Komputer Trampil");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /Pranata Komputer Terampil/);
  });

  it("menyimpan alias dalam bentuk yang sudah dinormalkan", async () => {
    let tersimpan: Record<string, unknown> | null = null;
    const useCase = new TambahAliasJabatan(
      asPrisma({
        jabatan: { findUnique: async () => ({ id: "j1" }) },
        jabatanAlias: {
          findUnique: async () => null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            tersimpan = data;
            return { id: "a1", alias: data.alias };
          },
        },
      })
    );
    const hasil = await useCase.execute(
      "j1",
      "  Analis  Pengelolaan Keuangan APBN Ahli Muda  "
    );
    assert.equal(hasil.ok, true);
    assert.equal(
      tersimpan!.alias,
      "analis pengelolaan keuangan apbn ahli muda"
    );
  });

  it("menolak menghapus alias yang merupakan bentuk kanonis jabatannya", async () => {
    const useCase = new HapusAliasJabatan(
      asPrisma({
        jabatanAlias: {
          findUnique: async () => ({
            alias: "statistisi ahli pertama",
            jabatan: { nama: "Statistisi Ahli Pertama" },
          }),
        },
      })
    );
    const hasil = await useCase.execute("a1");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /kanonis/i);
  });

  it("menghapus alias tambahan", async () => {
    let terhapus: unknown = null;
    const useCase = new HapusAliasJabatan(
      asPrisma({
        jabatanAlias: {
          findUnique: async () => ({
            alias: "statistisi ahli pertama bps provinsi",
            jabatan: { nama: "Statistisi Ahli Pertama" },
          }),
          delete: async (args: unknown) => {
            terhapus = args;
            return {};
          },
        },
      })
    );
    const hasil = await useCase.execute("a1");
    assert.equal(hasil.ok, true);
    assert.deepEqual(terhapus, { where: { id: "a1" } });
  });
});
