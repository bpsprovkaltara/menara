import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { PrismaPetaJabatanRepository } from "../src/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { StatusPegawai } from "../src/generated/prisma/enums";
import type { PrismaClient } from "../src/generated/prisma/client";

// Fix round 1 — repository memuat relasi `kepala` langsung dari `UnitKerja`,
// bukan dari daftar pegawai yang sudah tersaring AKTIF + deletedAt: null.
// Tanpa penjaga, pegawai yang sudah soft-deleted tetap tampil namanya sebagai
// kepala tanpa peringatan apa pun — `nilaiKelayakanKepala` tidak memeriksa
// deletedAt sama sekali. Test ini membuktikan penjaga itu ada di lapisan
// pemuatan data (repository), bukan di aturan kelayakan.

function kepalaRow(over: Partial<{
  id: string;
  namaLengkap: string;
  status: StatusPegawai;
  unitKerjaId: string;
  jabatanId: string | null;
  deletedAt: Date | null;
}>) {
  return {
    id: "pegawai-kepala",
    namaLengkap: "Nama Kepala",
    status: StatusPegawai.AKTIF,
    unitKerjaId: "satker-1",
    jabatanId: "jab-kepala",
    deletedAt: null,
    ...over,
  };
}

function fakeTx(satkerRows: unknown[]) {
  return {
    unitKerja: { findMany: async () => satkerRows },
    formasiJabatan: { findMany: async () => [] },
    pegawai: { findMany: async () => [] },
    jenjangJabatan: { findMany: async () => [] },
    jabatan: { findMany: async () => [] },
    penugasanJabatan: { findMany: async () => [] },
  };
}
type FakeTx = ReturnType<typeof fakeTx>;

function fakePrisma(satkerRows: unknown[]): PrismaClient {
  const tx = fakeTx(satkerRows);
  return {
    $transaction: async (callback: (tx: FakeTx) => Promise<unknown>) =>
      callback(tx),
  } as unknown as PrismaClient;
}

describe("PrismaPetaJabatanRepository.loadBaseline — penyaringan kepala soft-deleted", () => {
  it("kepala yang sudah soft-deleted tidak memunculkan nama — jatuh ke null seperti belum ada kepala", async () => {
    const satkerRow = {
      id: "satker-1",
      kodeBps: "6500",
      name: "BPS Provinsi",
      kepalaId: "pegawai-kepala",
      jabatanKepalaId: "jab-kepala",
      kepala: kepalaRow({ deletedAt: new Date("2026-01-01T00:00:00.000Z") }),
    };

    const repo = new PrismaPetaJabatanRepository(fakePrisma([satkerRow]));
    const baseline = await repo.loadBaseline();

    assert.equal(baseline.satker[0].kepala, null);
    // kepalaId FK mentah tidak diubah — hanya representasi kepala yang
    // disaring, supaya jejak "unit ini masih menunjuk id yang sudah terhapus"
    // tidak hilang bagi yang perlu menyelidikinya.
    assert.equal(baseline.satker[0].kepalaId, "pegawai-kepala");
  });

  it("kepala yang nonaktif (bukan soft-deleted) tetap muncul namanya — drift-nya urusan nilaiKelayakanKepala, bukan pemuatan data", async () => {
    const satkerRow = {
      id: "satker-2",
      kodeBps: "6571",
      name: "BPS Kota Tarakan",
      kepalaId: "pegawai-nonaktif",
      jabatanKepalaId: "jab-kepala",
      kepala: kepalaRow({
        id: "pegawai-nonaktif",
        namaLengkap: "Kepala Nonaktif",
        status: StatusPegawai.NON_AKTIF,
        unitKerjaId: "satker-2",
        deletedAt: null,
      }),
    };

    const repo = new PrismaPetaJabatanRepository(fakePrisma([satkerRow]));
    const baseline = await repo.loadBaseline();

    assert.deepEqual(baseline.satker[0].kepala, {
      id: "pegawai-nonaktif",
      namaLengkap: "Kepala Nonaktif",
      status: StatusPegawai.NON_AKTIF,
      unitKerjaId: "satker-2",
      jabatanId: "jab-kepala",
    });
  });

  it("kepala yang aktif dan masih terdaftar tetap muncul apa adanya", async () => {
    const satkerRow = {
      id: "satker-3",
      kodeBps: "6572",
      name: "BPS Kabupaten Bulungan",
      kepalaId: "pegawai-aktif",
      jabatanKepalaId: "jab-kepala",
      kepala: kepalaRow({ id: "pegawai-aktif", namaLengkap: "Kepala Aktif" }),
    };

    const repo = new PrismaPetaJabatanRepository(fakePrisma([satkerRow]));
    const baseline = await repo.loadBaseline();

    assert.equal(baseline.satker[0].kepala?.namaLengkap, "Kepala Aktif");
  });
});
