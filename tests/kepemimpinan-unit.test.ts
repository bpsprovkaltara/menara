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
  /** unitIds yang diharapkan muncul di `where.satkerId.in` — default cocok dengan `units` yang dipakai tiap test di file ini. */
  expectedUnitIds?: string[];
}) {
  const expectedUnitIds = opts.expectedUnitIds ?? ["u1"];
  return asPrisma({
    formasiJabatan: {
      // Regresi: boundary "formasi kursi kepala harus milik satker yang
      // diminta" dulu punya test eksplisit di TandaiSlotKepala (dihapus).
      // Sekarang cuma hidup di klausa `where` ini — assert di sini supaya
      // kalau where dilonggarkan/dihapus, test gagal alih-alih diam-diam
      // lolos.
      findMany: async (args: {
        where: {
          satkerId: { in: string[] };
          deletedAt: null;
          jabatan: { kepalaSatker: true };
        };
      }) => {
        assert.deepEqual(args.where.satkerId.in, expectedUnitIds);
        assert.equal(args.where.deletedAt, null);
        assert.equal(args.where.jabatan.kepalaSatker, true);
        return opts.kepalaFormasi ?? [];
      },
    },
    pegawai: { findMany: async () => opts.kepala ?? [] },
    penugasanJabatan: { findMany: async () => opts.penugasan ?? [] },
  });
}

describe("ringkasKepemimpinanUnit", () => {
  it("namaSlot dari jabatan kepala turunan; drift false saat kepala mengisi", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: "budi" }],
      pada,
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
      })
    );

    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, "Kepala BPS Kabupaten Kota");
    assert.equal(u1.namaKepala, "Budi");
    assert.equal(u1.drift, false);
  });

  it("drift true saat kepala tercatat bukan pengisi kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: "budi" }],
      pada,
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
      })
    );
    assert.equal(hasil.get("u1")!.drift, true);
  });

  it("namaSlot null & drift false saat satker belum punya kursi kepala", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: "budi" }],
      pada,
      fakePrisma({ kepalaFormasi: [], kepala: [{ id: "budi", namaLengkap: "Budi" }] })
    );
    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaSlot, null);
    assert.equal(u1.drift, false);
  });
});
