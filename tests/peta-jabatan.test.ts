import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  PetaJabatan,
  type PetaJabatanResult,
} from "../src/core/use-cases/abk/PetaJabatan";
import type {
  IPetaJabatanRepository,
  PetaJabatanSnapshot,
} from "../src/core/repositories/IPetaJabatanRepository";
import {
  JenisJabatan,
  StatusKepegawaian,
  StatusPegawai,
  StatusPengisian,
} from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const satkerProvinsi = {
  id: "satker-6500",
  kode: "6500",
  nama: "BPS Provinsi Kalimantan Utara",
  kepalaId: null,
  jabatanKepalaId: null,
  kepala: null,
};
const satkerTarakan = {
  id: "satker-6571",
  kode: "6571",
  nama: "BPS Kota Tarakan",
  kepalaId: null,
  jabatanKepalaId: null,
  kepala: null,
};

const snapshot: PetaJabatanSnapshot = {
  satker: [satkerProvinsi, satkerTarakan],
  jenjang: [
    { id: "jenjang-muda", nama: "Ahli Muda" },
    { id: "jenjang-pertama", nama: "Ahli Pertama" },
  ],
  jabatan: [],
  formasi: [
    {
      id: "formasi-statistisi",
      jabatanId: "jabatan-statistisi",
      satkerId: satkerProvinsi.id,
      namaJabatan: "Statistisi Ahli Muda",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatanId: "jenjang-muda",
      jenjangJabatan: "Ahli Muda",
      kebutuhan: 2,
      adaKebutuhanTahunIni: true,
      penugasan: [
        {
          id: "penugasan-ayu",
          pegawaiId: "pegawai-ayu",
          statusPengisian: StatusPengisian.DEFINITIF,
          tglMulai: new Date("2024-01-01T00:00:00.000Z"),
          tglSelesai: null,
        },
      ],
    },
    {
      id: "formasi-pranata",
      jabatanId: "jabatan-pranata",
      satkerId: satkerTarakan.id,
      namaJabatan: "Pranata Komputer Ahli Pertama",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatanId: "jenjang-pertama",
      jenjangJabatan: "Ahli Pertama",
      kebutuhan: 1,
      adaKebutuhanTahunIni: true,
      penugasan: [
        {
          id: "penugasan-budi",
          pegawaiId: "pegawai-budi",
          statusPengisian: StatusPengisian.DEFINITIF,
          tglMulai: new Date("2025-01-01T00:00:00.000Z"),
          tglSelesai: null,
        },
      ],
    },
    {
      id: "formasi-pelaksana",
      jabatanId: "jabatan-pelaksana",
      satkerId: satkerTarakan.id,
      namaJabatan: "Pengadministrasi Perkantoran",
      jenisJabatan: JenisJabatan.PELAKSANA,
      jenjangJabatanId: null,
      jenjangJabatan: null,
      kebutuhan: 1,
      adaKebutuhanTahunIni: true,
      penugasan: [],
    },
    {
      id: "formasi-baru",
      jabatanId: "jabatan-baru",
      satkerId: satkerProvinsi.id,
      namaJabatan: "Kepala Bidang Statistik",
      jenisJabatan: JenisJabatan.JPT,
      jenjangJabatanId: null,
      jenjangJabatan: null,
      kebutuhan: 0,
      adaKebutuhanTahunIni: false,
      penugasan: [],
    },
  ],
  pegawai: [
    {
      id: "pegawai-ayu",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Ayu Lestari",
      nip: "198901012010012001",
      jabatan: "Statistisi Ahli Muda",
      jabatanId: null,
      statusKepegawaian: StatusKepegawaian.PNS,
      tanggalLahir: new Date("1989-01-01T00:00:00.000Z"),
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Muda",
    },
    {
      id: "pegawai-budi",
      unitKerjaId: satkerTarakan.id,
      namaLengkap: "Budi Pratama",
      nip: "199001012011011001",
      jabatan: "Pranata Komputer Ahli Pertama",
      jabatanId: null,
      statusKepegawaian: StatusKepegawaian.PNS,
      tanggalLahir: new Date("1990-01-01T00:00:00.000Z"),
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Pertama",
    },
    {
      id: "pegawai-belum",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Citra Belum Terpetakan",
      nip: "199101012012012001",
      jabatan: "Statistisi Ahli Pertama",
      jabatanId: null,
      statusKepegawaian: StatusKepegawaian.PNS,
      tanggalLahir: new Date("1991-01-01T00:00:00.000Z"),
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Pertama",
    },
    {
      id: "pegawai-konflik",
      unitKerjaId: satkerTarakan.id,
      namaLengkap: "Dian Konflik Satker",
      nip: "199201012013012001",
      jabatan: "Statistisi Ahli Muda",
      jabatanId: null,
      statusKepegawaian: StatusKepegawaian.PNS,
      tanggalLahir: new Date("1992-01-01T00:00:00.000Z"),
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Muda",
    },
    {
      id: "pegawai-tb",
      unitKerjaId: satkerProvinsi.id,
      namaLengkap: "Eka Tugas Belajar",
      nip: "199301012014012001",
      jabatan: "Statistisi Ahli Pertama",
      jabatanId: null,
      statusKepegawaian: StatusKepegawaian.PNS_TB,
      tanggalLahir: new Date("1993-01-01T00:00:00.000Z"),
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatan: "Ahli Pertama",
    },
  ],
  conflicts: [
    {
      nip: "199201012013012001",
      kodeBpsSumber: "6500",
      namaJabatanSumber: "Statistisi Ahli Muda",
    },
  ],
};

