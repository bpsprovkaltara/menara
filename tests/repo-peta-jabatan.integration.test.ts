import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("peta jabatan melalui DB", () => {
  let prisma: PrismaClient;
  let repo: PrismaPetaJabatanRepository;
  const marker = randomUUID();
  const units: string[] = Array.from({ length: 4 }, () => randomUUID());
  const jabatan: string[] = [randomUUID(), randomUUID()];
  const formasi: string[] = Array.from({ length: 3 }, () => randomUUID());
  const pegawai: string[] = Array.from({ length: 4 }, () => randomUUID());
  const tahun = randomInt(2050, 2098);
  beforeAll(async () => {
    prisma = bukaPrismaUji(); repo = new PrismaPetaJabatanRepository(prisma);
    for (const [i, id] of units.entries()) await prisma.unitKerja.create({ data: {
      id, code: id, name: `${marker}-${i}`, kodeBps: i < 2 ? `${marker}-${1 - i}` : null,
      deletedAt: i === 1 ? new Date() : null,
    } });
    for (const [i, id] of jabatan.entries()) await prisma.jabatan.create({ data: {
      id, nama: `${marker}-${i}`, rumpun: marker, jenisJabatan: "PELAKSANA", aktif: i === 0,
    } });
    for (const [i, id] of formasi.entries()) await prisma.formasiJabatan.create({ data: {
      id, satkerId: units[i === 2 ? 2 : 0]!, jabatanId: jabatan[i === 1 ? 1 : 0]!, deletedAt: i === 2 ? new Date() : null,
    } });
    for (const [i, id] of pegawai.entries()) await prisma.pegawai.create({ data: {
      id, unitKerjaId: units[i === 1 ? 2 : 0]!, namaLengkap: `${marker}-${3 - i}`, nip: id, email: `${id}@uji.test`,
      jabatan: "Teks lama", jabatanId: jabatan[0]!, jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
      status: i === 2 ? "PENSIUN" : "AKTIF", deletedAt: i === 3 ? new Date() : null,
    } });
    await prisma.unitKerja.update({ where: { id: units[0]! }, data: { kepalaId: pegawai[3]!, jabatanKepalaId: jabatan[0]! } });
    for (const [id, y, kebutuhan] of [[formasi[0]!, tahun, 3], [formasi[1]!, tahun, 0], [formasi[0]!, tahun + 1, 9]] as const) {
      await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: id, tahun: y, kebutuhan } });
    }
  });
  afterAll(async () => {
    try {
      await prisma.unitKerja.updateMany({ where: { id: { in: units } }, data: { kepalaId: null, jabatanKepalaId: null } });
      await prisma.kebutuhanPegawai.deleteMany({ where: { formasiJabatanId: { in: formasi } } });
      await prisma.formasiJabatan.deleteMany({ where: { id: { in: formasi } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.jabatan.deleteMany({ where: { id: { in: jabatan } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: units } } });
    } finally { await prisma.$disconnect(); }
  });

  it("baseline memuat unit berkode atau berpegawai aktif, bukan unit terhapus/kosong; kepala terhapus disamarkan", async () => {
    const baseline = await repo.loadBaseline();
    expect(baseline.satker.filter((r) => units.includes(r.id)).map((r) => r.id)).toEqual([units[0]!, units[2]!]);
    expect(baseline.satker.find((r) => r.id === units[0]!)).toMatchObject({ kepalaId: pegawai[3]!, kepala: null, jabatanKepalaId: jabatan[0]! });
    expect(baseline.pegawai.filter((r) => pegawai.includes(r.id)).map((r) => r.id)).toEqual([pegawai[1]!, pegawai[0]!]);
    expect(baseline.pegawai.find((r) => r.id === pegawai[0]!)).toMatchObject({ jabatan: "Teks lama", jabatanId: jabatan[0]!, jenjangJabatan: null });
    expect(baseline.jabatan.filter((r) => jabatan.includes(r.id))).toEqual([{ id: jabatan[0]!, nama: `${marker}-0`, keterangan: "PELAKSANA" }]);
    expect(baseline.formasi.filter((r) => formasi.includes(r.id)).map((r) => [r.id, r.namaJabatan, r.penugasan])).toEqual([
      [formasi[0]!, `${marker}-0`, []], [formasi[1]!, `${marker}-1`, []],
    ]);
  });

  it("snapshot dan kebutuhan per tahun membedakan kebutuhan nol eksplisit dari tidak tersedia", async () => {
    const snapshot = await repo.loadSnapshot(tahun);
    expect(snapshot.formasi.find((r) => r.id === formasi[0]!)).toMatchObject({ kebutuhan: 3, adaKebutuhanTahunIni: true });
    expect(snapshot.formasi.find((r) => r.id === formasi[1]!)).toMatchObject({ kebutuhan: 0, adaKebutuhanTahunIni: true });
    const lain = await repo.loadSnapshot(tahun + 1);
    expect(lain.formasi.find((r) => r.id === formasi[0]!)).toMatchObject({ kebutuhan: 9, adaKebutuhanTahunIni: true });
    expect(lain.formasi.find((r) => r.id === formasi[1]!)).toMatchObject({ kebutuhan: 0, adaKebutuhanTahunIni: false });
    const kebutuhan = await repo.loadKebutuhanForYear(tahun);
    expect(kebutuhan.byFormasiId.get(formasi[0]!)).toEqual({ kebutuhan: 3, adaKebutuhanTahunIni: true });
    expect(kebutuhan.byFormasiId.get(formasi[1]!)).toEqual({ kebutuhan: 0, adaKebutuhanTahunIni: true });
    expect((await repo.loadKebutuhanForYear(tahun + 2)).byFormasiId.has(formasi[0]!)).toBe(false);
  });

  it("tahun tersedia unik dan naik meskipun beberapa formasi memakai tahun sama", async () => {
    expect((await repo.findTahunTersedia()).filter((y) => y === tahun || y === tahun + 1)).toEqual([tahun, tahun + 1]);
  });
});
