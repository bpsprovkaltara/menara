/**
 * Integration test PrismaAbkQuery (kelompok G2 — perencanaan/ABK). Menegaskan
 * snapshot rekap ter-scoped (satkerId/satkerIds dan interaksinya), penyaringan
 * konflik historis (hanya sumber != satker pegawai saat ini, dengan fallback
 * kodeBpsSumber = id satker bila kodeBps null), mapping formasi rekomendasi
 * lewat relasi jabatan, dan query pendukung SaranPromosi (jenjang, periode,
 * rencana, formasi per jenjang, periode KP aktif).
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaAbkQuery } from "@/infrastructure/database/repositories/PrismaAbkQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const sfx = randomUUID().slice(0, 8);
const tanggal = (iso: string) => new Date(iso);
/** NIP palsu 18 digit — data sintetis, bukan PII nyata. */
const nipAcak = (suffix: string) => `9${String(Date.now())}${suffix}`.padEnd(18, "0").slice(0, 18);

describeRunIf(databaseUrlUji)("PrismaAbkQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let q: PrismaAbkQuery;
  // satkerA sengaja tanpa kodeBps — untuk uji fallback kodeBpsSumber = id satker.
  let satkerA: string;
  let satkerB: string;
  let kodeBpsB: string;
  let jenjangX: string;
  let jabatanA: string;
  let jabatanB: string;
  let F1: string; let F2: string; let F3: string;
  let P1: string; let P2: string; let P3: string; let P4: string; let P5: string;
  let T1: string;
  let nip1: string;
  const periodeDibuat: string[] = [];
  let periode1: string; let periode2: string;
  let predikatDibuat = false;
  let baikId: string;
  let periodeKpAktif: string;
  let periodeKpNonaktif: string;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    q = new PrismaAbkQuery(prisma);
    satkerA = (await prisma.unitKerja.create({ data: { code: `g2ab-${sfx}-a`, name: `Satker A ${sfx}` } })).id;
    kodeBpsB = `y${sfx}`;
    satkerB = (await prisma.unitKerja.create({ data: { code: `g2ab-${sfx}-b`, name: `Satker B ${sfx}`, kodeBps: kodeBpsB } })).id;
    jenjangX = (await prisma.jenjangJabatan.create({ data: { nama: `Ahli Pertama ${sfx}`, kategori: "KEAHLIAN", koefisienTahunan: 12.5 } })).id;
    jabatanA = (await prisma.jabatan.create({ data: { nama: `Statistisi Ahli Pertama ${sfx}`, rumpun: `Statistisi ${sfx}`, jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjangX } })).id;
    jabatanB = (await prisma.jabatan.create({ data: { nama: `Pengolah Data ${sfx}`, rumpun: `Pengolah Data ${sfx}`, jenisJabatan: "PELAKSANA" } })).id;
    F1 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanA } })).id;
    F2 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanB, deletedAt: new Date() } })).id;
    F3 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerB, jabatanId: jabatanA } })).id;
    await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F1, tahun: 2031, kebutuhan: 4 } });
    await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F2, tahun: 2031, kebutuhan: 9 } });
    await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F3, tahun: 2031, kebutuhan: 2 } });

    const buatPegawai = (data: Record<string, unknown>) =>
      prisma.pegawai.create({ data: { jabatan: "Staf Uji", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: tanggal("2020-01-01"), statusKepegawaian: "PNS", ...data } as never });
    nip1 = nipAcak("1");
    P1 = (await buatPegawai({ nip: nip1, namaLengkap: `Agus ABK ${sfx}`, email: `g2ab-a-${sfx}@uji.local`, unitKerjaId: satkerA, jenjangJabatanId: jenjangX })).id;
    P2 = (await buatPegawai({ nip: nipAcak("2"), namaLengkap: `Budi ABK ${sfx}`, email: `g2ab-b-${sfx}@uji.local`, unitKerjaId: satkerA })).id;
    P3 = (await buatPegawai({ nip: nipAcak("3"), namaLengkap: `Cici ABK ${sfx}`, email: `g2ab-c-${sfx}@uji.local`, unitKerjaId: satkerB, jenjangJabatanId: jenjangX })).id;
    P4 = (await buatPegawai({ nip: nipAcak("4"), namaLengkap: `Hadi ABK ${sfx}`, email: `g2ab-d-${sfx}@uji.local`, unitKerjaId: satkerA, deletedAt: new Date() })).id;
    P5 = (await buatPegawai({ nip: nipAcak("5"), namaLengkap: `Ira ABK ${sfx}`, email: `g2ab-e-${sfx}@uji.local`, unitKerjaId: satkerA, status: "NON_AKTIF" })).id;

    T1 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F1, pegawaiId: P1, statusPengisian: "DEFINITIF", tglMulai: tanggal("2030-01-01"), tglSelesai: null } })).id;

    // Observasi konflik historis: O1 (sumber != satker P1) tampil; O2 (sumber ==
    // satker P1) redam; O3 milik P3 untuk scope satkerB.
    await prisma.abkConflictObservation.create({ data: { pegawaiId: P1, satkerSumberId: satkerB, namaJabatanSumber: `Pengolah Data Lama ${sfx}`, sourceRow: 1, workbook: "uji.xlsx", regulation: "uji", observedUnitKerjaId: satkerB } });
    await prisma.abkConflictObservation.create({ data: { pegawaiId: P1, satkerSumberId: satkerA, namaJabatanSumber: `Sumber Sendiri ${sfx}`, sourceRow: 2, workbook: "uji.xlsx", regulation: "uji", observedUnitKerjaId: satkerA } });
    await prisma.abkConflictObservation.create({ data: { pegawaiId: P3, satkerSumberId: satkerA, namaJabatanSumber: `Asal Satker A ${sfx}`, sourceRow: 3, workbook: "uji.xlsx", regulation: "uji", observedUnitKerjaId: satkerA } });

    // Predikat "Baik" dan periode global — hanya buat bila belum ada.
    const baik = await prisma.predikatSkp.findFirst({ where: { nama: "Baik" } });
    if (baik) baikId = baik.id;
    else {
      baikId = (await prisma.predikatSkp.create({ data: { nama: "Baik", nilaiSkp: 80, pengali: 1 } })).id;
      predikatDibuat = true;
    }
    for (const [semester, idKey] of [[1, "periode1"], [2, "periode2"]] as const) {
      const ada = await prisma.periodePerencanaan.findFirst({ where: { tahun: 2031, semester } });
      const id = ada?.id ?? (await prisma.periodePerencanaan.create({
        data: { tahun: 2031, semester, tanggalMulai: tanggal("2031-01-01"), tanggalSelesai: tanggal(semester === 1 ? "2031-06-30" : "2031-12-31") },
      })).id;
      if (idKey === "periode1") periode1 = id; else periode2 = id;
      if (!ada) periodeDibuat.push(id);
    }
    await prisma.rencanaPenugasan.create({
      data: { tahun: 2031, jenis: "MUTASI", pegawaiId: P1, formasiJabatanId: F3, periodeId: periode1, tanggalEfektif: tanggal("2031-07-01"), jumlah: 1 },
    });
    await prisma.rencanaPenugasan.create({
      data: { tahun: 2031, jenis: "MUTASI", pegawaiId: P1, formasiJabatanId: F1, periodeId: periode2, tanggalEfektif: tanggal("2031-08-01"), jumlah: 1, deletedAt: new Date() },
    });
    periodeKpAktif = (await prisma.periodeKenaikanPangkat.create({ data: { tahun: 2031, nama: `Periode KP Uji ${sfx}`, tanggalEfektif: tanggal("2031-04-01"), aktif: true } })).id;
    periodeKpNonaktif = (await prisma.periodeKenaikanPangkat.create({ data: { tahun: 2031, nama: `Periode KP Nonaktif ${sfx}`, tanggalEfektif: tanggal("2031-10-01"), aktif: false } })).id;
  });

  afterAll(async () => {
    if (!prisma) return;
    // Riwayat transisi menahan observasi (FK Restrict) — hapus riwayat dulu.
    await prisma.abkConflictTransition.deleteMany({ where: { observation: { pegawaiId: { in: [P1, P2, P3, P4, P5] } } } });
    await prisma.abkConflictObservation.deleteMany({ where: { pegawaiId: { in: [P1, P2, P3, P4, P5] } } });
    await prisma.rencanaPenugasan.deleteMany({ where: { pegawaiId: P1 } });
    if (periodeDibuat.length > 0) {
      await prisma.periodePerencanaan.deleteMany({ where: { id: { in: periodeDibuat } } });
    }
    if (predikatDibuat) await prisma.predikatSkp.deleteMany({ where: { id: baikId } });
    await prisma.periodeKenaikanPangkat.deleteMany({ where: { id: { in: [periodeKpAktif, periodeKpNonaktif] } } });
    await prisma.penugasanJabatan.deleteMany({ where: { id: T1 } });
    await prisma.kebutuhanPegawai.deleteMany({ where: { formasiJabatanId: { in: [F1, F2, F3] } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: [P1, P2, P3, P4, P5] } } });
    await prisma.formasiJabatan.deleteMany({ where: { id: { in: [F1, F2, F3] } } });
    await prisma.jabatan.deleteMany({ where: { id: { in: [jabatanA, jabatanB] } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangX } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: [satkerA, satkerB] } } });
    await prisma.$disconnect();
  });

  // Port IAbkQuery hanya mendeklarasikan `conflicts: Array<{ pegawaiId: string }>`;
  // runtime readAbkConflicts mengembalikan nip/kodeBpsSumber/namaJabatanSumber juga.
  type KonflikLengkap = { pegawaiId: string; nip: string; kodeBpsSumber: string; namaJabatanSumber: string };
  const konflikPenuh = (data: Awaited<ReturnType<typeof q.loadRekapData>>) => data.conflicts as unknown as KonflikLengkap[];

  it("loadRekapData ter-scoped satu satker: kebutuhan/pegawai/formasi disaring, konflik hanya yang sumbernya beda", async () => {
    const data = await q.loadRekapData({ satkerId: satkerA });
    expect(data.kebutuhan.map((k) => k.kebutuhan)).toEqual([4]); // F2 (formasi terhapus) tidak ikut
    expect(data.kebutuhan[0].formasiJabatan.satker).toEqual({ id: satkerA, name: `Satker A ${sfx}`, kodeBps: null });
    expect(data.pegawai.map((p) => p.id).sort()).toEqual([P1, P2].sort()); // P4 terhapus, P5 nonaktif
    expect(data.formasi.map((f) => f.id)).toEqual([F1]);
    expect(data.penugasan.filter((t) => t.id === T1)).toHaveLength(1);
    // Hanya observasi O1 (satkerSumber satkerB ≠ satkerA) yang tampil; O2 redam.
    expect(konflikPenuh(data)).toEqual([{
      pegawaiId: P1, nip: nip1, kodeBpsSumber: kodeBpsB, namaJabatanSumber: `Pengolah Data Lama ${sfx}`,
    }]);
  });

  it("loadRekapData scope satkerIds: konflik dihitung atas pegawai dalam scope, fallback kodeBpsSumber = id satker", async () => {
    const data = await q.loadRekapData({ satkerIds: [satkerB] });
    expect(data.pegawai.map((p) => p.id)).toEqual([P3]);
    expect(data.kebutuhan.map((k) => k.kebutuhan)).toEqual([2]);
    expect(data.formasi.map((f) => f.id)).toEqual([F3]);
    // satkerA tidak punya kodeBps → kodeBpsSumber jatuh ke id satker.
    expect(konflikPenuh(data)).toEqual([{
      pegawaiId: P3, nip: expect.any(String), kodeBpsSumber: satkerA, namaJabatanSumber: `Asal Satker A ${sfx}`,
    }]);
  });

  it("loadRekapData: satkerId dan satkerIds digabung dengan AND — scope saling lepas menghasilkan kosong", async () => {
    const lepas = await q.loadRekapData({ satkerId: satkerA, satkerIds: [satkerB] });
    expect(lepas.pegawai).toEqual([]);
    expect(lepas.kebutuhan).toEqual([]);
    expect(lepas.formasi).toEqual([]);
    expect(lepas.conflicts).toEqual([]);
    const sama = await q.loadRekapData({ satkerId: satkerA, satkerIds: [satkerA] });
    expect(sama.pegawai.map((p) => p.id).sort()).toEqual([P1, P2].sort());
  });

  it("findFormasiUntukRekomendasi memetakan proyeksi katalog dan menolak formasi terhapus", async () => {
    const formasi = await q.findFormasiUntukRekomendasi(F1);
    expect(formasi).toMatchObject({
      id: F1, satkerId: satkerA, jabatanId: jabatanA,
      namaJabatan: `Statistisi Ahli Pertama ${sfx}`, jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: jenjangX, deletedAt: null,
    });
    expect(await q.findFormasiUntukRekomendasi(F2)).toBeNull();
    expect(await q.findFormasiUntukRekomendasi(randomUUID())).toBeNull();
  });

  it("findKandidatPenugasan: pegawai aktif tanpa penugasan berjalan, hitungan aktif 0", async () => {
    const rows = await q.findKandidatPenugasan(satkerA, 10);
    expect(rows.map((r) => r.id)).toEqual([P2]); // P1 sedang aktif di F1
    expect(rows[0]).toMatchObject({
      unitKerjaId: satkerA, namaLengkap: `Budi ABK ${sfx}`, activeAssignmentCount: 0, jabatanPenugasan: null,
    });
  });

  it("findPegawaiBerjenjang hanya pegawai aktif berjenjang, difilter unit/ids", async () => {
    const perUnit = await q.findPegawaiBerjenjang({ unitKerjaIds: [satkerA] });
    expect(perUnit.map((p) => p.id)).toEqual([P1]); // P2 tanpa jenjang
    expect(perUnit[0].jenjangJabatanId).toBe(jenjangX);
    const perIds = await q.findPegawaiBerjenjang({ pegawaiIds: [P3] });
    expect(perIds.map((p) => p.id)).toEqual([P3]);
  });

  it("listJenjang dan findPredikatBaikId mengembalikan referensi yang benar", async () => {
    const rows = (await q.listJenjang()).filter((j) => j.id === jenjangX);
    expect(rows).toEqual([{ id: jenjangX, nama: `Ahli Pertama ${sfx}`, kategori: "KEAHLIAN", koefisienTahunan: 12.5 }]);
    expect(await q.findPredikatBaikId()).toEqual({ id: baikId });
  });

  it("findPeriodeByTuples: input kosong langsung [], tuple dipetakan per (tahun, semester)", async () => {
    expect(await q.findPeriodeByTuples([])).toEqual([]);
    const rows = (await q.findPeriodeByTuples([{ tahun: 2031, semester: 1 }, { tahun: 2031, semester: 2 }]))
      .filter((p) => [periode1, periode2].includes(p.id));
    expect(rows.map((p) => [p.tahun, p.semester]).sort()).toEqual([[2031, 1], [2031, 2]]);
  });

  it("findRencanaByPegawaiIds: hanya rencana hidup, input kosong langsung []", async () => {
    expect(await q.findRencanaByPegawaiIds([])).toEqual([]);
    const rows = await q.findRencanaByPegawaiIds([P1]);
    expect(rows).toEqual([{ pegawaiId: P1, tahun: 2031, periodeId: periode1 }]); // yang terhapus tidak ikut
  });

  it("findFormasiByJenjangDanSatker: formasi aktif jabatan berjenjang di satker scope; input kosong []", async () => {
    expect(await q.findFormasiByJenjangDanSatker([], [satkerA])).toEqual([]);
    expect(await q.findFormasiByJenjangDanSatker([jenjangX], [])).toEqual([]);
    const rows = await q.findFormasiByJenjangDanSatker([jenjangX], [satkerA, satkerB]);
    expect(rows.map((f) => f.id).sort()).toEqual([F1, F3].sort()); // F2 terhapus
    expect(rows.every((f) => f.jenjangJabatanId === jenjangX)).toBe(true);
    expect(rows.find((f) => f.id === F3)?.satkerId).toBe(satkerB);
  });

  it("findPeriodeKpAktif hanya periode berflag aktif", async () => {
    const rows = (await q.findPeriodeKpAktif()).filter((p) => [periodeKpAktif, periodeKpNonaktif].includes(p.id));
    expect(rows.map((p) => p.id)).toEqual([periodeKpAktif]);
    expect(rows[0]).toMatchObject({ tahun: 2031, nama: `Periode KP Uji ${sfx}` });
  });
});