function makeRepository(): IPetaJabatanRepository {
  return {
    async findTahunTersedia() {
      return [2025, 2026, 2027];
    },
    async loadSnapshot() {
      return snapshot;
    },
    async loadBaseline() {
      throw new Error("PetaJabatan use case tidak memakai loadBaseline");
    },
    async loadKebutuhanForYear() {
      throw new Error("PetaJabatan use case tidak memakai loadKebutuhanForYear");
    },
  };
}

function allEmployeeIds(result: PetaJabatanResult): string[] {
  return result.satker.flatMap((satker) => [
    ...satker.formasi.flatMap((formasi) =>
      formasi.pegawai.map((pegawai) => pegawai.id)
    ),
    ...satker.belumTerpetakan.map((pegawai) => pegawai.id),
    ...satker.konflik.map((pegawai) => pegawai.id),
    ...satker.tugasBelajar.map((pegawai) => pegawai.id),
    ...satker.statusTidakLengkap.map((pegawai) => pegawai.id),
  ]);
}

describe("peta jabatan", () => {
  it("places every active employee exactly once using employee satker as authority", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        allSatker: true,
      })
    );

    const employeeIds = allEmployeeIds(result);
    assert.equal(employeeIds.length, snapshot.pegawai.length);
    assert.equal(new Set(employeeIds).size, snapshot.pegawai.length);
    assert.deepEqual(result.ringkasan, {
      pegawaiAktif: 5,
      terpetakan: 2,
      belumTerpetakan: 1,
      konflik: 1,
      tugasBelajar: 1,
      statusTidakLengkap: 0,
    });

    const provinsi = result.satker.find((satker) => satker.id === satkerProvinsi.id);
    const tarakan = result.satker.find((satker) => satker.id === satkerTarakan.id);
    assert.deepEqual(provinsi?.belumTerpetakan.map((pegawai) => pegawai.id), [
      "pegawai-belum",
    ]);
    assert.deepEqual(provinsi?.tugasBelajar.map((pegawai) => pegawai.id), [
      "pegawai-tb",
    ]);
    assert.deepEqual(tarakan?.konflik.map((pegawai) => pegawai.id), [
      "pegawai-konflik",
    ]);
    assert.deepEqual(tarakan?.konflik[0].formasiAsal, {
      namaJabatan: "Statistisi Ahli Muda",
      satkerNama: "BPS Provinsi Kalimantan Utara",
      satkerKode: "6500",
    });
  });

  it("calculates actual headcount from valid mapped employees, not cross-satker assignments", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        allSatker: true,
      })
    );
    const formasi = result.satker
      .flatMap((satker) => satker.formasi)
      .find((row) => row.id === "formasi-statistisi");

    assert.equal(formasi?.kebutuhan, 2);
    assert.equal(formasi?.existingAktual, 1);
    assert.equal(formasi?.gapAktual, -1);
  });

  it("snapshots a past year at 31 Dec: an assignment starting after that date is not yet effective", async () => {
    const result = unwrap(
      await new PetaJabatan(
        makeRepository(),
        () => 2026,
        () => new Date("2026-06-15")
      ).execute({ tahun: 2024, allSatker: true })
    );

    const tarakan = result.satker.find(
      (satker) => satker.id === satkerTarakan.id
    );
    assert.deepEqual(
      tarakan?.belumTerpetakan.map((pegawai) => pegawai.id),
      ["pegawai-budi"]
    );
    const formasiPranata = tarakan?.formasi.find(
      (row) => row.id === "formasi-pranata"
    );
    assert.equal(formasiPranata?.existingAktual, 0);
  });

  it("snapshots a future year at 31 Dec: budi's assignment (started 2025) is still effective", async () => {
    const result = unwrap(
      await new PetaJabatan(
        makeRepository(),
        () => 2026,
        () => new Date("2026-06-15")
      ).execute({ tahun: 2027, allSatker: true })
    );

    const tarakan = result.satker.find(
      (satker) => satker.id === satkerTarakan.id
    );
    const formasiPranata = tarakan?.formasi.find(
      (row) => row.id === "formasi-pranata"
    );
    assert.equal(formasiPranata?.existingAktual, 1);
    assert.deepEqual(
      formasiPranata?.pegawai.map((pegawai) => pegawai.id),
      ["pegawai-budi"]
    );
  });

  it("defaults to the current year and supports status, satker, and search filters", async () => {
    const useCase = new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15"));

    const kosong = unwrap(
      await useCase.execute({ status: "KOSONG", allSatker: true })
    );
    assert.equal(kosong.tahun, 2026);
    assert.deepEqual(
      kosong.satker.flatMap((satker) => satker.formasi.map((formasi) => formasi.id)),
      ["formasi-baru", "formasi-pelaksana"]
    );

    const konflik = unwrap(
      await useCase.execute({
        satkerId: satkerTarakan.id,
        search: "Dian",
        status: "KONFLIK",
      })
    );
    assert.deepEqual(allEmployeeIds(konflik), ["pegawai-konflik"]);
    assert.equal(konflik.satker.length, 1);
  });

  it("scopes to a single satker by default when no satkerId is given", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute()
    );

    assert.equal(result.satkerAktif, satkerProvinsi.id);
    assert.equal(result.satker.length, 1);
    assert.equal(result.satker[0].id, satkerProvinsi.id);
    assert.deepEqual(result.ringkasan, {
      pegawaiAktif: 3,
      terpetakan: 1,
      belumTerpetakan: 1,
      konflik: 0,
      tugasBelajar: 1,
      statusTidakLengkap: 0,
    });
  });

  it("searches across every satker when no satkerId is given", async () => {
    // Regresi: daftar formasi lama mencari lintas satker. Setelah dilebur ke
    // Peta Jabatan, mengunci hasil ke satker aktif membuat jabatan milik
    // satker lain terbaca "tidak ditemukan".
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        search: "Pranata",
      })
    );

    assert.equal(result.lintasSatker, true);
    assert.equal(result.satkerAktif, null);
    assert.deepEqual(
      result.satker.map((satker) => satker.id),
      [satkerTarakan.id]
    );
    assert.deepEqual(
      result.satker.flatMap((satker) => satker.formasi.map((row) => row.id)),
      ["formasi-pranata"]
    );
  });

  it("keeps the search locked to one satker when satkerId is explicit", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        satkerId: satkerProvinsi.id,
        search: "Pranata",
      })
    );

    assert.equal(result.lintasSatker, false);
    assert.equal(result.satkerAktif, satkerProvinsi.id);
    assert.deepEqual(result.satker, []);
  });

  it("stays scoped to the active satker when only non-search filters are used", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        jenisJabatan: JenisJabatan.FUNGSIONAL,
      })
    );

    assert.equal(result.lintasSatker, false);
    assert.equal(result.satkerAktif, satkerProvinsi.id);
    assert.deepEqual(
      result.satker.map((satker) => satker.id),
      [satkerProvinsi.id]
    );
  });

  it("falls back to the first satker when satkerId is unknown", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        satkerId: "satker-tidak-ada",
      })
    );

    assert.equal(result.satkerAktif, satkerProvinsi.id);
    assert.equal(result.satker.length, 1);
    assert.equal(result.satker[0].id, satkerProvinsi.id);
  });

  it("keeps satkerOptions totals unaffected by search or status filters", async () => {
    const useCase = new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15"));
    const baseline = unwrap(await useCase.execute());
    const filtered = unwrap(
      await useCase.execute({ search: "tidak-ada-yang-cocok", status: "KOSONG" })
    );

    assert.deepEqual(
      filtered.satkerOptions,
      baseline.satkerOptions
    );
    const tarakanOption = baseline.satkerOptions.find(
      (option) => option.id === satkerTarakan.id
    );
    assert.deepEqual(tarakanOption, {
      id: satkerTarakan.id,
      nama: satkerTarakan.nama,
      kode: satkerTarakan.kode,
      totalKebutuhan: 2,
      totalAktual: 1,
    });
  });

  it("returns satkerAktif null and empty satker when there is no satker at all", async () => {
    const emptyRepository: IPetaJabatanRepository = {
      async findTahunTersedia() {
        return [2026];
      },
      async loadSnapshot() {
        return { ...snapshot, satker: [], formasi: [], pegawai: [] };
      },
      async loadBaseline() {
        throw new Error("PetaJabatan use case tidak memakai loadBaseline");
      },
      async loadKebutuhanForYear() {
        throw new Error("PetaJabatan use case tidak memakai loadKebutuhanForYear");
      },
    };
    const result = unwrap(
      await new PetaJabatan(emptyRepository, () => 2026, () => new Date("2026-06-15")).execute()
    );

    assert.equal(result.satkerAktif, null);
    assert.deepEqual(result.satker, []);
    assert.deepEqual(result.satkerOptions, []);
  });

  it("keeps formasi without a kebutuhan row visible and flagged as not-yet-set", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute()
    );

    const baru = result.satker[0].formasi.find((row) => row.id === "formasi-baru");
    assert.ok(baru, "formasi tanpa baris kebutuhan harus tetap muncul");
    assert.equal(baru.kebutuhan, 0);
    assert.equal(baru.adaKebutuhanTahunIni, false);

    const lain = result.satker[0].formasi.find((row) => row.id === "formasi-statistisi");
    assert.equal(lain?.adaKebutuhanTahunIni, true);
  });

  it("maps raw jenjangJabatanId onto rows (including null) and exposes jenjangOptions", async () => {
    const result = unwrap(
      await new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15")).execute({
        allSatker: true,
      })
    );

    const byId = new Map(
      result.satker
        .flatMap((satker) => satker.formasi)
        .map((formasi) => [formasi.id, formasi.jenjangJabatanId])
    );
    assert.equal(byId.get("formasi-statistisi"), "jenjang-muda");
    assert.equal(byId.get("formasi-pranata"), "jenjang-pertama");
    assert.equal(byId.get("formasi-pelaksana"), null);

    assert.deepEqual(result.jenjangOptions, [
      { id: "jenjang-muda", nama: "Ahli Muda" },
      { id: "jenjang-pertama", nama: "Ahli Pertama" },
    ]);
  });

  it("filters formasi rows by jenis jabatan without touching exception buckets", async () => {
    const useCase = new PetaJabatan(makeRepository(), () => 2026, () => new Date("2026-06-15"));

    const fungsional = unwrap(
      await useCase.execute({ jenisJabatan: JenisJabatan.FUNGSIONAL, allSatker: true })
    );
    assert.deepEqual(
      fungsional.satker.flatMap((satker) => satker.formasi.map((formasi) => formasi.id)),
      ["formasi-statistisi", "formasi-pranata"]
    );
    const provinsi = fungsional.satker.find((satker) => satker.id === satkerProvinsi.id);
    assert.deepEqual(provinsi?.tugasBelajar.map((pegawai) => pegawai.id), ["pegawai-tb"]);
    assert.deepEqual(provinsi?.belumTerpetakan.map((pegawai) => pegawai.id), ["pegawai-belum"]);

    const jptDenganKonflik = unwrap(
      await useCase.execute({
        jenisJabatan: JenisJabatan.JPT,
        status: "KONFLIK",
        allSatker: true,
      })
    );
    assert.deepEqual(
      jptDenganKonflik.satker.flatMap((satker) => satker.formasi.map((formasi) => formasi.id)),
      []
    );
    assert.deepEqual(allEmployeeIds(jptDenganKonflik), ["pegawai-konflik"]);
  });

  it("tidak membocorkan formasiKepalaId ke satker lain yang jabatan kepalanya tidak sama", async () => {
    // Regresi: kalau klausa `row.satkerId === satker.id` di buildFullMap
    // dihapus, kursi kepala satker provinsi bisa bocor ke satker Tarakan
    // tanpa terdeteksi test manapun.
    const snapshotDenganKepala: PetaJabatanSnapshot = {
      ...snapshot,
      satker: snapshot.satker.map((row) =>
        row.id === satkerProvinsi.id
          ? { ...row, jabatanKepalaId: "jabatan-statistisi" }
          : row
      ),
    };
    const hasil = await jalankanPetaJabatan(snapshotDenganKepala);

    const provinsi = hasil.satker.find((satker) => satker.id === satkerProvinsi.id);
    const tarakan = hasil.satker.find((satker) => satker.id === satkerTarakan.id);
    assert.equal(provinsi?.formasiKepalaId, "formasi-statistisi");
    assert.equal(tarakan?.formasiKepalaId, null);
  });

  it("kursi kepala = formasi satker berjabatan kepala satker itu, bukan formasi Kepala Subbagian Umum", async () => {
    const hasil = await jalankanPetaJabatan(snapshotDenganDuaFormasiKepala());
    assert.equal(hasil.satker[0].formasiKepalaId, "f-kepala");
  });

  it("drift kepala memakai aturan kelayakan yang sama dengan penetapan", async () => {
    const hasil = await jalankanPetaJabatan(snapshotKepalaBerjabatanLain());
    assert.deepEqual(hasil.satker[0].alasanDriftKepala, ["JABATAN_BERBEDA"]);
  });

  it("kepala nonaktif tetap muncul namanya, dengan alasan drift TIDAK_AKTIF — bukan disembunyikan seperti soft-deleted", async () => {
    // Fix round 1: soft-deleted disaring di repository (namaKepala jadi null),
    // tapi nonaktif BUKAN soft-deleted — kepala.status masuk apa adanya dari
    // repository, dan `nilaiKelayakanKepala` yang menandai TIDAK_AKTIF di sini.
    const hasil = await jalankanPetaJabatan(snapshotKepalaNonaktif());
    assert.equal(hasil.satker[0].namaKepala, "Kepala Nonaktif");
    assert.deepEqual(hasil.satker[0].alasanDriftKepala, ["TIDAK_AKTIF"]);
  });
});

