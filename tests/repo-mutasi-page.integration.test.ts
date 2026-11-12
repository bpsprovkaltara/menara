/**
 * Integration test PrismaMutasiPageQuery — perilaku nyata terhadap DB uji:
 * filter+urutan+halaman daftar profil pegawai (search insensitive, satker,
 * soft-delete), mapping detail profil pengembangan, penilaian mutasi/tugas
 * belajar terpaginasi, statistik profil, dan label parameter poin.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaMutasiPageQuery } from "@/infrastructure/database/repositories/PrismaMutasiPageQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const runId = randomUUID().slice(0, 8);
const hari = (tahun: number, bulan: number, tanggal: number) =>
  new Date(Date.UTC(tahun, bulan - 1, tanggal));

describeRunIf(databaseUrlUji)("PrismaMutasiPageQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaMutasiPageQuery;

  let unitA: string;
  let unitB: string;
  let pegawaiAlpha: string;
  let pegawaiBeta: string;
  let pegawaiHapus: string;
  let idParameterPoin: string[] = [];
  const pegawaiIds: string[] = [];

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaMutasiPageQuery(prisma);

    unitA = randomUUID();
    unitB = randomUUID();
    await prisma.unitKerja.createMany({
      data: [
        { id: unitA, code: `t3m-a-${runId}`, name: `Unit Mutasi A ${runId}` },
        { id: unitB, code: `t3m-b-${runId}`, name: `Unit Mutasi B ${runId}` },
      ],
    });

    pegawaiAlpha = randomUUID();
    pegawaiBeta = randomUUID();
    pegawaiHapus = randomUUID();
    pegawaiIds.push(pegawaiAlpha, pegawaiBeta, pegawaiHapus);
    await prisma.pegawai.createMany({
      data: [
        {
          id: pegawaiAlpha,
          unitKerjaId: unitA,
          nip: `t3m-alpha-${runId}`,
          namaLengkap: `Alpha Mutasi ${runId}`,
          email: `t3m-alpha-${runId}@uji.invalid`,
          jabatan: "Statistisi Ahli Pertama",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/a",
          tanggalMasuk: hari(2015, 1, 1),
        },
        {
          id: pegawaiBeta,
          unitKerjaId: unitB,
          nip: `t3m-beta-${runId}`,
          namaLengkap: `BETA MUTASI ${runId}`, // huruf besar: uji insensitive search
          email: `t3m-beta-${runId}@uji.invalid`,
          jabatan: "Pengolah Data",
          jenisJabatan: "PELAKSANA",
          golongan: "II/a",
          tanggalMasuk: hari(2016, 1, 1),
        },
        {
          id: pegawaiHapus,
          unitKerjaId: unitA,
          nip: `t3m-hapus-${runId}`,
          namaLengkap: `Hapus Mutasi ${runId}`,
          email: `t3m-hapus-${runId}@uji.invalid`,
          jabatan: "Pengolah Data",
          jenisJabatan: "PELAKSANA",
          golongan: "II/a",
          tanggalMasuk: hari(2017, 1, 1),
          deletedAt: hari(2020, 1, 1),
        },
      ],
    });

    // Profil pengembangan hanya untuk Alpha.
    await prisma.profilPengembangan.create({
      data: {
        pegawaiId: pegawaiAlpha,
        statusPasangan: "Single",
        statusOrangTua: "Sudah",
        pengalamanKetuaTim: true,
        pengelolaAnggaran: false,
        agenPerubahan: "CC",
        statusIst: "IST",
        statusTbIb: "TB",
      },
    });

    // Penilaian mutasi (2) dan tugas belajar (2) untuk Alpha.
    await prisma.penilaianMutasi.createMany({
      data: [
        {
          pegawaiId: pegawaiAlpha,
          periode: `2099-S1-${runId}`,
          totalPoin: 12.5,
          jenisMutasi: "Jabatan Struktural",
        },
        {
          pegawaiId: pegawaiAlpha,
          periode: `2099-S2-${runId}`,
          totalPoin: 20,
          jenisMutasi: "Daerah Tertinggal",
        },
      ],
    });
    await prisma.penilaianTugasBelajar.createMany({
      data: [
        {
          pegawaiId: pegawaiAlpha,
          periode: `2099-T1-${runId}`,
          totalPoin: 7.5,
          jenjangTujuan: "S2",
        },
        {
          pegawaiId: pegawaiAlpha,
          periode: `2099-T2-${runId}`,
          totalPoin: 15,
          jenjangTujuan: "S3",
        },
      ],
    });

    const param = await prisma.parameterPoin.createManyAndReturn({
      data: [
        { modul: "MUTASI", kriteria: `Masa Kerja ${runId}`, label: "Panjang", poin: 5 },
        { modul: "TBIB", kriteria: `Pasangan ${runId}`, label: null, poin: 3 },
      ],
    });
    idParameterPoin = param.map((p) => p.id);
  });

  afterAll(async () => {
    await prisma.parameterPoin.deleteMany({ where: { id: { in: idParameterPoin } } });
    await prisma.penilaianMutasi.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.penilaianTugasBelajar.deleteMany({
      where: { pegawaiId: { in: pegawaiIds } },
    });
    await prisma.profilPengembangan.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.unitKerja.deleteMany({ where: { code: { contains: runId } } });
    await prisma.$disconnect();
  });

  describe("findProfilPegawaiPage", () => {
    it("mengembalikan baris terurut namaLengkap asc dengan mapping relasi", async () => {
      const { rows, total } = await repo.findProfilPegawaiPage({
        search: runId,
        page: 1,
        pageSize: 10,
      });
      expect(total).toBe(2); // Alpha + Beta; soft-delete Hapus tidak ikut
      expect(rows.map((r) => r.id)).toEqual([pegawaiAlpha, pegawaiBeta]);

      const alpha = rows[0];
      expect(alpha).toMatchObject({
        namaLengkap: `Alpha Mutasi ${runId}`,
        nip: `t3m-alpha-${runId}`,
        unitKerjaNama: `Unit Mutasi A ${runId}`,
        jenjangNama: null,
        punyaProfil: true,
        jumlahPenilaianMutasi: 2,
        jumlahPenilaianTb: 2,
      });
      const beta = rows[1];
      expect(beta.punyaProfil).toBe(false);
      expect(beta.jumlahPenilaianMutasi).toBe(0);
    });

    it("search cocok terhadap nama secara case-insensitive dan terhadap nip", async () => {
      const perNama = await repo.findProfilPegawaiPage({
        search: `beta mutasi ${runId}`, // kecil, sumber KAPITAL
        page: 1,
        pageSize: 10,
      });
      expect(perNama.rows.map((r) => r.id)).toEqual([pegawaiBeta]);

      const perNip = await repo.findProfilPegawaiPage({
        search: `t3m-alpha-${runId}`,
        page: 1,
        pageSize: 10,
      });
      expect(perNip.rows.map((r) => r.id)).toEqual([pegawaiAlpha]);
    });

    it("memfilter satkerId dan menghalaman dengan benar", async () => {
      const perSatker = await repo.findProfilPegawaiPage({
        search: runId,
        satkerId: unitA,
        page: 1,
        pageSize: 10,
      });
      expect(perSatker.total).toBe(1);
      expect(perSatker.rows[0].id).toBe(pegawaiAlpha);

      const hal1 = await repo.findProfilPegawaiPage({ search: runId, page: 1, pageSize: 1 });
      expect(hal1.rows.map((r) => r.id)).toEqual([pegawaiAlpha]);
      expect(hal1.total).toBe(2);
      const hal2 = await repo.findProfilPegawaiPage({ search: runId, page: 2, pageSize: 1 });
      expect(hal2.rows.map((r) => r.id)).toEqual([pegawaiBeta]);
    });
  });

  describe("countProfilStats", () => {
    it("menghitung profil terisi dan pegawai yang belum soft-delete", async () => {
      // Delta terhadap kondisi kini: 1 profil baru (Alpha) + 2 pegawai aktif
      // baru (Alpha, Beta — Hapus soft-delete tidak dihitung).
      const { totalProfil, totalPegawai } = await repo.countProfilStats();
      const profilMilik = await prisma.profilPengembangan.count({
        where: { pegawaiId: { in: pegawaiIds } },
      });
      const pegawaiAktifMilik = await prisma.pegawai.count({
        where: { id: { in: pegawaiIds }, deletedAt: null },
      });
      expect(profilMilik).toBe(1);
      expect(pegawaiAktifMilik).toBe(2);
      // Statistik global tidak lebih kecil dari kontribusi berkas ini.
      expect(totalProfil).toBeGreaterThanOrEqual(profilMilik);
      expect(totalPegawai).toBeGreaterThanOrEqual(pegawaiAktifMilik);
    });
  });

  describe("findProfilPegawaiDetail", () => {
    it("memetakan header dan profil pengembangan", async () => {
      const d = await repo.findProfilPegawaiDetail(pegawaiAlpha);
      expect(d).toMatchObject({
        id: pegawaiAlpha,
        namaLengkap: `Alpha Mutasi ${runId}`,
        jabatan: "Statistisi Ahli Pertama",
        jenisJabatan: "FUNGSIONAL",
        unitKerjaNama: `Unit Mutasi A ${runId}`,
        jenjangNama: null,
      });
      expect(d?.profil).toMatchObject({
        statusPasangan: "Single",
        statusOrangTua: "Sudah",
        pengalamanKetuaTim: true,
        pengelolaAnggaran: false,
        agenPerubahan: "CC",
        statusIst: "IST",
        statusTbIb: "TB",
      });
    });

    it("profil null untuk pegawai tanpa ProfilPengembangan", async () => {
      const d = await repo.findProfilPegawaiDetail(pegawaiBeta);
      expect(d?.profil).toBeNull();
      expect(d?.namaLengkap).toBe(`BETA MUTASI ${runId}`);
    });

    it("null untuk id tak dikenal dan pegawai soft-delete", async () => {
      expect(await repo.findProfilPegawaiDetail(randomUUID())).toBeNull();
      expect(await repo.findProfilPegawaiDetail(pegawaiHapus)).toBeNull();
    });
  });

  describe("findPenilaianMutasiPaged", () => {
    it("terurut periode desc, terpaginasi, keterangan dari jenisMutasi", async () => {
      const { rows, total } = await repo.findPenilaianMutasiPaged(pegawaiAlpha, 0, 10);
      expect(total).toBe(2);
      expect(rows.map((r) => r.periode)).toEqual([`2099-S2-${runId}`, `2099-S1-${runId}`]);
      expect(rows[0]).toMatchObject({
        keterangan: "Daerah Tertinggal",
        totalPoin: 20,
      });

      const satu = await repo.findPenilaianMutasiPaged(pegawaiAlpha, 0, 1);
      expect(satu.total).toBe(2);
      expect(satu.rows.map((r) => r.periode)).toEqual([`2099-S2-${runId}`]);

      expect((await repo.findPenilaianMutasiPaged(pegawaiBeta, 0, 10)).total).toBe(0);
    });
  });

  describe("findPenilaianTugasBelajarPaged", () => {
    it("terurut periode desc, keterangan dari jenjangTujuan", async () => {
      const { rows, total } = await repo.findPenilaianTugasBelajarPaged(pegawaiAlpha, 0, 10);
      expect(total).toBe(2);
      expect(rows.map((r) => r.periode)).toEqual([`2099-T2-${runId}`, `2099-T1-${runId}`]);
      expect(rows[0]).toMatchObject({ keterangan: "S3", totalPoin: 15 });
    });
  });

  describe("listParameterPoinLabels", () => {
    it("menampilkan modul, kriteria, dan label termasuk label null", async () => {
      const labels = await repo.listParameterPoinLabels();
      const milikFile = labels.filter((l) => l.kriteria.endsWith(runId));
      expect(milikFile).toHaveLength(2);
      const masa = milikFile.find((l) => l.kriteria === `Masa Kerja ${runId}`);
      expect(masa).toMatchObject({ modul: "MUTASI", label: "Panjang" });
      const pasangan = milikFile.find((l) => l.kriteria === `Pasangan ${runId}`);
      expect(pasangan).toMatchObject({ modul: "TBIB", label: null });
    });
  });
});
