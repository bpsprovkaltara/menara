/**
 * Integration test PrismaPakQuery — port baca PAK/kenaikan pangkat (lane
 * integration, DB Postgres uji per-run). Menegaskan hasil query, mapping baris,
 * filter (termasuk soft delete), paginasi, dan agregasi.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const digit = (n: number) => randomUUID().replace(/\D/g, "").slice(0, n).padEnd(n, "0");
const nipUji = () => `9${digit(17)}`; // NIP sintetis 18 digit

describeRunIf(databaseUrlUji)("PrismaPakQuery (DB uji)", () => {
  let s!: Awaited<ReturnType<typeof siapkan>>;
  let query: PrismaPakQuery;

  async function siapkan() {
    const prisma = bukaPrismaUji();
    const suf = randomUUID().slice(0, 8);
    const token = `zqx${suf}`;

    const unitA = await prisma.unitKerja.create({ data: { code: `pku-a-${suf}`, name: `Unit Uji A ${suf}` } });
    const unitB = await prisma.unitKerja.create({ data: { code: `pku-b-${suf}`, name: `Unit Uji B ${suf}` } });
    const gol1 = await prisma.golongan.create({ data: { kode: `III/p-${suf}`, jenis: "PNS", batasAtas: 200 } });
    const gol2 = await prisma.golongan.create({ data: { kode: `III/q-${suf}`, jenis: "PNS", batasAtas: 100 } });
    const golPppk = await prisma.golongan.create({ data: { kode: `V-${suf}`, jenis: "PPPK", batasAtas: 50 } });
    const jenjang = await prisma.jenjangJabatan.create({
      data: { kategori: "KEAHLIAN", nama: `Ahli Uji ${suf}`, koefisienTahunan: 1.5 },
    });
    const predBaik = await prisma.predikatSkp.upsert({
      where: { nama: "Baik" },
      update: {},
      create: { nama: "Baik", nilaiSkp: 80, pengali: 1 },
    });
    const predKuat = await prisma.predikatSkp.create({ data: { nama: `Kuat Uji ${suf}`, nilaiSkp: 90, pengali: 1.25 } });
    const predMaks = await prisma.predikatSkp.create({ data: { nama: `Maks Uji ${suf}`, nilaiSkp: 95, pengali: 2.5 } });

    const buatPegawai = (data: {
      namaLengkap: string;
      jenisJabatan: "FUNGSIONAL" | "PELAKSANA";
      unit: string;
      golonganTeks: string;
      golonganId?: string;
      jenjangId?: string;
      dihapus?: boolean;
    }) =>
      prisma.pegawai.create({
        data: {
          unitKerjaId: data.unit,
          nip: nipUji(),
          namaLengkap: data.namaLengkap,
          email: `p-${randomUUID().slice(0, 10)}@test.local`,
          jabatan: "Statistisi",
          jenisJabatan: data.jenisJabatan,
          golongan: data.golonganTeks,
          golonganId: data.golonganId ?? null,
          jenjangJabatanId: data.jenjangId ?? null,
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
          deletedAt: data.dihapus ? new Date() : null,
        },
      });

    const p1 = await buatPegawai({
      namaLengkap: `ANDI ${token.toUpperCase()}`, jenisJabatan: "FUNGSIONAL",
      unit: unitA.id, golonganTeks: "III/a", golonganId: gol1.id, jenjangId: jenjang.id,
    });
    const p2 = await buatPegawai({ namaLengkap: `Beta ${suf}`, jenisJabatan: "PELAKSANA", unit: unitA.id, golonganTeks: "III/b" });
    const p3 = await buatPegawai({
      namaLengkap: `CINTA ${token.toUpperCase()}`, jenisJabatan: "FUNGSIONAL",
      unit: unitA.id, golonganTeks: "III/a", dihapus: true,
    });
    const p4 = await buatPegawai({ namaLengkap: `ANI ${token.toUpperCase()}`, jenisJabatan: "PELAKSANA", unit: unitA.id, golonganTeks: "III/c" });
    const p5 = await buatPegawai({ namaLengkap: `BUDI ${token.toUpperCase()}`, jenisJabatan: "PELAKSANA", unit: unitA.id, golonganTeks: "III/c" });
    const p6 = await buatPegawai({ namaLengkap: `DODI ${token.toUpperCase()}`, jenisJabatan: "PELAKSANA", unit: unitA.id, golonganTeks: "III/c" });

    const buatPak = (pegawaiId: string, tanggal: Date, kumulatif: number) =>
      prisma.penetapanPak.create({
        data: {
          pegawaiId,
          tanggalPak: tanggal,
          periodeAkhir: tanggal,
          nilaiAkKumulatif: kumulatif,
          pegawaiNipSnapshot: nipUji(),
          pegawaiNamaSnapshot: `Pegawai ${suf}`,
          golonganKodeSnapshot: gol1.kode,
          golonganId: gol1.id,
          jenjangJabatanId: jenjang.id,
          jenjangNamaSnapshot: jenjang.nama,
          nilaiPakLama: kumulatif - 5,
          nilaiAkIntegrasi: 5,
          targetAkSnapshot: 200,
          koefisienTahunanSnapshot: 1.5,
          bahanDinilai: `Buku ${suf}`,
        },
      });
    const pk1 = await buatPak(p1.id, new Date(Date.UTC(2023, 5, 30)), 100);
    const pk2 = await buatPak(p1.id, new Date(Date.UTC(2024, 5, 30)), 200);
    const pk3 = await buatPak(p1.id, new Date(Date.UTC(2025, 5, 30)), 300);
    const pk4 = await buatPak(p4.id, new Date(Date.UTC(2025, 5, 30)), 40);

    const buatAk = (bulan: number, tahun: number, akFinal: number) =>
      prisma.akBulanan.create({
        data: { pegawaiId: p1.id, tahun, bulan, akFinal, sumberAk: "SKP", predikatSkpId: predKuat.id },
      });
    const ak1 = await buatAk(1, 2099, 1.5);
    const ak2 = await buatAk(2, 2099, 2.5);
    const ak3 = await buatAk(3, 2099, 3.5);
    const akLama = await buatAk(1, 2098, 0.5);

    const perA = await prisma.periodeKenaikanPangkat.create({
      data: { tahun: 2099, nama: `Ganjil ${suf}`, tanggalEfektif: new Date(Date.UTC(2099, 3, 1)), aktif: true },
    });
    const perB = await prisma.periodeKenaikanPangkat.create({
      data: { tahun: 2099, nama: `Genap ${suf}`, tanggalEfektif: new Date(Date.UTC(2099, 9, 1)), aktif: true },
    });
    const perMati = await prisma.periodeKenaikanPangkat.create({
      data: { tahun: 2099, nama: `Mati ${suf}`, tanggalEfektif: new Date(Date.UTC(2099, 6, 1)), aktif: false },
    });

    // DRAFT/SIAP_VERIFIKASI/SIAP_USUL dibatasi indeks unik parsial satu baris
    // aktif per pegawai; DITOLAK di luar himpunan itu, jadi aman dipakai bersama.
    const buatUsulan = (status: "DRAFT" | "DIUSULKAN" | "DITOLAK", createdAt: Date) =>
      prisma.usulanKenaikanPangkat.create({
        data: {
          pegawaiId: p1.id,
          akSaatUsul: 300,
          statusAk: true,
          statusDokumen: "LENGKAP",
          statusUjiKompetensi: "TIDAK_PERLU",
          statusUsulan: status,
          pegawaiNipSnapshot: p1.nip,
          pegawaiNamaSnapshot: p1.namaLengkap,
          catatanVerifikator: `Catatan ${status}`,
          createdAt,
        },
      });
    const u1 = await buatUsulan("DRAFT", new Date(Date.UTC(2099, 0, 1)));
    const u2 = await buatUsulan("DIUSULKAN", new Date(Date.UTC(2099, 0, 2)));
    const u3 = await buatUsulan("DITOLAK", new Date(Date.UTC(2099, 0, 3)));

    const akIds = [ak1.id, ak2.id, ak3.id];
    const auditIds: string[] = [];
    for (let hari = 1; hari <= 25; hari++) {
      const row = await prisma.auditLog.create({
        data: {
          entity: "ak_bulanan",
          entityId: akIds[hari % 3]!,
          action: "UPDATE",
          occurredAt: new Date(Date.UTC(2000, 0, hari)),
          catatan: `riwayat ${hari}`,
        },
      });
      auditIds.push(row.id);
    }
    const decoy = await prisma.auditLog.create({
      data: { entity: "usulan_kp", entityId: akIds[0]!, action: "STATUS", occurredAt: new Date(Date.UTC(2000, 1, 1)) },
    });

    return {
      prisma, suf, token, unitA, unitB, gol1, gol2, golPppk, jenjang,
      predBaik, predKuat, predMaks,
      pegawai: { p1, p2, p3, p4, p5, p6 },
      pak: { pk1, pk2, pk3, pk4 },
      ak: { ak1, ak2, ak3, akLama },
      perA, perB, perMati,
      usulan: { u1, u2, u3 },
      auditIds, decoy,
    };
  }

  const idPegawaiSaya = () =>
    [s.pegawai.p1, s.pegawai.p2, s.pegawai.p3, s.pegawai.p4, s.pegawai.p5, s.pegawai.p6].map((p) => p.id);

  beforeAll(async () => {
    s = await siapkan();
    query = new PrismaPakQuery(s.prisma);
  });

  afterAll(async () => {
    if (!s) return;
    try {
      await s.prisma.auditLog.deleteMany({ where: { id: { in: [...s.auditIds, s.decoy.id] } } });
      await s.prisma.usulanKenaikanPangkat.deleteMany({ where: { pegawaiId: { in: idPegawaiSaya() } } });
      await s.prisma.akBulanan.deleteMany({ where: { pegawaiId: { in: idPegawaiSaya() } } });
      await s.prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: idPegawaiSaya() } } });
      await s.prisma.pegawai.deleteMany({ where: { id: { in: idPegawaiSaya() } } });
      await s.prisma.periodeKenaikanPangkat.deleteMany({ where: { id: { in: [s.perA.id, s.perB.id, s.perMati.id] } } });
      // "Baik" sengaja dibiarkan: baris referensi global yang idempoten (upsert).
      await s.prisma.predikatSkp.deleteMany({ where: { id: { in: [s.predKuat.id, s.predMaks.id] } } });
      await s.prisma.golongan.deleteMany({ where: { id: { in: [s.gol1.id, s.gol2.id, s.golPppk.id] } } });
      await s.prisma.jenjangJabatan.deleteMany({ where: { id: s.jenjang.id } });
      await s.prisma.unitKerja.deleteMany({ where: { id: { in: [s.unitA.id, s.unitB.id] } } });
    } finally {
      await s.prisma.$disconnect();
    }
  });

  it("findPegawaiAnchor memetakan relasi jenjang/golongan dan mengabaikan pegawai terhapus", async () => {
    const anchor = await query.findPegawaiAnchor(s.pegawai.p1.id);
    expect(anchor).not.toBeNull();
    expect(anchor?.namaLengkap).toBe(s.pegawai.p1.namaLengkap);
    expect(anchor?.nip).toBe(s.pegawai.p1.nip);
    expect(anchor?.jenisJabatan).toBe("FUNGSIONAL");
    expect(anchor?.jenjangJabatan).toEqual({ nama: s.jenjang.nama, koefisienTahunan: 1.5 });
    expect(anchor?.golonganRef).toEqual({ kode: s.gol1.kode, batasAtas: 200 });

    const polos = await query.findPegawaiAnchor(s.pegawai.p2.id);
    expect(polos?.jenjangJabatan).toBeNull();
    expect(polos?.golonganRef).toBeNull();

    expect(await query.findPegawaiAnchor(s.pegawai.p3.id)).toBeNull(); // soft deleted
    expect(await query.findPegawaiAnchor(randomUUID())).toBeNull();
  });

  it("findPenetapanAnchorTerbaru mengambil jangkar terbaru dengan periodeAkhir sebelum batas", async () => {
    const anchor = await query.findPenetapanAnchorTerbaru(s.pegawai.p1.id, new Date(Date.UTC(2025, 0, 1)));
    expect(anchor?.id).toBe(s.pak.pk2.id);
    expect(anchor?.nilaiAkKumulatif).toBe(200);
    expect(anchor?.periodeAkhir).toEqual(new Date(Date.UTC(2024, 5, 30)));
    expect(anchor?.basisAk).toBe("ABSOLUT");
    expect(anchor?.golongan).toEqual({ kode: s.gol1.kode, batasAtas: 200 });
    expect(anchor?.bahanDinilai).toBe(`Buku ${s.suf}`);

    expect(await query.findPenetapanAnchorTerbaru(s.pegawai.p1.id, new Date(Date.UTC(2023, 0, 1)))).toBeNull();
    expect(await query.findPenetapanAnchorTerbaru(randomUUID(), new Date(Date.UTC(2099, 0, 1)))).toBeNull();
  });

  it("findPeriodeKpAktif hanya memasukkan periode aktif, urut tanggalEfektif naik", async () => {
    const rows = (await query.findPeriodeKpAktif()).filter((r) => [s.perA.id, s.perB.id, s.perMati.id].includes(r.id));
    expect(rows.map((r) => r.id)).toEqual([s.perA.id, s.perB.id]);
    expect(rows[0]).toEqual({
      id: s.perA.id, nama: s.perA.nama, tahun: 2099, tanggalEfektif: new Date(Date.UTC(2099, 3, 1)),
    });
  });

  it("listPeriodeAktifOptions membawa id dan nama periode aktif saja", async () => {
    const rows = (await query.listPeriodeAktifOptions()).filter((r) => [s.perA.id, s.perB.id, s.perMati.id].includes(r.id));
    expect(rows).toEqual([
      { id: s.perA.id, nama: s.perA.nama },
      { id: s.perB.id, nama: s.perB.nama },
    ]);
  });

  it("findPredikatById dan findPredikatBaik memetakan nama dan pengali", async () => {
    expect(await query.findPredikatById(s.predKuat.id)).toEqual({ nama: s.predKuat.nama, pengali: 1.25 });
    expect(await query.findPredikatById(randomUUID())).toBeNull();
    const baik = await query.findPredikatBaik();
    expect(baik?.nama).toBe("Baik");
    expect(baik?.pengali).toBe(s.predBaik.pengali);
  });

  it("findAkBulananTahun memfilter tahun dan mengurutkan bulan naik", async () => {
    expect(await query.findAkBulananTahun(s.pegawai.p1.id, 2099)).toEqual([
      { bulan: 1, akFinal: 1.5 },
      { bulan: 2, akFinal: 2.5 },
      { bulan: 3, akFinal: 3.5 },
    ]);
    expect(await query.findAkBulananTahun(s.pegawai.p1.id, 2097)).toEqual([]);
  });

  it("loadDaftarKenaikan memuat jangkar terbaru sebelum tahun proyeksi dan AK tahun berjalan", async () => {
    const rows = await loadDaftarKenaikanMilikSaya();
    expect(rows.length).toBe(5); // pegawai terhapus (p3) tidak ikut

    const r1 = rows.find((r) => r.id === s.pegawai.p1.id);
    expect(r1?.penetapanPak.map((p) => p.id)).toEqual([s.pak.pk3.id]);
    expect(r1?.penetapanPak[0]?.nilaiPakLama).toBe(295);
    expect(r1?.akBulanan).toEqual([
      { bulan: 1, akFinal: 1.5 },
      { bulan: 2, akFinal: 2.5 },
      { bulan: 3, akFinal: 3.5 },
    ]);

    const r2 = rows.find((r) => r.id === s.pegawai.p2.id);
    expect(r2?.penetapanPak).toEqual([]);
    expect(r2?.akBulanan).toEqual([]);
  });

  it("loadRingkasanJf hanya memuat pegawai fungsional aktif dengan kolom ringkas", async () => {
    const rows = await loadRingkasanJfMilikSaya();
    expect(rows.map((r) => r.id)).toEqual([s.pegawai.p1.id]); // p2/p4/p5/p6 pelaksana, p3 terhapus

    const r1 = rows[0]!;
    expect(r1.jenjangJabatan?.koefisienTahunan).toBe(1.5);
    expect(r1.golonganRef?.batasAtas).toBe(200);
    expect(r1.penetapanPak[0]?.nilaiAkKumulatif).toBe(300);
    expect(r1.penetapanPak[0]?.targetAkSnapshot).toBe(200);
    expect(r1.penetapanPak[0]?.golongan?.batasAtas).toBe(200);
    expect(r1.akBulanan).toHaveLength(3);
    expect(r1.usulanKenaikanPangkat.map((u) => u.statusUsulan).sort()).toEqual([
      "DITOLAK", "DIUSULKAN", "DRAFT",
    ]);
  });

  it("findPegawaiHeader memetakan profil pegawai aktif", async () => {
    const header = await query.findPegawaiHeader(s.pegawai.p1.id);
    expect(header).toEqual({
      id: s.pegawai.p1.id,
      namaLengkap: s.pegawai.p1.namaLengkap,
      nip: s.pegawai.p1.nip,
      jabatan: "Statistisi",
      jenisJabatan: "FUNGSIONAL",
      unitKerja: { name: s.unitA.name },
      jenjangJabatan: { nama: s.jenjang.nama },
      golonganRef: { kode: s.gol1.kode },
    });
    expect(await query.findPegawaiHeader(s.pegawai.p3.id)).toBeNull();
    expect(await query.findPegawaiHeader(randomUUID())).toBeNull();
  });

  it("findPenetapanPage dan countPenetapan mempaginate urut tanggalPak turun", async () => {
    const hal1 = await query.findPenetapanPage(s.pegawai.p1.id, 0, 2);
    expect(hal1.map((r) => r.id)).toEqual([s.pak.pk3.id, s.pak.pk2.id]);
    const hal2 = await query.findPenetapanPage(s.pegawai.p1.id, 2, 2);
    expect(hal2.map((r) => r.id)).toEqual([s.pak.pk1.id]);
    expect(await query.countPenetapan(s.pegawai.p1.id)).toBe(3);
    expect(await query.countPenetapan(s.pegawai.p2.id)).toBe(0);
  });

  it("findPenetapanTerbaru mengambil penetapan terbaru seorang pegawai", async () => {
    const terbaru = await query.findPenetapanTerbaru(s.pegawai.p1.id);
    expect(terbaru?.id).toBe(s.pak.pk3.id);
    expect(await query.findPenetapanTerbaru(s.pegawai.p2.id)).toBeNull();
  });

  it("findAkBulananDetail menyertakan predikat dan sumber AK", async () => {
    const rows = await query.findAkBulananDetail(s.pegawai.p1.id, 2099);
    expect(rows.map((r) => r.id)).toEqual([s.ak.ak1.id, s.ak.ak2.id, s.ak.ak3.id]);
    expect(rows[0]).toMatchObject({ bulan: 1, sumberAk: "SKP", akManual: null, akFinal: 1.5 });
    expect(rows.every((r) => r.predikatSkp?.nama === s.predKuat.nama)).toBe(true);
  });

  it("listGolonganOptions hanya golongan PNS urut batasAtas naik", async () => {
    const rows = (await query.listGolonganOptions()).filter((r) =>
      [s.gol1.id, s.gol2.id, s.golPppk.id].includes(r.id),
    );
    expect(rows).toEqual([
      { id: s.gol2.id, kode: s.gol2.kode },
      { id: s.gol1.id, kode: s.gol1.kode },
    ]);
  });

  it("listPredikatOptions urut pengali turun", async () => {
    const rows = (await query.listPredikatOptions()).filter((r) =>
      [s.predBaik.id, s.predKuat.id, s.predMaks.id].includes(r.id),
    );
    const urutan = rows.map((r) => r.id);
    expect(urutan).toContain(s.predMaks.id);
    expect(urutan.indexOf(s.predMaks.id)).toBeLessThan(urutan.indexOf(s.predKuat.id));
    expect(rows.find((r) => r.id === s.predMaks.id)?.pengali).toBe(2.5);
  });

  it("findUsulanByPegawai memetakan snapshot dan urut createdAt turun", async () => {
    const rows = await query.findUsulanByPegawai(s.pegawai.p1.id);
    expect(rows.map((r) => r.id)).toEqual([s.usulan.u3.id, s.usulan.u2.id, s.usulan.u1.id]);
    expect(rows[0]).toMatchObject({
      statusUsulan: "DITOLAK",
      statusDokumen: "LENGKAP",
      statusUjiKompetensi: "TIDAK_PERLU",
      statusAk: true,
      akSaatUsul: 300,
      catatanVerifikator: "Catatan DITOLAK",
      pegawai: { namaLengkap: s.pegawai.p1.namaLengkap, nip: s.pegawai.p1.nip },
      golonganAwal: null,
      golonganTujuan: null,
      periode: null,
    });
  });

  it("findUsulanPage memfilter status dan mempaginate", async () => {
    const diusulkan = await query.findUsulanPage({ statusUsulan: "DIUSULKAN", skip: 0, take: 10 });
    expect(diusulkan.rows[0]?.id).toBe(s.usulan.u2.id);
    expect(diusulkan.total).toBe(
      await s.prisma.usulanKenaikanPangkat.count({ where: { statusUsulan: "DIUSULKAN" } }),
    );

    const semua = await query.findUsulanPage({ skip: 0, take: 5 });
    // Tiga usulan milik berkas ini dibuat dengan createdAt 2099 — selalu teratas.
    expect(semua.rows.slice(0, 3).map((r) => r.id)).toEqual([s.usulan.u3.id, s.usulan.u2.id, s.usulan.u1.id]);
    expect(semua.total).toBe(await s.prisma.usulanKenaikanPangkat.count());
  });

  it("countUsulanByStatus mengagregasi sama dengan groupBy langsung", async () => {
    const hasil = await query.countUsulanByStatus();
    const live = await s.prisma.usulanKenaikanPangkat.groupBy({ by: ["statusUsulan"], _count: { _all: true } });
    expect(new Map(hasil.map((r) => [r.statusUsulan, r.count]))).toEqual(
      new Map(live.map((r) => [r.statusUsulan, r._count._all])),
    );
    expect(hasil.find((r) => r.statusUsulan === "DIUSULKAN")?.count).toBeGreaterThanOrEqual(1);
  });

  it("findRiwayatAk memfilter entitas ak_bulanan, urut occurredAt turun, maksimal 20", async () => {
    const akIds = [s.ak.ak1.id, s.ak.ak2.id, s.ak.ak3.id];
    const rows = await query.findRiwayatAk(akIds);
    expect(rows).toHaveLength(20);
    expect(rows[0]?.occurredAt).toEqual(new Date(Date.UTC(2000, 0, 25)));
    expect(rows.every((r) => r.entity === "ak_bulanan")).toBe(true);
    expect(rows.every((r) => akIds.includes(r.entityId))).toBe(true);
    expect(rows.some((r) => r.id === s.decoy.id)).toBe(false); // baris usulan_kp tidak ikut
  });

  it("findPakPegawaiPage: pencarian nama/nip insensitive, filter unit, soft delete, paginasi", async () => {
    const cariNama = await query.findPakPegawaiPage({ search: s.token, tahun: 2099, skip: 0, take: 10 });
    expect(cariNama.total).toBe(4); // ANDI, ANI, BUDI, DODI; CINTA terhapus tidak ikut
    expect(cariNama.rows.map((r) => r.namaLengkap)).toEqual([
      `ANDI ${s.token.toUpperCase()}`, `ANI ${s.token.toUpperCase()}`, `BUDI ${s.token.toUpperCase()}`, `DODI ${s.token.toUpperCase()}`,
    ]);

    const andi = cariNama.rows.find((r) => r.id === s.pegawai.p1.id)!;
    expect(andi.nip).toBe(s.pegawai.p1.nip);
    expect(andi.jenjangNama).toBe(s.jenjang.nama);
    expect(andi.golonganKode).toBe(s.gol1.kode);
    expect(andi.golonganTeks).toBe("III/a");
    expect(andi.pakTerakhir).toEqual({ nilaiAkKumulatif: 300, tanggalPak: new Date(Date.UTC(2025, 5, 30)) });
    expect(andi.jumlahAkBulananTahun).toBe(3);

    const budi = cariNama.rows.find((r) => r.id === s.pegawai.p5.id)!;
    expect(budi.jenjangNama).toBeNull();
    expect(budi.golonganKode).toBeNull();
    expect(budi.pakTerakhir).toBeNull();
    expect(budi.jumlahAkBulananTahun).toBe(0);

    const ani = cariNama.rows.find((r) => r.id === s.pegawai.p4.id)!;
    expect(ani.pakTerakhir).toEqual({ nilaiAkKumulatif: 40, tanggalPak: new Date(Date.UTC(2025, 5, 30)) });

    const cariNip = await query.findPakPegawaiPage({ search: s.pegawai.p1.nip, tahun: 2099, skip: 0, take: 10 });
    expect(cariNip.total).toBe(1);
    expect(cariNip.rows[0]?.id).toBe(s.pegawai.p1.id);

    const unitKosong = await query.findPakPegawaiPage({
      search: s.token, unitKerjaId: s.unitB.id, tahun: 2099, skip: 0, take: 10,
    });
    expect(unitKosong.total).toBe(0);
    expect(unitKosong.rows).toEqual([]);

    const hal1 = await query.findPakPegawaiPage({ search: s.token, tahun: 2099, skip: 0, take: 2 });
    expect(hal1.rows.map((r) => r.id)).toEqual([s.pegawai.p1.id, s.pegawai.p4.id]);
    const hal2 = await query.findPakPegawaiPage({ search: s.token, tahun: 2099, skip: 2, take: 2 });
    expect(hal2.rows.map((r) => r.id)).toEqual([s.pegawai.p5.id, s.pegawai.p6.id]);
    expect(hal2.total).toBe(4);
  });

  it("hitungRingkasanPakPegawai sama dengan hitungan langsung di DB", async () => {
    const ringkasan = await query.hitungRingkasanPakPegawai(2099);
    expect(ringkasan).toEqual({
      totalPegawai: await s.prisma.pegawai.count({ where: { deletedAt: null } }),
      totalPunyaPak: await s.prisma.pegawai.count({ where: { deletedAt: null, penetapanPak: { some: {} } } }),
      totalAkTahun: await s.prisma.akBulanan.count({ where: { tahun: 2099 } }),
    });
    // Minimal baris milik berkas ini ikut terhitung.
    expect(ringkasan.totalPegawai).toBeGreaterThanOrEqual(5);
    expect(ringkasan.totalPunyaPak).toBeGreaterThanOrEqual(2); // p1 dan p4
    expect(ringkasan.totalAkTahun).toBeGreaterThanOrEqual(3);
  });

  async function loadDaftarKenaikanMilikSaya() {
    const rows = await query.loadDaftarKenaikan(2099);
    return rows.filter((r) => idPegawaiSaya().includes(r.id));
  }

  async function loadRingkasanJfMilikSaya() {
    const rows = await query.loadRingkasanJf(2099);
    return rows.filter((r) => idPegawaiSaya().includes(r.id));
  }
});