async function jalankanPetaJabatan(
  snapshotOverride: PetaJabatanSnapshot
): Promise<PetaJabatanResult> {
  const repository: IPetaJabatanRepository = {
    ...makeRepository(),
    async loadSnapshot() {
      return snapshotOverride;
    },
  };
  return unwrap(
    await new PetaJabatan(
      repository,
      () => 2026,
      () => new Date("2026-06-15")
    ).execute({ allSatker: true })
  );
}

/** Satker "nnk": jabatanKepalaId "jab-kepala-kab", dengan dua formasi — kursi
 * kepala (f-kepala) dan Kepala Subbagian Umum (f-kasubbag). formasiKepalaId
 * harus mengikuti jabatanId, bukan sekadar "formasi berjabatan Kepala ...". */
function snapshotDenganDuaFormasiKepala(): PetaJabatanSnapshot {
  const satkerNnkId = "satker-nnk";
  return {
    satker: [
      {
        id: satkerNnkId,
        kode: "6571",
        nama: "BPS Kabupaten Nunukan",
        kepalaId: null,
        jabatanKepalaId: "jab-kepala-kab",
        kepala: null,
      },
    ],
    jenjang: [],
    jabatan: [],
    formasi: [
      {
        id: "f-kepala",
        jabatanId: "jab-kepala-kab",
        satkerId: satkerNnkId,
        namaJabatan: "Kepala BPS Kabupaten Kota",
        jenisJabatan: JenisJabatan.PENGAWAS,
        jenjangJabatanId: null,
        jenjangJabatan: null,
        kebutuhan: 1,
        adaKebutuhanTahunIni: true,
        penugasan: [],
      },
      {
        id: "f-kasubbag",
        jabatanId: "jab-kasubbag",
        satkerId: satkerNnkId,
        namaJabatan: "Kepala Subbagian Umum",
        jenisJabatan: JenisJabatan.PENGAWAS,
        jenjangJabatanId: null,
        jenjangJabatan: null,
        kebutuhan: 1,
        adaKebutuhanTahunIni: true,
        penugasan: [],
      },
    ],
    pegawai: [],
    conflicts: [],
  };
}

