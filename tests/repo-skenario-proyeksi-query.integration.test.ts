import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaSkenarioProyeksiQuery } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaSkenarioProyeksiQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaSkenarioProyeksiQuery;
  const marker = randomUUID();
  const unitId = randomUUID();
  const jenjangId = randomUUID();
  const golonganId = randomUUID();
  const predikatId = randomUUID();
  const ids = Array.from({ length: 3 }, () => randomUUID());
  const periodeIds: string[] = [randomUUID(), randomUUID()];
  const cutoff = new Date("2026-01-01");

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaSkenarioProyeksiQuery(prisma);
    await prisma.unitKerja.create({ data: { id: unitId, code: marker, name: "Unit sintetis" } });
    await prisma.jenjangJabatan.create({ data: { id: jenjangId, nama: marker, kategori: "KEAHLIAN", koefisienTahunan: 25 } });
    await prisma.golongan.create({ data: { id: golonganId, kode: marker, batasAtas: 150 } });
    await prisma.predikatSkp.create({ data: { id: predikatId, nama: marker, nilaiSkp: 90, pengali: 1.25 } });
    for (const [i, id] of ids.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitId, nip: id, email: `${id}@uji.test`, namaLengkap: "Pegawai sintetis", jabatan: "Staf",
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
        jenjangJabatanId: i === 0 ? jenjangId : null, golonganId: i === 0 ? golonganId : null,
        deletedAt: i === 2 ? cutoff : null,
      } });
      await prisma.akBulanan.create({ data: { pegawaiId: id, tahun: 2025, bulan: 1, akFinal: i + 0.5, sumberAk: "MANUAL" } });
      for (const [j, tanggal] of ["2024-12-31", "2025-12-31", "2026-01-01"].entries()) {
        await prisma.penetapanPak.create({ data: {
          pegawaiId: id, tanggalPak: new Date(tanggal), periodeAkhir: new Date(tanggal),
          nilaiPakLama: j + 10, nilaiAkIntegrasi: j + 20, nilaiAkKumulatif: j + 30,
          targetAkSnapshot: 100, koefisienTahunanSnapshot: 25, golonganKodeSnapshot: "III/a", jenjangNamaSnapshot: "Sintetis",
          pegawaiNipSnapshot: id, pegawaiNamaSnapshot: "Pegawai sintetis", golonganId,
        } });
      }
    }
    for (const [i, id] of periodeIds.entries()) {
      const tanggalEfektif = new Date("5000-01-01");
      tanggalEfektif.setUTCDate(1 + parseInt(marker.slice(0, 5), 16) + i);
      await prisma.periodeKenaikanPangkat.create({ data: { id, nama: marker, tahun: tanggalEfektif.getUTCFullYear(), tanggalEfektif, aktif: i === 0 } });
    }
  });

  afterAll(async () => {
    try {
      await prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.akBulanan.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: ids } } });
      await prisma.periodeKenaikanPangkat.deleteMany({ where: { id: { in: periodeIds } } });
      await prisma.predikatSkp.deleteMany({ where: { id: predikatId } });
      await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
      await prisma.golongan.deleteMany({ where: { id: golonganId } });
      await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    } finally { await prisma.$disconnect(); }
  });

  it("pilihan id dan soft delete membatasi pegawai, relasi nullable tetap utuh", async () => {
    const rows = await repo.findPegawaiUntukSkenario(ids);
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(expect.arrayContaining([
      { id: ids[0]!, namaLengkap: "Pegawai sintetis", jenjangJabatan: { koefisienTahunan: 25 }, golonganRef: { batasAtas: 150 } },
      { id: ids[1]!, namaLengkap: "Pegawai sintetis", jenjangJabatan: null, golonganRef: null },
    ]));
    expect(await repo.findPegawaiUntukSkenario([ids[1]!])).toEqual([rows.find((r) => r.id === ids[1])!]);
    expect(await repo.findPegawaiUntukSkenario([])).toEqual([]);
    expect(await repo.pegawaiAda(ids[0]!)).toBe(true);
    expect(await repo.pegawaiAda(ids[2]!)).toBe(false);
    expect(await repo.pegawaiAda(randomUUID())).toBe(false);
  });

  it("PAK sebelum cutoff eksklusif dikelompokkan id dan terbaru dahulu", async () => {
    const rows = await repo.findPenetapanTerbaruSebelum(ids.slice(0, 2), cutoff);
    const urutIds = ids.slice(0, 2).sort();
    expect(rows.map((r) => [r.pegawaiId, r.nilaiAkKumulatif])).toEqual(urutIds.flatMap((id) => [[id, 31], [id, 30]]));
    expect(rows[0]).toEqual({ pegawaiId: urutIds[0]!, nilaiPakLama: 11, nilaiAkIntegrasi: 21, nilaiAkKumulatif: 31, targetAkSnapshot: 100, koefisienTahunanSnapshot: 25, golonganKodeSnapshot: "III/a", jenjangNamaSnapshot: "Sintetis", golongan: { batasAtas: 150 } });
    expect(await repo.findPenetapanTerbaruSebelum([], cutoff)).toEqual([]);
  });

  it("predikat tunggal, pengali terpilih dan id kosong/tidak dikenal", async () => {
    expect(await repo.findPredikatSkp(predikatId)).toEqual({ id: predikatId, nama: marker, pengali: 1.25 });
    expect(await repo.findPredikatSkp(randomUUID())).toBeNull();
    expect(await repo.findPengaliPredikat([predikatId, randomUUID()])).toEqual([{ id: predikatId, pengali: 1.25 }]);
    expect(await repo.findPengaliPredikat([])).toEqual([]);
  });

  it("AK hanya pegawai diminta dan periode hanya yang aktif", async () => {
    expect(await repo.findAkBulananPegawai(ids[0]!)).toEqual([{ tahun: 2025, bulan: 1, akFinal: 0.5 }]);
    expect(await repo.findAkBulananPegawai(randomUUID())).toEqual([]);
    const rows = (await repo.findPeriodeAktif()).filter((r) => periodeIds.includes(r.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: periodeIds[0], nama: marker });
    expect(rows[0]!.tanggalEfektif).toBeInstanceOf(Date);
    expect(rows[0]!.tahun).toBe(rows[0]!.tanggalEfektif.getUTCFullYear());
  });
});
