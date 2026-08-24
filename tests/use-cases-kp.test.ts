/**
 * A3: Use-case orchestration tests (mock-prisma / fake-repo, no real DB).
 * Gaya mengikuti tests/use-cases-delete.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { UpsertAkBulanan } from "../src/core/use-cases/ak-bulanan/UpsertAkBulanan";
import { HitungSkenarioProyeksi } from "../src/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi";
import { BuatUsulan } from "../src/core/use-cases/usulan-kp/BuatUsulan";
import { UbahStatusUsulan } from "../src/core/use-cases/usulan-kp/UbahStatusUsulan";

import type { IAkBulananRepository } from "../src/core/repositories/IAkBulananRepository";
import type { IUsulanKenaikanPangkatRepository, CreateUsulanDTO } from "../src/core/repositories/IUsulanKenaikanPangkatRepository";
import type { PrismaClient } from "../src/generated/prisma/client";
import { AppRole } from "../src/generated/prisma/client";
import { UsulanKenaikanPangkat } from "../src/core/entities/UsulanKenaikanPangkat";

// ─── helpers ─────────────────────────────────────────────────────────────────

function fakeAkBulananRepo(overrides: Partial<IAkBulananRepository> = {}): IAkBulananRepository {
  return {
    async findById() { return null; },
    async findAll() { return { data: [], total: 0 }; },
    async upsert() { throw new Error("upsert tidak dipakai di jalur tx"); },
    async delete() {},
    ...overrides,
  } as IAkBulananRepository;
}

function fakeUsulanRepo(overrides: Partial<IUsulanKenaikanPangkatRepository> = {}): IUsulanKenaikanPangkatRepository {
  return {
    async findById() { return null; },
    async findAll() { return []; },
    async countActive() { return 0; },
    async create() { throw new Error("create stub"); },
    async update() { throw new Error("update stub"); },
    async delete() {},
    ...overrides,
  } as IUsulanKenaikanPangkatRepository;
}

// Membuat fake raw row AkBulanan untuk dikembalikan tx mock
function makeRawAk(overrides: Partial<{
  id: string; pegawaiId: string; tahun: number; bulan: number;
  predikatSkpId: string | null; akManual: number | null;
  akFinal: number; sumberAk: "SKP" | "MANUAL" | "KOREKSI";
  catatan: string | null; createdBy: string | null;
  createdAt: Date; updatedAt: Date;
}> = {}) {
  return {
    id: "ab-test",
    pegawaiId: "p1",
    tahun: 2026,
    bulan: 3,
    predikatSkpId: null,
    akManual: null,
    akFinal: 0,
    sumberAk: "SKP" as const,
    catatan: null,
    createdBy: null,
    createdAt: new Date("2026-03-01"),
    updatedAt: new Date("2026-03-01"),
    ...overrides,
  };
}

// Minimal prisma mock untuk UpsertAkBulanan
function makePrismaForUpsert(opts: {
  koefisienTahunan: number | null;
  pengali?: number;
  before?: object | null;
  rawAkResult: ReturnType<typeof makeRawAk>;
}): PrismaClient {
  return {
    pegawai: {
      findFirst: async () => ({
        id: "p1",
        deletedAt: null,
        jenjangJabatan: opts.koefisienTahunan != null
          ? { koefisienTahunan: opts.koefisienTahunan }
          : null,
      }),
    },
    predikatSkp: {
      findUnique: async () =>
        opts.pengali != null ? { pengali: opts.pengali } : null,
    },
    akBulanan: {
      findFirst: async () => opts.before ?? null,
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        akBulanan: { upsert: async () => opts.rawAkResult },
        auditLog: { create: async () => ({}) },
      };
      return cb(tx);
    },
  } as unknown as PrismaClient;
}

// ─── UpsertAkBulanan ──────────────────────────────────────────────────────────

describe("UpsertAkBulanan", () => {
  it("akManual mengalahkan predikat SKP: akFinal = akManual, sumberAk = MANUAL", async () => {
    const raw = makeRawAk({ akManual: 5, akFinal: 5, sumberAk: "MANUAL" });
    const uc = new UpsertAkBulanan(
      fakeAkBulananRepo(),
      makePrismaForUpsert({ koefisienTahunan: 12, rawAkResult: raw })
    );
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      bulan: 3,
      akManual: 5,
    });
    assert.ok(result.ok, "harus sukses");
    if (result.ok) {
      assert.equal(result.value.akFinal, 5);
      assert.equal(result.value.sumberAk, "MANUAL");
    }
  });

  it("predikat SKP: akFinal = koef/12 × pengali, sumberAk = SKP", async () => {
    // koefisienTahunan = 12, pengali = 1.5 → akFinal = 1.5
    const expectedAkFinal = (12 / 12) * 1.5; // = 1.5
    const raw = makeRawAk({ akFinal: expectedAkFinal, sumberAk: "SKP" });
    const uc = new UpsertAkBulanan(
      fakeAkBulananRepo(),
      makePrismaForUpsert({ koefisienTahunan: 12, pengali: 1.5, rawAkResult: raw })
    );
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      bulan: 3,
      predikatSkpId: "predikat-sb",
    });
    assert.ok(result.ok, "harus sukses");
    if (result.ok) {
      assert.equal(result.value.sumberAk, "SKP");
      assert.ok(
        Math.abs(result.value.akFinal - 1.5) < 0.001,
        `akFinal diharapkan ~1.5, dapat ${result.value.akFinal}`
      );
    }
  });

  it("tanpa akManual dan predikatSkpId → ValidationError", async () => {
    const uc = new UpsertAkBulanan(
      fakeAkBulananRepo(),
      {} as PrismaClient // tidak akan dipanggil
    );
    const result = await uc.execute({ pegawaiId: "p1", tahun: 2026, bulan: 3 });
    assert.ok(!result.ok);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });
});

// ─── HitungSkenarioProyeksi — AKTUAL_PLUS_PROYEKSI ───────────────────────────

describe("HitungSkenarioProyeksi", () => {
  it("AKTUAL_PLUS_PROYEKSI: bulan aktual dipakai, sisanya asumsi predikat", async () => {
    // Setup: nilaiPakAwal = 100, batasAtas = 200, koef = 12, pengali = 1.0 → akBulan = 1/bln
    // Aktual bulan 1: akFinal = 3.0 (lebih besar dari asumsi 1.0)
    // Mulai dari bulan 1 tahun 2026; batas jauh sehingga tidak tercapai dalam 1 bulan
    const mockPrisma = {
      pegawai: {
        findFirst: async () => ({
          id: "p1",
          namaLengkap: "Test Pegawai",
          deletedAt: null,
          jenjangJabatan: { koefisienTahunan: 12 },
          golonganRef: { batasAtas: 200 },
        }),
      },
      penetapanPak: {
        findFirst: async () => ({
          nilaiPakLama: 100,
          nilaiAkIntegrasi: 0,
          golongan: { batasAtas: 200 },
        }),
      },
      predikatSkp: {
        findUnique: async () => ({ pengali: 1.0, nama: "Baik" }),
      },
      akBulanan: {
        findMany: async () => [
          // Aktual hanya bulan Januari 2026
          { tahun: 2026, bulan: 1, akFinal: 3.0 },
        ],
      },
      periodeKenaikanPangkat: {
        findMany: async () => [],
      },
    } as unknown as PrismaClient;

    const uc = new HitungSkenarioProyeksi(mockPrisma);
    const result = await uc.execute({
      pegawaiId: "p1",
      jenis: "AKTUAL_PLUS_PROYEKSI",
      tahunMulai: 2026,
      bulanMulai: 1,
      predikatAsumsiId: "predikat-baik",
      maxTahun: 1,
    });

    assert.ok(result.ok, "harus sukses");
    if (result.ok) {
      const { proyeksi } = result.value;
      // Bulan 1: aktual 3.0 → nilaiPak = 100 + 3.0 = 103.0
      const bulan1 = proyeksi.find((p) => p.tahun === 2026 && p.bulan === 1);
      assert.ok(bulan1, "harus ada proyeksi bulan 1");
      assert.ok(
        Math.abs(bulan1!.nilaiPak - 103.0) < 0.01,
        `bulan 1 nilaiPak diharapkan 103, dapat ${bulan1!.nilaiPak}`
      );
      // Bulan 2: asumsi 12/12*1.0 = 1.0 → nilaiPak = 103 + 1.0 = 104.0
      const bulan2 = proyeksi.find((p) => p.tahun === 2026 && p.bulan === 2);
      assert.ok(bulan2, "harus ada proyeksi bulan 2");
      assert.ok(
        Math.abs(bulan2!.nilaiPak - 104.0) < 0.01,
        `bulan 2 nilaiPak diharapkan 104, dapat ${bulan2!.nilaiPak}`
      );
    }
  });

  // ─── executeBatch — ekuivalensi dengan execute per pegawai ─────────────────

  function makeBatchEquivalencePrisma(): PrismaClient {
    const pegawaiRows = [
      {
        id: "peg-a",
        namaLengkap: "Pegawai A",
        deletedAt: null,
        jenjangJabatan: { koefisienTahunan: 12 },
        golonganRef: { batasAtas: 110 },
      },
      {
        id: "peg-b",
        namaLengkap: "Pegawai B tanpa PenetapanPak",
        deletedAt: null,
        jenjangJabatan: { koefisienTahunan: 25 },
        golonganRef: { batasAtas: 200 },
      },
    ];
    // peg-b sengaja tanpa baris PenetapanPak sama sekali — menguji jalur
    // nilaiPakAwal == null lewat executeBatch.
    const penetapanRows = [
      {
        pegawaiId: "peg-a",
        periodeAkhir: new Date("2025-01-01T00:00:00.000Z"),
        nilaiPakLama: 100,
        nilaiAkIntegrasi: 0,
        golongan: { batasAtas: 110 },
      },
    ];
    const periodeKp = [
      {
        id: "kp-juli",
        nama: "Periode Juli 2026",
        tahun: 2026,
        tanggalEfektif: new Date("2026-07-01T00:00:00.000Z"),
      },
      {
        id: "kp-oktober",
        nama: "Periode Oktober 2026",
        tahun: 2026,
        tanggalEfektif: new Date("2026-10-01T00:00:00.000Z"),
      },
    ];

    return {
      pegawai: {
        findFirst: async (args: { where: { id: string } }) =>
          pegawaiRows.find((p) => p.id === args.where.id) ?? null,
        findMany: async (args: { where: { id: { in: string[] } } }) =>
          pegawaiRows.filter((p) => args.where.id.in.includes(p.id)),
      },
      penetapanPak: {
        findFirst: async (args: { where: { pegawaiId: string } }) =>
          penetapanRows.find((p) => p.pegawaiId === args.where.pegawaiId) ?? null,
        findMany: async (args: { where: { pegawaiId: { in: string[] } } }) =>
          penetapanRows.filter((p) => args.where.pegawaiId.in.includes(p.pegawaiId)),
      },
      predikatSkp: {
        findUnique: async (args: { where: { id: string } }) =>
          args.where.id === "predikat-baik"
            ? { id: "predikat-baik", nama: "Baik", pengali: 1.2 }
            : null,
      },
      periodeKenaikanPangkat: {
        findMany: async () => periodeKp,
      },
    } as unknown as PrismaClient;
  }

  it("executeBatch menghasilkan naik/periodeUsulanTerdekat identik dengan execute per pegawai, termasuk pegawai tanpa PenetapanPak", async () => {
    const prisma = makeBatchEquivalencePrisma();
    const uc = new HitungSkenarioProyeksi(prisma);
    const ids = ["peg-a", "peg-b"];
    const baseInput = {
      jenis: "FIXED_PREDIKAT" as const,
      tahunMulai: 2026,
      bulanMulai: 1,
      predikatAsumsiId: "predikat-baik",
      maxTahun: 2,
    };

    const single = new Map<string, Awaited<ReturnType<typeof uc.execute>>>();
    for (const id of ids) {
      const r = await uc.execute({ pegawaiId: id, ...baseInput });
      assert.ok(r.ok, `execute(${id}) harus sukses`);
      single.set(id, r);
    }

    const batch = await uc.executeBatch({ pegawaiIds: ids, ...baseInput });
    assert.ok(batch.ok, "executeBatch harus sukses");
    if (!batch.ok) return;

    for (const id of ids) {
      const s = single.get(id)!;
      if (!s.ok) throw new Error("unreachable — dijamin oleh assert di atas");
      const b = batch.value.get(id);
      assert.ok(b, `executeBatch harus punya hasil untuk ${id}`);
      assert.deepEqual(b!.naik, s.value.naik);
      assert.deepEqual(b!.periodeUsulanTerdekat, s.value.periodeUsulanTerdekat);
      assert.equal(b!.nilaiPakAwal, s.value.nilaiPakAwal);
    }

    // peg-b tidak punya PenetapanPak → nilaiPakAwal null pada kedua jalur,
    // bukan angka yang salah.
    assert.equal(batch.value.get("peg-b")!.nilaiPakAwal, null);
    assert.equal(batch.value.get("peg-b")!.naik, null);

    // peg-a benar-benar naik dan menemukan periode usulan berikutnya — bukan
    // cuma kebetulan sama-sama null di kedua jalur.
    assert.deepEqual(batch.value.get("peg-a")!.naik, { tahun: 2026, bulan: 9 });
    assert.equal(batch.value.get("peg-a")!.periodeUsulanTerdekat?.id, "kp-oktober");
  });

  it("executeBatch menolak jenis selain FIXED_PREDIKAT dengan ValidationError, bukan angka diam-diam salah", async () => {
    const uc = new HitungSkenarioProyeksi({} as PrismaClient);
    const result = await uc.executeBatch({
      pegawaiIds: ["peg-a"],
      jenis: "MANUAL_AK",
      tahunMulai: 2026,
      bulanMulai: 1,
    });
    assert.ok(!result.ok, "harus ditolak");
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("executeBatch dengan pegawaiIds kosong mengembalikan Map kosong tanpa query", async () => {
    const uc = new HitungSkenarioProyeksi({} as PrismaClient);
    const result = await uc.executeBatch({
      pegawaiIds: [],
      jenis: "FIXED_PREDIKAT",
      tahunMulai: 2026,
      bulanMulai: 1,
    });
    assert.ok(result.ok, "harus sukses");
    if (result.ok) assert.equal(result.value.size, 0);
  });
});

// ─── BuatUsulan — auto-fill ───────────────────────────────────────────────────

describe("BuatUsulan", () => {
  it("auto-fill akSaatUsul, golongan, periode, uji-kompetensi", async () => {
    // Setup: nilaiPakAwal = 110 (100+10), AkBulanan = [5] → akSaatUsul = 115
    // target snapshot anchor = 110 → statusAk = true (bukan batas golongan 120)
    // golonganAwal → golonganTujuan exists
    // akFungsional same jenjang → TIDAK_PERLU

    let capturedCreate: CreateUsulanDTO | null = null;

    const fakeRepo = fakeUsulanRepo({
      async countActive() { return 0; },
      async create(dto) {
        capturedCreate = dto;
        return UsulanKenaikanPangkat.reconstitute({
          ...dto,
          updatedBy: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      },
    });

    const mockPrisma = {
      pegawai: {
        findUnique: async () => ({
          id: "p1",
          nip: "198001012006041001",
          namaLengkap: "Ayu Pratama",
          golonganId: "gol-a",
          golongan: "III/a",
          deletedAt: null,
          golonganRef: { id: "gol-a", batasAtas: 120 },
          jenjangJabatan: { koefisienTahunan: 12 },
        }),
      },
      penetapanPak: {
        findFirst: async () => ({
          nilaiPakLama: 100,
          nilaiAkIntegrasi: 10,
          nilaiAkKumulatif: 110,
          targetAkSnapshot: 110,
        }),
      },
      akBulanan: {
        findMany: async () => [{ akFinal: 5 }],
      },
      golongan: {
        findUnique: async (args: { where: { id: string } }) => {
          if (args.where.id === "gol-a") return { id: "gol-a", kode: "III/a", batasAtas: 120 };
          if (args.where.id === "gol-b") return { id: "gol-b", kode: "III/b", batasAtas: 140 };
          return null;
        },
        findFirst: async () => ({ id: "gol-b", kode: "III/b" }), // next golongan
      },
      akFungsional: {
        findFirst: async () => ({ jenjang: "Ahli Pertama" }), // same jenjang → TIDAK_PERLU
      },
      periodeKenaikanPangkat: {
        findMany: async () => [], // kosong → periodeId null
      },
    } as unknown as PrismaClient;

    const uc = new BuatUsulan(mockPrisma, fakeRepo);
    const result = await uc.execute({ pegawaiId: "p1" });

    assert.ok(result.ok, "harus sukses");
    assert.ok(capturedCreate !== null, "create harus dipanggil");

    // capturedCreate is typed as CreateUsulanDTO
    const dto = capturedCreate as CreateUsulanDTO;
    // akSaatUsul = round((100+10+5)*10000)/10000 = 115
    assert.ok(
      Math.abs(dto.akSaatUsul - 115) < 0.001,
      `akSaatUsul diharapkan 115, dapat ${dto.akSaatUsul}`
    );
    assert.equal(dto.statusAk, true, "statusAk memakai target snapshot anchor");
    assert.equal(dto.golonganAwalId, "gol-a");
    assert.equal(dto.golonganTujuanId, "gol-b");
    assert.equal(dto.statusUjiKompetensi, "TIDAK_PERLU");
    assert.equal(dto.periodeId, null, "periodeId null karena master periode kosong");
    assert.equal(dto.statusUsulan, "DRAFT");
    assert.equal(dto.pegawaiNipSnapshot, "198001012006041001");
    assert.equal(dto.pegawaiNamaSnapshot, "Ayu Pratama");
    assert.equal(dto.golonganAwalKodeSnapshot, "III/a");
    assert.equal(dto.golonganTujuanKodeSnapshot, "III/b");
    assert.equal(dto.periodeNamaSnapshot, null);
    assert.equal(dto.periodeTanggalEfektifSnapshot, null);
    assert.equal(dto.akFormulaVersion, "AK_USULAN_V2");
    assert.ok(dto.computedAt instanceof Date);
  });
});

// ─── UbahStatusUsulan — A1 rejection ─────────────────────────────────────────

describe("UbahStatusUsulan", () => {
  it("A1: menolak SIAP_USUL saat live AK tidak cukup meski snapshot statusAk=true", async () => {
    // Snapshot lama bilang statusAk = true (stale), tapi live AK = 100 < batasAtas 110
    const storedUsulan = UsulanKenaikanPangkat.reconstitute({
      id: "u1",
      pegawaiId: "p1",
      periodeId: "periode-1",
      golonganAwalId: "gol-a",
      golonganTujuanId: "gol-b",
      akSaatUsul: 115, // stale — pernah memenuhi
      statusAk: true,  // stale snapshot
      statusDokumen: "LENGKAP",
      statusUjiKompetensi: "TIDAK_PERLU",
      statusUsulan: "SIAP_VERIFIKASI",
      catatanVerifikator: null,
      createdBy: null,
      updatedBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      pegawaiNipSnapshot: "198001012006041001",
      pegawaiNamaSnapshot: "Ayu Pratama",
      golonganAwalKodeSnapshot: "III/a",
      golonganTujuanKodeSnapshot: "III/b",
      periodeNamaSnapshot: "April 2026",
      periodeTanggalEfektifSnapshot: new Date("2026-04-01"),
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: new Date(),
    });

    const fakeRepo = fakeUsulanRepo({
      async findById() { return storedUsulan; },
    });

    // Live recompute: nilaiPakAwal = 100, tidak ada AkBulanan → akSaatUsul = 100
    // batasAtas = 110 → statusAk = false → gate blocks
    const mockPrisma = {
      penetapanPak: {
        count: async () => 1, // hasPenetapanPak = true
        findFirst: async () => ({ nilaiPakLama: 100, nilaiAkIntegrasi: 0 }),
      },
      akBulanan: {
        findMany: async () => [], // tidak ada AK tahun ini → totalAkTahun = 0
      },
      golongan: {
        findUnique: async () => ({ id: "gol-a", batasAtas: 110 }),
      },
    } as unknown as PrismaClient;

    const uc = new UbahStatusUsulan(mockPrisma, fakeRepo);
    const result = await uc.execute({
      id: "u1",
      statusUsulan: "SIAP_USUL",
      updatedBy: "admin-1",
      actorRole: AppRole.KEPALA,
      actorAllowedUnitIds: null,
    });

    assert.ok(!result.ok, "harus ditolak");
    if (!result.ok) {
      assert.equal(result.error.code, "CONFLICT");
      assert.ok(
        result.error.message.includes("Angka Kredit"),
        `pesan error harus menyebut AK, dapat: "${result.error.message}"`
      );
    }
  });

  it("transisi non-SIAP_USUL (mis. DITOLAK) tidak melakukan recompute AK", async () => {
    // Setup usulan dengan statusAk = false (belum memenuhi)
    const storedUsulan = UsulanKenaikanPangkat.reconstitute({
      id: "u2",
      pegawaiId: "p2",
      periodeId: null,
      golonganAwalId: "gol-a",
      golonganTujuanId: null,
      akSaatUsul: 90,
      statusAk: false,
      statusDokumen: "BELUM_LENGKAP",
      statusUjiKompetensi: "TIDAK_PERLU",
      statusUsulan: "SIAP_VERIFIKASI",
      catatanVerifikator: null,
      createdBy: null,
      updatedBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      pegawaiNipSnapshot: "198001012006041001",
      pegawaiNamaSnapshot: "Ayu Pratama",
      golonganAwalKodeSnapshot: "III/a",
      golonganTujuanKodeSnapshot: null,
      periodeNamaSnapshot: null,
      periodeTanggalEfektifSnapshot: null,
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: new Date(),
    });

    const updatedUsulan = UsulanKenaikanPangkat.reconstitute({
      ...storedUsulan.toJSON(),
      statusUsulan: "DITOLAK",
    });

    const fakeRepo = fakeUsulanRepo({
      async findById(id) {
        if (id !== "u2") return null;
        if (findByIdCalls === 0) {
          findByIdCalls++;
          return storedUsulan;
        }
        return updatedUsulan;
      },
    });
    let findByIdCalls = 0;

    // prisma.$transaction dikonfigurasi untuk sukses; tidak memanggil penetapanPak
    let penetapanCalled = false;
    const mockPrisma = {
      penetapanPak: {
        count: async () => { penetapanCalled = true; return 0; },
        findFirst: async () => { penetapanCalled = true; return null; },
      },
      $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
        return cb({
          usulanKenaikanPangkat: { update: async () => ({}) },
          usulanStatusHistory: { create: async () => ({}) },
          auditLog: { create: async () => ({}) },
        });
      },
    } as unknown as PrismaClient;

    const uc = new UbahStatusUsulan(mockPrisma, fakeRepo);
    const result = await uc.execute({
      id: "u2",
      statusUsulan: "DITOLAK",
      actorRole: AppRole.KEPALA,
      actorAllowedUnitIds: null,
    });

    assert.ok(result.ok, "DITOLAK harus sukses tanpa gate check");
    assert.equal(penetapanCalled, false, "penetapanPak tidak boleh dicek untuk DITOLAK");
  });

  it("security boundary: KEPALA menyetujui usulan di luar subtree-nya -> AuthorizationError", async () => {
    const storedUsulan = UsulanKenaikanPangkat.reconstitute({
      id: "u3",
      pegawaiId: "p3",
      periodeId: "periode-1",
      golonganAwalId: "gol-a",
      golonganTujuanId: "gol-b",
      akSaatUsul: 115,
      statusAk: true,
      statusDokumen: "LENGKAP",
      statusUjiKompetensi: "TIDAK_PERLU",
      statusUsulan: "SIAP_VERIFIKASI",
      catatanVerifikator: null,
      createdBy: null,
      updatedBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      pegawaiNipSnapshot: "198001012006041001",
      pegawaiNamaSnapshot: "Ayu Pratama",
      golonganAwalKodeSnapshot: "III/a",
      golonganTujuanKodeSnapshot: "III/b",
      periodeNamaSnapshot: "April 2026",
      periodeTanggalEfektifSnapshot: new Date("2026-04-01"),
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: new Date(),
    });

    const fakeRepo = fakeUsulanRepo({
      async findById() { return storedUsulan; },
    });

    // Pegawai berada di "unit-lain" — di luar subtree KEPALA ("unit-saya").
    const mockPrisma = {
      pegawai: {
        findUnique: async () => ({ unitKerjaId: "unit-lain" }),
      },
    } as unknown as PrismaClient;

    const uc = new UbahStatusUsulan(mockPrisma, fakeRepo);
    const result = await uc.execute({
      id: "u3",
      statusUsulan: "SIAP_USUL",
      actorRole: AppRole.KEPALA,
      actorAllowedUnitIds: ["unit-saya"],
    });

    assert.ok(!result.ok, "harus ditolak — di luar scope");
    if (!result.ok) {
      assert.equal(result.error.code, "AUTHORIZATION_ERROR");
    }
  });
});
