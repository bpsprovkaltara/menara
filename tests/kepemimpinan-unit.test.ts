import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ringkasKepemimpinanUnit } from "../src/shared/lib/kepemimpinan-unit";
import type { PrismaClient } from "../src/generated/prisma/client";

const asPrisma = (fake: Record<string, unknown>) => fake as unknown as PrismaClient;
const pada = new Date("2026-08-23T00:00:00.000Z");

function fakePrisma(opts: {
  kepalaFormasi?: Array<{ id: string; satkerId: string; jabatan: { nama: string } }>;
  kepala?: Array<{ id: string; namaLengkap: string }>;
  penugasan?: Array<{
    formasiJabatanId: string;
    tglMulai: Date | null;
    tglSelesai: Date | null;
    pegawai: { id: string; namaLengkap: string };
  }>;
}) {
  return asPrisma({
    formasiJabatan: { findMany: async () => opts.kepalaFormasi ?? [] },
    pegawai: { findMany: async () => opts.kepala ?? [] },
    penugasanJabatan: { findMany: async () => opts.penugasan ?? [] },
  });
}

describe("ringkasKepemimpinanUnit", () => {
  it("namaSlot dari jabatan kepala turunan; drift false saat kepala mengisi", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({
        kepalaFormasi: [
          { id: "f-kepala", satkerId: "u1", jabatan: { nama: "Kepala BPS Kabupaten Kota" } },
        ],
        kepala: [{ id: "budi", namaLengkap: "Budi" }],
        penugasan: [
          {
            formasiJabatanId: "f-kepala",
            tglMulai: new Date("2026-01-01"),
            tglSelesai: null,
            pegawai: { id: "budi", namaLengkap: "Budi" },
          },
        ],
      }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );

    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, "Kepala BPS Kabupaten Kota");
    assert.equal(u1.namaKepala, "Budi");
    assert.equal(u1.drift, false);
  });

  it("drift true saat kepala tercatat bukan pengisi kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({
        kepalaFormasi: [
          { id: "f-kepala", satkerId: "u1", jabatan: { nama: "Kepala BPS Kabupaten Kota" } },
        ],
        kepala: [{ id: "budi", namaLengkap: "Budi" }],
        penugasan: [
          {
            formasiJabatanId: "f-kepala",
            tglMulai: new Date("2026-01-01"),
            tglSelesai: null,
            pegawai: { id: "sari", namaLengkap: "Sari" },
          },
        ],
      }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );
    assert.equal(hasil.get("u1")!.drift, true);
  });

  it("namaSlot null & drift false saat satker belum punya kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      fakePrisma({ kepalaFormasi: [], kepala: [{ id: "budi", namaLengkap: "Budi" }] }),
      [{ id: "u1", kepalaId: "budi" }],
      pada
    );
    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, null);
    assert.equal(u1.drift, false);
  });
});
