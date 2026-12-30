import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import * as XLSX from "@e965/xlsx";
import {
  buildPegawaiSyncPlan,
  computePegawaiSyncPlanDigest,
  normalizeRosterRow,
  parseRosterDate,
  previewPegawaiSync,
  PegawaiSyncValidationError,
  type ExistingPegawaiSnapshot,
  type PegawaiSyncDb,
  type PegawaiSyncReferences,
  type PegawaiSyncStore,
} from "../src/core/use-cases/pegawai/SyncPegawaiFromExcel";
import {
  JenisJabatan,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "../src/generated/prisma/enums";

const refs: PegawaiSyncReferences = {
  unitByKodeBps: new Map([["6500", "unit-prov"]]),
  golonganByKode: new Map([["IV/c", "gol-ivc"]]),
  jenjangByNama: new Map([["Ahli Madya", "jenjang-madya"]]),
};

describe("pegawai Excel sync", () => {
  it("normalizes a SIMPEG roster row into pegawai import data", () => {
    const row = normalizeRosterRow(
      {
        "NIP BPS": "340016185",
        NIP: "197102012099011001",
        Nama: "Dr. Uji Pegawai, SST., SE., M.Si.",
        "Kode.Org": "92000",
        Jabatan: "Statistisi Ahli Madya BPS Provinsi",
        Wilayah: "Prov. Kalimantan Utara",
        "TMT Jab.": "20-01-2026",
        "Gol.Akhir": "IV/c ",
        "TMT Gol.": "01-05-2026",
        Status: "PNS",
        "Pend.(SK)": "S-3 Statistik",
        "Tgl.Ijazah": "13-07-2020",
        "TMT CPNS": "12-01-2000",
        "Tempat Lahir": "Pati",
        "Tgl.Lahir": "12-08-1977",
        Agama: "Islam",
        Username: "uji.pegawai",
      },
      2
    );

    assert.equal(row.nipBps, "340016185");
    assert.equal(row.nip, "197102012099011001");
    assert.equal(row.nama, "Dr. Uji Pegawai, SST., SE., M.Si.");
    assert.equal(row.golongan, "IV/c");
    assert.equal(row.tmtGolongan?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(row.statusKepegawaian, StatusKepegawaian.PNS);
  });

  it("builds a non-destructive full sync plan", () => {
    const existing: ExistingPegawaiSnapshot[] = [
      {
        nip: "197102012099011001",
        email: "old.uji.pegawai@test.local",
        status: StatusPegawai.NON_AKTIF,
      },
      {
        nip: "199901012020121001",
        email: "pegawai.lama@bps.go.id",
        status: StatusPegawai.AKTIF,
      },
    ];

    const plan = buildPegawaiSyncPlan({
      mode: "FULL_SNAPSHOT",
      rows: [
        normalizeRosterRow(
          {
            NIP: "197102012099011001",
            Nama: "Dr. Uji Pegawai, SST., SE., M.Si.",
            Jabatan: "Statistisi Ahli Madya BPS Provinsi",
            Wilayah: "Prov. Kalimantan Utara",
            "Gol.Akhir": "IV/c",
            Status: "PNS",
            Username: "uji.pegawai",
            "TMT CPNS": "12-01-2000",
          },
          2
        ),
      ],
      references: refs,
      existingPegawai: existing,
    });

    assert.equal(plan.records.length, 1);
    assert.equal(plan.records[0].action, "reactivate");
    assert.equal(plan.records[0].data.jenisJabatan, JenisJabatan.FUNGSIONAL);
    assert.equal(plan.records[0].data.jenjangJabatanId, "jenjang-madya");
    assert.equal(plan.records[0].data.golonganId, "gol-ivc");
    assert.equal(plan.records[0].data.role, OrganizationRole.PEGAWAI);
    assert.deepEqual(plan.deactivateNips, ["199901012020121001"]);
  });

  it("rejects partial critical rows before database writes", () => {
    assert.throws(
      () =>
        buildPegawaiSyncPlan({
          mode: "SAFE_MERGE",
          rows: [
            normalizeRosterRow(
              {
                NIP: "197102012099011001",
                Nama: "Pegawai Tanpa Wilayah",
                Jabatan: "Fungsional Umum",
                "Gol.Akhir": "III/a",
                Status: "PNS",
              },
              7
            ),
          ],
          references: refs,
          existingPegawai: [],
        }),
      (error) =>
        error instanceof PegawaiSyncValidationError &&
        /Baris 7.*wilayah/i.test(error.issues.join(" "))
    );
  });

  it("rejects a NIP that is not 18 digits", () => {
    for (const NIP of ["19710201", "19710201209901100", "1971020120990110011"]) {
      assert.throws(
        () => normalizeRosterRow(
            {
              NIP,
              Nama: "Pegawai NIP Salah",
              Jabatan: "Fungsional Umum",
              Wilayah: "Prov. Kalimantan Utara",
              "Gol.Akhir": "III/a",
              Status: "PNS",
            },
            9,
          ),
        (error) =>
          error instanceof PegawaiSyncValidationError &&
          /Baris 9: NIP harus 18 digit angka/.test(error.issues.join(" ")),
      );
    }
  });

  it("parses Indonesian day-month-year dates predictably", () => {
    assert.equal(parseRosterDate("01-05-2026")?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(parseRosterDate("2026-05-01")?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(parseRosterDate("")?.toISOString(), undefined);
    assert.equal(parseRosterDate("05/06/26"), null);
  });

  it("rejects impossible calendar dates", () => {
    assert.equal(parseRosterDate("31/02/2026"), null);
    assert.equal(parseRosterDate("2026-13-01"), null);
  });

  it("does not deactivate missing employees in safe merge mode", () => {
    const plan = buildPegawaiSyncPlan({
      mode: "SAFE_MERGE",
      rows: [
        normalizeRosterRow(
          {
            NIP: "197102012099011001",
            Nama: "Dr. Uji Pegawai",
            Jabatan: "Statistisi Ahli Madya BPS Provinsi",
            Wilayah: "Prov. Kalimantan Utara",
            "Gol.Akhir": "IV/c",
            "TMT CPNS": "12-01-2000",
          },
          2
        ),
      ],
      references: refs,
      existingPegawai: [
        {
          nip: "197102012099011001",
          email: "uji.pegawai@test.local",
          status: StatusPegawai.AKTIF,
        },
        {
          nip: "199901012020121001",
          email: "pegawai.lama@bps.go.id",
          status: StatusPegawai.AKTIF,
        },
      ],
    });

    assert.deepEqual(plan.deactivateNips, []);
  });

  it("preserves local-owned and blank fields for existing employees", () => {
    const plan = buildPegawaiSyncPlan({
      mode: "SAFE_MERGE",
      rows: [
        normalizeRosterRow(
          {
            NIP: "197102012099011001",
            Nama: "Nama Baru",
            Jabatan: "Statistisi Ahli Madya BPS Provinsi",
            Wilayah: "Prov. Kalimantan Utara",
            "Gol.Akhir": "IV/c",
          },
          2
        ),
      ],
      references: refs,
      existingPegawai: [
        {
          nip: "197102012099011001",
          email: "alamat.manual@bps.go.id",
          status: StatusPegawai.CUTI,
        },
      ],
    });

    const update = plan.records[0].data as Record<string, unknown>;
    assert.equal(update.namaLengkap, "Nama Baru");
    assert.equal(Object.hasOwn(update, "email"), false);
    assert.equal(Object.hasOwn(update, "atasanId"), false);
    assert.equal(Object.hasOwn(update, "tmtCpns"), false);
    assert.equal(Object.hasOwn(update, "status"), false);
  });

  it("keeps pension and transfer lifecycle statuses when they remain in the roster", () => {
    for (const status of [StatusPegawai.PENSIUN, StatusPegawai.PINDAH]) {
      const plan = buildPegawaiSyncPlan({
        mode: "SAFE_MERGE",
        rows: [
          normalizeRosterRow(
            {
              NIP: "197102012099011001",
              Nama: "Dr. Uji Pegawai",
              Jabatan: "Statistisi Ahli Madya BPS Provinsi",
              Wilayah: "Prov. Kalimantan Utara",
              "Gol.Akhir": "IV/c",
            },
            2
          ),
        ],
        references: refs,
        existingPegawai: [
          {
            nip: "197102012099011001",
            email: "uji.pegawai@test.local",
            status,
          },
        ],
      });

      assert.equal(Object.hasOwn(plan.records[0].data, "status"), false);
      assert.equal(plan.records[0].action, "update");
    }
  });

  it("changes the plan digest when mode or effects change", () => {
    const safeDigest = computePegawaiSyncPlanDigest({
      mode: "SAFE_MERGE",
      fileSha256: "abc",
      records: [],
      deactivateNips: [],
      deactivateUserIds: [],
    });
    const fullDigest = computePegawaiSyncPlanDigest({
      mode: "FULL_SNAPSHOT",
      fileSha256: "abc",
      records: [],
      deactivateNips: ["199901012020121001"],
      deactivateUserIds: ["user-1"],
    });

    assert.notEqual(safeDigest, fullDigest);
  });

  it("changes the plan digest when the database baseline changes", () => {
    const common = {
      mode: "SAFE_MERGE" as const,
      fileSha256: "b".repeat(64),
      records: [],
      deactivateNips: [],
      deactivateUserIds: [],
    };
    const baseline = (updatedAt: string) => [
      {
        nip: "197001012000121001",
        updatedAt,
        accountUpdatedAt: null,
        accountIsActive: null,
      },
    ];

    assert.notEqual(
      computePegawaiSyncPlanDigest({
        ...common,
        baselineVersions: baseline("2026-01-01T00:00:00.000Z"),
      }),
      computePegawaiSyncPlanDigest({
        ...common,
        baselineVersions: baseline("2026-01-02T00:00:00.000Z"),
      })
    );
  });
});

/** Menyusun buffer workbook `.xlsx` minimal dengan satu baris pegawai. */
function makePegawaiWorkbookBuffer(row: Record<string, string>): Buffer {
  const headers = [
    "NIP",
    "Nama",
    "Jabatan",
    "Wilayah",
    "Gol.Akhir",
    "TMT CPNS",
  ];
  const sheet = XLSX.utils.aoa_to_sheet([
    headers,
    headers.map((header) => row[header] ?? ""),
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Pegawai");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/**
 * Store palsu yang meniru perilaku Prisma sungguhan: `golongan.findMany`
 * HANYA mengembalikan baris yang cocok dengan `where.jenis` yang dikirim
 * pemanggil. Kalau use case lupa mengirim filter itu, baris PPPK ikut
 * terkembalikan dan bug I-1 muncul kembali.
 */
function makeFakeSyncStore(
  golongan: Array<{ id: string; kode: string; jenis: "PNS" | "PPPK" }>
): PegawaiSyncStore {
  const belumDipakai = (nama: string) => async (): Promise<never> => {
    throw new Error(`${nama} tidak dipakai pada tes preview ini.`);
  };

  const db: PegawaiSyncDb = {
    $executeRaw: async () => 0,
    unitKerja: {
      findUniqueOrThrow: belumDipakai("unitKerja.findUniqueOrThrow"),
      findMany: async () => [
        { id: "unit-1", code: "BPS-65", kodeBps: "6500", name: "Provinsi" },
      ],
    },
    pegawaiChangeLog: {
      create: belumDipakai("pegawaiChangeLog.create"),
      createMany: belumDipakai("pegawaiChangeLog.createMany"),
    },
    golongan: {
      findMany: async (args) => {
        const jenis = (args as { where?: { jenis?: string } }).where?.jenis;
        return golongan
          .filter((row) => !jenis || row.jenis === jenis)
          .map(({ id, kode }) => ({ id, kode }));
      },
    },
    jenjangJabatan: { findMany: async () => [] },
    jabatan: { findMany: async () => [] },
    jabatanAlias: { findMany: async () => [] },
    pegawai: {
      findMany: async () => [],
      create: belumDipakai("pegawai.create"),
      update: belumDipakai("pegawai.update"),
      updateMany: belumDipakai("pegawai.updateMany"),
    },
    user: { update: belumDipakai("user.update") },
    auditLog: { create: belumDipakai("auditLog.create") },
  };

  return {
    reader: () => db,
    runInSerializableTransaction: belumDipakai("runInSerializableTransaction"),
  };
}

describe("pegawai Excel sync — resolusi golongan PPPK (I-1)", () => {
  it("tidak menautkan golongan PPPK ke pegawai lewat sync workbook", async () => {
    const store = makeFakeSyncStore([
      { id: "gol-iiia", kode: "III/a", jenis: "PNS" },
      { id: "gol-ix", kode: "IX", jenis: "PPPK" },
    ]);
    const buffer = makePegawaiWorkbookBuffer({
      NIP: "199001012020011001",
      Nama: "Pegawai PPPK Uji",
      Jabatan: "Fungsional Umum",
      Wilayah: "Prov. Kalimantan Utara",
      "Gol.Akhir": "IX",
      "TMT CPNS": "01-01-2020",
    });

    const { plan } = await previewPegawaiSync(store, {
      buffer,
      fileName: "roster.xlsx",
      fileSha256: "0".repeat(64),
      mode: "SAFE_MERGE",
    });

    assert.equal(plan.records.length, 1);
    assert.equal(plan.records[0].action, "create");
    assert.equal(
      (plan.records[0].data as Record<string, unknown>).golonganId,
      null
    );
  });
});
