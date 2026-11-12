/**
 * Integration test PrismaDataSayaPageQuery — perilaku nyata terhadap DB uji:
 * mapping profil lengkap (relasi unit/golongan/jenjang, soft-delete), riwayat
 * jabatan terpaginasi terurut tglMulai desc, dokumen (soft-delete, urutan),
 * penetapan PAK terpaginasi terurut tanggalPak desc, dan usulan terbaru.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaDataSayaPageQuery } from "@/infrastructure/database/repositories/PrismaDataSayaPageQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const runId = randomUUID().slice(0, 8);
const hari = (tahun: number, bulan: number, tanggal: number) =>
  new Date(Date.UTC(tahun, bulan - 1, tanggal));

describeRunIf(databaseUrlUji)("PrismaDataSayaPageQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaDataSayaPageQuery;

  let unitA: string;
  let pegawaiSaya: string;
  let pegawaiHapus: string;
  let pegawaiKosong: string;
  let golonganId: string;
  const usulanIds: string[] = [];
  const dokumenIds: string[] = [];
  const pakIds: string[] = [];
  const pegawaiIds: string[] = [];

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaDataSayaPageQuery(prisma);

    unitA = randomUUID();
    await prisma.unitKerja.create({
      data: { id: unitA, code: `t3s-a-${runId}`, name: `Unit Saya ${runId}` },
    });

    const golongan = await prisma.golongan.create({
      data: {
        jenis: "PNS",
        kode: `t3s-gol-${runId}`,
        batasBawah: 0,
        batasAtas: 100,
      },
    });
    golonganId = golongan.id;
    const jenjang = await prisma.jenjangJabatan.create({
      data: {
        kategori: "KEAHLIAN",
        nama: `Ahli Madya ${runId}`,
        koefisienTahunan: 25,
      },
    });

    pegawaiSaya = randomUUID();
    pegawaiHapus = randomUUID();
    pegawaiKosong = randomUUID();
    pegawaiIds.push(pegawaiSaya, pegawaiHapus, pegawaiKosong);
    await prisma.pegawai.createMany({
      data: [
        {
          id: pegawaiSaya,
          unitKerjaId: unitA,
          nip: `t3s-saya-${runId}`,
          nipBps: `t3s-bps-${runId}`,
          namaLengkap: `Pegawai Saya ${runId}`,
          email: `t3s-saya-${runId}@uji.invalid`,
          jabatan: "Statistisi Ahli Madya",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/c",
          golonganId: golongan.id,
          jenjangJabatanId: jenjang.id,
          role: "PEGAWAI",
          status: "AKTIF",
          statusKepegawaian: "PNS",
          tempatLahir: `Kota Saya ${runId}`,
          tanggalLahir: hari(1990, 5, 15),
          jenisKelamin: "PR",
          agama: "Islam",
          pendidikanTerakhir: "S2",
          tmtCpns: hari(2012, 4, 1),
          tmtGolongan: hari(2020, 10, 1),
          tmtJabatan: hari(2022, 7, 1),
          tanggalMasuk: hari(2013, 4, 1),
        },
        {
          id: pegawaiHapus,
          unitKerjaId: unitA,
          nip: `t3s-hapus-${runId}`,
          namaLengkap: `Pegawai Hapus ${runId}`,
          email: `t3s-hapus-${runId}@uji.invalid`,
          jabatan: "Pengolah Data",
          jenisJabatan: "PELAKSANA",
          golongan: "II/a",
          tanggalMasuk: hari(2015, 1, 1),
          deletedAt: hari(2020, 1, 1),
        },
        {
          id: pegawaiKosong,
          unitKerjaId: unitA,
          nip: `t3s-kosong-${runId}`,
          namaLengkap: `Pegawai Kosong ${runId}`,
          email: `t3s-kosong-${runId}@uji.invalid`,
          jabatan: "Pengolah Data",
          jenisJabatan: "PELAKSANA",
          golongan: "II/a",
          tanggalMasuk: hari(2018, 1, 1),
        },
      ],
    });

    // Riwayat jabatan: tglMulai naik, yang terakhir masih aktif (tglSelesai null).
    await prisma.riwayatJabatan.createMany({
      data: [
        {
          pegawaiId: pegawaiSaya,
          unitKerjaId: unitA,
          jabatan: "Pengolah Data",
          golongan: "II/a",
          tglMulai: hari(2013, 4, 1),
          tglSelesai: hari(2018, 3, 31),
        },
        {
          pegawaiId: pegawaiSaya,
          unitKerjaId: unitA,
          jabatan: "Statistisi Ahli Muda",
          golongan: "III/a",
          tglMulai: hari(2018, 4, 1),
          tglSelesai: hari(2022, 6, 30),
        },
        {
          pegawaiId: pegawaiSaya,
          unitKerjaId: unitA,
          jabatan: "Statistisi Ahli Madya",
          golongan: "III/c",
          tglMulai: hari(2022, 7, 1),
          tglSelesai: null,
        },
      ],
    });

    // Dokumen: satu di antaranya soft-delete.
    const dokumen = await prisma.dokumenKepegawaian.createManyAndReturn({
      data: [
        {
          pegawaiId: pegawaiSaya,
          jenis: "IJAZAH",
          nama: `Ijazah S2 ${runId}`,
          fileUrl: `/t3s/ijazah-${runId}.pdf`,
          uploadedAt: hari(2023, 1, 10),
        },
        {
          pegawaiId: pegawaiSaya,
          jenis: "SK_MUTASI",
          nama: `SK Mutasi ${runId}`,
          fileUrl: `/t3s/sk-${runId}.pdf`,
          uploadedAt: hari(2024, 2, 20),
        },
        {
          pegawaiId: pegawaiSaya,
          jenis: "LAINNYA",
          nama: `Dihapus ${runId}`,
          fileUrl: `/t3s/hapus-${runId}.pdf`,
          uploadedAt: hari(2025, 3, 30),
          deletedAt: hari(2025, 4, 1),
        },
      ],
    });
    dokumenIds.push(...dokumen.map((d) => d.id));

    // Penetapan PAK: dua baris, satu dengan relasi golongan, satu tanpa.
    const pak = await prisma.penetapanPak.createManyAndReturn({
      data: [
        {
          pegawaiId: pegawaiSaya,
          golonganId: null,
          tanggalPak: hari(2022, 1, 1),
          periodeAkhir: hari(2021, 12, 31),
          nilaiAkKumulatif: 150,
          nilaiPakLama: 100,
          nilaiAkIntegrasi: 12.5,
          pegawaiNipSnapshot: `t3s-saya-${runId}`,
          pegawaiNamaSnapshot: `Pegawai Saya ${runId}`,
          golonganKodeSnapshot: "III/a",
        },
        {
          pegawaiId: pegawaiSaya,
          golonganId: golongan.id,
          tanggalPak: hari(2024, 1, 1),
          periodeAkhir: hari(2023, 12, 31),
          nilaiAkKumulatif: 200,
          nilaiPakLama: 130,
          nilaiAkIntegrasi: 20,
          pegawaiNipSnapshot: `t3s-saya-${runId}`,
          pegawaiNamaSnapshot: `Pegawai Saya ${runId}`,
          golonganKodeSnapshot: "III/c",
        },
      ],
    });
    pakIds.push(...pak.map((p) => p.id));

    // Usulan terbaru: dua baris terminal (hindari batas satu usulan aktif
    // per pegawai) dengan createdAt berbeda.
    const usulLama = randomUUID();
    const usulBaru = randomUUID();
    usulanIds.push(usulLama, usulBaru);
    await prisma.usulanKenaikanPangkat.createMany({
      data: [
        {
          id: usulLama,
          pegawaiId: pegawaiSaya,
          akSaatUsul: 10,
          statusAk: false,
          pegawaiNipSnapshot: `t3s-saya-${runId}`,
          pegawaiNamaSnapshot: `Pegawai Saya ${runId}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: hari(2023, 1, 1),
          createdAt: hari(2023, 1, 1),
          statusUsulan: "DITOLAK",
          catatanVerifikator: "usulan lama",
        },
        {
          id: usulBaru,
          pegawaiId: pegawaiSaya,
          akSaatUsul: 40,
          statusAk: true,
          golonganAwalId: golongan.id,
          golonganTujuanId: null,
          pegawaiNipSnapshot: `t3s-saya-${runId}`,
          pegawaiNamaSnapshot: `Pegawai Saya ${runId}`,
          periodeNamaSnapshot: `Periode Saya ${runId}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: hari(2025, 1, 1),
          createdAt: hari(2025, 1, 1),
          statusUsulan: "DIUSULKAN",
          catatanVerifikator: "menunggu verifikasi",
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.dokumenKepegawaian.deleteMany({ where: { id: { in: dokumenIds } } });
    await prisma.riwayatJabatan.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.usulanKenaikanPangkat.deleteMany({
      where: { pegawaiId: { in: pegawaiIds } },
    });
    await prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.golongan.deleteMany({ where: { kode: { contains: runId } } });
    await prisma.jenjangJabatan.deleteMany({ where: { nama: { contains: runId } } });
    await prisma.unitKerja.deleteMany({ where: { code: { contains: runId } } });
    await prisma.$disconnect();
  });

  describe("findProfilSaya", () => {
    it("memetakan profil lengkap termasuk relasi golongan dan jenjang", async () => {
      const p = await repo.findProfilSaya(pegawaiSaya);
      expect(p).toMatchObject({
        namaLengkap: `Pegawai Saya ${runId}`,
        nip: `t3s-saya-${runId}`,
        nipBps: `t3s-bps-${runId}`,
        jabatan: "Statistisi Ahli Madya",
        unitKerjaNama: `Unit Saya ${runId}`,
        golongan: "III/c",
        golonganKode: `t3s-gol-${runId}`,
        jenjangNama: `Ahli Madya ${runId}`,
        statusKepegawaian: "PNS",
        status: "AKTIF",
        tempatLahir: `Kota Saya ${runId}`,
        jenisKelamin: "PR",
        agama: "Islam",
        pendidikanTerakhir: "S2",
      });
      expect(p?.tanggalLahir).toEqual(hari(1990, 5, 15));
      expect(p?.tmtCpns).toEqual(hari(2012, 4, 1));
      expect(p?.tmtGolongan).toEqual(hari(2020, 10, 1));
      expect(p?.tmtJabatan).toEqual(hari(2022, 7, 1));
      expect(p?.tanggalMasuk).toEqual(hari(2013, 4, 1));
    });

    it("null untuk id tak dikenal dan pegawai soft-delete", async () => {
      expect(await repo.findProfilSaya(randomUUID())).toBeNull();
      expect(await repo.findProfilSaya(pegawaiHapus)).toBeNull();
    });
  });

  describe("findRiwayatJabatanPaged", () => {
    it("terurut tglMulai desc dengan mapping unit dan rentang", async () => {
      const { rows, total } = await repo.findRiwayatJabatanPaged(pegawaiSaya, 0, 10);
      expect(total).toBe(3);
      expect(rows.map((r) => r.jabatan)).toEqual([
        "Statistisi Ahli Madya",
        "Statistisi Ahli Muda",
        "Pengolah Data",
      ]);
      expect(rows[0].unitKerjaNama).toBe(`Unit Saya ${runId}`);
      expect(rows[0].tglSelesai).toBeNull();
      expect(rows[2].tglSelesai).toEqual(hari(2018, 3, 31));
    });

    it("menghormati skip/take dengan total penuh", async () => {
      const hal1 = await repo.findRiwayatJabatanPaged(pegawaiSaya, 0, 2);
      expect(hal1.total).toBe(3);
      expect(hal1.rows.map((r) => r.jabatan)).toEqual(["Statistisi Ahli Madya", "Statistisi Ahli Muda"]);
      const hal2 = await repo.findRiwayatJabatanPaged(pegawaiSaya, 2, 2);
      expect(hal2.rows.map((r) => r.jabatan)).toEqual(["Pengolah Data"]);
    });
  });

  describe("listDokumen", () => {
    it("mengecualikan dokumen soft-delete dan terurut uploadedAt desc", async () => {
      const rows = await repo.listDokumen(pegawaiSaya);
      expect(rows.map((r) => r.nama)).toEqual([`SK Mutasi ${runId}`, `Ijazah S2 ${runId}`]);
      expect(rows[0]).toMatchObject({
        jenis: "SK_MUTASI",
        fileUrl: `/t3s/sk-${runId}.pdf`,
      });
      expect((await repo.listDokumen(pegawaiKosong)).length).toBe(0);
    });
  });

  describe("findPenetapanPakPaged", () => {
    it("terurut tanggalPak desc dengan golonganKode dari relasi", async () => {
      const { rows, total } = await repo.findPenetapanPakPaged(pegawaiSaya, 0, 10);
      expect(total).toBe(2);
      expect(rows[0]).toMatchObject({
        tanggalPak: hari(2024, 1, 1),
        golonganKode: `t3s-gol-${runId}`,
        nilaiPakLama: 130,
        nilaiAkIntegrasi: 20,
      });
      expect(rows[1]).toMatchObject({ golonganKode: null, nilaiPakLama: 100 });
    });

    it("menghormati skip/take dengan total penuh", async () => {
      const satu = await repo.findPenetapanPakPaged(pegawaiSaya, 1, 1);
      expect(satu.total).toBe(2);
      expect(satu.rows.map((r) => r.tanggalPak)).toEqual([hari(2022, 1, 1)]);
    });
  });

  describe("findUsulanTerbaru", () => {
    it("mengambil usulan dengan createdAt terbaru beserta statusnya", async () => {
      const u = await repo.findUsulanTerbaru(pegawaiSaya);
      expect(u).toMatchObject({
        statusUsulan: "DIUSULKAN",
        statusAk: true,
        golonganAwalId: golonganId,
        golonganTujuanId: null,
        periodeNamaSnapshot: `Periode Saya ${runId}`,
        catatanVerifikator: "menunggu verifikasi",
      });
    });

    it("null untuk pegawai tanpa usulan", async () => {
      expect(await repo.findUsulanTerbaru(pegawaiKosong)).toBeNull();
    });
  });
});
