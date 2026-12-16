/**
 * Integration test PrismaAkBulananRepository (lane integration, DB uji
 * per-run). Menegaskan upsert kunci (pegawaiId,tahun,bulan), filter/paginasi
 * findAll, mapping entity, delete, dan pemetaan error FK/not-found ke DomainError terketik.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import { PrismaAkBulananRepository } from "@/infrastructure/database/repositories/PrismaAkBulananRepository";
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

describeRunIf(databaseUrlUji)("PrismaAkBulananRepository (DB uji)", () => {
  let s!: Awaited<ReturnType<typeof siapkan>>;
  let repo: PrismaAkBulananRepository;

  async function siapkan() {
    const prisma = bukaPrismaUji();
    const suf = randomUUID().slice(0, 8);
    const unit = await prisma.unitKerja.create({ data: { code: `akb-u-${suf}`, name: `Unit AKB ${suf}` } });
    const predikat = await prisma.predikatSkp.create({
      data: { nama: `Kuat AK ${suf}`, nilaiSkp: 90, pengali: 1.25 },
    });
    const buatPegawai = (nama: string) =>
      prisma.pegawai.create({
        data: {
          unitKerjaId: unit.id, nip: nipUji(), namaLengkap: nama,
          email: `akb-${randomUUID().slice(0, 10)}@test.local`, jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL", golongan: "III/a",
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
      });
    const p1 = await buatPegawai(`Alpha AK ${suf}`);
    const p2 = await buatPegawai(`Beta AK ${suf}`);
    return { prisma, suf, unit, predikat, p1, p2 };
  }

  beforeAll(async () => {
    s = await siapkan();
    repo = new PrismaAkBulananRepository(s.prisma);
  });

  afterAll(async () => {
    if (!s) return;
    try {
      await s.prisma.akBulanan.deleteMany({ where: { pegawaiId: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.pegawai.deleteMany({ where: { id: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.predikatSkp.deleteMany({ where: { id: s.predikat.id } });
      await s.prisma.unitKerja.deleteMany({ where: { id: s.unit.id } });
    } finally {
      await s.prisma.$disconnect();
    }
  });

  it("upsert membuat baris baru dan memetakan entity penuh", async () => {
    const baris = await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2099, bulan: 1,
      predikatSkpId: s.predikat.id, akManual: 1.5, akFinal: 2.5,
      sumberAk: "SKP", catatan: "catatan awal", createdBy: "aktor-uji",
    });
    expect(baris.pegawaiId).toBe(s.p1.id);
    expect(baris.tahun).toBe(2099);
    expect(baris.bulan).toBe(1);
    expect(baris.predikatSkpId).toBe(s.predikat.id);
    expect(baris.akManual).toBe(1.5);
    expect(baris.akFinal).toBe(2.5);
    expect(baris.sumberAk).toBe("SKP");
    expect(baris.catatan).toBe("catatan awal");
    expect(baris.createdBy).toBe("aktor-uji");
    expect(baris.createdAt).toBeInstanceOf(Date);
    const barisDb = await s.prisma.akBulanan.findUniqueOrThrow({
      where: { pegawaiId_tahun_bulan: { pegawaiId: s.p1.id, tahun: 2099, bulan: 1 } },
    });
    expect(barisDb.id).toBe(baris.id);
  });

  it("upsert kunci sama memperbarui baris tanpa menduplikasi dan tanpa mengubah createdBy", async () => {
    const awal = await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2099, bulan: 1,
      predikatSkpId: s.predikat.id, akManual: 1.5, akFinal: 2.5,
      sumberAk: "SKP", catatan: "catatan awal", createdBy: "aktor-uji",
    });
    const hasil = await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2099, bulan: 1,
      predikatSkpId: null, akManual: null, akFinal: 9.5,
      sumberAk: "MANUAL", catatan: "dikoreksi", createdBy: "aktor-lain",
    });
    expect(hasil.id).toBe(awal.id);
    expect(hasil.akFinal).toBe(9.5);
    expect(hasil.predikatSkpId).toBeNull();
    expect(hasil.akManual).toBeNull();
    expect(hasil.sumberAk).toBe("MANUAL");
    expect(hasil.catatan).toBe("dikoreksi");
    // cabang update tidak menulis createdBy — nilai baris pertama dipertahankan.
    expect(hasil.createdBy).toBe("aktor-uji");
    expect(
      await s.prisma.akBulanan.count({ where: { pegawaiId: s.p1.id, tahun: 2099, bulan: 1 } }),
    ).toBe(1);
  });

  it("findById memetakan entity dan null bila tidak ada", async () => {
    const semua = await repo.findAll({ pegawaiId: s.p1.id, tahun: 2099, limit: 10 });
    expect(semua.total).toBeGreaterThanOrEqual(1);
    const ditemukan = await repo.findById(semua.data[0]!.id);
    expect(ditemukan?.id).toBe(semua.data[0]!.id);
    expect(ditemukan?.pegawaiId).toBe(s.p1.id);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("findAll memfilter pegawai/tahun/bulan dan mengurutkan tahun turun bulan naik", async () => {
    await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2099, bulan: 2, predikatSkpId: null,
      akManual: null, akFinal: 1, sumberAk: "SKP", catatan: null, createdBy: null,
    });
    await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2099, bulan: 3, predikatSkpId: null,
      akManual: null, akFinal: 2, sumberAk: "SKP", catatan: null, createdBy: null,
    });
    await repo.upsert({
      pegawaiId: s.p1.id, tahun: 2098, bulan: 1, predikatSkpId: null,
      akManual: null, akFinal: 0.5, sumberAk: "SKP", catatan: null, createdBy: null,
    });
    await repo.upsert({
      pegawaiId: s.p2.id, tahun: 2099, bulan: 1, predikatSkpId: null,
      akManual: null, akFinal: 7, sumberAk: "SKP", catatan: null, createdBy: null,
    });

    const perTahun = await repo.findAll({ pegawaiId: s.p1.id, tahun: 2099 });
    expect(perTahun.total).toBe(3);
    expect(perTahun.data.map((r) => r.bulan)).toEqual([1, 2, 3]);

    const semuaP1 = await repo.findAll({ pegawaiId: s.p1.id, limit: 10 });
    expect(semuaP1.total).toBe(4);
    expect(semuaP1.data.map((r) => `${r.tahun}-${r.bulan}`)).toEqual([
      "2099-1", "2099-2", "2099-3", "2098-1",
    ]);

    const perBulan = await repo.findAll({ pegawaiId: s.p1.id, bulan: 1, limit: 10 });
    expect(perBulan.total).toBe(2);
    expect(perBulan.data.map((r) => r.tahun)).toEqual([2099, 2098]);

    const p2Saja = await repo.findAll({ pegawaiId: s.p2.id, limit: 10 });
    expect(p2Saja.total).toBe(1);
    expect(p2Saja.data[0]!.akFinal).toBe(7);
  });

  it("findAll mempaginate halaman konsisten dengan total", async () => {
    const hal1 = await repo.findAll({ pegawaiId: s.p1.id, page: 1, limit: 2 });
    expect(hal1.data).toHaveLength(2);
    expect(hal1.total).toBe(4);
    const hal2 = await repo.findAll({ pegawaiId: s.p1.id, page: 2, limit: 2 });
    expect(hal2.data).toHaveLength(2);
    expect(hal2.total).toBe(4);
    expect(hal2.data[0]!.id).not.toBe(hal1.data[0]!.id);
    const hal3 = await repo.findAll({ pegawaiId: s.p1.id, page: 3, limit: 2 });
    expect(hal3.data).toEqual([]);
    expect(hal3.total).toBe(4);
  });

  it("delete menghapus baris", async () => {
    const dibuat = await repo.upsert({
      pegawaiId: s.p2.id, tahun: 2100, bulan: 6, predikatSkpId: null,
      akManual: null, akFinal: 3, sumberAk: "MANUAL", catatan: null, createdBy: null,
    });
    await repo.delete(dibuat.id);
    expect(await repo.findById(dibuat.id)).toBeNull();
    expect(await s.prisma.akBulanan.count({ where: { id: dibuat.id } })).toBe(0);
  });

  it("upsert dengan pegawai atau predikat tak dikenal menolak dengan ValidationError", async () => {
    expect(
      await galatDari(
        repo.upsert({
          pegawaiId: randomUUID(), tahun: 2099, bulan: 9, predikatSkpId: null,
          akManual: null, akFinal: 1, sumberAk: "SKP", catatan: null, createdBy: null,
        }),
      ),
    ).toBeInstanceOf(ValidationError);
    expect(
      await galatDari(
        repo.upsert({
          pegawaiId: s.p1.id, tahun: 2099, bulan: 9, predikatSkpId: randomUUID(),
          akManual: null, akFinal: 1, sumberAk: "SKP", catatan: null, createdBy: null,
        }),
      ),
    ).toBeInstanceOf(ValidationError);
  });

  it("delete id yang tidak ada menolak dengan NotFoundError", async () => {
    expect(await galatDari(repo.delete(randomUUID()))).toBeInstanceOf(NotFoundError);
  });
});
