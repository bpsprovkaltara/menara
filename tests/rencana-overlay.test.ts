import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  applyRencanaOverlay,
  applyRencanaOverlayByPeriode,
  type RencanaOverlayEmployeeInput,
  type RencanaOverlayFormasiInput,
  type RencanaOverlayPeriodeRencanaInput,
  type RencanaOverlayRencanaInput,
} from "../src/core/use-cases/abk/rencana-overlay";

const formasiA: RencanaOverlayFormasiInput = { id: "formasi-a", satkerId: "satker-1" };
const formasiB: RencanaOverlayFormasiInput = { id: "formasi-b", satkerId: "satker-2" };

function emp(
  pegawaiId: string,
  satkerId: string,
  formasiJabatanId: string | null,
  bucket: RencanaOverlayEmployeeInput["bucket"] = "terpetakan"
): RencanaOverlayEmployeeInput {
  return { pegawaiId, satkerId, formasiJabatanId, bucket };
}

function rencana(
  overrides: Partial<RencanaOverlayRencanaInput> & { id: string; tahun: number }
): RencanaOverlayRencanaInput {
  return {
    pegawaiId: null,
    formasiJabatanId: null,
    tanggalEfektif: null,
    jumlah: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("applyRencanaOverlay", () => {
  it("menerapkan rencana promosi tepat pada batas tahun (tahun == target), bukan tahun setelahnya", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const rencanaDalamBatas = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });
    const rencanaSetelahBatas = rencana({
      id: "r2",
      tahun: 2028,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });

    const hasil2027 = applyRencanaOverlay(
      classification,
      [rencanaDalamBatas, rencanaSetelahBatas],
      2027,
      2026
    );
    const p1di2027 = hasil2027.employees.find((e) => e.pegawaiId === "p1");
    assert.equal(p1di2027?.formasiJabatanId, formasiB.id);
    assert.equal(hasil2027.ignored.length, 0);

    // Proyeksi tahun 2026 (< tahun rencana): rencana belum berlaku, bukan
    // error — tidak diterapkan dan tidak dilaporkan.
    const hasil2026 = applyRencanaOverlay(
      classification,
      [rencanaDalamBatas, rencanaSetelahBatas],
      2026,
      2026
    );
    const p1di2026 = hasil2026.employees.find((e) => e.pegawaiId === "p1");
    assert.equal(p1di2026?.formasiJabatanId, formasiA.id);
    assert.equal(hasil2026.ignored.length, 0);
  });

  it("mutasi memindahkan kepala utuh: satker asal berlubang, tanpa dobel di batas tahun", () => {
    const classification = {
      employees: [emp("p1", formasiA.satkerId, formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const rencanaMutasi = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });

    const hasil = applyRencanaOverlay(classification, [rencanaMutasi], 2027, 2026);
    assert.equal(hasil.employees.length, 1);
    const p1 = hasil.employees[0];
    assert.equal(p1.satkerId, formasiB.satkerId);
    assert.equal(p1.formasiJabatanId, formasiB.id);
    // Satker asal (formasiA.satkerId) tidak lagi punya siapa pun mengisi p1 —
    // tidak ada baris tersisa dengan satkerId lama.
    assert.equal(
      hasil.employees.some((e) => e.satkerId === formasiA.satkerId),
      false
    );
  });

  it("rangkaian dua langkah di tahun sama: hasil akhir menang", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const langkah1 = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
      tanggalEfektif: new Date("2027-01-15"),
    });
    const langkah2 = rencana({
      id: "r2",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiA.id,
      tanggalEfektif: new Date("2027-06-01"),
    });

    const hasil = applyRencanaOverlay(
      classification,
      [langkah2, langkah1], // urutan input sengaja dibalik
      2027,
      2026
    );
    const p1 = hasil.employees.find((e) => e.pegawaiId === "p1");
    assert.equal(p1?.formasiJabatanId, formasiA.id);
  });

  it("rangkaian dua langkah di tahun berbeda: posisi antara terhitung di tahun antara", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const langkah1 = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });
    const langkah2 = rencana({
      id: "r2",
      tahun: 2029,
      pegawaiId: "p1",
      formasiJabatanId: formasiA.id,
    });

    // Proyeksi tahun antara (2028): hanya langkah1 (tahun <= 2028) berlaku.
    const hasil2028 = applyRencanaOverlay(
      classification,
      [langkah1, langkah2],
      2028,
      2026
    );
    assert.equal(
      hasil2028.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiB.id
    );

    // Proyeksi tahun 2029: kedua langkah berlaku, hasil akhir menang.
    const hasil2029 = applyRencanaOverlay(
      classification,
      [langkah1, langkah2],
      2029,
      2026
    );
    assert.equal(
      hasil2029.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiA.id
    );
  });

  it("rencana tahun lewat (sebelum tahun berjalan) diabaikan tanpa dilaporkan", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const rencanaKedaluwarsa = rencana({
      id: "r1",
      tahun: 2025,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });

    const hasil = applyRencanaOverlay(classification, [rencanaKedaluwarsa], 2027, 2026);
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiA.id
    );
    assert.equal(hasil.ignored.length, 0);
  });

  it("rencana untuk pegawai yang sudah tidak ada di himpunan (pensiun/keluar) diabaikan dan dilaporkan", () => {
    // p2 sudah tidak ada dalam classification (mis. sudah pensiun sebelum
    // 31 Des tahun target, dibuang oleh caller sebelum overlay dipanggil).
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const rencanaUntukPensiunan = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p2",
      formasiJabatanId: formasiB.id,
    });

    const hasil = applyRencanaOverlay(
      classification,
      [rencanaUntukPensiunan],
      2027,
      2026
    );
    assert.deepEqual(hasil.ignored, [
      { rencanaId: "r1", alasan: "pegawai_tidak_ditemukan" },
    ]);
    assert.equal(hasil.employees.length, 1);
  });

  it("rencana KELUAR terhadap pegawai yang sudah dikeluarkan lebih dulu diabaikan dan dilaporkan", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA],
    };
    const keluarPertama = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: null,
      tanggalEfektif: new Date("2027-01-01"),
    });
    const keluarKedua = rencana({
      id: "r2",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: null,
      tanggalEfektif: new Date("2027-06-01"),
    });

    const hasil = applyRencanaOverlay(
      classification,
      [keluarPertama, keluarKedua],
      2027,
      2026
    );
    assert.equal(hasil.employees.length, 0);
    assert.deepEqual(hasil.ignored, [
      { rencanaId: "r2", alasan: "pegawai_tidak_ditemukan" },
    ]);
  });

  it("total slot anonim PEGAWAI_BARU terjumlah sesuai `jumlah` masing-masing baris", () => {
    const classification = {
      employees: [],
      formasi: [formasiA],
    };
    const rencanaBaru1 = rencana({
      id: "r1",
      tahun: 2027,
      formasiJabatanId: formasiA.id,
      jumlah: 2,
    });
    const rencanaBaru2 = rencana({
      id: "r2",
      tahun: 2027,
      formasiJabatanId: formasiA.id,
      jumlah: 3,
    });

    const hasil = applyRencanaOverlay(
      classification,
      [rencanaBaru1, rencanaBaru2],
      2027,
      2026
    );
    const totalAnonim = hasil.employees
      .filter((e) => e.pegawaiId === null)
      .reduce((sum, e) => sum + e.jumlah, 0);
    assert.equal(totalAnonim, 5);
    assert.equal(hasil.ignored.length, 0);
  });

  it("rencana ke formasi yang tidak ada/terhapus diabaikan dan dilaporkan", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA], // formasiB dianggap terhapus/tidak ada
    };
    const rencanaPindahKeFormasiTerhapus = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });
    const rencanaBaruKeFormasiTerhapus = rencana({
      id: "r2",
      tahun: 2027,
      formasiJabatanId: formasiB.id,
      jumlah: 1,
    });

    const hasil = applyRencanaOverlay(
      classification,
      [rencanaPindahKeFormasiTerhapus, rencanaBaruKeFormasiTerhapus],
      2027,
      2026
    );
    assert.deepEqual(
      hasil.ignored.map((i) => i.alasan).sort(),
      ["formasi_tidak_ditemukan", "formasi_tidak_ditemukan"]
    );
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiA.id
    );
    assert.equal(hasil.employees.some((e) => e.pegawaiId === null), false);
  });

  it("overlay tidak pernah membaca jenis — hanya bentuk pegawaiId/formasiJabatanId yang menentukan operasi", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    // `jenis` tidak ada di RencanaOverlayRencanaInput sama sekali — baris ini
    // hanya membuktikan bahwa perilaku murni ditentukan oleh pegawaiId +
    // formasiJabatanId, bukan label jenis manapun.
    const rencanaPindah = rencana({
      id: "r1",
      tahun: 2027,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });
    const hasil = applyRencanaOverlay(classification, [rencanaPindah], 2027, 2026);
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.bucket,
      "terpetakan"
    );
  });
});

