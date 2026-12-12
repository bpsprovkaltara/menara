/**
 * Integration test PrismaKatalogJabatanStore terhadap DB uji nyata:
 * katalog + alias kanonis satu transaksi, pencarian nama/alias ternormalisasi,
 * urutan rumpun/nama, pemakaian formasi (soft delete), pengganti nomenklatur,
 * dan constraint unik nama/alias.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { PrismaKatalogJabatanStore } from "@/infrastructure/database/repositories/PrismaKatalogJabatanStore";
import { normalisasiAlias } from "@/shared/utils/jabatan";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaKatalogJabatanStore (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaKatalogJabatanStore;
  const marker = `UjiKJ-${randomUUID().slice(0, 8)}`;
  const jabatanIds: string[] = [];
  const aliasIds: string[] = [];
  const unitIds: string[] = [];
  const formasiIds: string[] = [];
  let jenjangId = "";
  let jabatanA = "";
  let jabatanB = "";

  const cariDiKatalog = async (search?: string) => {
    const rows = await store.listJabatan(search);
    // Daftar global: filter ke baris milik berkas ini lewat rumpun bermarker.
    return rows.filter((r) => r.rumpun.startsWith(marker));
  };

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaKatalogJabatanStore(prisma);
  });

  afterAll(async () => {
    await prisma.formasiJabatan.deleteMany({ where: { id: { in: formasiIds } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    // Putuskan tautan pengganti dulu (FK self Restrict) sebelum hapus barisnya.
    await prisma.jabatan.updateMany({
      where: { id: { in: jabatanIds } },
      data: { digantikanOlehId: null },
    });
    await prisma.jabatanAlias.deleteMany({ where: { jabatanId: { in: jabatanIds } } });
    await prisma.jabatan.deleteMany({ where: { id: { in: jabatanIds } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
    await prisma.$disconnect();
  });

  it("insertJabatanDenganAlias membuat jabatan + alias kanonisnya secara atomik", async () => {
    const namaA = `${marker} Pengolah Data`;
    const hasil = await store.insertJabatanDenganAlias({
      nama: namaA,
      rumpun: `${marker} Pengolah`,
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: null,
      pimpinanUnit: false,
      aliasKanonis: normalisasiAlias(namaA),
    });
    jabatanA = hasil.id;
    jabatanIds.push(hasil.id);

    const byNama = await store.findJabatanByNama(namaA);
    expect(byNama?.id).toBe(hasil.id);
    // Implementasi mengembalikan baris penuh; kontrak port hanya menjanjikan id.
    expect((await store.findJabatanById(hasil.id))?.id).toBe(hasil.id);
    expect(await store.findJabatanByNama(`${marker} tiada`)).toBeNull();

    const baris = await cariDiKatalog();
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({
      nama: namaA,
      rumpun: `${marker} Pengolah`,
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatan: null,
      pimpinanUnit: false,
      aktif: true,
      digantikanOleh: null,
      jumlahFormasi: 0,
      jumlahPegawai: 0,
    });
    expect(baris[0].alias).toEqual([
      { id: expect.any(String), alias: normalisasiAlias(namaA), sumber: "manual" },
    ]);
  });

  it("jenjang jabatan diselesaikan lewat relasi dan ikut mengurutkan rumpun", async () => {
    const jenjang = await prisma.jenjangJabatan.create({
      data: { kategori: "KEAHLIAN", nama: `${marker} Ahli Madya`, koefisienTahunan: 25 },
      select: { id: true },
    });
    jenjangId = jenjang.id;
    expect(await store.findJenjangIdByNama(`${marker} Ahli Madya`)).toEqual({ id: jenjangId });
    expect(await store.findJenjangIdByNama(`${marker} tiada`)).toBeNull();

    const namaB = `${marker} Statistisi Uji`;
    const hasilB = await store.insertJabatanDenganAlias({
      nama: namaB,
      rumpun: `${marker} Statistisi`,
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: jenjangId,
      pimpinanUnit: true,
      aliasKanonis: normalisasiAlias(namaB),
    });
    jabatanB = hasilB.id;
    jabatanIds.push(hasilB.id);

    const baris = await cariDiKatalog();
    // Urutan rumpun asc, nama asc: Pengolah… < Statistisi…
    expect(baris.map((r) => r.rumpun)).toEqual([`${marker} Pengolah`, `${marker} Statistisi`]);
    expect(baris[1].jenjangJabatan).toBe(`${marker} Ahli Madya`);
    expect(baris[1].pimpinanUnit).toBe(true);
  });

  it("search mencocokkan nama dan alias ternormalisasi, alias diurutkan asc", async () => {
    // Alias disimpan apa adanya (satu spasi); term pencarian memakai spasi ganda
    // + huruf besar — hanya cocok bila store menormalkan termnya.
    const aliasA = { jabatanId: jabatanA, alias: `ejaan lusuh ${marker.toLowerCase()}`, sumber: "SIMPEG" };
    const aliasB = { jabatanId: jabatanA, alias: `abreviasi ${marker.toLowerCase()}`, sumber: "ABK" };
    const aliasC = { jabatanId: jabatanA, alias: `varian awal ${marker.toLowerCase()}`, sumber: "manual" };
    for (const alias of [aliasA, aliasB, aliasC]) {
      const row = await store.insertAlias(alias);
      aliasIds.push(row.id);
      expect(row.alias).toBe(alias.alias);
    }

    // Nama: contains case-insensitive.
    const byNama = await cariDiKatalog(`${marker} STATISTIS`);
    expect(byNama.map((r) => r.nama)).toEqual([`${marker} Statistisi Uji`]);

    // Alias: term dicari dinormalkan dulu (spasi ganda terlipat, huruf kecil).
    const byAliasNorm = await cariDiKatalog(`EJAAN  LUSUH ${marker}`);
    expect(byAliasNorm.map((r) => r.nama)).toEqual([`${marker} Pengolah Data`]);

    // Daftar alias jabatan A diurutkan alfabetis:
    // abreviasi < ejaan lusuh < ujiKJ-… pengolah data (kanonis) < varian awal.
    const barisA = (await cariDiKatalog(`${marker} Pengolah`))[0];
    expect(barisA.alias.map((a) => a.alias)).toEqual([
      aliasB.alias,
      aliasA.alias,
      normalisasiAlias(`${marker} Pengolah Data`),
      aliasC.alias,
    ]);
  });

  it("findPemakaianJabatan meringkas satker pemakai formasi aktif (maks 5)", async () => {
    // Satu kursi per (satker, jabatan) aktif → formasi ganda butuh satker baru.
    const namaSatker = [
      "Satker Satu",
      "Satker Dua",
      "Satker Tiga",
      "Satker Empat",
      "Satker Lima",
      "Satker Enam",
    ];
    const satkerIds: string[] = [];
    for (const [i, nama] of namaSatker.entries()) {
      const satker = await prisma.unitKerja.create({
        data: { code: `${marker}-S${i + 1}`, name: `${nama} ${marker}`, level: 1 },
        select: { id: true },
      });
      unitIds.push(satker.id);
      satkerIds.push(satker.id);
    }
    for (const satkerId of satkerIds) {
      formasiIds.push(
        (
          await prisma.formasiJabatan.create({
            data: { satkerId, jabatanId: jabatanA },
            select: { id: true },
          })
        ).id,
      );
    }
    // Formasi terhapus tidak boleh muncul sebagai satker pemakai.
    const terhapus = await prisma.formasiJabatan.create({
      data: { satkerId: satkerIds[5], jabatanId: jabatanA, deletedAt: new Date() },
      select: { id: true },
    });
    formasiIds.push(terhapus.id);

    const pemakaian = await store.findPemakaianJabatan(jabatanA);
    expect(pemakaian?.id).toBe(jabatanA);
    expect(pemakaian?.nama).toBe(`${marker} Pengolah Data`);
    // 6 formasi aktif, tapi ringkasan dibatasi take 5.
    expect(pemakaian?.satkerPemakai).toHaveLength(5);
    const semuaNama = namaSatker.map((n) => `${n} ${marker}`);
    expect(pemakaian?.satkerPemakai.every((s) => semuaNama.includes(s))).toBe(true);
    // _count hanya menghitung formasi aktif: 6 aktif, yang soft-deleted tidak ikut.
    expect(pemakaian?.jumlahFormasi).toBe(6);
    expect(await store.findPemakaianJabatan(randomUUID())).toBeNull();
  });

  it("jumlahFormasi/jumlahPegawai di daftar katalog dihitung dari relasi", async () => {
    const baris = await cariDiKatalog(`${marker} Pengolah`);
    expect(baris[0].jumlahFormasi).toBe(6);
    expect(baris[0].jumlahPegawai).toBe(0);
  });

  it("setAktifJabatan mematikan jabatan tanpa menghapus pemakaian lama", async () => {
    const hasil = await store.setAktifJabatan(jabatanA, false);
    expect(hasil).toEqual({ id: jabatanA, aktif: false });
    const baris = await cariDiKatalog(`${marker} Pengolah`);
    expect(baris[0].aktif).toBe(false);
    // Pemakaian tetap terbaca untuk baris lama.
    expect(await store.findPemakaianJabatan(jabatanA)).not.toBeNull();
    await store.setAktifJabatan(jabatanA, true);
  });

  it("lifecycle alias: find by alias/id, hapus; duplikat alias ditolak unique index", async () => {
    const aliasBaru = `sapaan lain ${marker.toLowerCase()}`;
    const sisip = await store.insertAlias({ jabatanId: jabatanB, alias: aliasBaru, sumber: "manual" });
    aliasIds.push(sisip.id);

    const byAlias = await store.findAliasRefByAlias(aliasBaru);
    expect(byAlias?.jabatan.nama).toBe(`${marker} Statistisi Uji`);
    expect(await store.findAliasRefByAlias(`tiada ${marker}`)).toBeNull();

    const byId = await store.findAliasById(sisip.id);
    expect(byId).toEqual({ alias: aliasBaru, jabatan: { nama: `${marker} Statistisi Uji` } });
    expect(await store.findAliasById(randomUUID())).toBeNull();

    await store.deleteAliasById(sisip.id);
    expect(await store.findAliasById(sisip.id)).toBeNull();

    // Alias sudah dipakai jabatan A (ejaan lusuh) → P2002 mentah (tanpa mapping).
    const err = await store
      .insertAlias({ jabatanId: jabatanB, alias: `ejaan lusuh ${marker.toLowerCase()}`, sumber: "ABK" })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((err as Prisma.PrismaClientKnownRequestError).code).toBe("P2002");
  });

  it("insertJabatanDenganAlias menolak nama kanonis duplikat (P2002 mentah)", async () => {
    const err = await store
      .insertJabatanDenganAlias({
        nama: `${marker} Pengolah Data`,
        rumpun: `${marker} Pengolah`,
        jenisJabatan: "FUNGSIONAL",
        jenjangJabatanId: null,
        pimpinanUnit: false,
        aliasKanonis: `nama beda ${marker.toLowerCase()}`,
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((err as Prisma.PrismaClientKnownRequestError).code).toBe("P2002");
  });

  it("pengganti nomenklatur: setPenggantiJabatan tampil di daftar dan bisa dilepas", async () => {
    const sebelum = await store.findJabatanUntukPengganti(jabatanA);
    expect(sebelum).toEqual({
      id: jabatanA,
      nama: `${marker} Pengolah Data`,
      aktif: true,
      digantikanOlehId: null,
    });
    expect(await store.findJabatanUntukPengganti(randomUUID())).toBeNull();

    const taut = await store.setPenggantiJabatan(jabatanA, jabatanB);
    expect(taut).toEqual({ id: jabatanA, digantikanOlehId: jabatanB });

    const baris = await cariDiKatalog(`${marker} Pengolah`);
    expect(baris[0].digantikanOleh).toEqual({ id: jabatanB, nama: `${marker} Statistisi Uji` });
    expect(await store.findJabatanUntukPengganti(jabatanA)).toMatchObject({ digantikanOlehId: jabatanB });

    const lepas = await store.setPenggantiJabatan(jabatanA, null);
    expect(lepas).toEqual({ id: jabatanA, digantikanOlehId: null });
    const setelahLepas = await cariDiKatalog(`${marker} Pengolah`);
    expect(setelahLepas[0].digantikanOleh).toBeNull();
  });
});