/** Kepala tercatat berjabatan `jab-kasubbag` di satker ber-jabatanKepala
 * `jab-kepala-kab` — drift harus muncul lewat `nilaiKelayakanKepala`, aturan
 * yang sama dengan penetapan. */
function snapshotKepalaBerjabatanLain(): PetaJabatanSnapshot {
  const satkerNnkId = "satker-nnk";
  return {
    satker: [
      {
        id: satkerNnkId,
        kode: "6571",
        nama: "BPS Kabupaten Nunukan",
        kepalaId: "pegawai-kepala",
        jabatanKepalaId: "jab-kepala-kab",
        kepala: {
          id: "pegawai-kepala",
          namaLengkap: "Kepala Salah Jabatan",
          status: StatusPegawai.AKTIF,
          unitKerjaId: satkerNnkId,
          jabatanId: "jab-kasubbag",
        },
      },
    ],
    jenjang: [],
    jabatan: [],
    formasi: [
      {
        id: "f-kepala",
        jabatanId: "jab-kepala-kab",
        satkerId: satkerNnkId,
        namaJabatan: "Kepala BPS Kabupaten Kota",
        jenisJabatan: JenisJabatan.PENGAWAS,
        jenjangJabatanId: null,
        jenjangJabatan: null,
        kebutuhan: 1,
        adaKebutuhanTahunIni: true,
        penugasan: [],
      },
    ],
    pegawai: [],
    conflicts: [],
  };
}

