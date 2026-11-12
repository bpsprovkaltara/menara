import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildAbkRecapSnapshot,
  classifyWorkforceSnapshot,
  formatAbkSnapshotDate,
  referenceDateForYear,
  selectAbkYear,
} from "../src/core/use-cases/abk/workforce-snapshot";
import type { AbkWorkforceAssignmentInput } from "../src/core/use-cases/abk/workforce-snapshot";
import {
  StatusKepegawaian,
  StatusPegawai,
} from "../src/generated/prisma/enums";

const tanggalAcuan = new Date("2026-07-17T00:00:00.000+08:00");

const formasi = [
  { id: "formasi-6500-a", satkerId: "satker-6500" },
  { id: "formasi-6500-b", satkerId: "satker-6500" },
  { id: "formasi-6571-a", satkerId: "satker-6571" },
];

function pegawai(
  id: string,
  statusKepegawaian: StatusKepegawaian | null,
  unitKerjaId = "satker-6500",
  status: StatusPegawai = StatusPegawai.AKTIF
) {
  return {
    id,
    unitKerjaId,
    status,
    statusKepegawaian,
    deletedAt: null,
  };
}

function penugasan(
  id: string,
  pegawaiId: string,
  formasiJabatanId: string,
  tglMulai: Date | null = new Date("2026-01-01T00:00:00.000Z"),
  tglSelesai: Date | null = null
) {
  return { id, pegawaiId, formasiJabatanId, tglMulai, tglSelesai };
}

describe("ABK workforce snapshot classifier", () => {
  it("counts active PNS, CPNS, and PPPK as available and maps a valid current assignment", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [
        pegawai("pns", StatusKepegawaian.PNS),
        pegawai("cpns", StatusKepegawaian.CPNS),
        pegawai("pppk", StatusKepegawaian.PPPK),
        pegawai(
          "inactive",
          StatusKepegawaian.PNS,
          "satker-6500",
          StatusPegawai.NON_AKTIF
        ),
      ],
      penugasan: [
        penugasan("assignment-pns", "pns", "formasi-6500-a"),
        penugasan("assignment-cpns", "cpns", "formasi-6500-b"),
        penugasan("assignment-pppk", "pppk", "formasi-6500-a"),
      ],
    });

    assert.deepEqual(result.totals, {
      pegawaiAktif: 3,
      pegawaiTersedia: 3,
      terpetakan: 3,
      belumTerpetakan: 0,
      konflik: 0,
      tugasBelajar: 0,
      statusTidakLengkap: 0,
    });
    assert.equal(result.byEmployeeId.pns.bucket, "terpetakan");
    assert.equal(result.byEmployeeId.cpns.bucket, "terpetakan");
    assert.equal(result.byEmployeeId.pppk.bucket, "terpetakan");
    assert.equal(result.byEmployeeId.inactive, undefined);
  });

  it("puts PNS_TB in its own bucket and excludes it from available headcount even when assigned", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [pegawai("tb", StatusKepegawaian.PNS_TB)],
      penugasan: [penugasan("assignment-tb", "tb", "formasi-6500-a")],
    });

    assert.equal(result.byEmployeeId.tb.bucket, "tugasBelajar");
    assert.equal(result.totals.pegawaiAktif, 1);
    assert.equal(result.totals.pegawaiTersedia, 0);
    assert.equal(result.totals.terpetakan, 0);
    assert.equal(result.totals.tugasBelajar, 1);
  });

  it("classifies an available employee without a current assignment as unmapped", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [pegawai("unmapped", StatusKepegawaian.PNS)],
      penugasan: [
        penugasan(
          "expired",
          "unmapped",
          "formasi-6500-a",
          new Date("2025-01-01T00:00:00.000Z"),
          new Date("2025-12-31T23:59:59.999Z")
        ),
      ],
    });

    assert.equal(result.byEmployeeId.unmapped.bucket, "belumTerpetakan");
    assert.equal(result.totals.pegawaiTersedia, 1);
    assert.equal(result.totals.belumTerpetakan, 1);
  });

  it("includes assignments that start on the Makassar calendar reference date", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [pegawai("same-day", StatusKepegawaian.PNS)],
      penugasan: [
        penugasan(
          "same-day",
          "same-day",
          "formasi-6500-a",
          new Date("2026-07-17T00:00:00.000Z")
        ),
      ],
    });

    assert.equal(result.byEmployeeId["same-day"].bucket, "terpetakan");
  });

  it("uses the employee satker as authority and marks a cross-satker assignment as conflict", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [pegawai("cross", StatusKepegawaian.PNS, "satker-6571")],
      penugasan: [penugasan("cross-assignment", "cross", "formasi-6500-a")],
    });

    assert.equal(result.byEmployeeId.cross.bucket, "konflik");
    assert.equal(result.byEmployeeId.cross.satkerId, "satker-6571");
    assert.equal(result.totals.pegawaiTersedia, 1);
    assert.equal(result.totals.konflik, 1);
    assert.equal(result.totals.terpetakan, 0);
  });

  it("counts an employee with duplicate current assignments once and classifies it as conflict", () => {
    const result = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [pegawai("duplicate", StatusKepegawaian.PNS)],
      penugasan: [
        penugasan("duplicate-a", "duplicate", "formasi-6500-a"),
        penugasan("duplicate-b", "duplicate", "formasi-6500-b"),
      ],
    });

    assert.equal(Object.keys(result.byEmployeeId).length, 1);
    assert.equal(result.byEmployeeId.duplicate.bucket, "konflik");
    assert.equal(result.totals.pegawaiAktif, 1);
    assert.equal(result.totals.pegawaiTersedia, 1);
    assert.equal(result.totals.konflik, 1);
    assert.equal(result.totals.terpetakan, 0);
  });
});

