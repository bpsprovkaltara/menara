/**
 * Integration test PrismaDashboardQuery — perilaku nyata terhadap DB uji:
 * aktivitas audit terfilter entitas + take + urutan, join nama pegawai
 * (ak bulanan/usulan), agenda pensiun (status, soft-delete, scope kosong []),
 * hitungan periode aktif & usulan siap verifikasi per scope, daftar satker
 * (kodeBps, soft-delete, urutan), dan agregat SDM.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaDashboardQuery } from "@/infrastructure/database/repositories/PrismaDashboardQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const runId = randomUUID().slice(0, 8);
const jam = (menit: number) => new Date(Date.UTC(2035, 0, 1, 0, menit));

describeRunIf(databaseUrlUji)("PrismaDashboardQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaDashboardQuery;

  let unitSatu: string;
  let unitDua: string;
  let pegawaiA1: string;
  let pegawaiB1: string;
  let pegawaiSoftDel: string;
  let pegawaiUsulSatu: string;
  let pegawaiUsulDua: string;
  let akId: string;
  let usulanIdSatu: string;
  let usulanIdDua: string;
  const namaSuffix = `Dash ${runId}`;
  const pegawaiIds: string[] = [];
  const auditIds: string[] = [];
  const entityUsulan: string[] = [];

  /** Nama pegawai berkas ini selalu memuat `namaSuffix` agar mudah difilter. */
  async function buatPegawai(nama: string, unitKerjaId: string, over: Record<string, unknown> = {}) {
    const id = randomUUID();
    pegawaiIds.push(id);
    await prisma.pegawai.create({
      data: {
        id,
        unitKerjaId,
        nip: `t3d-${id.slice(0, 8)}-${runId}`,
        namaLengkap: nama,
        email: `t3d-${id.slice(0, 8)}-${runId}@uji.invalid`,
        jabatan: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
        tanggalMasuk: jam(0),
        ...over,
      },
    });
    return id;
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaDashboardQuery(prisma);

    unitSatu = randomUUID();
    unitDua = randomUUID();
    await prisma.unitKerja.createMany({
      data: [
        {
          id: unitSatu,
          code: `t3d-u1-${runId}`,
          name: `Satker Dash Satu ${runId}`,
          kodeBps: `55001${runId}`,
          jenisSatker: "PROVINSI",
        },
        {
          id: unitDua,
          code: `t3d-u2-${runId}`,
          name: `Satker Dash Dua ${runId}`,
          kodeBps: `55002${runId}`,
        },
      ],
    });

    pegawaiA1 = await buatPegawai(`Agenda A1 ${namaSuffix}`, unitSatu, {
      status: "AKTIF",
      tanggalLahir: new Date(Date.UTC(1970, 0, 1)),
      jenisKelamin: "LK",
      statusKepegawaian: "PNS",
    });
    await buatPegawai(`Agenda A2 ${namaSuffix}`, unitSatu, {
      status: "CUTI",
      tanggalLahir: new Date(Date.UTC(1972, 0, 1)),
      jenisKelamin: "PR",
    });
    pegawaiB1 = await buatPegawai(`Agenda B1 ${namaSuffix}`, unitDua, {
      status: "AKTIF",
      tanggalLahir: new Date(Date.UTC(1974, 0, 1)),
    });
    await buatPegawai(`Agenda Pensiun ${namaSuffix}`, unitSatu, {
      status: "PENSIUN",
      tanggalLahir: new Date(Date.UTC(1960, 0, 1)),
    });
    await buatPegawai(`Agenda NonAktif ${namaSuffix}`, unitSatu, {
      status: "NON_AKTIF",
      tanggalLahir: new Date(Date.UTC(1965, 0, 1)),
    });
    await buatPegawai(`Agenda TanpaLahir ${namaSuffix}`, unitSatu, {
      status: "AKTIF",
      tanggalLahir: null,
    });
    pegawaiSoftDel = await buatPegawai(`Agenda SoftDel ${namaSuffix}`, unitSatu, {
      status: "AKTIF",
      tanggalLahir: new Date(Date.UTC(1976, 0, 1)),
      deletedAt: jam(0),
    });

    // Audit log milik berkas ini: dua entitas dashboard + satu entitas lain
    // (paling baru — harus tetap tersaring keluar).
    for (const [entity, entityId, menit] of [
      ["usulan_kp", "ent-u1", 10],
      ["ak_bulanan", "ent-ak1", 20],
      ["usulan_kp", "ent-u2", 30],
      ["unit_kerja", "ent-tk", 40], // bukan entitas dashboard
    ] as const) {
      const id = randomUUID();
      auditIds.push(id);
      await prisma.auditLog.create({
        data: {
          id,
          entity,
          entityId: `${entityId}-${runId}`,
          action: "UPDATE",
          actorId: null,
          occurredAt: jam(menit),
        },
      });
    }

    // Baris ak bulanan & usulan untuk join nama pegawai.
    pegawaiUsulSatu = await buatPegawai(`Usul Satu ${namaSuffix}`, unitSatu);
    pegawaiUsulDua = await buatPegawai(`Usul Dua ${namaSuffix}`, unitDua);
    akId = randomUUID();
    await prisma.akBulanan.create({
      data: {
        id: akId,
        pegawaiId: pegawaiA1,
        tahun: 2099,
        bulan: 1,
        akFinal: 1,
        sumberAk: "MANUAL",
      },
    });
    usulanIdSatu = randomUUID();
    usulanIdDua = randomUUID();
    entityUsulan.push(usulanIdSatu, usulanIdDua);
    await prisma.usulanKenaikanPangkat.createMany({
      data: [
        {
          id: usulanIdSatu,
          pegawaiId: pegawaiUsulSatu,
          akSaatUsul: 1,
          statusAk: false,
          pegawaiNipSnapshot: `nip-${usulanIdSatu}`,
          pegawaiNamaSnapshot: `Usul Satu ${namaSuffix}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: jam(0),
          statusUsulan: "SIAP_VERIFIKASI",
        },
        {
          id: usulanIdDua,
          pegawaiId: pegawaiUsulDua,
          akSaatUsul: 1,
          statusAk: false,
          pegawaiNipSnapshot: `nip-${usulanIdDua}`,
          pegawaiNamaSnapshot: `Usul Dua ${namaSuffix}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: jam(0),
          statusUsulan: "SIAP_VERIFIKASI",
        },
      ],
    });

    // Periode KP aktif + non-aktif.
    await prisma.periodeKenaikanPangkat.createMany({
      data: [
        {
          tahun: 2180,
          nama: `Periode Dash Aktif ${runId}`,
          tanggalEfektif: new Date(Date.UTC(2180, 3, 1)),
          aktif: true,
        },
        {
          tahun: 2181,
          nama: `Periode Dash Mati ${runId}`,
          tanggalEfektif: new Date(Date.UTC(2181, 3, 1)),
          aktif: false,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { id: { in: auditIds } } });
    await prisma.akBulanan.deleteMany({ where: { id: akId } });
    await prisma.usulanKenaikanPangkat.deleteMany({
      where: { id: { in: entityUsulan } },
    });
    await prisma.periodeKenaikanPangkat.deleteMany({
      where: { nama: { contains: runId } },
    });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.unitKerja.deleteMany({ where: { code: { contains: runId } } });
    await prisma.$disconnect();
  });

  describe("listAktivitasAudit", () => {
    it("hanya entitas ak_bulanan/usulan_kp, terurut occurredAt desc, dibatasi take", async () => {
      const rows = await repo.listAktivitasAudit(2);
      // Baris unit_kerja terbaru tersaring keluar meski paling baru.
      expect(rows).toHaveLength(2);
      expect(rows.every((r) => r.entity === "usulan_kp" || r.entity === "ak_bulanan")).toBe(true);
      // Dua baris termuda milik berkas ini: ent-u2 (menit 30) lalu ent-ak1 (menit 20).
      expect(rows[0]).toMatchObject({ entity: "usulan_kp", entityId: `ent-u2-${runId}` });
      expect(rows[1]).toMatchObject({ entity: "ak_bulanan", entityId: `ent-ak1-${runId}` });
      expect(rows[0].occurredAt >= rows[1].occurredAt).toBe(true);
    });
  });

  describe("listNamaPegawaiAkBulanan / listNamaPegawaiUsulan", () => {
    it("daftar kosong mengembalikan [] tanpa query", async () => {
      expect(await repo.listNamaPegawaiAkBulanan([])).toEqual([]);
      expect(await repo.listNamaPegawaiUsulan([])).toEqual([]);
    });

    it("memetakan id entitas ke nama pegawai pemiliknya", async () => {
      const ak = await repo.listNamaPegawaiAkBulanan([akId]);
      expect(ak).toEqual([{ id: akId, namaPegawai: `Agenda A1 ${namaSuffix}` }]);

      const usulan = await repo.listNamaPegawaiUsulan([usulanIdSatu, usulanIdDua]);
      const nama = new Map(usulan.map((r) => [r.id, r.namaPegawai]));
      expect(nama.get(usulanIdSatu)).toBe(`Usul Satu ${namaSuffix}`);
      expect(nama.get(usulanIdDua)).toBe(`Usul Dua ${namaSuffix}`);
    });
  });

  describe("listNamaPegawaiByIds", () => {
    it("mengembalikan nama untuk id yang cocok dan menyaring scope unit", async () => {
      expect(await repo.listNamaPegawaiByIds([])).toEqual([]);

      const tanpaScope = await repo.listNamaPegawaiByIds([pegawaiA1, pegawaiB1]);
      expect(tanpaScope.map((p) => p.namaLengkap).sort()).toEqual([
        `Agenda A1 ${namaSuffix}`,
        `Agenda B1 ${namaSuffix}`,
      ]);

      const scoped = await repo.listNamaPegawaiByIds([pegawaiA1, pegawaiB1], [unitSatu]);
      expect(scoped.map((p) => p.namaLengkap)).toEqual([`Agenda A1 ${namaSuffix}`]);
    });

    it("tidak menyaring soft-delete — pegawai terhapus tetap terambil", async () => {
      // Perilaku aktual: query ini tanpa filter deletedAt.
      const rows = await repo.listNamaPegawaiByIds([pegawaiSoftDel]);
      expect(rows.map((p) => p.namaLengkap)).toEqual([`Agenda SoftDel ${namaSuffix}`]);
    });
  });

  describe("listPegawaiAktifPensiun", () => {
    it("hanya AKTIF/CUTI dengan tanggal lahir dan belum soft-delete", async () => {
      const rows = await repo.listPegawaiAktifPensiun();
      const milikFile = rows.filter((r) => r.namaLengkap.endsWith(namaSuffix));
      expect(milikFile.map((r) => r.namaLengkap).sort()).toEqual([
        `Agenda A1 ${namaSuffix}`,
        `Agenda A2 ${namaSuffix}`,
        `Agenda B1 ${namaSuffix}`,
      ]);
      const a1 = milikFile.find((r) => r.namaLengkap === `Agenda A1 ${namaSuffix}`);
      expect(a1).toMatchObject({
        jenisJabatan: "FUNGSIONAL",
        tanggalLahir: new Date(Date.UTC(1970, 0, 1)),
        unitKerja: { name: `Satker Dash Satu ${runId}` },
      });
    });

    it("menyaring scope unit dan scope kosong [] menghasilkan daftar kosong", async () => {
      const scoped = await repo.listPegawaiAktifPensiun([unitSatu]);
      const milikFile = scoped.filter((r) => r.namaLengkap.endsWith(namaSuffix));
      expect(milikFile.map((r) => r.namaLengkap).sort()).toEqual([
        `Agenda A1 ${namaSuffix}`,
        `Agenda A2 ${namaSuffix}`,
      ]);

      expect(await repo.listPegawaiAktifPensiun([])).toEqual([]);
    });
  });

  describe("listPeriodeKpMendatang", () => {
    it("hanya periode aktif dalam rentang, jumlah usulan mengikuti scope", async () => {
      const periode = await prisma.periodeKenaikanPangkat.findFirstOrThrow({
        where: { nama: `Periode Dash Aktif ${runId}` },
      });
      await prisma.usulanKenaikanPangkat.updateMany({
        where: { id: { in: entityUsulan } },
        data: { periodeId: periode.id },
      });
      const rentang = {
        dari: new Date(Date.UTC(2180, 0, 1)),
        sampai: new Date(Date.UTC(2181, 11, 31)),
      };
      const jumlah = async (scope?: string[]) =>
        (await repo.listPeriodeKpMendatang(rentang, scope)).map((p) => [p.nama, p.jumlahUsulan]);

      expect(await jumlah()).toEqual([[periode.nama, 2]]);
      expect(await jumlah([unitSatu])).toEqual([[periode.nama, 1]]);
      expect(await jumlah([])).toEqual([[periode.nama, 0]]);
      expect(
        await repo.listPeriodeKpMendatang({ ...rentang, dari: new Date(Date.UTC(2180, 5, 1)) }),
      ).toEqual([]);
    });
  });

  describe("countPeriodeKpAktif & countUsulanSiapVerifikasi", () => {
    it("menghitung periode aktif dan usulan siap verifikasi sesuai scope", async () => {
      const periodeAktif = await repo.countPeriodeKpAktif();
      const milikFile = await prisma.periodeKenaikanPangkat.count({
        where: { nama: { contains: runId }, aktif: true },
      });
      expect(periodeAktif).toBeGreaterThanOrEqual(milikFile);
      expect(milikFile).toBe(1);

      // Dua usulan SIAP_VERIFIKASI milik berkas ini: satu unitSatu, satu unitDua.
      const globalSemua = await repo.countUsulanSiapVerifikasi();
      const cekGlobal = await prisma.usulanKenaikanPangkat.count({
        where: { id: { in: entityUsulan } },
      });
      expect(globalSemua).toBeGreaterThanOrEqual(cekGlobal);

      const scopedSatu = await repo.countUsulanSiapVerifikasi([unitSatu]);
      const cekSatu = await prisma.usulanKenaikanPangkat.count({
        where: {
          id: { in: entityUsulan },
          pegawai: { unitKerjaId: unitSatu },
        },
      });
      expect(scopedSatu).toBeGreaterThanOrEqual(cekSatu);
      expect(cekSatu).toBe(1);

      // Scope kosong [] sah: nol, bukan tanpa batas.
      expect(await repo.countUsulanSiapVerifikasi([])).toBe(0);
    });
  });

  describe("listSatker & listPegawaiAgregat", () => {
    it("satker: hanya kodeBps terisi, belum soft-delete, terurut kodeBps asc", async () => {
      const semua = await repo.listSatker();
      const milikFile = semua.filter((r) => r.name.endsWith(runId));
      expect(milikFile.map((r) => r.kodeBps)).toEqual([`55001${runId}`, `55002${runId}`]);
      expect(milikFile.map((r) => r.jenisSatker)).toEqual(["PROVINSI", null]);
      expect(milikFile.map((r) => r.name)).toEqual([
        `Satker Dash Satu ${runId}`,
        `Satker Dash Dua ${runId}`,
      ]);

      const scoped = await repo.listSatker([unitSatu]);
      expect(scoped.filter((r) => r.name.endsWith(runId)).map((r) => r.name)).toEqual([
        `Satker Dash Satu ${runId}`,
      ]);

      expect(await repo.listSatker([])).toEqual([]);
    });

    it("agregat: hanya AKTIF/CUTI yang belum soft-delete, menyaring scope, scope [] kosong", async () => {
      const semua = await repo.listPegawaiAgregat();
      const milikFile = semua.filter((r) => r.jabatan === "Statistisi" && (r.unitKerjaId === unitSatu || r.unitKerjaId === unitDua));
      expect(milikFile.length).toBe(6); // PENSIUN, NON_AKTIF, dan soft-delete tersaring
      const a1 = milikFile.find(
        (r) => r.unitKerjaId === unitSatu && r.jenisKelamin === "LK"
      );
      expect(a1).toMatchObject({
        statusKepegawaian: "PNS",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
      });

      const scoped = await repo.listPegawaiAgregat([unitDua]);
      expect(scoped.every((r) => r.unitKerjaId === unitDua)).toBe(true);

      expect(await repo.listPegawaiAgregat([])).toEqual([]);
    });
  });
});
