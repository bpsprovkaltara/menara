/**
 * Integration test PrismaSkenarioProyeksiRepository (lane integration, DB uji
 * per-run). Menegaskan create/update skenario (penggantian detail atomik),
 * mapping entity, filter findByPegawai, delete ber-cascade, dan error FK.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import { PrismaSkenarioProyeksiRepository } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const digit = (n: number) => randomUUID().replace(/\D/g, "").slice(0, n).padEnd(n, "0");
const nipUji = () => `9${digit(17)}`; // NIP sintetis 18 digit

/** Tangkap error yang dilempar repo (undefined bila resolve). */
async function galatDari(janji: Promise<unknown>): Promise<unknown> {
  try {
    await janji;
    return undefined;
  } catch (e) {
    return e;
  }
}

describeRunIf(databaseUrlUji)("PrismaSkenarioProyeksiRepository (DB uji)", () => {
  let s!: Awaited<ReturnType<typeof siapkan>>;
  let repo: PrismaSkenarioProyeksiRepository;

  async function siapkan() {
    const prisma = bukaPrismaUji();
    const suf = randomUUID().slice(0, 8);
    const unit = await prisma.unitKerja.create({ data: { code: `skn-u-${suf}`, name: `Unit Skenario ${suf}` } });
    const predikat = await prisma.predikatSkp.create({
      data: { nama: `Kuat SKN ${suf}`, nilaiSkp: 90, pengali: 1.25 },
    });
    const buatPegawai = (nama: string) =>
      prisma.pegawai.create({
        data: {
          unitKerjaId: unit.id, nip: nipUji(), namaLengkap: nama,
          email: `skn-${randomUUID().slice(0, 10)}@test.local`, jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL", golongan: "III/a",
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
      });
    const p1 = await buatPegawai(`Alpha SKN ${suf}`);
    const p2 = await buatPegawai(`Beta SKN ${suf}`);
    return { prisma, suf, unit, predikat, p1, p2 };
  }

  const dtoSkenario = (pegawaiId: string, nama: string, catatan: string | null, bulan: number[]) => ({
    pegawaiId,
    nama,
    jenis: "FIXED_PREDIKAT" as const,
    tahunMulai: 2099,
    bulanMulai: 4,
    predikatAsumsiId: s.predikat.id,
    catatan,
    createdBy: "aktor-uji",
    details: bulan.map((b) => ({ tahun: 2099, bulan: b, predikatSkpId: s.predikat.id, akManual: b * 1.5 })),
  });

  beforeAll(async () => {
    s = await siapkan();
    repo = new PrismaSkenarioProyeksiRepository(s.prisma);
  });

  afterAll(async () => {
    if (!s) return;
    try {
      await s.prisma.skenarioProyeksi.deleteMany({ where: { pegawaiId: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.pegawai.deleteMany({ where: { id: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.predikatSkp.deleteMany({ where: { id: s.predikat.id } });
      await s.prisma.unitKerja.deleteMany({ where: { id: s.unit.id } });
    } finally {
      await s.prisma.$disconnect();
    }
  });

  it("save tanpa id membuat skenario beserta detail dan memetakan entity", async () => {
    const dibuat = await repo.save(dtoSkenario(s.p1.id, "Skenario Awal", "catatan awal", [4, 5]));
    expect(dibuat.pegawaiId).toBe(s.p1.id);
    expect(dibuat.nama).toBe("Skenario Awal");
    expect(dibuat.jenis).toBe("FIXED_PREDIKAT");
    expect(dibuat.tahunMulai).toBe(2099);
    expect(dibuat.bulanMulai).toBe(4);
    expect(dibuat.predikatAsumsiId).toBe(s.predikat.id);
    expect(dibuat.catatan).toBe("catatan awal");
    expect(dibuat.createdBy).toBe("aktor-uji");
    expect(dibuat.createdAt).toBeInstanceOf(Date);

    expect(dibuat.details).toHaveLength(2);
    expect(dibuat.details.every((d) => d.skenarioId === dibuat.id)).toBe(true);
    expect(dibuat.details.map((d) => d.bulan)).toEqual([4, 5]);
    expect(dibuat.details[0]!.predikatSkpId).toBe(s.predikat.id);
    expect(dibuat.details[0]!.akManual).toBe(6);

    const barisDb = await s.prisma.detailSkenarioProyeksi.findMany({ where: { skenarioId: dibuat.id } });
    expect(barisDb.map((d) => d.id).sort()).toEqual(dibuat.details.map((d) => d.id).sort());
  });

  it("findById memetakan entity dengan detail dan null bila tidak ada", async () => {
    const semua = await repo.findByPegawai(s.p1.id);
    const ditemukan = await repo.findById(semua[0]!.id);
    expect(ditemukan?.id).toBe(semua[0]!.id);
    expect(ditemukan?.details).toHaveLength(2);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("save dengan id memperbarui header dan mengganti seluruh detail secara atomik", async () => {
    const awal = await repo.save(dtoSkenario(s.p1.id, "Skenario Awal 2", "awal", [4, 5]));
    const idDetailLama = awal.details.map((d) => d.id);

    const hasil = await repo.save({
      id: awal.id,
      ...dtoSkenario(s.p1.id, "Skenario Revisi", "revisi", [4, 5, 6]), // kunci (tahun,bulan) lama dipakai ulang
    });
    expect(hasil.id).toBe(awal.id);
    expect(hasil.nama).toBe("Skenario Revisi");
    expect(hasil.catatan).toBe("revisi");
    expect(hasil.details).toHaveLength(3);
    expect(hasil.details.map((d) => d.bulan)).toEqual([4, 5, 6]);
    // detail lama hilang, diganti baris ber-id baru
    expect(hasil.details.map((d) => d.id).some((id) => idDetailLama.includes(id))).toBe(false);
    expect(await s.prisma.detailSkenarioProyeksi.count({ where: { skenarioId: awal.id } })).toBe(3);
  });

  it("findByPegawai memfilter per pegawai dan mengurutkan createdAt turun", async () => {
    const s1 = await repo.save(dtoSkenario(s.p1.id, "Skenario Tua", "tua", [4]));
    const s2 = await repo.save(dtoSkenario(s.p1.id, "Skenario Baru", "baru", [5]));
    const s3 = await repo.save(dtoSkenario(s.p2.id, "Milik Beta", "beta", [4]));
    // createdAt eksplisit agar urutan tidak bergantung presisi jam.
    await s.prisma.skenarioProyeksi.update({ where: { id: s1.id }, data: { createdAt: new Date(Date.UTC(2098, 0, 1)) } });
    await s.prisma.skenarioProyeksi.update({ where: { id: s2.id }, data: { createdAt: new Date(Date.UTC(2099, 0, 1)) } });
    await s.prisma.skenarioProyeksi.update({ where: { id: s3.id }, data: { createdAt: new Date(Date.UTC(2099, 0, 2)) } });

    const milikP1 = await repo.findByPegawai(s.p1.id);
    expect(milikP1.some((x) => x.id === s3.id)).toBe(false); // skenario p2 tidak bocor
    const terbaruDulu = milikP1.filter((x) => [s1.id, s2.id].includes(x.id));
    expect(terbaruDulu.map((x) => x.id)).toEqual([s2.id, s1.id]);

    const milikP2 = await repo.findByPegawai(s.p2.id);
    expect(milikP2.map((x) => x.id)).toEqual([s3.id]);
  });

  it("delete menghapus header dan detail ter-cascade; id tak ada menolak NotFoundError", async () => {
    const dibuat = await repo.save(dtoSkenario(s.p2.id, "Skenario Hapus", "hapus", [7, 8]));
    await repo.delete(dibuat.id);
    expect(await repo.findById(dibuat.id)).toBeNull();
    expect(await s.prisma.detailSkenarioProyeksi.count({ where: { skenarioId: dibuat.id } })).toBe(0);
    expect(await galatDari(repo.delete(randomUUID()))).toBeInstanceOf(NotFoundError);
  });

  it("save untuk pegawai tak dikenal menolak dengan ValidationError", async () => {
    expect(await galatDari(repo.save(dtoSkenario(randomUUID(), "Skenario Hantu", null, [4])))).toBeInstanceOf(
      ValidationError,
    );
  });

  it("save update untuk skenario tak dikenal menolak dengan NotFoundError", async () => {
    const dto = dtoSkenario(s.p2.id, "Skenario Hantu Update", null, [4]);
    expect(await galatDari(repo.save({ ...dto, id: randomUUID() }))).toBeInstanceOf(NotFoundError);
  });
});