describe("ABK recap snapshot", () => {
  it("defaults to the current year when available, otherwise to the latest available year", () => {
    assert.equal(selectAbkYear([2025, 2026, 2027], undefined, 2026), 2026);
    assert.equal(selectAbkYear([2025, 2027], undefined, 2026), 2027);
    assert.equal(selectAbkYear([2025, 2026, 2027], 2025, 2026), 2025);
    assert.equal(selectAbkYear([2025, 2026, 2027], 2099, 2026), 2026);
  });

  it("keeps satker headcount gap separate from valid formasi mapping gap", () => {
    const classifications = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi,
      pegawai: [
        pegawai("mapped", StatusKepegawaian.PNS),
        pegawai("unmapped", StatusKepegawaian.CPNS),
        pegawai("conflict", StatusKepegawaian.PPPK),
        pegawai("tb", StatusKepegawaian.PNS_TB),
      ],
      penugasan: [
        penugasan("mapped", "mapped", "formasi-6500-a"),
        penugasan("conflict-a", "conflict", "formasi-6500-a"),
        penugasan("conflict-b", "conflict", "formasi-6500-b"),
        penugasan("tb", "tb", "formasi-6500-a"),
      ],
    });

    const recap = buildAbkRecapSnapshot({
      tahunDipilih: 2026,
      tanggalAcuan,
      classifications,
      kebutuhan: [
        { satkerId: "satker-6500", satkerNama: "BPS Provinsi", tahun: 2026, kebutuhan: 5 },
        { satkerId: "satker-6500", satkerNama: "BPS Provinsi", tahun: 2027, kebutuhan: 8 },
      ],
    });

    assert.equal(recap.baris.length, 1);
    assert.deepEqual(recap.baris[0], {
      satkerId: "satker-6500",
      satkerNama: "BPS Provinsi",
      tahun: 2026,
      kebutuhan: 5,
      pegawaiAktif: 4,
      pegawaiTersedia: 3,
      terpetakanFormasi: 1,
      belumTerpetakan: 1,
      konflik: 1,
      tugasBelajar: 1,
      statusTidakLengkap: 0,
      selisihRiil: 2,
      selisihFormasi: 4,
    });
    assert.equal(recap.total.pegawaiTersedia, 3);
    assert.equal(recap.total.terpetakanFormasi, 1);
    assert.equal(recap.total.selisihRiil, 2);
    assert.equal(recap.total.selisihFormasi, 4);
    assert.equal(recap.total.kekuranganBruto, 2);
    assert.equal(recap.total.kelebihanBruto, 0);
  });
});

describe("referenceDateForYear", () => {
  it("passes the current year (Asia/Makassar) through as-is", () => {
    const now = new Date("2026-06-15T03:00:00.000Z"); // 11:00 Makassar, still 2026
    assert.equal(referenceDateForYear(2026, now), now);
  });

  it("renders any other requested year as 31 Dec in Asia/Makassar", () => {
    const now = new Date("2026-06-15T00:00:00.000Z");
    assert.equal(
      formatAbkSnapshotDate(referenceDateForYear(2024, now)),
      "2024-12-31"
    );
    assert.equal(
      formatAbkSnapshotDate(referenceDateForYear(2027, now)),
      "2027-12-31"
    );
  });

  it("uses the Makassar calendar boundary, not UTC, at the year edge", () => {
    // 2025-12-31T20:00Z is already 2026-01-01 in Asia/Makassar (+8)
    const now = new Date("2025-12-31T20:00:00.000Z");
    assert.equal(formatAbkSnapshotDate(now), "2026-01-01");

    assert.equal(referenceDateForYear(2026, now), now);
    assert.equal(
      formatAbkSnapshotDate(referenceDateForYear(2025, now)),
      "2025-12-31"
    );
  });
});

