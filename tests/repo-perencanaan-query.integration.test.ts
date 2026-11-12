/**
 * Integration test PrismaPerencanaanPageQuery + PrismaPenugasanJabatanQuery
 * (kelompok G2 — perencanaan/ABK). Menegaskan hasil query nyata: mapping baris
 * silang agregat (formasi+jabatan+kebutuhan+penugasan+pegawai), filter soft
 * delete & status pegawai, deteksi multi-penugasan (findPenugasanAktual),
 * urutan (nulls first, kodeBps, nama jabatan), paginasi, dan default
 * kebutuhanTahun 0.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaPerencanaanPageQuery } from "@/infrastructure/database/repositories/PrismaPerencanaanPageQuery";
import { PrismaPenugasanJabatanQuery } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const sfx = randomUUID().slice(0, 8);
const tanggal = (iso: string) => new Date(iso);
/** NIP palsu 18 digit — data sintetis, bukan PII nyata. */
const nipAcak = (suffix: string) => `9${String(Date.now())}${suffix}`.padEnd(18, "0").slice(0, 18);

describeRunIf(databaseUrlUji)("PrismaPerencanaanPageQuery + PrismaPenugasanJabatanQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let page: PrismaPerencanaanPageQuery;
  let papan: PrismaPenugasanJabatanQuery;
  let satkerA: string;
  let satkerB: string;
  let satkerTerhapus: string;
  let kodeBpsA: string;
  let kodeBpsB: string;
  let jenjangKeahl: string;
  let jenjangKeter: string;
  let jabatanAhli: string;
  let jabatanPelaksana: string;
  let jabatanNonaktif: string;
  let F1: string; let F2: string; let F3: string; let F4: string; let F5: string;
  let P1: string; let P2: string; let P3: string; let P4: string; let P5: string; let P7: string;
  let T1: string; let T2: string; let T3: string; let T4: string; let T5: string;
  let nip1: string; let nip2: string; let nip7: string;
  const nama = (n: string) => `${n} G2 ${sfx}`;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    page = new PrismaPerencanaanPageQuery(prisma);
    papan = new PrismaPenugasanJabatanQuery(prisma);

    kodeBpsA = `z${sfx}a`;
    kodeBpsB = `z${sfx}b`;
    satkerA = (await prisma.unitKerja.create({ data: { code: `g2pq-${sfx}-a`, name: `Satker A ${sfx}`, kodeBps: kodeBpsA } })).id;
    satkerB = (await prisma.unitKerja.create({ data: { code: `g2pq-${sfx}-b`, name: `Satker B ${sfx}`, kodeBps: kodeBpsB } })).id;
    satkerTerhapus = (await prisma.unitKerja.create({
      data: { code: `g2pq-${sfx}-x`, name: `Satker X ${sfx}`, deletedAt: new Date() },
    })).id;

    jenjangKeahl = (await prisma.jenjangJabatan.create({ data: { nama: `Ahli Muda ${sfx}`, kategori: "KEAHLIAN", koefisienTahunan: 25 } })).id;
    jenjangKeter = (await prisma.jenjangJabatan.create({ data: { nama: `Pemula ${sfx}`, kategori: "KETERAMPILAN", koefisienTahunan: 1 } })).id;
    jabatanAhli = (await prisma.jabatan.create({ data: { nama: `Statistisi Ahli Muda ${sfx}`, rumpun: `Statistisi ${sfx}`, jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjangKeahl } })).id;
    jabatanPelaksana = (await prisma.jabatan.create({ data: { nama: `Pengolah Data ${sfx}`, rumpun: `Pengolah Data ${sfx}`, jenisJabatan: "PELAKSANA" } })).id;
    jabatanNonaktif = (await prisma.jabatan.create({ data: { nama: `Pranata Komputer ${sfx}`, rumpun: `Pranata ${sfx}`, jenisJabatan: "FUNGSIONAL", aktif: false, jenjangJabatanId: jenjangKeter } })).id;

    F1 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanAhli } })).id;
    F2 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanPelaksana } })).id;
    F3 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerB, jabatanId: jabatanPelaksana } })).id;
    F4 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatanNonaktif } })).id;
    F5 = (await prisma.formasiJabatan.create({ data: { satkerId: satkerB, jabatanId: jabatanAhli, deletedAt: new Date() } })).id;

    const k1 = await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F1, tahun: 2031, kebutuhan: 3 } });
    await prisma.kebutuhanPegawaiDetail.create({ data: { kebutuhanPegawaiId: k1.id, jenjangJabatanId: jenjangKeahl, jumlah: 2 } });
    await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F1, tahun: 2032, kebutuhan: 5 } });
    await prisma.kebutuhanPegawai.create({ data: { formasiJabatanId: F2, tahun: 2031, kebutuhan: 1 } });

    const buatPegawai = (data: Record<string, unknown>) =>
      prisma.pegawai.create({ data: { jabatan: "Staf Uji", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: tanggal("2020-01-01"), statusKepegawaian: "PNS", ...data } as never });
    nip1 = nipAcak("1");
    nip2 = nipAcak("2");
    nip7 = nipAcak("3");
    P1 = (await buatPegawai({ nip: nip1, namaLengkap: nama("Agus"), email: `g2pq-a-${sfx}@uji.local`, unitKerjaId: satkerA, jabatan: `Statistisi Ahli Muda ${sfx}` })).id;
    P2 = (await buatPegawai({ nip: nip2, namaLengkap: nama("Budi"), email: `g2pq-b-${sfx}@uji.local`, unitKerjaId: satkerA, jabatan: `Pengolah Data ${sfx}` })).id;
    P3 = (await buatPegawai({ nip: nipAcak("4"), namaLengkap: nama("Cici"), email: `g2pq-c-${sfx}@uji.local`, unitKerjaId: satkerB, jabatan: `Pengolah Data ${sfx}` })).id;
    P4 = (await buatPegawai({ nip: nipAcak("5"), namaLengkap: nama("Hadi"), email: `g2pq-d-${sfx}@uji.local`, unitKerjaId: satkerA, deletedAt: new Date() })).id;
    P5 = (await buatPegawai({ nip: nipAcak("6"), namaLengkap: nama("Ira"), email: `g2pq-e-${sfx}@uji.local`, unitKerjaId: satkerA, status: "NON_AKTIF" })).id;
    P7 = (await buatPegawai({ nip: nip7, namaLengkap: nama("Dewi"), email: `g2pq-f-${sfx}@uji.local`, unitKerjaId: satkerA, jabatan: `Pengolah Data ${sfx}` })).id;

    T1 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F1, pegawaiId: P1, statusPengisian: "DEFINITIF", tglMulai: tanggal("2030-01-01"), tglSelesai: null } })).id;
    // Satu penugasan aktif per pegawai (indeks parsial) — T3 adalah riwayat
    // sebelum T1, bukan penugasan aktif bersamaan.
    T3 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F2, pegawaiId: P1, statusPengisian: "PLT", tglMulai: tanggal("2029-06-01"), tglSelesai: tanggal("2029-12-31") } })).id;
    T2 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F3, pegawaiId: P3, statusPengisian: "PENUGASAN", tglMulai: tanggal("2029-01-01"), tglSelesai: tanggal("2030-06-30") } })).id;
    // T4 milik P7 (riwayatnya di F1 lewat T5) tapi duduk di formasi terhapus F5 —
    // harus disaring findPenugasanAktual. Riwayat selesai, bukan aktif, agar
    // tidak melanggar indeks satu-penugasan-aktif-per-pegawai.
    T4 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F5, pegawaiId: P7, statusPengisian: "PLT", tglMulai: tanggal("2030-03-01"), tglSelesai: tanggal("2030-06-30") } })).id;
    T5 = (await prisma.penugasanJabatan.create({ data: { formasiJabatanId: F1, pegawaiId: P7, statusPengisian: "PENUGASAN", tglMulai: tanggal("2029-05-01"), tglSelesai: tanggal("2030-12-31") } })).id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.penugasanJabatan.deleteMany({ where: { id: { in: [T1, T2, T3, T4, T5] } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: [P1, P2, P3, P4, P5, P7] } } });
    await prisma.kebutuhanPegawai.deleteMany({ where: { formasiJabatanId: { in: [F1, F2, F3, F4, F5] } } });
    await prisma.formasiJabatan.deleteMany({ where: { id: { in: [F1, F2, F3, F4, F5] } } });
    await prisma.jabatan.deleteMany({ where: { id: { in: [jabatanAhli, jabatanPelaksana, jabatanNonaktif] } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: { in: [jenjangKeahl, jenjangKeter] } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: [satkerA, satkerB, satkerTerhapus] } } });
    await prisma.$disconnect();
  });

  it("findFormasiHeader memetakan satker+jabatan+jenjang dan menolak formasi terhapus", async () => {
    const header = await page.findFormasiHeader(F1);
    expect(header).toEqual({
      id: F1, satkerId: satkerA, jabatanId: jabatanAhli,
      satkerNama: `Satker A ${sfx}`, satkerKodeBps: kodeBpsA,
      jabatanNama: `Statistisi Ahli Muda ${sfx}`, jenisJabatan: "FUNGSIONAL",
      jenjangNama: `Ahli Muda ${sfx}`,
    });
    // Jabatan tanpa jenjang → jenjangNama null.
    expect((await page.findFormasiHeader(F2))?.jenjangNama).toBeNull();
    expect(await page.findFormasiHeader(F5)).toBeNull(); // soft-deleted
    expect(await page.findFormasiHeader(randomUUID())).toBeNull();
  });

  it("findKebutuhanPaged: urut tahun asc, detail per jenjang, terpaginasi", async () => {
    const hasil = await page.findKebutuhanPaged(F1, 0, 10);
    expect(hasil.total).toBe(2);
    expect(hasil.rows.map((r) => r.tahun)).toEqual([2031, 2032]);
    expect(hasil.rows[0]).toMatchObject({ tahun: 2031, kebutuhan: 3 });
    expect(hasil.rows[0].detail).toEqual([{ jenjangNama: `Ahli Muda ${sfx}`, jumlah: 2 }]);

    const halaman2 = await page.findKebutuhanPaged(F1, 1, 1);
    expect(halaman2.rows).toHaveLength(1);
    expect(halaman2.rows[0].tahun).toBe(2032);
    expect(halaman2.total).toBe(2);
  });

  it("findPenugasanPaged: tglSelesai nulls first lalu createdAt desc, mapping pegawai", async () => {
    const hasil = await page.findPenugasanPaged(F1, 0, 10);
    expect(hasil.total).toBe(2);
    // T1 masih aktif (tglSelesai null) → di depan; T5 sudah selesai → belakang.
    expect(hasil.rows.map((r) => r.id)).toEqual([T1, T5]);
    expect(hasil.rows[0]).toMatchObject({
      pegawaiId: P1, pegawaiNama: nama("Agus"), pegawaiNip: nip1,
      statusPengisian: "DEFINITIF", tglSelesai: null,
    });
    expect(hasil.rows[1].tglSelesai?.toISOString().slice(0, 10)).toBe("2030-12-31");
  });

  it("findPenugasanAktual: semua penugasan pegawai yang pernah mengisi formasi, kecuali formasi terhapus", async () => {
    const rows = await page.findPenugasanAktual(F1);
    const ids = rows.map((r) => r.id);
    // P1 (T1 di F1, T3 di F2) dan P7 (T5 di F1) ikut; T2 (P3 di F3) dan T4
    // (formasi F5 terhapus) tidak.
    expect(ids.sort()).toEqual([T1, T3, T5].sort());
    const t1 = rows.find((r) => r.id === T1)!;
    expect(t1.pegawai).toMatchObject({ id: P1, unitKerjaId: satkerA, status: "AKTIF", deletedAt: null, statusKepegawaian: "PNS" });
    expect(t1.formasiJabatan).toEqual({ id: F1, satkerId: satkerA });
  });

  it("listJabatanKatalogAktif hanya jabatan aktif, jenjangNama dipetakan", async () => {
    const rows = (await page.listJabatanKatalogAktif()).filter((j) => [jabatanAhli, jabatanPelaksana, jabatanNonaktif].includes(j.id));
    expect(rows.map((j) => j.id).sort()).toEqual([jabatanAhli, jabatanPelaksana].sort());
    expect(rows.find((j) => j.id === jabatanAhli)?.jenjangNama).toBe(`Ahli Muda ${sfx}`);
    expect(rows.find((j) => j.id === jabatanPelaksana)?.jenjangNama).toBeNull();
  });

  it("findKebutuhanExisting mengembalikan prefill (formasi, tahun) atau null", async () => {
    const ada = await page.findKebutuhanExisting(F1, 2031);
    expect(ada).toEqual({ tahun: 2031, kebutuhan: 3, detail: [{ jenjangJabatanId: jenjangKeahl, jumlah: 2 }] });
    expect(await page.findKebutuhanExisting(F1, 2033)).toBeNull();
  });

  it("listJenjangPerencanaan urut kategori (urutan deklarasi enum) lalu koefisien", async () => {
    const rows = await page.listJenjangPerencanaan();
    const iKeahl = rows.findIndex((j) => j.id === jenjangKeahl);
    const iKeter = rows.findIndex((j) => j.id === jenjangKeter);
    // Enum Postgres diurut menurut deklarasi (KETERAMPILAN sebelum KEAHLIAN),
    // bukan alfabetis — koefisien hanya penentu kedua.
    expect(iKeter).toBeGreaterThan(-1);
    expect(iKeter).toBeLessThan(iKeahl);
  });

  it("findPegawaiTanpaPenugasanAktif: hanya aktif, tidak terhapus, tanpa penugasan berjalan", async () => {
    const rows = await page.findPegawaiTanpaPenugasanAktif(satkerA);
    // P1 punya T1/T3 aktif; P4 terhapus; P5 nonaktif; P7 selesai (T5) → ikut; P2 kosong → ikut.
    expect(rows.map((r) => r.id)).toEqual([P2, P7]);
    expect(rows[0]).toMatchObject({ namaLengkap: nama("Budi"), nip: nip2 });
  });

  it("findSatkerOptionsByIds mengecualikan satker terhapus dan urut nama", async () => {
    const rows = await page.findSatkerOptionsByIds([satkerB, satkerA, satkerTerhapus]);
    expect(rows).toEqual([
      { id: satkerA, nama: `Satker A ${sfx}` },
      { id: satkerB, nama: `Satker B ${sfx}` },
    ]);
  });

  it("findFormasiLabels mengembalikan label kursi apa adanya (termasuk yang terhapus)", async () => {
    const rows = await page.findFormasiLabels([F1, F5]);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id === F1)).toEqual({
      id: F1, jabatanNama: `Statistisi Ahli Muda ${sfx}`, satkerNama: `Satker A ${sfx}`,
    });
    expect(rows.find((r) => r.id === F5)).toBeDefined();
  });

  it("findPegawaiRencanaPage: filter satker/search/jabatan/ids + paginasi, hanya pegawai aktif", async () => {
    const semua = await page.findPegawaiRencanaPage({ satkerIds: [satkerA], skip: 0, take: 10 });
    expect(semua.rows.map((r) => r.id)).toEqual([P1, P2, P7]); // urut namaLengkap asc
    expect(semua.total).toBe(3);
    expect(semua.rows[0].unitKerjaNama).toBe(`Satker A ${sfx}`);

    const cariNama = await page.findPegawaiRencanaPage({ satkerIds: [satkerA], search: nama("BUDI").toLowerCase(), skip: 0, take: 10 });
    expect(cariNama.rows.map((r) => r.id)).toEqual([P2]);

    const cariNip = await page.findPegawaiRencanaPage({ satkerIds: [satkerA], search: nip2, skip: 0, take: 10 });
    expect(cariNip.rows.map((r) => r.id)).toEqual([P2]);

    const perJabatan = await page.findPegawaiRencanaPage({ satkerIds: [satkerA], jabatan: `Pengolah Data ${sfx}`, skip: 0, take: 10 });
    expect(perJabatan.rows.map((r) => r.id).sort()).toEqual([P2, P7].sort());

    const perIds = await page.findPegawaiRencanaPage({ ids: [P1], skip: 0, take: 10 });
    expect(perIds.rows.map((r) => r.id)).toEqual([P1]);

    const pagin = await page.findPegawaiRencanaPage({ satkerIds: [satkerA], skip: 1, take: 1 });
    expect(pagin.rows).toHaveLength(1);
    expect(pagin.rows[0].id).toBe(P2);
    expect(pagin.total).toBe(3);
  });

  it("listDistinctJabatan: teks jabatan unik pegawai aktif satker itu", async () => {
    expect(await page.listDistinctJabatan([satkerA])).toEqual([
      `Pengolah Data ${sfx}`, `Statistisi Ahli Muda ${sfx}`,
    ]);
    expect(await page.listDistinctJabatan([satkerB])).toEqual([`Pengolah Data ${sfx}`]);
  });

  it("listPegawaiAktifNip dan listFormasiAktifOptions mengecualikan baris terhapus/nonaktif", async () => {
    const pegawai = (await page.listPegawaiAktifNip()).filter((p) => [P1, P2, P3, P4, P5, P7].includes(p.id));
    expect(pegawai.map((p) => p.id)).toEqual([P1, P2, P3, P7]);

    const formasi = await page.listFormasiAktifOptions();
    const milikSaya = formasi.filter((f) => [F1, F2, F3, F4, F5].includes(f.id));
    expect(milikSaya.map((f) => f.id).sort()).toEqual([F1, F2, F3, F4].sort());
    expect(milikSaya.find((f) => f.id === F1)?.jabatanNama).toBe(`Statistisi Ahli Muda ${sfx}`);
    // Urut nama jabatan asc: Pengolah Data (F2,F3) mendahului Pranata (F4) lalu Statistisi (F1).
    const urutan = formasi.map((f) => f.id);
    expect(urutan.indexOf(F2)).toBeLessThan(urutan.indexOf(F4));
    expect(urutan.indexOf(F4)).toBeLessThan(urutan.indexOf(F1));
  });

  // ── PrismaPenugasanJabatanQuery ────────────────────────────────────────────

  it("findPegawaiAntrean: mapping unitKerjaName, urut kodeBps satker lalu nama, soft delete & status disaring", async () => {
    const semua = (await papan.findPegawaiAntrean()).filter((p) => [P1, P2, P3, P4, P5, P7].includes(p.id));
    expect(semua.map((p) => p.id)).toEqual([P1, P2, P7, P3]); // satkerA (kodeBps lebih kecil) dulu
    expect(semua[0]).toMatchObject({ id: P1, unitKerjaName: `Satker A ${sfx}`, statusKepegawaian: "PNS", jabatanId: null });

    const scoped = await papan.findPegawaiAntrean([satkerA]);
    expect(scoped.map((p) => p.id)).toEqual([P1, P2, P7]);
  });

  it("findFormasiAntrean mengecualikan formasi terhapus", async () => {
    const rows = (await papan.findFormasiAntrean([satkerA, satkerB])).filter((f) => [F1, F2, F3, F4, F5].includes(f.id));
    expect(rows.map((f) => f.id).sort()).toEqual([F1, F2, F3, F4].sort());
  });

  it("findPenugasanSemua mengembalikan seluruh penugasan termasuk di formasi terhapus", async () => {
    const rows = (await papan.findPenugasanSemua()).filter((t) => [T1, T2, T3, T4, T5].includes(t.id));
    expect(rows.map((t) => t.id).sort()).toEqual([T1, T2, T3, T4, T5].sort());
    expect(rows.find((t) => t.id === T1)).toMatchObject({ pegawaiId: P1, formasiJabatanId: F1, tglSelesai: null });
  });

  it("findSatkerPapan mengembalikan header satker aktif saja", async () => {
    expect(await papan.findSatkerPapan(satkerA)).toEqual({ id: satkerA, name: `Satker A ${sfx}`, kodeBps: kodeBpsA });
    expect(await papan.findSatkerPapan(satkerTerhapus)).toBeNull();
  });

  it("findKursiPapan: kursi per satker+tahun, kebutuhan 0 bila tidak ada entri, pengisi lengkap", async () => {
    const rows = await papan.findKursiPapan(satkerA, 2031);
    expect(rows.map((r) => r.formasiJabatanId)).toEqual([F2, F4, F1]); // urut nama jabatan asc
    const f1 = rows.find((r) => r.formasiJabatanId === F1)!;
    expect(f1.jabatanNama).toBe(`Statistisi Ahli Muda ${sfx}`);
    expect(f1.kebutuhanTahun).toBe(3);
    expect(f1.pengisi.map((p) => p.penugasanId).sort()).toEqual([T1, T5].sort());
    expect(f1.pengisi.find((p) => p.penugasanId === T1)).toMatchObject({
      pegawaiId: P1, namaLengkap: nama("Agus"), statusPengisian: "DEFINITIF", tglSelesai: null,
    });
    const f2 = rows.find((r) => r.formasiJabatanId === F2)!;
    expect(f2.kebutuhanTahun).toBe(1);
    expect(f2.pengisi.map((p) => p.penugasanId)).toEqual([T3]);
    const f4 = rows.find((r) => r.formasiJabatanId === F4)!;
    expect(f4.kebutuhanTahun).toBe(0);
    expect(f4.pengisi).toEqual([]);
  });

  it("findKandidatPapan: pegawai aktif satker tanpa penugasan berjalan, urut nama", async () => {
    const rows = await papan.findKandidatPapan(satkerA);
    expect(rows.map((r) => r.id)).toEqual([P2, P7]); // P1 punya T1 & T3 aktif
    expect(rows[0]).toMatchObject({ nip: nip2, jabatan: `Pengolah Data ${sfx}` });
  });
});
