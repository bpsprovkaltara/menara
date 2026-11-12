/**
 * Integration test PrismaPenetapanPakRepository (lane integration, DB uji
 * per-run). Menegaskan mapping entity, filter/paginasi, snapshot referensi saat
 * create/update, serta perilaku error Prisma untuk pelanggaran FK/P2025.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { PrismaPenetapanPakRepository } from "@/infrastructure/database/repositories/PrismaPenetapanPakRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const digit = (n: number) => randomUUID().replace(/\D/g, "").slice(0, n).padEnd(n, "0");
const nipUji = () => `9${digit(17)}`; // NIP sintetis 18 digit

/** Ambil `code` dari error Prisma yang lolos (atau null bila resolve). */
async function codeDari(error: Promise<unknown>): Promise<string | null> {
  try {
    await error;
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? null;
  }
}

describeRunIf(databaseUrlUji)("PrismaPenetapanPakRepository (DB uji)", () => {
  let s!: Awaited<ReturnType<typeof siapkan>>;
  let repo: PrismaPenetapanPakRepository;

  async function siapkan() {
    const prisma = bukaPrismaUji();
    const suf = randomUUID().slice(0, 8);
    const unit = await prisma.unitKerja.create({ data: { code: `ppk-u-${suf}`, name: `Unit PPK ${suf}` } });
    const gol1 = await prisma.golongan.create({ data: { kode: `III/r-${suf}`, jenis: "PNS", batasAtas: 200 } });
    const gol3 = await prisma.golongan.create({ data: { kode: `IV/s-${suf}`, jenis: "PNS", batasAtas: 400 } });
    const jenjang = await prisma.jenjangJabatan.create({
      data: { kategori: "KEAHLIAN", nama: `Ahli Rep ${suf}`, koefisienTahunan: 2.5 },
    });
    const akFung = await prisma.akFungsional.create({
      data: {
        kategori: "Keahlian",
        jenjang: jenjang.nama,
        golongan: gol1.kode,
        gabungan: `${jenjang.nama} ${gol1.kode}`,
        batasBawah: 75,
        batasAtas: 150,
        nilaiDasar: 10,
        nilaiBatasBaru: 150,
      },
    });
    const p1 = await prisma.pegawai.create({
      data: {
        unitKerjaId: unit.id, nip: nipUji(), namaLengkap: `Alpha Rep ${suf}`,
        email: `p1-${suf}@test.local`, jabatan: "Statistisi Ahli", jenisJabatan: "FUNGSIONAL",
        golongan: "III/a", golonganId: gol1.id, jenjangJabatanId: jenjang.id,
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      },
    });
    const p2 = await prisma.pegawai.create({
      data: {
        unitKerjaId: unit.id, nip: nipUji(), namaLengkap: `Beta Rep ${suf}`,
        email: `p2-${suf}@test.local`, jabatan: "Staf", jenisJabatan: "PELAKSANA",
        golongan: "III/c", tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      },
    });
    return { prisma, suf, unit, gol1, gol3, jenjang, akFung, p1, p2 };
  }

  beforeAll(async () => {
    s = await siapkan();
    repo = new PrismaPenetapanPakRepository(s.prisma);
  });

  afterAll(async () => {
    if (!s) return;
    try {
      await s.prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.pegawai.deleteMany({ where: { id: { in: [s.p1.id, s.p2.id] } } });
      await s.prisma.akFungsional.deleteMany({ where: { id: s.akFung.id } });
      await s.prisma.jenjangJabatan.deleteMany({ where: { id: s.jenjang.id } });
      await s.prisma.golongan.deleteMany({ where: { id: { in: [s.gol1.id, s.gol3.id] } } });
      await s.prisma.unitKerja.deleteMany({ where: { id: s.unit.id } });
    } finally {
      await s.prisma.$disconnect();
    }
  });

  it("create mengisi kumulatif dan snapshot dari referensi pegawai + AkFungsional", async () => {
    const id = randomUUID();
    const dibuat = await repo.create({
      id,
      pegawaiId: s.p1.id,
      golonganId: null,
      tanggalPak: new Date(Date.UTC(2024, 5, 30)),
      nilaiPakLama: 100,
      nilaiAkIntegrasi: 12.5,
      bahanDinilai: "Buku Uji",
    });
    expect(dibuat.id).toBe(id);
    expect(dibuat.pegawaiId).toBe(s.p1.id);
    expect(dibuat.nilaiAkKumulatif).toBe(112.5);
    expect(dibuat.nilaiPakAwal).toBe(112.5);
    expect(dibuat.targetAkSnapshot).toBe(150); // batasAtas AkFungsional menang atas golongan (200)
    expect(dibuat.basisAk).toBe("ABSOLUT");
    expect(dibuat.sumberData).toBe("MANUAL");
    expect(dibuat.periodeAkhir).toEqual(new Date(Date.UTC(2024, 5, 30)));
    expect(dibuat.bahanDinilai).toBe("Buku Uji");
    const json = dibuat.toJSON();
    expect(json.pegawaiNipSnapshot).toBe(s.p1.nip);
    expect(json.pegawaiNamaSnapshot).toBe(s.p1.namaLengkap);
    expect(json.jenjangNamaSnapshot).toBe(s.jenjang.nama);
    expect(json.golonganKodeSnapshot).toBe(s.gol1.kode); // fallback ke golongan pegawai
    expect(json.koefisienTahunanSnapshot).toBe(2.5);
    expect(json.akFungsionalGabunganSnapshot).toBe(`${s.jenjang.nama} ${s.gol1.kode}`);
    expect(json.nilaiPakLama).toBe(100);
    expect(json.nilaiAkIntegrasi).toBe(12.5);

    const baris = await s.prisma.penetapanPak.findUniqueOrThrow({ where: { id } });
    expect(baris.akFungsionalId).toBe(s.akFung.id);
    expect(baris.jenjangJabatanId).toBe(s.jenjang.id);
    expect(baris.golonganId).toBeNull();
    expect(baris.sourceSheet).toBeNull();
  });

  it("create dengan golongan eksplisit tanpa AkFungsional memakai batasAtas golongan", async () => {
    const dibuat = await repo.create({
      id: randomUUID(),
      pegawaiId: s.p1.id,
      golonganId: s.gol3.id,
      tanggalPak: new Date(Date.UTC(2025, 5, 30)),
      nilaiPakLama: 50,
      nilaiAkIntegrasi: 5,
      bahanDinilai: null,
    });
    expect(dibuat.golonganId).toBe(s.gol3.id);
    expect(dibuat.nilaiAkKumulatif).toBe(55);
    expect(dibuat.targetAkSnapshot).toBe(400); // tidak ada AkFungsional utk gol3 → batasAtas golongan
    expect(dibuat.toJSON().golonganKodeSnapshot).toBe(s.gol3.kode);
  });

  it("create untuk pegawai yang tidak ada menolak dengan P2025 Prisma mentah", async () => {
    // perilaku saat ini: findUniqueOrThrow meloloskan PrismaClientKnownRequestError
    // P2025 apa adanya — repo tidak memetakan error tahap pra-createnya.
    const kode = await codeDari(
      repo.create({
        id: randomUUID(), pegawaiId: randomUUID(), golonganId: null,
        tanggalPak: new Date(Date.UTC(2024, 5, 30)), nilaiPakLama: 1, nilaiAkIntegrasi: 0, bahanDinilai: null,
      }),
    );
    expect(kode).toBe("P2025");
  });

  it("create dengan golongan tak dikenal menolak dengan pelanggaran FK P2003", async () => {
    // perilaku saat ini: P2003 tidak dipetakan withPrismaErrorMapping → Prisma mentah.
    const kode = await codeDari(
      repo.create({
        id: randomUUID(), pegawaiId: s.p1.id, golonganId: randomUUID(),
        tanggalPak: new Date(Date.UTC(2024, 5, 30)), nilaiPakLama: 1, nilaiAkIntegrasi: 0, bahanDinilai: null,
      }),
    );
    expect(kode).toBe("P2003");
  });

  it("findById memetakan baris ke entity dan null bila tidak ada", async () => {
    const semua = await repo.findAll({ pegawaiId: s.p1.id, limit: 10 });
    expect(semua.total).toBeGreaterThanOrEqual(1);
    const pertama = semua.data[0]!;
    const ditemukan = await repo.findById(pertama.id);
    expect(ditemukan?.id).toBe(pertama.id);
    expect(ditemukan?.pegawaiId).toBe(s.p1.id);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("findAll memfilter pegawai, mempaginate, dan mengurutkan tanggalPak turun", async () => {
    const ids: string[] = [];
    for (const tahun of [2022, 2023, 2024]) {
      const row = await repo.create({
        id: randomUUID(), pegawaiId: s.p2.id, golonganId: null,
        tanggalPak: new Date(Date.UTC(tahun, 4, 30)), nilaiPakLama: tahun, nilaiAkIntegrasi: 0, bahanDinilai: null,
      });
      ids.push(row.id);
    }
    const hal1 = await repo.findAll({ pegawaiId: s.p2.id, page: 1, limit: 2 });
    expect(hal1.total).toBe(3);
    expect(hal1.data.map((r) => r.id)).toEqual([ids[2], ids[1]]); // 2024, 2023
    const hal2 = await repo.findAll({ pegawaiId: s.p2.id, page: 2, limit: 2 });
    expect(hal2.total).toBe(3);
    expect(hal2.data.map((r) => r.id)).toEqual([ids[0]]); // 2022

    const tanpaFilter = await repo.findAll({});
    expect(tanpaFilter.total).toBe(await s.prisma.penetapanPak.count());
    const milikSaya = tanpaFilter.data.filter((r) => [s.p1.id, s.p2.id].includes(r.pegawaiId));
    expect(new Set(milikSaya.map((r) => r.id)).size).toBe(milikSaya.length); // entity valid per baris
  });

  it("findPegawaiIdsDenganPenetapanPak mengembalikan pegawai ber-PAK secara distinct", async () => {
    const hasil = await repo.findPegawaiIdsDenganPenetapanPak([s.p1.id, s.p2.id, randomUUID()]);
    expect(hasil).toContain(s.p1.id);
    expect(hasil).toContain(s.p2.id);
    expect(hasil).not.toContain(randomUUID());
    // p1 punya ≥2 penetapan — distinct memastikan muncul sekali.
    expect(hasil.filter((x) => x === s.p1.id)).toHaveLength(1);
    expect(await repo.findPegawaiIdsDenganPenetapanPak([])).toEqual([]);
  });

  it("update menghitung ulang kumulatif, menyinkronkan periodeAkhir, dan snapshot golongan", async () => {
    const awal = await repo.create({
      id: randomUUID(), pegawaiId: s.p1.id, golonganId: null,
      tanggalPak: new Date(Date.UTC(2024, 5, 30)), nilaiPakLama: 100, nilaiAkIntegrasi: 12.5, bahanDinilai: null,
    });

    const gantiLama = await repo.update(awal.id, { nilaiPakLama: 200 });
    expect(gantiLama.nilaiAkKumulatif).toBe(212.5); // integrasi lama 12.5 dipertahankan

    const gantiKeduanya = await repo.update(awal.id, { nilaiPakLama: 210, nilaiAkIntegrasi: 20 });
    expect(gantiKeduanya.nilaiAkKumulatif).toBe(230);

    const gantiTanggal = await repo.update(awal.id, { tanggalPak: new Date(Date.UTC(2030, 0, 31)) });
    expect(gantiTanggal.tanggalPak).toEqual(new Date(Date.UTC(2030, 0, 31)));
    expect(gantiTanggal.periodeAkhir).toEqual(new Date(Date.UTC(2030, 0, 31)));

    const gantiGolongan = await repo.update(awal.id, { golonganId: s.gol3.id });
    expect(gantiGolongan.golonganId).toBe(s.gol3.id);
    expect(gantiGolongan.toJSON().golonganKodeSnapshot).toBe(s.gol3.kode);
    expect(gantiGolongan.targetAkSnapshot).toBe(400);

    const gantiBahan = await repo.update(awal.id, { bahanDinilai: "Buku Baru" });
    expect(gantiBahan.bahanDinilai).toBe("Buku Baru");

    const tanpaPerubahan = await repo.update(awal.id, {});
    expect(tanpaPerubahan.nilaiAkKumulatif).toBe(230);
    expect(tanpaPerubahan.toJSON().pegawaiNamaSnapshot).toBe(s.p1.namaLengkap);
  });

  it("update untuk id yang tidak ada menolak dengan P2025 Prisma mentah", async () => {
    // perilaku saat ini: findUniqueOrThrow pra-update tidak dipetakan ke DomainError.
    const kode = await codeDari(repo.update(randomUUID(), { nilaiPakLama: 1 }));
    expect(kode).toBe("P2025");
  });

  it("delete menghapus baris dan menolak id yang tidak ada (P2025 mentah)", async () => {
    const dibuat = await repo.create({
      id: randomUUID(), pegawaiId: s.p2.id, golonganId: null,
      tanggalPak: new Date(Date.UTC(2021, 4, 30)), nilaiPakLama: 10, nilaiAkIntegrasi: 0, bahanDinilai: null,
    });
    await repo.delete(dibuat.id);
    expect(await repo.findById(dibuat.id)).toBeNull();
    // perilaku saat ini: delete tanpa pemetaan error → P2025 Prisma mentah.
    expect(await codeDari(repo.delete(randomUUID()))).toBe("P2025");
  });
});