/** Kepala tercatat berjabatan sama dengan `jabatanKepalaId` satker (tidak ada
 * JABATAN_BERBEDA), tapi statusnya NON_AKTIF — bukan soft-deleted. Namanya
 * harus tetap tampil (repository tidak menyaring nonaktif), dengan
 * `alasanDriftKepala` menandai TIDAK_AKTIF lewat `nilaiKelayakanKepala`. */
function snapshotKepalaNonaktif(): PetaJabatanSnapshot {
  const satkerNnkId = "satker-nnk";
  return {
    satker: [
      {
        id: satkerNnkId,
        kode: "6571",
        nama: "BPS Kabupaten Nunukan",
        kepalaId: "pegawai-nonaktif",
        jabatanKepalaId: "jab-kepala-kab",
        kepala: {
          id: "pegawai-nonaktif",
          namaLengkap: "Kepala Nonaktif",
          status: StatusPegawai.NON_AKTIF,
          unitKerjaId: satkerNnkId,
          jabatanId: "jab-kepala-kab",
        },
      },
    ],
    jenjang: [],
    jabatan: [],
    formasi: [
      {
        id: "f-kepala",
        jabatanId: "jab-kepala-kab",
        satkerId: satkerNnkId,
        namaJabatan: "Kepala BPS Kabupaten Kota",
        jenisJabatan: JenisJabatan.PENGAWAS,
        jenjangJabatanId: null,
        jenjangJabatan: null,
        kebutuhan: 1,
        adaKebutuhanTahunIni: true,
        penugasan: [],
      },
    ],
    pegawai: [],
    conflicts: [],
  };
}
