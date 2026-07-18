/**
 * Use-case orchestration tests untuk ProfilKenaikanPangkat (mock-prisma, no
 * real DB). Gaya mengikuti tests/use-cases-kp.test.ts.
 *
 * Catatan: use-case ini memanggil `HitungProyeksiPAK` secara internal, yang
 * lagi-lagi memanggil `pegawai.findFirst`, `akBulanan.findMany`, dan
 * `periodeKenaikanPangkat.findMany` — masing-masing dengan `select`/`include`
 * berbeda dari query milik ProfilKenaikanPangkat sendiri. Mock di bawah
 * mengembalikan row superset yang memuaskan kedua pemanggil sekaligus.
 */
import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { ProfilKenaikanPangkat } from "../src/core/use-cases/pak/ProfilKenaikanPangkat";
import type { PrismaClient } from "../src/generated/prisma/client";

// ─── fixtures ────────────────────────────────────────────────────────────────

const pegawaiRow = {
  id: "p1",
  namaLengkap: "Pegawai Uji",
  jabatan: "Statistisi Ahli Muda",
  jenisJabatan: "FUNGSIONAL",
  deletedAt: null,
  jenjangJabatan: { nama: "Ahli Muda", koefisienTahunan: 12 },
  golonganRef: { kode: "III/c", batasAtas: 200 },
  unitKerja: { name: "BPS Provinsi Kalimantan Utara" },
};

const penetapanRow = {
  id: "pp1",
  tanggalPak: new Date("2024-01-15"),
  golongan: { kode: "III/c" },
  nilaiPakLama: 100,
  nilaiAkIntegrasi: 5,
  bahanDinilai: "Ijazah",
};

const penetapanFirstRow = {
  nilaiPakLama: 100,
  nilaiAkIntegrasi: 5,
  golongan: { kode: "III/c", batasAtas: 200 },
};

const akBulananRow = {
  id: "ak1",
  tahun: 2026,
  bulan: 1,
  sumberAk: "SKP",
  akManual: null,
  akFinal: 1.5,
  predikatSkp: { nama: "Baik" },
};

const golonganOptionRows = [{ id: "g1", kode: "III/c" }];
const predikatOptionRows = [{ id: "pr1", nama: "Baik" }];

const periodeRow = {
  id: "periode1",
  nama: "April 2026",
  tahun: 2026,
  tanggalEfektif: new Date("2026-04-01"),
};

const usulanRow = {
  id: "u1",
  periodeId: "periode1",
  golonganAwalId: "ga1",
  golonganTujuanId: "gt1",
  akSaatUsul: 100,
  statusAk: true,
  statusDokumen: "LENGKAP",
  statusUjiKompetensi: "TIDAK_PERLU",
  statusUsulan: "DRAFT",
  catatanVerifikator: null,
  golonganAwal: { kode: "III/b" },
  golonganTujuan: { kode: "III/c" },
  periode: { nama: "April 2026" },
};

const auditRow = {
  id: "al1",
  entity: "ak_bulanan",
  entityId: "ak1",
  action: "CREATE",
  occurredAt: new Date("2026-01-05"),
};

// ─── helpers ─────────────────────────────────────────────────────────────────

function makePrisma(overrides: {
  pegawai?: unknown | null;
  penetapan?: unknown[];
  totalPenetapan?: number;
  penetapanFirst?: unknown | null;
  akBulanan?: unknown[];
  onPenetapanFindMany?: (args: { skip?: number; take?: number }) => void;
  onAuditFindMany?: () => void;
} = {}): PrismaClient {
  return {
    pegawai: {
      findFirst: async () => (overrides.pegawai === undefined ? pegawaiRow : overrides.pegawai),
    },
    penetapanPak: {
      findMany: async (args: { skip?: number; take?: number }) => {
        overrides.onPenetapanFindMany?.(args);
        return overrides.penetapan ?? [penetapanRow];
      },
      count: async () => overrides.totalPenetapan ?? 1,
      findFirst: async () =>
        overrides.penetapanFirst === undefined ? penetapanFirstRow : overrides.penetapanFirst,
    },
    akBulanan: {
      findMany: async () => overrides.akBulanan ?? [akBulananRow],
    },
    golongan: {
      findMany: async () => golonganOptionRows,
    },
    predikatSkp: {
      findMany: async () => predikatOptionRows,
      findUnique: async () => null,
    },
    usulanKenaikanPangkat: {
      findMany: async () => [usulanRow],
    },
    periodeKenaikanPangkat: {
      findMany: async () => [periodeRow],
    },
    auditLog: {
      findMany: async () => {
        overrides.onAuditFindMany?.();
        return [auditRow];
      },
    },
  } as unknown as PrismaClient;
}

// ─── ProfilKenaikanPangkat ────────────────────────────────────────────────────

describe("ProfilKenaikanPangkat", () => {
  it("pegawai tidak ditemukan → NOT_FOUND", async () => {
    const uc = new ProfilKenaikanPangkat(makePrisma({ pegawai: null }));
    const result = await uc.execute({
      pegawaiId: "missing",
      tahun: 2026,
      penetapanPage: 1,
    });
    assert.ok(!result.ok, "harus gagal");
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("happy path: view-model lengkap (pilihanTahun, pageSize, nilaiPakAwal)", async () => {
    const uc = new ProfilKenaikanPangkat(makePrisma());
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
    });
    assert.ok(result.ok, "harus sukses");
    if (!result.ok) return;
    const view = result.value;
    assert.equal(view.pageSize, 10);
    assert.equal(view.pilihanTahun.length, 3);
    assert.ok(view.pilihanTahun.includes(new Date().getFullYear()));
    assert.equal(view.penetapan[0].nilaiPakAwal, 105); // 100 + 5
    assert.equal(view.pegawai.namaLengkap, "Pegawai Uji");
    assert.equal(view.golonganOptions.length, 1);
    assert.equal(view.predikatOptions.length, 1);
  });

  it("tanpa penetapan dan tanpa akBulanan → needsPak && needsAk", async () => {
    const uc = new ProfilKenaikanPangkat(
      makePrisma({ penetapan: [], totalPenetapan: 0, penetapanFirst: null, akBulanan: [] })
    );
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
    });
    assert.ok(result.ok, "harus sukses");
    if (!result.ok) return;
    assert.ok(result.value.needsPak, "needsPak harus true");
    assert.ok(result.value.needsAk, "needsAk harus true");
  });

  it("akBulanan kosong → riwayatAk kosong dan auditLog.findMany tidak dipanggil", async () => {
    let auditCalled = false;
    const uc = new ProfilKenaikanPangkat(
      makePrisma({ akBulanan: [], onAuditFindMany: () => { auditCalled = true; } })
    );
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
    });
    assert.ok(result.ok, "harus sukses");
    if (!result.ok) return;
    assert.equal(result.value.riwayatAk.length, 0);
    assert.equal(auditCalled, false, "auditLog.findMany tidak boleh dipanggil");
  });

  it("penetapanPage 3 → skip=20, take=10", async () => {
    let captured: { skip?: number; take?: number } | null = null;
    const uc = new ProfilKenaikanPangkat(
      makePrisma({ onPenetapanFindMany: (args) => { captured = args; } })
    );
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 3,
    });
    assert.ok(result.ok, "harus sukses");
    assert.ok(captured !== null, "findMany harus dipanggil");
    const args = captured as { skip?: number; take?: number };
    assert.equal(args.skip, 20);
    assert.equal(args.take, 10);
  });
});