describe("applyRencanaOverlayByPeriode", () => {
  function rencanaPeriode(
    overrides: Partial<RencanaOverlayPeriodeRencanaInput> & { id: string; periodeUrutan: number }
  ): RencanaOverlayPeriodeRencanaInput {
    return {
      tahun: 2027,
      pegawaiId: null,
      formasiJabatanId: null,
      tanggalEfektif: null,
      jumlah: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      ...overrides,
    };
  }

  it("mengurutkan berdasarkan periodeUrutan, bukan createdAt/tanggalEfektif — periode lebih baru menang", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    // periodeUrutan lebih besar (periode lebih baru) tapi createdAt lebih
    // lama — kalau fungsi ini keliru jatuh balik ke urutan createdAt,
    // pemenangnya akan salah (formasiA, bukan formasiB).
    const periodeLama = rencanaPeriode({
      id: "r-lama",
      periodeUrutan: 10,
      pegawaiId: "p1",
      formasiJabatanId: formasiA.id,
      createdAt: new Date("2027-06-01T00:00:00.000Z"),
    });
    const periodeBaru = rencanaPeriode({
      id: "r-baru",
      periodeUrutan: 11,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const hasil = applyRencanaOverlayByPeriode(classification, [periodeLama, periodeBaru]);
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiB.id
    );
  });

  it("dalam periodeUrutan yang sama, tetap tie-break lewat tanggalEfektif lalu createdAt", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    const langkah1 = rencanaPeriode({
      id: "r1",
      periodeUrutan: 10,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
      tanggalEfektif: new Date("2027-01-15"),
    });
    const langkah2 = rencanaPeriode({
      id: "r2",
      periodeUrutan: 10,
      pegawaiId: "p1",
      formasiJabatanId: formasiA.id,
      tanggalEfektif: new Date("2027-06-01"),
    });

    const hasil = applyRencanaOverlayByPeriode(classification, [langkah2, langkah1]);
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiA.id
    );
  });

  it("tidak menyaring cakupan (tahun) — sepenuhnya tanggung jawab caller menyaring sebelum memanggil", () => {
    const classification = {
      employees: [emp("p1", "satker-1", formasiA.id)],
      formasi: [formasiA, formasiB],
    };
    // Tahun jauh di masa depan/lampau — fungsi ini tidak peduli, beda dari
    // applyRencanaOverlay yang menyaring rentang tahun sendiri.
    const rencanaJauh = rencanaPeriode({
      id: "r1",
      tahun: 2099,
      periodeUrutan: 1,
      pegawaiId: "p1",
      formasiJabatanId: formasiB.id,
    });
    const hasil = applyRencanaOverlayByPeriode(classification, [rencanaJauh]);
    assert.equal(
      hasil.employees.find((e) => e.pegawaiId === "p1")?.formasiJabatanId,
      formasiB.id
    );
  });
});
