import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ringkasKepemimpinanUnit } from "../src/shared/lib/kepemimpinan-unit";
import { StatusPegawai } from "../src/generated/prisma/enums";
import type { PrismaClient } from "../src/generated/prisma/client";

const asPrisma = (fake: Record<string, unknown>) => fake as unknown as PrismaClient;

type PegawaiRow = {
  id: string;
  namaLengkap: string;
  status: StatusPegawai;
  unitKerjaId: string;
  jabatanId: string | null;
};

function fakePrisma(opts: {
  jabatan?: Array<{ id: string; nama: string }>;
  kepala?: PegawaiRow[];
  calon?: Array<{ id: string; namaLengkap: string; unitKerjaId: string; jabatanId: string | null }>;
}) {
  return asPrisma({
    jabatan: { findMany: async () => opts.jabatan ?? [] },
    pegawai: {
      // `ringkasKepemimpinanUnit` memanggil `pegawai.findMany` dua kali dengan
      // bentuk where berbeda: kepala tercatat (filter `id.in`) dan calon
      // kepala (filter `jabatanId.in`). Bedakan lewat where yang dikirim.
      findMany: async (args: { where: Record<string, unknown> }) => {
        if ("id" in args.where) return opts.kepala ?? [];
        return opts.calon ?? [];
      },
    },
  });
}

describe("ringkasKepemimpinanUnit", () => {
  it("kepala layak → alasanDrift kosong", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: "budi", jabatanKepalaId: "jab-kepala" }],
      fakePrisma({
        jabatan: [{ id: "jab-kepala", nama: "Kepala BPS Kabupaten Kota" }],
        kepala: [
          {
            id: "budi",
            namaLengkap: "Budi",
            status: StatusPegawai.AKTIF,
            unitKerjaId: "u1",
            jabatanId: "jab-kepala",
          },
        ],
      })
    );

    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaKepala, "Budi");
    assert.equal(u1.namaJabatanKepala, "Kepala BPS Kabupaten Kota");
    assert.deepEqual(u1.alasanDrift, []);
  });

  it("kepala tercatat berjabatan lain → drift JABATAN_BERBEDA", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: "budi", jabatanKepalaId: "jab-kepala" }],
      fakePrisma({
        jabatan: [{ id: "jab-kepala", nama: "Kepala BPS Kabupaten Kota" }],
        kepala: [
          {
            id: "budi",
            namaLengkap: "Budi",
            status: StatusPegawai.AKTIF,
            unitKerjaId: "u1",
            jabatanId: "jab-kasubbag",
          },
        ],
      })
    );

    assert.deepEqual(hasil.get("u1")!.alasanDrift, ["JABATAN_BERBEDA"]);
  });

  it("unit tanpa kepala tercatat → namaKepala null, alasanDrift kosong", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [{ id: "u1", kepalaId: null, jabatanKepalaId: "jab-kepala" }],
      fakePrisma({ jabatan: [{ id: "jab-kepala", nama: "Kepala BPS Kabupaten Kota" }] })
    );

    const u1 = hasil.get("u1")!;
    assert.equal(u1.namaKepala, null);
    assert.deepEqual(u1.alasanDrift, []);
  });

  it("calonKepala hanya pegawai unit itu yang berjabatan kepala unit", async () => {
    const hasil = await ringkasKepemimpinanUnit(
      [
        { id: "u1", kepalaId: null, jabatanKepalaId: "jab-kepala" },
        { id: "u2", kepalaId: null, jabatanKepalaId: "jab-kepala" },
      ],
      fakePrisma({
        jabatan: [{ id: "jab-kepala", nama: "Kepala BPS Kabupaten Kota" }],
        calon: [
          { id: "p1", namaLengkap: "Ani", unitKerjaId: "u1", jabatanId: "jab-kepala" },
          { id: "p2", namaLengkap: "Sari", unitKerjaId: "u2", jabatanId: "jab-kepala" },
        ],
      })
    );

    assert.deepEqual(hasil.get("u1")!.calonKepala, [{ id: "p1", namaLengkap: "Ani" }]);
    assert.deepEqual(hasil.get("u2")!.calonKepala, [{ id: "p2", namaLengkap: "Sari" }]);
  });
});
