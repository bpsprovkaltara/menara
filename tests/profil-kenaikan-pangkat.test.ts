/**
 * Use-case orchestration tests untuk ProfilKenaikanPangkat (fake IPakQuery,
 * no real DB). Gaya mengikuti tests/use-cases-kp.test.ts.
 *
 * Catatan: use-case ini memanggil `HitungProyeksiPAK` secara internal, yang
 * memakai IPakQuery yang sama — fake di bawah memuaskan kedua pemanggil.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";

import { ProfilKenaikanPangkat } from "../src/core/use-cases/pak/ProfilKenaikanPangkat";
import { HitungProyeksiPAK } from "../src/core/use-cases/pak/HitungProyeksiPAK";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";
import { AppRole } from "../src/generated/prisma/client";

// ─── fixtures ────────────────────────────────────────────────────────────────

const pegawaiRow = {
  id: "p1",
  namaLengkap: "Pegawai Uji",
  nip: "197001012000121001",
  jabatan: "Statistisi Ahli Muda",
  jenisJabatan: "FUNGSIONAL",
  jenjangJabatan: { nama: "Ahli Muda", koefisienTahunan: 12 },
  golonganRef: { kode: "III/c", batasAtas: 200 },
  unitKerja: { name: "BPS Provinsi Kalimantan Utara" },
};

const penetapanRow = {
  id: "pp1",
  tanggalPak: new Date("2024-01-15"),
  periodeAkhir: new Date("2023-12-31"),
  basisAk: "ABSOLUT",
  sumberData: "MANUAL",
  sourceRow: null,
  golongan: { kode: "III/c", batasAtas: 200 },
  nilaiPakLama: 100,
  nilaiAkIntegrasi: 5,
  nilaiAkKumulatif: null,
  targetAkSnapshot: null,
  koefisienTahunanSnapshot: null,
  golonganKodeSnapshot: null,
  jenjangNamaSnapshot: null,
  bahanDinilai: "Ijazah",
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
  createdAt: new Date("2026-01-01"),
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

function makeQuery(overrides: {
  pegawai?: unknown | null;
  penetapan?: unknown[];
  totalPenetapan?: number;
  penetapanFirst?: unknown | null;
  akBulanan?: unknown[];
  onPenetapanPage?: (skip: number, take: number) => void;
  onRiwayatAk?: () => void;
} = {}): IPakQuery {
  return {
    findPegawaiHeader: async () =>
      overrides.pegawai === undefined ? pegawaiRow : overrides.pegawai,
    findPenetapanPage: async (_pegawaiId: string, skip: number, take: number) => {
      overrides.onPenetapanPage?.(skip, take);
      return overrides.penetapan ?? [penetapanRow];
    },
    countPenetapan: async () => overrides.totalPenetapan ?? 1,
    findAkBulananDetail: async () => overrides.akBulanan ?? [akBulananRow],
    listGolonganOptions: async () => golonganOptionRows,
    listPredikatOptions: async () => predikatOptionRows,
    findUsulanByPegawai: async () => [usulanRow],
    listPeriodeAktifOptions: async () =>
      [periodeRow].map((p) => ({ id: p.id, nama: p.nama })),
    findRiwayatAk: async () => {
      overrides.onRiwayatAk?.();
      return [auditRow];
    },
    // ── dipakai HitungProyeksiPAK internal ──
    findPegawaiAnchor: async () =>
      overrides.pegawai === undefined ? pegawaiRow : overrides.pegawai,
    findPenetapanAnchorTerbaru: async () =>
      overrides.penetapanFirst === undefined
        ? {
            ...penetapanRow,
            golongan: { kode: "III/c", batasAtas: 200 },
          }
        : overrides.penetapanFirst,
    findPeriodeKpAktif: async () => [periodeRow],
    findPredikatById: async () => null,
    findAkBulananTahun: async () =>
      (overrides.akBulanan ?? [akBulananRow]) as Array<{
        bulan: number;
        akFinal: number;
      }>,
    findPredikatBaik: async () => null,
    loadDaftarKenaikan: async () => [],
    loadRingkasanJf: async () => [],
  } as unknown as IPakQuery;
}

function makeUseCase(overrides: Parameters<typeof makeQuery>[0]) {
  const query = makeQuery(overrides);
  return new ProfilKenaikanPangkat(query, new HitungProyeksiPAK(query));
}

// ─── ProfilKenaikanPangkat ────────────────────────────────────────────────────

describe("ProfilKenaikanPangkat", () => {
  it("pegawai tidak ditemukan → NOT_FOUND", async () => {
    const uc = makeUseCase({ pegawai: null });
    const result = await uc.execute({
      pegawaiId: "missing",
      tahun: 2026,
      penetapanPage: 1,
      actorRole: AppRole.ADMIN,
    });
    assert.ok(!result.ok, "harus gagal");
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("happy path: view-model lengkap (pilihanTahun, pageSize, nilaiPakAwal)", async () => {
    const uc = makeUseCase({});
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
      actorRole: AppRole.ADMIN,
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
    const uc = makeUseCase({
      penetapan: [],
      totalPenetapan: 0,
      penetapanFirst: null,
      akBulanan: [],
    });
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
      actorRole: AppRole.ADMIN,
    });
    assert.ok(result.ok, "harus sukses");
    if (!result.ok) return;
    assert.ok(result.value.needsPak, "needsPak harus true");
    assert.ok(result.value.needsAk, "needsAk harus true");
    assert.ok(
      result.value.proyeksi.missingData.includes("PENETAPAN_PAK"),
      "missingData harus memuat kode PENETAPAN_PAK"
    );
    // usulanRow berstatus DRAFT; ADMIN boleh ke SIAP_VERIFIKASI atau DITOLAK.
    assert.ok(result.value.usulanList.length > 0);
    assert.deepEqual(result.value.usulanList[0].allowedTransitions, [
      "SIAP_VERIFIKASI",
      "DITOLAK",
    ]);
  });

  it("akBulanan kosong → riwayatAk kosong dan findRiwayatAk tidak dipanggil", async () => {
    let riwayatCalled = false;
    const uc = makeUseCase({
      akBulanan: [],
      onRiwayatAk: () => {
        riwayatCalled = true;
      },
    });
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 1,
      actorRole: AppRole.ADMIN,
    });
    assert.ok(result.ok, "harus sukses");
    if (!result.ok) return;
    assert.equal(result.value.riwayatAk.length, 0);
    assert.equal(riwayatCalled, false, "findRiwayatAk tidak boleh dipanggil");
  });

  it("penetapanPage 3 → skip=20, take=10", async () => {
    let captured: { skip: number; take: number } | null = null;
    const uc = makeUseCase({
      onPenetapanPage: (skip, take) => {
        captured = { skip, take };
      },
    });
    const result = await uc.execute({
      pegawaiId: "p1",
      tahun: 2026,
      penetapanPage: 3,
      actorRole: AppRole.ADMIN,
    });
    assert.ok(result.ok, "harus sukses");
    assert.ok(captured !== null, "findPenetapanPage harus dipanggil");
    const args = captured as { skip: number; take: number };
    assert.equal(args.skip, 20);
    assert.equal(args.take, 10);
  });
});
