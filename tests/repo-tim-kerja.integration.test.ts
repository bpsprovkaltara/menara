/**
 * Integration test PrismaTimKerjaRepository terhadap DB uji nyata:
 * scope KEPALA (unitKerjaIds [] = kosong sah), turunan jenis satker dari
 * hierarki unit, filter/paginasi, slot penugasan (M2M), soft delete, dan
 * hitungan anggota aktif.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { NotFoundError } from "@/core/errors/domain-error";
import { PrismaTimKerjaRepository } from "@/infrastructure/database/repositories/PrismaTimKerjaRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaTimKerjaRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaTimKerjaRepository;
  const marker = `UjiTK-${randomUUID().slice(0, 8)}`;
  const timIds: string[] = [];
  const jpIds: string[] = [];
  const unitIds: string[] = [];
  const pegawaiIds: string[] = [];
  let fungsiTimId = "";
  let jpKetua = "";
  let jpAnggota = "";
  let jpSekre = "";
  let satkerProvId = "";
  let bidangId = "";
  let satkerKabId = "";
  let unitLepasId = "";

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaTimKerjaRepository(prisma);
  });

  afterAll(async () => {
    await prisma.keanggotaanTim.deleteMany({ where: { timKerjaId: { in: timIds } } });
    await prisma.timJabatanPenugasan.deleteMany({ where: { timKerjaId: { in: timIds } } });
    await prisma.timKerja.deleteMany({ where: { nama: { contains: marker } } });
    await prisma.jabatanPenugasan.deleteMany({ where: { id: { in: jpIds } } });
    await prisma.fungsiTim.deleteMany({ where: { kode: marker } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    await prisma.$disconnect();
  });

  const buatPegawai = (unitKerjaId: string) => {
    const id = randomUUID();
    pegawaiIds.push(id);
    return prisma.pegawai.create({
      data: {
        id,
        unitKerjaId,
        nip: `198001012026${randomUUID().replace(/[^0-9]/g, "").slice(0, 6)}`,
        namaLengkap: `Anggota ${marker} ${id.slice(0, 4)}`,
        email: `anggota-${id}@${marker}.test`,
        jabatan: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
        status: "AKTIF",
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      },
      select: { id: true },
    });
  };

  it("create menyimpan slot penugasan lalu findById memetakannya ke entity", async () => {
    const fungsi = await prisma.fungsiTim.create({
      data: { kode: marker, nama: `Fungsi ${marker}` },
      select: { id: true },
    });
    fungsiTimId = fungsi.id;
    // KETUA/ANGGOTA adalah kode kanonis yang sudah ada di DB uji (unique index
    // pada kode); slot tambahan memakai kode marker supaya bebas tabrakan.
    const slotKanonis = await prisma.jabatanPenugasan.findMany({
      where: { kode: { in: ["KETUA", "ANGGOTA"] }, deletedAt: null },
      select: { id: true, kode: true },
    });
    const ketuaRow = slotKanonis.find((s) => s.kode === "KETUA");
    const anggotaRow = slotKanonis.find((s) => s.kode === "ANGGOTA");
    if (!ketuaRow || !anggotaRow) throw new Error("DB uji tidak punya slot KETUA/ANGGOTA kanonis");
    jpKetua = ketuaRow.id;
    jpAnggota = anggotaRow.id;
    const sekre = await prisma.jabatanPenugasan.create({
      data: { kode: `SEKRE-${marker}`, nama: `Sekretaris ${marker}` },
      select: { id: true },
    });
    jpIds.push(sekre.id);
    jpSekre = sekre.id;

    // Hierarki uji: satker PROVINSI ← bidang (tanpa jenis), satker KABUPATEN,
    // dan unit lepas tanpa jenis satker di manapun atasnya.
    const satkerProv = await prisma.unitKerja.create({
      data: { code: `${marker}-PROV`, name: `Satker Prov ${marker}`, level: 1, jenisSatker: "PROVINSI" },
      select: { id: true },
    });
    const bidang = await prisma.unitKerja.create({
      data: { code: `${marker}-BID`, name: `Bidang ${marker}`, level: 2, parentId: satkerProv.id },
      select: { id: true },
    });
    const satkerKab = await prisma.unitKerja.create({
      data: { code: `${marker}-KAB`, name: `Satker Kab ${marker}`, level: 1, jenisSatker: "KABUPATEN" },
      select: { id: true },
    });
    const unitLepas = await prisma.unitKerja.create({
      data: { code: `${marker}-LEP`, name: `Unit Lepas ${marker}`, level: 1 },
      select: { id: true },
    });
    unitIds.push(satkerProv.id, bidang.id, satkerKab.id, unitLepas.id);
    satkerProvId = satkerProv.id;
    bidangId = bidang.id;
    satkerKabId = satkerKab.id;
    unitLepasId = unitLepas.id;

    const timA = await repo.create({
      fungsiTimId,
      nama: `Tim Alpha ${marker}`,
      deskripsi: `Deskripsi Alpha ${marker}`,
      berlakuPadaJenisSatker: ["PROVINSI"],
      jabatanPenugasanIds: [jpKetua, jpAnggota],
    });
    const timB = await repo.create({
      nama: `Tim Beta ${marker}`,
      berlakuPadaJenisSatker: ["KABUPATEN"],
      jabatanPenugasanIds: [jpAnggota],
    });
    const timC = await repo.create({
      nama: `Tim Gamma ${marker}`,
      berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"],
      jabatanPenugasanIds: [jpAnggota],
    });
    timIds.push(timA.id, timB.id, timC.id);

    expect(timA.fungsiTimId).toBe(fungsiTimId);
    expect([...timA.jabatanPenugasanIds].sort()).toEqual([jpAnggota, jpKetua].sort());
    expect(timA.berlakuPadaJenisSatker).toEqual(["PROVINSI"]);
    expect(timB.fungsiTimId).toBeNull();
    expect(timC.berlakuPadaJenisSatker).toEqual(["PROVINSI", "KABUPATEN"]);

    const byId = await repo.findById(timA.id);
    expect(byId?.nama).toBe(`Tim Alpha ${marker}`);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("findAll tanpa filter mengurutkan nama asc dan hanya baris aktif", async () => {
    const hasil = await repo.findAll({ search: marker });
    expect(hasil.total).toBe(3);
    expect(hasil.rows.map((t) => t.nama)).toEqual([
      `Tim Alpha ${marker}`,
      `Tim Beta ${marker}`,
      `Tim Gamma ${marker}`,
    ]);
  });

  it("scope KEPALA kosong (unitKerjaIds: []) mengembalikan kosong, bukan semua", async () => {
    const hasil = await repo.findAll({ unitKerjaIds: [], search: marker });
    expect(hasil).toEqual({ rows: [], total: 0 });
  });

  it("unitKerjaIds menaikkan unit non-satker ke jenis satker induknya (hasSome)", async () => {
    // Bidang bukan satker; jenis satker diturunkan dari induk PROVINSI.
    const dariBidang = await repo.findAll({ unitKerjaIds: [bidangId], search: marker });
    expect(dariBidang.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`, `Tim Gamma ${marker}`]);

    const dariKab = await repo.findAll({ unitKerjaIds: [satkerKabId], search: marker });
    expect(dariKab.rows.map((t) => t.nama)).toEqual([`Tim Beta ${marker}`, `Tim Gamma ${marker}`]);

    // Satker itu sendiri langsung bermuara ke jenis satker yang sama.
    const dariProv = await repo.findAll({ unitKerjaIds: [satkerProvId], search: marker });
    expect(dariProv.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`, `Tim Gamma ${marker}`]);

    // Unit tanpa satker di manapun atasnya → cakupan kosong → hasil kosong.
    const dariLepas = await repo.findAll({ unitKerjaIds: [unitLepasId], search: marker });
    expect(dariLepas).toEqual({ rows: [], total: 0 });
  });

  it("unitKerjaId tunggal memakai jenis satker satker-nya (has, bukan hasSome)", async () => {
    const dariBidang = await repo.findAll({ unitKerjaId: bidangId, search: marker });
    expect(dariBidang.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`, `Tim Gamma ${marker}`]);

    const dariLepas = await repo.findAll({ unitKerjaId: unitLepasId, search: marker });
    expect(dariLepas).toEqual({ rows: [], total: 0 });
  });

  it("filter jenisSatker langsung hanya memuat tim yang mencantumkan jenis itu", async () => {
    const hasil = await repo.findAll({ jenisSatker: "KABUPATEN", search: marker });
    expect(hasil.rows.map((t) => t.nama)).toEqual([`Tim Beta ${marker}`, `Tim Gamma ${marker}`]);
    expect(hasil.total).toBe(2);
  });

  it("filter fungsiTimId membatasi ke definisi satu fungsi", async () => {
    const hasil = await repo.findAll({ fungsiTimId, search: marker });
    expect(hasil.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`]);
  });

  it("search mencocokkan nama dan kodeEksternal secara case-insensitive", async () => {
    await prisma.timKerja.update({
      where: { id: timIds[1] },
      data: { kodeEksternal: `EXT-${marker}` },
    });
    const byNama = await repo.findAll({ search: `alpha ${marker}`.toUpperCase() });
    expect(byNama.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`]);

    const byKode = await repo.findAll({ search: `ext-${marker.toLowerCase()}` });
    expect(byKode.rows.map((t) => t.nama)).toEqual([`Tim Beta ${marker}`]);
  });

  it("skip/take memotong hasil namun total tetap dihitung penuh", async () => {
    const satu = await repo.findAll({ search: marker, take: 1 });
    expect(satu.rows.map((t) => t.nama)).toEqual([`Tim Alpha ${marker}`]);
    expect(satu.total).toBe(3);

    const kedua = await repo.findAll({ search: marker, skip: 1, take: 1 });
    expect(kedua.rows.map((t) => t.nama)).toEqual([`Tim Beta ${marker}`]);
    expect(kedua.total).toBe(3);
  });

  it("update mengganti slot full-set (cabut + tambah) dan atribut lain sekaligus", async () => {
    const tglMulai = new Date(Date.UTC(2026, 0, 1));
    const tglSelesai = new Date(Date.UTC(2026, 11, 31));
    const hasil = await repo.update(timIds[0], {
      nama: `Tim Alpha Baru ${marker}`,
      berlakuPadaJenisSatker: ["KABUPATEN"],
      jabatanPenugasanIds: [jpAnggota, jpSekre],
      tglMulai,
      tglSelesai,
    });
    expect(hasil.nama).toBe(`Tim Alpha Baru ${marker}`);
    expect(hasil.berlakuPadaJenisSatker).toEqual(["KABUPATEN"]);
    expect([...hasil.jabatanPenugasanIds].sort()).toEqual([jpAnggota, jpSekre].sort());
    expect(hasil.jabatanPenugasanIds).not.toContain(jpKetua);
    expect(hasil.tglMulai?.toISOString()).toBe(tglMulai.toISOString());
    expect(hasil.tglSelesai?.toISOString()).toBe(tglSelesai.toISOString());

    // Slot KETUA benar-benar dicabut di tabel M2M.
    const slotTersisa = await prisma.timJabatanPenugasan.findMany({
      where: { timKerjaId: timIds[0] },
      select: { jabatanPenugasanId: true },
    });
    expect(slotTersisa.map((s) => s.jabatanPenugasanId).sort()).toEqual([jpAnggota, jpSekre].sort());
  });

  it("softDelete menutup definisi tanpa menghapus baris", async () => {
    await repo.softDelete(timIds[2]);
    expect(await repo.findById(timIds[2])).toBeNull();
    const hasil = await repo.findAll({ search: marker });
    expect(hasil.total).toBe(2);
    expect(hasil.rows.map((t) => t.nama)).not.toContain(`Tim Gamma ${marker}`);
    const mentah = await prisma.timKerja.findFirst({ where: { id: timIds[2] } });
    expect(mentah?.deletedAt).not.toBeNull();
  });

  it("countAnggotaAktif menghitung baris terbuka per tim dan per slot", async () => {
    const p1 = await buatPegawai(satkerKabId);
    const p2 = await buatPegawai(satkerKabId);
    const timBId = timIds[1];
    await prisma.keanggotaanTim.create({
      data: {
        timKerjaId: timBId,
        unitKerjaId: satkerKabId,
        pegawaiId: p1.id,
        jabatanPenugasanId: jpAnggota,
        tglMulai: new Date(Date.UTC(2026, 0, 1)),
      },
    });
    await prisma.keanggotaanTim.create({
      data: {
        timKerjaId: timBId,
        unitKerjaId: satkerKabId,
        pegawaiId: p2.id,
        jabatanPenugasanId: jpSekre,
        tglMulai: new Date(Date.UTC(2026, 0, 1)),
      },
    });
    await prisma.keanggotaanTim.create({
      data: {
        timKerjaId: timBId,
        unitKerjaId: satkerKabId,
        pegawaiId: p1.id,
        jabatanPenugasanId: jpAnggota,
        tglMulai: new Date(Date.UTC(2025, 0, 1)),
        tglSelesai: new Date(Date.UTC(2025, 11, 31)),
        keterangan: "sudah ditutup",
      },
    });

    expect(await repo.countAnggotaAktif(timBId)).toBe(2);
    expect(await repo.countAnggotaAktifPerSlot(timBId, jpAnggota)).toBe(1);
    expect(await repo.countAnggotaAktifPerSlot(timBId, jpSekre)).toBe(1);
    expect(await repo.countAnggotaAktif(timIds[0])).toBe(0);
  });

  it("create dengan fungsiTimId tidak dikenal ditolak FK database (P2003)", async () => {
    const err = await repo
      .create({
        fungsiTimId: randomUUID(),
        nama: `Tim FK ${marker}`,
        berlakuPadaJenisSatker: ["PROVINSI"],
        jabatanPenugasanIds: [],
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((err as Prisma.PrismaClientKnownRequestError).code).toBe("P2003");
  });

  it("update id tidak dikenal dipetakan jadi NotFoundError", async () => {
    const err = await repo.update(randomUUID(), { nama: "tiada" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundError);
  });
});