describe("alasan belum terpetakan", () => {
  const acuan = new Date("2026-07-17T00:00:00.000+08:00");

  function jalankan(over: {
    formasi?: Array<{ id: string; satkerId: string; jabatanId?: string | null }>;
    penugasan?: AbkWorkforceAssignmentInput[];
    jabatanPegawai?: string | null;
  }) {
    return classifyWorkforceSnapshot({
      tanggalAcuan: acuan,
      formasi: over.formasi ?? [],
      pegawai: [
        {
          id: "p1",
          unitKerjaId: "satker-6500",
          status: StatusPegawai.AKTIF,
          statusKepegawaian: StatusKepegawaian.PNS,
          deletedAt: null,
          ...(over.jabatanPegawai !== undefined
            ? { jabatanId: over.jabatanPegawai }
            : {}),
        },
      ],
      penugasan: over.penugasan ?? [],
    }).byEmployeeId["p1"];
  }

  it("menandai ADA_KURSI_KOSONG saat kursi sejenis di satkernya masih kosong", () => {
    const hasil = jalankan({
      formasi: [{ id: "f1", satkerId: "satker-6500", jabatanId: "jab-1" }],
      jabatanPegawai: "jab-1",
    });
    assert.equal(hasil.bucket, "belumTerpetakan");
    assert.equal(hasil.alasanBelumTerpetakan, "ADA_KURSI_KOSONG");
  });

  it("menandai TANPA_KURSI_KOSONG saat kursi sejenis sudah terisi semua", () => {
    const hasil = jalankan({
      formasi: [{ id: "f1", satkerId: "satker-6500", jabatanId: "jab-1" }],
      jabatanPegawai: "jab-1",
      penugasan: [
        {
          id: "a1",
          pegawaiId: "orang-lain",
          formasiJabatanId: "f1",
          tglMulai: null,
          tglSelesai: null,
        },
      ],
    });
    assert.equal(hasil.alasanBelumTerpetakan, "TANPA_KURSI_KOSONG");
  });

  it("menandai TANPA_KURSI_KOSONG saat satkernya tidak punya kursi sejenis", () => {
    const hasil = jalankan({
      formasi: [{ id: "f1", satkerId: "satker-6500", jabatanId: "jab-lain" }],
      jabatanPegawai: "jab-1",
    });
    assert.equal(hasil.alasanBelumTerpetakan, "TANPA_KURSI_KOSONG");
  });

  it("menandai JABATAN_TIDAK_DIKENAL saat pegawai tidak tertaut katalog", () => {
    const hasil = jalankan({
      formasi: [{ id: "f1", satkerId: "satker-6500", jabatanId: "jab-1" }],
      jabatanPegawai: null,
    });
    assert.equal(hasil.alasanBelumTerpetakan, "JABATAN_TIDAK_DIKENAL");
  });

  it("tidak menebak saat pemanggil tidak menyediakan jabatanId", () => {
    const hasil = jalankan({ formasi: [{ id: "f1", satkerId: "satker-6500" }] });
    assert.equal(hasil.bucket, "belumTerpetakan");
    assert.equal(hasil.alasanBelumTerpetakan, undefined);
  });

  it("tidak mengisi alasan untuk bucket selain belumTerpetakan", () => {
    const hasil = classifyWorkforceSnapshot({
      tanggalAcuan: acuan,
      formasi: [{ id: "f1", satkerId: "satker-6500", jabatanId: "jab-1" }],
      pegawai: [
        {
          id: "p1",
          unitKerjaId: "satker-6500",
          status: StatusPegawai.AKTIF,
          statusKepegawaian: StatusKepegawaian.PNS_TB,
          deletedAt: null,
          jabatanId: "jab-1",
        },
      ],
      penugasan: [],
    }).byEmployeeId["p1"];
    assert.equal(hasil.bucket, "tugasBelajar");
    assert.equal(hasil.alasanBelumTerpetakan, undefined);
  });
});
