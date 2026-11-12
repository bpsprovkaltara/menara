/**
 * Integration test PrismaFormasiJabatanRepository + PrismaKebutuhanPegawaiRepository
 * (kelompok G2 — perencanaan/ABK). Menegaskan mapping entity lewat relasi
 * `jabatan`, filter soft delete, filter relasi, urutan, paginasi, atomisitas
 * upsert kebutuhan, dan pemetaan error P2002 → ConflictError.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { PrismaKebutuhanPegawaiRepository } from "@/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const sfx = randomUUID().slice(0, 8);

describeRunIf(databaseUrlUji)("PrismaFormasiJabatanRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaFormasiJabatanRepository;
  let satkerA: string;
  let satkerB: string;
  let satkerC: string;
  let jenjangId: string;
  let jabatanAhli: string;
  let jabatanPelaksana: string;
  let jabatanNonaktif: string;
  let formasiAhliA: string;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaFormasiJabatanRepository(prisma);
    satkerA = (await prisma.unitKerja.create({
      data: { code: `g2fa-${sfx}-a`, name: `Satker A ${sfx}` },
    })).id;
    satkerB = (await prisma.unitKerja.create({
      data: { code: `g2fa-${sfx}-b`, name: `Satker B ${sfx}` },
    })).id;
    satkerC = (await prisma.unitKerja.create({
      data: { code: `g2fa-${sfx}-c`, name: `Satker C ${sfx}` },
    })).id;
    jenjangId = (await prisma.jenjangJabatan.create({
      data: { nama: `Ahli Pertama ${sfx}`, kategori: "KEAHLIAN", koefisienTahunan: 12.5 },
    })).id;
    jabatanAhli = (await prisma.jabatan.create({
      data: { nama: `Statistisi Ahli Pertama ${sfx}`, rumpun: `Statistisi ${sfx}`, jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjangId },
    })).id;
    jabatanPelaksana = (await prisma.jabatan.create({
      data: { nama: `Pengolah Data ${sfx}`, rumpun: `Pengolah Data ${sfx}`, jenisJabatan: "PELAKSANA" },
    })).id;
    jabatanNonaktif = (await prisma.jabatan.create({
      data: { nama: `Pranata Komputer ${sfx}`, rumpun: `Pranata ${sfx}`, jenisJabatan: "FUNGSIONAL", aktif: false },
    })).id;
    formasiAhliA = (await repo.create({ id: randomUUID(), satkerId: satkerA, jabatanId: jabatanAhli })).id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.kebutuhanPegawaiDetail.deleteMany({ where: { kebutuhanPegawai: { formasiJabatan: { satkerId: { in: [satkerA, satkerB] } } } } });
    await prisma.kebutuhanPegawai.deleteMany({ where: { formasiJabatan: { satkerId: { in: [satkerA, satkerB] } } } });
    await prisma.formasiJabatan.deleteMany({ where: { satkerId: { in: [satkerA, satkerB, satkerC] } } });
    await prisma.jabatan.deleteMany({ where: { id: { in: [jabatanAhli, jabatanPelaksana, jabatanNonaktif] } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: [satkerA, satkerB, satkerC] } } });
    await prisma.$disconnect();
  });

  it("create memetakan nama/jenis/jenjang dari relasi jabatan, bukan kolom formasi", async () => {
    const dibuat = await repo.create({ id: randomUUID(), satkerId: satkerB, jabatanId: jabatanAhli });
    expect(dibuat.namaJabatan).toBe(`Statistisi Ahli Pertama ${sfx}`);
    expect(dibuat.jenisJabatan).toBe("FUNGSIONAL");
    expect(dibuat.jenjangJabatanId).toBe(jenjangId);
    expect(dibuat.deletedAt).toBeNull();
    const dicari = await repo.findById(dibuat.id);
    expect(dicari?.namaJabatan).toBe(`Statistisi Ahli Pertama ${sfx}`);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("delete adalah soft delete: baris tetap ada, findById/findAll mengecualikannya", async () => {
    const formasiB = await repo.create({ id: randomUUID(), satkerId: satkerB, jabatanId: jabatanPelaksana });
    await repo.delete(formasiB.id);
    expect(await repo.findById(formasiB.id)).toBeNull();
    // Bukti soft delete: baris fisik masih ada dengan deletedAt terisi.
    const fisik = await prisma.formasiJabatan.findUniqueOrThrow({ where: { id: formasiB.id } });
    expect(fisik.deletedAt).not.toBeNull();
    const hasil = await repo.findAll({ satkerId: satkerB });
    expect(hasil.data.map((f) => f.id)).not.toContain(formasiB.id);
  });

  it("findAll: search/jenis/jenjang menempuh relasi katalog, urut nama jabatan asc, terpaginasi", async () => {
    const formasiPelaksana = await repo.create({ id: randomUUID(), satkerId: satkerA, jabatanId: jabatanPelaksana });
    const formasiNonaktif = await repo.create({ id: randomUUID(), satkerId: satkerA, jabatanId: jabatanNonaktif });

    const cari = await repo.findAll({ satkerId: satkerA, search: `PENGOLAH data ${sfx}`.toLowerCase() });
    expect(cari.total).toBe(1);
    expect(cari.data[0].id).toBe(formasiPelaksana.id);

    const perJenis = await repo.findAll({ satkerId: satkerA, jenisJabatan: "FUNGSIONAL" });
    expect(perJenis.data.map((f) => f.id).sort()).toEqual([formasiAhliA, formasiNonaktif.id].sort());
    expect(perJenis.data.every((f) => f.jenisJabatan === "FUNGSIONAL")).toBe(true);

    const perJenjang = await repo.findAll({ satkerId: satkerA, jenjangJabatanId: jenjangId });
    expect(perJenjang.data.map((f) => f.id)).toEqual([formasiAhliA]);

    const semua = await repo.findAll({ satkerId: satkerA });
    expect(semua.total).toBe(3);
    // "Pengolah Data" < "Pranata Komputer" < "Statistisi Ahli Pertama".
    expect(semua.data.map((f) => f.namaJabatan)).toEqual([
      `Pengolah Data ${sfx}`, `Pranata Komputer ${sfx}`, `Statistisi Ahli Pertama ${sfx}`,
    ]);

    const halaman = await repo.findAll({ satkerId: satkerA, page: 2, limit: 2 });
    expect(halaman.data).toHaveLength(1);
    expect(halaman.total).toBe(3);
    expect(halaman.data[0].namaJabatan).toBe(`Statistisi Ahli Pertama ${sfx}`);
  });

  it("create duplikat pasangan (satker, jabatan) aktif dipetakan jadi ConflictError", async () => {
    await expect(
      repo.create({ id: randomUUID(), satkerId: satkerA, jabatanId: jabatanAhli })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("update memindahkan kursi antar satker", async () => {
    // (satkerB, pelaksana) hanya berpasangan dengan baris ter-soft-delete, jadi bebas dibuat aktif.
    const pindah = await repo.create({ id: randomUUID(), satkerId: satkerB, jabatanId: jabatanPelaksana });
    const hasil = await repo.update(pindah.id, { satkerId: satkerC });
    expect(hasil.satkerId).toBe(satkerC);
    expect((await repo.findById(pindah.id))?.satkerId).toBe(satkerC);
  });
});

describeRunIf(databaseUrlUji)("PrismaKebutuhanPegawaiRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaKebutuhanPegawaiRepository;
  let satkerA: string;
  let satkerB: string;
  let jenjangA: string;
  let jenjangB: string;
  let jabatanX: string;
  let jabatanY: string;
  let jabatanZ: string;
  let formasiX: string;
  let formasiY: string;
  let formasiTerhapus: string;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaKebutuhanPegawaiRepository(prisma);
    satkerA = (await prisma.unitKerja.create({ data: { code: `g2kb-${sfx}-a`, name: `Satker A ${sfx}` } })).id;
    satkerB = (await prisma.unitKerja.create({ data: { code: `g2kb-${sfx}-b`, name: `Satker B ${sfx}` } })).id;
    jenjangA = (await prisma.jenjangJabatan.create({
      data: { nama: `Ahli Muda ${sfx}`, kategori: "KEAHLIAN", koefisienTahunan: 25 },
    })).id;
    jenjangB = (await prisma.jenjangJabatan.create({
      data: { nama: `Terampil ${sfx}`, kategori: "KETERAMPILAN", koefisienTahunan: 1 },
    })).id;
    jabatanX = (await prisma.jabatan.create({
      data: { nama: `Statistisi Ahli Muda ${sfx}`, rumpun: `Statistisi ${sfx}`, jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjangA },
    })).id;
    jabatanY = (await prisma.jabatan.create({
      data: { nama: `Pengelola Barang ${sfx}`, rumpun: `Pengelola ${sfx}`, jenisJabatan: "PELAKSANA" },
    })).id;
    jabatanZ = (await prisma.jabatan.create({
      data: { nama: `Arsiparis ${sfx}`, rumpun: `Arsiparis ${sfx}`, jenisJabatan: "PELAKSANA" },
    })).id;
    formasiX = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanX } })).id;
    formasiY = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanY } })).id;
    formasiTerhapus = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanZ } })).id;
    await prisma.formasiJabatan.update({ where: { id: formasiTerhapus }, data: { deletedAt: new Date() } });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.kebutuhanPegawaiDetail.deleteMany({ where: { kebutuhanPegawai: { formasiJabatan: { satkerId: { in: [satkerA, satkerB] } } } } });
    await prisma.kebutuhanPegawai.deleteMany({ where: { formasiJabatan: { satkerId: { in: [satkerA, satkerB] } } } });
    await prisma.formasiJabatan.deleteMany({ where: { satkerId: { in: [satkerA, satkerB] } } });
    await prisma.jabatan.deleteMany({ where: { id: { in: [jabatanX, jabatanY, jabatanZ] } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: { in: [jenjangA, jenjangB] } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: [satkerA, satkerB] } } });
    await prisma.$disconnect();
  });

  it("upsert membuat induk + rincian dan findById/findAll memetakan entity", async () => {
    const hasil = await repo.upsert({
      formasiJabatanId: formasiX, tahun: 2031, kebutuhan: 3,
      detail: [{ jenjangJabatanId: jenjangA, jumlah: 2 }, { jenjangJabatanId: jenjangB, jumlah: 1 }],
    });
    expect(hasil.tahun).toBe(2031);
    expect(hasil.kebutuhan).toBe(3);
    expect(hasil.detail).toHaveLength(2);
    expect(hasil.detail.map((d) => d.jenjangJabatanId).sort()).toEqual([jenjangA, jenjangB].sort());

    const dicari = await repo.findById(hasil.id);
    expect(dicari?.detail.map((d) => d.jumlah).sort()).toEqual([1, 2]);

    const semua = await repo.findAll({ formasiJabatanId: formasiX });
    expect(semua.total).toBe(1);
    expect(semua.data[0].id).toBe(hasil.id);
  });

  it("upsert ulang pada (formasi, tahun) sama menimpa angka dan MENGGANTI seluruh rincian", async () => {
    const awal = await repo.upsert({
      formasiJabatanId: formasiX, tahun: 2031, kebutuhan: 3,
      detail: [{ jenjangJabatanId: jenjangA, jumlah: 2 }, { jenjangJabatanId: jenjangB, jumlah: 1 }],
    });
    const ulang = await repo.upsert({
      formasiJabatanId: formasiX, tahun: 2031, kebutuhan: 7,
      detail: [{ jenjangJabatanId: jenjangA, jumlah: 7 }],
    });
    // Masih satu baris induk (upsert, bukan insert baru).
    expect(ulang.id).toBe(awal.id);
    expect(ulang.kebutuhan).toBe(7);
    expect(ulang.detail).toHaveLength(1);
    // Rincian lama benar-benar terhapus, bukan menumpuk.
    expect(await prisma.kebutuhanPegawaiDetail.count({ where: { kebutuhanPegawaiId: awal.id } })).toBe(1);

    const kosong = await repo.upsert({ formasiJabatanId: formasiX, tahun: 2031, kebutuhan: 2, detail: [] });
    expect(kosong.detail).toEqual([]);
    expect(await prisma.kebutuhanPegawaiDetail.count({ where: { kebutuhanPegawaiId: awal.id } })).toBe(0);
  });

  it("findAll: filter tahun/satker lewat relasi, kebutuhan formasi terhapus tidak tampil, urut tahun desc", async () => {
    await repo.upsert({ formasiJabatanId: formasiX, tahun: 2032, kebutuhan: 5, detail: [] });
    await repo.upsert({ formasiJabatanId: formasiY, tahun: 2032, kebutuhan: 1, detail: [] });
    await repo.upsert({ formasiJabatanId: formasiTerhapus, tahun: 2032, kebutuhan: 99, detail: [] });

    const perSatker = await repo.findAll({ satkerId: satkerA });
    // Kebutuhan formasi soft-deleted (99) tidak boleh tampilkan.
    expect(perSatker.data.map((k) => [k.formasiJabatanId, k.tahun]).sort()).toEqual([
      [formasiX, 2031], [formasiX, 2032], [formasiY, 2032],
    ].sort());

    const perFormasi = await repo.findAll({ formasiJabatanId: formasiX });
    expect(perFormasi.data.map((k) => k.tahun)).toEqual([2032, 2031]);

    const perTahun = await repo.findAll({ satkerId: satkerA, tahun: 2032 });
    expect(perTahun.total).toBe(2);
    expect(perTahun.data.every((k) => k.tahun === 2032)).toBe(true);
  });

  it("delete menghapus baris secara permanen", async () => {
    const hapus = await repo.upsert({ formasiJabatanId: formasiY, tahun: 2033, kebutuhan: 2, detail: [] });
    await repo.delete(hapus.id);
    expect(await prisma.kebutuhanPegawai.count({ where: { id: hapus.id } })).toBe(0);
    expect(await repo.findById(hapus.id)).toBeNull();
  });
});
