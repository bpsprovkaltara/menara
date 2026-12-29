/**
 * Integration test PrismaUnitKerjaRepository terhadap DB uji nyata:
 * hierarki unit, filter/paginasi findAll, soft delete + partial unique index,
 * dependents aktif, dan mapping error unik/FK di boundary repo.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { type PrismaClient } from "@/generated/prisma/client";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import type { CreateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaUnitKerjaRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaUnitKerjaRepository;
  const marker = `UjiUK-${randomUUID().slice(0, 8)}`;
  const dibuat: { id: string; code: string }[] = [];
  let jabatanKepalaId = "";
  let pegawaiId = "";

  const codeBaru = (suffix: string) => `${marker}-${suffix}`;
  const dtoUnit = (
    suffix: string,
    tambahan: Partial<CreateUnitKerjaDTO> = {},
  ): CreateUnitKerjaDTO => ({
    id: randomUUID(),
    code: codeBaru(suffix),
    name: `Unit ${suffix} ${marker}`,
    level: 1,
    kodeBps: `bps-${marker}-${suffix}`,
    kodeOrg: `org-${marker}-${suffix}`,
    jenisSatker: "PROVINSI",
    wilayah: "Kalimantan Utara",
    jabatanKepalaId,
    ...tambahan,
  });

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaUnitKerjaRepository(prisma);
    // DTO create wajib jabatan kepala valid (FK Restrict); buat satu untuk semua unit uji.
    const jabatan = await prisma.jabatan.create({
      data: {
        nama: `${marker} Kepala BPS Uji`,
        rumpun: `${marker} Kepala`,
        jenisJabatan: "ADMINISTRATOR",
        pimpinanUnit: true,
      },
      select: { id: true },
    });
    jabatanKepalaId = jabatan.id;
  });

  afterAll(async () => {
    // Bersihkan hanya baris milik berkas ini; berkas lain berjalan di DB sama.
    await prisma.pegawaiChangeLog.deleteMany({ where: { pegawaiId } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: { in: dibuat.map((u) => u.id) } } });
    await prisma.unitKerja.deleteMany({ where: { code: { startsWith: marker } } });
    await prisma.jabatan.deleteMany({ where: { nama: { startsWith: marker } } });
    await prisma.$disconnect();
  });

  it("create menyimpan atribut satker lalu findById/findByCode menemukannya", async () => {
    const satker = await repo.create(dtoUnit("P", { level: 1, sortOrder: 1, name: `Satker ${marker}` }));
    dibuat.push({ id: satker.id, code: satker.code });
    expect(satker.jenisSatker).toBe("PROVINSI");
    expect(satker.parentId).toBeNull();
    expect(satker.jabatanKepalaId).toBe(jabatanKepalaId);
    expect(satker.deletedAt).toBeNull();

    const byId = await repo.findById(satker.id);
    expect(byId?.code).toBe(codeBaru("P"));
    expect(byId?.kodeBps).toBe(`bps-${marker}-P`);

    const byCode = await repo.findByCode(codeBaru("P"));
    expect(byCode?.id).toBe(satker.id);

    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByCode(`${marker}-tiada`)).toBeNull();
  });

  it("findAll menghormati hierarki: filter parentId dan level", async () => {
    const satker = (await repo.findByCode(codeBaru("P")))!;
    const bidangA = await repo.create(dtoUnit("A", { level: 2, parentId: satker.id, sortOrder: 2 }));
    const bidangB = await repo.create(dtoUnit("B", { level: 2, parentId: satker.id, sortOrder: 1 }));
    const sub = await repo.create(dtoUnit("B1", { level: 3, parentId: bidangB.id, sortOrder: 1 }));
    dibuat.push(
      { id: bidangA.id, code: bidangA.code },
      { id: bidangB.id, code: bidangB.code },
      { id: sub.id, code: sub.code },
    );
    expect(sub.parentId).toBe(bidangB.id);

    const diBawahB = await repo.findAll({ parentId: bidangB.id });
    expect(diBawahB.data.map((u) => u.code)).toEqual([codeBaru("B1")]);

    // Urutan level asc → sortOrder asc: B (sortOrder 1) sebelum A (sortOrder 2).
    const level2 = await repo.findAll({ level: 2, search: marker });
    expect(level2.data.map((u) => u.code)).toEqual([codeBaru("B"), codeBaru("A")]);

    const puncak = await repo.findAll({ parentId: null, search: marker });
    expect(puncak.data.map((u) => u.code)).toEqual([codeBaru("P")]);
  });

  it("findAll search mencocokkan nama dan kode secara case-insensitive", async () => {
    // Fragmen nama yang tidak ada di kode mana pun: hanya Bidang B.
    const byName = await repo.findAll({ search: `satker ${marker}`.toLowerCase() });
    expect(byName.data.map((u) => u.code)).toEqual([codeBaru("P")]);

    // Fragmen kode yang tidak ada di nama mana pun: hanya B1.
    const byCode = await repo.findAll({ search: `${marker.toLowerCase()}-b1` });
    expect(byCode.data.map((u) => u.code)).toEqual([codeBaru("B1")]);
  });

  it("findAll memotong halaman dengan limit namun total tetap dihitung penuh", async () => {
    const semua = await repo.findAll({ search: marker, limit: 100 });
    expect(semua.total).toBe(4);

    const hal1 = await repo.findAll({ search: marker, page: 1, limit: 2 });
    const hal2 = await repo.findAll({ search: marker, page: 2, limit: 2 });
    expect(hal1.total).toBe(4);
    expect(hal1.data).toHaveLength(2);
    expect(hal2.data).toHaveLength(2);
    const gabungan = [...hal1.data, ...hal2.data].map((u) => u.code).sort();
    expect(gabungan).toEqual(semua.data.map((u) => u.code).sort());
    expect(new Set(gabungan).size).toBe(4);
  });

  it("update hanya mengubah field yang dikirim dan bisa memindah induk", async () => {
    const bidangA = (await repo.findByCode(codeBaru("A")))!;
    const sub = (await repo.findByCode(codeBaru("B1")))!;

    const pindah = await repo.update(sub.id, { parentId: bidangA.id });
    expect(pindah.parentId).toBe(bidangA.id);
    expect(pindah.code).toBe(sub.code);

    const gantiNama = await repo.update(bidangA.id, { name: `Bidang A2 ${marker}`, sortOrder: 9 });
    expect(gantiNama.name).toBe(`Bidang A2 ${marker}`);
    expect(gantiNama.sortOrder).toBe(9);
    // Field yang tidak dikirim tidak berubah.
    const setelah = await repo.findById(bidangA.id);
    expect(setelah?.level).toBe(2);
    expect(setelah?.parentId).toBe((await repo.findByCode(codeBaru("P")))!.id);
  });

  it("delete adalah soft delete: hilang dari pencarian, kode boleh dipakai ulang", async () => {
    const sub = (await repo.findByCode(codeBaru("B1")))!;
    await repo.delete(sub.id);

    expect(await repo.findById(sub.id)).toBeNull();
    expect(await repo.findByCode(codeBaru("B1"))).toBeNull();
    const sisa = await repo.findAll({ search: marker, limit: 100 });
    expect(sisa.data.map((u) => u.code)).not.toContain(codeBaru("B1"));
    expect(sisa.total).toBe(3);
    // Baris masih ada di DB (soft), hanya ditutup deletedAt.
    const mentah = await prisma.unitKerja.findFirst({ where: { id: sub.id } });
    expect(mentah?.deletedAt).not.toBeNull();

    // Partial unique index (deletedAt null): kode unit terhapus boleh dibuat ulang.
    const daurUlang = await repo.create(dtoUnit("B1", { level: 3, parentId: (await repo.findByCode(codeBaru("A")))!.id }));
    dibuat.push({ id: daurUlang.id, code: daurUlang.code });
    expect(daurUlang.id).not.toBe(sub.id);
  });

  it("findActiveDependents hanya menghitung unit anak dan pegawai yang belum dihapus", async () => {
    const satker = (await repo.findByCode(codeBaru("P")))!;
    const bidangB = (await repo.findByCode(codeBaru("B")))!;

    // Bidang B: tidak punya anak aktif lagi (B1 lama dihapus, B1 baru pindah ke A).
    expect(await repo.findActiveDependents(bidangB.id)).toEqual({ hasChildUnit: false, hasPegawai: false });

    pegawaiId = randomUUID();
    await prisma.pegawai.create({
      data: {
        id: pegawaiId,
        unitKerjaId: bidangB.id,
        nip: `19800101202601${randomUUID().slice(0, 4)}`,
        namaLengkap: `Pegawai Uji ${marker}`,
        email: `uji-${marker}@test.example`,
        jabatan: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
        status: "AKTIF",
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      },
    });
    expect(await repo.findActiveDependents(bidangB.id)).toEqual({ hasChildUnit: false, hasPegawai: true });

    // Ganti nama/kode unit tercatat di changelog pegawainya; perubahan lain tidak.
    const catatan = () =>
      prisma.pegawaiChangeLog.findMany({ where: { pegawaiId }, orderBy: { id: "asc" } });
    await repo.update(bidangB.id, { sortOrder: 7, name: bidangB.name });
    expect(await catatan()).toHaveLength(0);
    await repo.update(bidangB.id, { name: `Bidang B2 ${marker}` });
    const [perubahan, ...lainnya] = await catatan();
    expect(lainnya).toHaveLength(0);
    expect(perubahan).toMatchObject({
      action: "UPSERT",
      payload: { id: pegawaiId, unitKerja: { id: bidangB.id, name: `Bidang B2 ${marker}` } },
    });

    // Pegawai soft-deleted tidak dihitung sebagai dependent aktif.
    await prisma.pegawai.update({ where: { id: pegawaiId }, data: { deletedAt: new Date() } });
    expect(await repo.findActiveDependents(bidangB.id)).toEqual({ hasChildUnit: false, hasPegawai: false });

    // Anak aktif di bawah A terhitung.
    const bidangA = (await repo.findByCode(codeBaru("A")))!;
    expect(await repo.findActiveDependents(bidangA.id)).toEqual({ hasChildUnit: true, hasPegawai: false });
    expect(await repo.findActiveDependents(satker.id)).toEqual({ hasChildUnit: true, hasPegawai: false });
  });

  it("create duplikat kode aktif dipetakan jadi ConflictError", async () => {
    const err = await repo.create(dtoUnit("P", { name: `Duplikat ${marker}` })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictError);
  });

  it("create duplikat kodeBps aktif juga ConflictError (unique parsial)", async () => {
    const err = await repo
      .create(dtoUnit("X", { name: `Duplikat BPS ${marker}`, kodeBps: `bps-${marker}-P` }))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictError);
  });

  it("create dengan parentId tidak dikenal dipetakan menjadi ValidationError (P2003)", async () => {
    const err = await repo.create(dtoUnit("Y", { parentId: randomUUID() })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
  });

  it("update id tidak dikenal dipetakan menjadi NotFoundError (P2025)", async () => {
    const err = await repo.update(randomUUID(), { name: "tiada" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundError);
  });

  it("delete id tidak dikenal dipetakan menjadi NotFoundError (P2025)", async () => {
    const err = await repo.delete(randomUUID()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundError);
  });

  it("findJabatanUntukKepalaUnit mengembalikan flag aktif/pimpinanUnit", async () => {
    const kepala = await repo.findJabatanUntukKepalaUnit(jabatanKepalaId);
    expect(kepala).toEqual({ id: jabatanKepalaId, aktif: true, pimpinanUnit: true });

    const nonPimpinan = await prisma.jabatan.create({
      data: { nama: `${marker} Staf Uji`, rumpun: `${marker} Staf`, jenisJabatan: "PELAKSANA" },
      select: { id: true },
    });
    const staf = await repo.findJabatanUntukKepalaUnit(nonPimpinan.id);
    expect(staf).toEqual({ id: nonPimpinan.id, aktif: true, pimpinanUnit: false });

    const dinonaktifkan = await prisma.jabatan.update({
      where: { id: nonPimpinan.id },
      data: { aktif: false },
    });
    expect(dinonaktifkan.aktif).toBe(false);
    expect(await repo.findJabatanUntukKepalaUnit(randomUUID())).toBeNull();
  });
});
