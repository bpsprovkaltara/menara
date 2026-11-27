import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaJabatanKabagUmumStore } from "@/infrastructure/database/repositories/PrismaJabatanKabagUmumStore";
import { PrismaPembacaTiketQuery } from "@/infrastructure/database/repositories/PrismaPembacaTiketQuery";
import { TetapkanJabatanKabagUmum } from "@/core/use-cases/unit-kerja/TetapkanJabatanKabagUmum";

describeRunIf(databaseUrlUji)("Jabatan Kepala Bagian Umum (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = `uji-kabag-${randomUUID()}`;
  const prov = randomUUID();
  const kab = randomUUID();
  const jabatan = randomUUID();
  const pegawai = randomUUID();
  const pegawaiKab = randomUUID();
  const user = randomUUID();
  const userKab = randomUUID();
  const tgl = new Date("2025-01-01T00:00:00Z");

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PENGAWAS" } });
    await prisma.unitKerja.createMany({ data: [
      { id: prov, code: `${marker}-p`, name: "Prov sintetis", jenisSatker: "PROVINSI" },
      { id: kab, code: `${marker}-k`, name: "Kab sintetis", jenisSatker: "KABUPATEN" },
    ] });
    for (const [id, unit, i] of [[pegawai, prov, 0], [pegawaiKab, kab, 1]] as const) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unit, nip: `${marker}-${i}`, email: `${marker}-${i}@example.test`,
        namaLengkap: `Pegawai ${i}`, jabatan: "Kabag", jabatanId: jabatan, jenisJabatan: "PENGAWAS",
        golongan: "IV/a", tanggalMasuk: tgl, status: "AKTIF",
      } });
    }
    await prisma.user.createMany({ data: [
      { id: user, email: `${marker}-u@example.test`, password: "x", name: "U", pegawaiId: pegawai },
      { id: userKab, email: `${marker}-k@example.test`, password: "x", name: "K", pegawaiId: pegawaiKab },
    ] });
  });
  afterAll(async () => {
    try {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: [prov, kab] } } });
      await prisma.user.deleteMany({ where: { id: { in: [user, userKab] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: [pegawai, pegawaiKab] } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [prov, kab] } } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });

  it("penunjukan tertulis + audit, dikenali pembaca tiket; pengosongan menghapus pengenalan", async () => {
    const uc = new TetapkanJabatanKabagUmum(new PrismaJabatanKabagUmumStore(prisma));
    const reader = new PrismaPembacaTiketQuery(prisma);
    expect((await reader.muatPembaca(user)).kepalaBagianUmum).toBe(false); // belum dipilih, tidak galat

    expect((await uc.execute({ unitKerjaId: prov, jabatanId: jabatan, actorId: null })).ok).toBe(true);
    expect((await reader.muatPembaca(user)).kepalaBagianUmum).toBe(true);
    const audit = await prisma.auditLog.findMany({ where: { entityId: prov } });
    expect(audit).toHaveLength(1);

    // kabupaten ditolak dan tidak menulis apa pun
    expect((await uc.execute({ unitKerjaId: kab, jabatanId: jabatan, actorId: null })).ok).toBe(false);
    expect((await reader.muatPembaca(userKab)).kepalaBagianUmum).toBe(false);

    expect((await uc.execute({ unitKerjaId: prov, jabatanId: null, actorId: null })).ok).toBe(true);
    expect((await reader.muatPembaca(user)).kepalaBagianUmum).toBe(false);
    expect(await prisma.auditLog.count({ where: { entityId: prov } })).toBe(2);
  });
});
