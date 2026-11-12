import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import { JabatanPenugasan } from "@/core/entities/JabatanPenugasan";
import { PrismaJabatanPenugasanRepository } from "@/infrastructure/database/repositories/PrismaJabatanPenugasanRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaJabatanPenugasanRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaJabatanPenugasanRepository;
  const marker = `uji-${randomUUID()}`;
  const ids: string[] = [];
  const timIds: string[] = [];

  beforeAll(() => {
    prisma = bukaPrismaUji();
    repo = new PrismaJabatanPenugasanRepository(prisma);
  });

  afterAll(async () => {
    try {
      await prisma.timJabatanPenugasan.deleteMany({ where: { timKerjaId: { in: timIds } } });
      await prisma.timKerja.deleteMany({ where: { id: { in: timIds } } });
      await prisma.jabatanPenugasan.deleteMany({ where: { OR: [{ id: { in: ids } }, { kode: { startsWith: marker } }] } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it("create dan pencarian memetakan semua atribut, default, serta id/kode tak dikenal", async () => {
    const hasil = await repo.create({ kode: `${marker}-awal`, nama: "Nama sintetis", deskripsi: "Keterangan", sortOrder: 2.5 });
    ids.push(hasil.id);
    expect(hasil).toBeInstanceOf(JabatanPenugasan);
    const mentah = await prisma.jabatanPenugasan.findUniqueOrThrow({ where: { id: hasil.id } });
    expect(hasil.toJSON()).toEqual(mentah);
    expect((await repo.findById(hasil.id))?.toJSON()).toEqual(mentah);
    expect((await repo.findByKode(hasil.kode))?.toJSON()).toEqual(mentah);
    const bawaan = await repo.create({ kode: `${marker}-default`, nama: "Bawaan" });
    ids.push(bawaan.id);
    expect(bawaan.deskripsi).toBeNull();
    expect(bawaan.sortOrder).toBe(65535);
    expect(bawaan.deletedAt).toBeNull();
    expect(bawaan.createdAt).toBeInstanceOf(Date);
    expect(bawaan.updatedAt).toBeInstanceOf(Date);
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByKode(randomUUID())).toBeNull();
  });

  it("list mencari kode/nama tanpa peka huruf dan mengurutkan sortOrder lalu kode", async () => {
    for (const [kode, sortOrder] of [["z", 1], ["b", 3], ["a", 3]] as const) {
      const baris = await repo.create({ kode: `${marker}-urut-${kode}`, nama: "Urutan", sortOrder });
      ids.push(baris.id);
    }
    const nama = await repo.create({ kode: `${marker}-nama`, nama: `Cari-${marker}`, sortOrder: 4 });
    ids.push(nama.id);
    expect((await repo.list({ search: `${marker}-URUT` })).map((r) => r.kode)).toEqual([
      `${marker}-urut-z`, `${marker}-urut-a`, `${marker}-urut-b`,
    ]);
    expect((await repo.list({ search: `CARI-${marker}`.toUpperCase() })).map((r) => r.id)).toEqual([nama.id]);
    expect((await repo.list()).filter((r) => ids.includes(r.id)).map((r) => r.sortOrder)).toEqual([1, 2.5, 3, 3, 4, 65535]);
    expect(await repo.list({ search: randomUUID() })).toEqual([]);
  });

  it("update mempertahankan atribut yang absen dan menerima null serta nol", async () => {
    const id = ids[0]!;
    const awal = await repo.findById(id);
    const kosong = await repo.update(id, {});
    expect(kosong.kode).toBe(awal!.kode);
    expect(kosong.nama).toBe(awal!.nama);
    expect(kosong.deskripsi).toBe("Keterangan");
    expect(kosong.sortOrder).toBe(2.5);
    const hasil = await repo.update(id, { nama: "Diubah", deskripsi: null, sortOrder: 0 });
    expect(hasil.nama).toBe("Diubah");
    expect(hasil.deskripsi).toBeNull();
    expect(hasil.sortOrder).toBe(0);
    expect(hasil.createdAt).toEqual(awal!.createdAt);
    expect(hasil.toJSON()).toEqual(await prisma.jabatanPenugasan.findUniqueOrThrow({ where: { id } }));
    await expect(repo.update(randomUUID(), { nama: "Tiada" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("kode aktif duplikat menjadi ConflictError; soft delete menyembunyikan baris dan membebaskan kode", async () => {
    const lama = await repo.create({ kode: `${marker}-hapus`, nama: `${marker}-terhapus` });
    ids.push(lama.id);
    await expect(repo.create({ kode: lama.kode, nama: "Duplikat" })).rejects.toBeInstanceOf(ConflictError);
    await repo.softDelete(lama.id);
    expect(await repo.findById(lama.id)).toBeNull();
    expect(await repo.findByKode(lama.kode)).toBeNull();
    expect((await repo.list({ search: marker })).map((r) => r.id)).not.toContain(lama.id);
    expect((await repo.list()).map((r) => r.id)).not.toContain(lama.id);
    const mentah = await prisma.jabatanPenugasan.findUniqueOrThrow({ where: { id: lama.id } });
    expect(mentah.deletedAt).toBeInstanceOf(Date);
    const baru = await repo.create({ kode: lama.kode, nama: "Pengganti" });
    ids.push(baru.id);
    expect(baru.id).not.toBe(lama.id);
    expect((await repo.findByKode(lama.kode))?.id).toBe(baru.id);
  });

  it("countSlotAktif hanya menghitung relasi milik katalog ini pada tim belum dihapus", async () => {
    const target = ids[0]!;
    const lain = ids[1]!;
    for (const [katalogId, deletedAt] of [[target, null], [target, new Date()], [lain, null]] as const) {
      const tim = await prisma.timKerja.create({ data: { nama: `${marker}-tim`, berlakuPadaJenisSatker: [], deletedAt,  } });
      timIds.push(tim.id);
      await prisma.timJabatanPenugasan.create({ data: { timKerjaId: tim.id, jabatanPenugasanId: katalogId } });
    }
    expect(await repo.countSlotAktif(target)).toBe(1);
    expect(await repo.countSlotAktif(lain)).toBe(1);
    expect(await repo.countSlotAktif(randomUUID())).toBe(0);
  });
});
