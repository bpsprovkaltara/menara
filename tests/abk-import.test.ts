import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { seedDataPath } from "../prisma/seed-data-path";
import {
  parseAbkWorkbookFile,
} from "../src/infrastructure/abk/parse-abk-workbook";
import {
  matchAbkEmployees,
  type AbkEmployeeRosterRow,
  type AbkNameOverride,
} from "../src/core/use-cases/abk/import-match-employees";
import {
  buildAbkImportPlan,
  stableAbkUuid,
  type AbkDatabaseSnapshot,
} from "../src/core/use-cases/abk/import-build-plan";
import type {
  MatchedAbkWorkbook,
  ParsedAbkWorkbook,
} from "../src/core/use-cases/abk/import-types";
import { StatusPegawai } from "../src/generated/prisma/enums";
import { applyAbkDatabaseImport } from "../src/infrastructure/abk/import-abk-database";

// Workbook dan roster asli hanya ada lokal di prisma/seed-data/private/.
const abkWorkbook = seedDataPath("Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx");
const workbookPath = abkWorkbook.path;

function getSatker<
  TWorkbook extends { satker: Array<{ kodeBps: string }> },
>(workbook: TWorkbook, kodeBps: string): TWorkbook["satker"][number] {
  const satker = workbook.satker.find((row) => row.kodeBps === kodeBps);
  assert.ok(satker, `satker ${kodeBps} must exist`);
  return satker;
}

describe.skipIf(!abkWorkbook.isPrivate)("ABK Kepka 182 workbook parser", () => {
  it("parses all six sheets through JU MLAH and aggregates canonical formasi", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);

    assert.deepEqual(
      parsed.satker.map((row) => row.kodeBps),
      ["6500", "6501", "6502", "6503", "6504", "6571"]
    );
    assert.equal(parsed.stats.numberedRows, 184);
    assert.equal(
      parsed.satker.reduce((total, row) => total + row.jabatan.length, 0),
      171
    );
    assert.equal(parsed.stats.definitifNames, 193);
    assert.equal(parsed.stats.tugasBelajarNames, 1);
  });

  it("normalizes Trampil, aggregates duplicate rows, and keeps source provenance", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);
    const provinsi = getSatker(parsed, "6500");

    assert.ok(
      provinsi.jabatan.some(
        (row) => row.nama === "Penata Laksana Barang Terampil"
      )
    );
    assert.ok(!provinsi.jabatan.some((row) => /Trampil/.test(row.nama)));
    assert.ok(
      provinsi.jabatan.some((row) => row.nama === "Arsiparis Terampil")
    );
    assert.ok(
      !provinsi.jabatan.some((row) => row.nama === "Arsiparis Ahli Terampil")
    );

    const pengolah = provinsi.jabatan.find(
      (row) => row.nama === "Pengolah Data"
    );
    assert.deepEqual(pengolah?.sourceRows, [42, 112]);
    assert.equal(pengolah?.snapshot.kebutuhan, 6);
    assert.equal(pengolah?.tahun[0].kebutuhan, 6);

    const pengelola = provinsi.jabatan.find(
      (row) => row.nama === "Pengelola Barang dan Jasa"
    );
    assert.deepEqual(pengelola?.sourceRows, [119, 120]);
    assert.equal(pengelola?.snapshot.kebutuhan, 2);
    assert.equal(pengelola?.definitif.length, 2);
  });

  it("treats the third 6503 annual block as 2027 despite its copied header", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);
    const formasi = getSatker(parsed, "6503").jabatan.find(
      (row) => row.nama === "Statistisi Ahli Pertama"
    );

    assert.deepEqual(
      formasi?.tahun.map((row) => row.tahun),
      [2025, 2026, 2027]
    );
    assert.deepEqual(formasi?.tahun[2], {
      tahun: 2027,
      kebutuhan: 15,
    });
  });

  it("keeps Tugas Belajar outside formasi and reads names only from column C", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);
    const nunukan = getSatker(parsed, "6504");

    assert.ok(!nunukan.jabatan.some((row) => row.nama === "Tugas Belajar"));
    assert.equal(nunukan.diLuarFormasi.length, 1);
    const tugasBelajar = nunukan.diLuarFormasi[0].definitif;
    assert.equal(tugasBelajar.length, 1);
    assert.equal(tugasBelajar[0].sourceRow, 67);
    assert.equal(tugasBelajar[0].catatan, null);
    assert.ok(tugasBelajar[0].namaSumber.trim().length > 0);

    const bulungan = getSatker(parsed, "6502");
    const pengolah = bulungan.jabatan.find(
      (row) => row.nama === "Pengolah Data"
    );
    const bendahara = pengolah?.definitif.find(
      (row) => row.catatan === "Bendahara"
    );
    assert.ok(bendahara, "catatan Bendahara harus terbaca dari kolom keterangan");
    assert.ok(
      !pengolah?.definitif.some((row) => row.namaSumber === "Bendahara")
    );
  });
});

// Pencocokan nama hanya bermakna antara workbook dan roster asli.
const realRoster = seedDataPath("pegawai.json");

describe.skipIf(!realRoster.isPrivate || !abkWorkbook.isPrivate)("ABK employee matcher (roster asli)", () => {
  const loadRoster = () =>
    JSON.parse(readFileSync(realRoster.path, "utf8")) as AbkEmployeeRosterRow[];
  const loadOverrides = () =>
    JSON.parse(
      readFileSync(seedDataPath("kepka-182-name-overrides.json").path, "utf8")
    ) as AbkNameOverride[];

  it("uses exact same-satker matches, explicit overrides, and no fuzzy writes", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);
    const roster = loadRoster();
    const overrides = loadOverrides();

    const matched = matchAbkEmployees(parsed, roster, overrides);

    assert.deepEqual(matched.stats, {
      exact: 186,
      override: 7,
      satkerConflict: 0,
      unmatched: 0,
    });
    assert.equal(matched.conflicts.length, 0);

    const override = overrides.find((row) => row.kodeBps === "6500");
    assert.ok(override, "fixture override 6500 harus ada");
    const overridden = getSatker(matched, "6500").jabatan
      .flatMap((row) => row.definitif)
      .find((row) => row.namaSumber === override.namaSumber);
    assert.equal(overridden?.matchStatus, "OVERRIDE");
    assert.equal(overridden?.nip, override.nip);
  });

  // Roster asli bebas konflik satker. Deteksinya tetap harus terbukti, jadi
  // wilayah satu pegawai yang cocok di 6500 dipindah ke Nunukan di memori.
  it("flags a satker conflict when the roster puts the employee elsewhere", () => {
    const parsed = parseAbkWorkbookFile(workbookPath);
    const target = getSatker(
      matchAbkEmployees(parsed, loadRoster(), loadOverrides()),
      "6500"
    )
      .jabatan.flatMap((row) => row.definitif)
      .find((row) => row.matchStatus === "EXACT");
    assert.ok(target?.nip, "satker 6500 harus punya pencocokan exact");
    const roster = loadRoster().map((row) =>
      row.nip === target.nip ? { ...row, wilayah: "Kab. Nunukan" } : row
    );

    const matched = matchAbkEmployees(parsed, roster, loadOverrides());

    assert.equal(matched.stats.satkerConflict, 1);
    const conflict = matched.conflicts.find(
      (row) => row.namaSumber === target.namaSumber
    );
    assert.equal(conflict?.kodeBpsSumber, "6500");
    assert.equal(conflict?.kodeBpsPegawai, "6504");

    const baris = getSatker(matched, "6500")
      .jabatan.flatMap((row) => row.definitif)
      .find((row) => row.namaSumber === target.namaSumber);
    assert.equal(baris?.matchStatus, "SATKER_CONFLICT");
  });
});

describe("ABK employee matcher (sintetis)", () => {
  const definitif = (sourceRow: number, namaSumber: string) => ({
    sourceRow,
    namaSumber,
    catatan: null,
  });
  const parsed: ParsedAbkWorkbook = {
    source: { regulation: "test", workbook: "test.xlsx" },
    satker: [
      {
        kodeBps: "6500",
        jabatan: [
          {
            nama: "Statistisi Ahli Pertama",
            sourceRows: [10, 11, 12],
            snapshot: { kebutuhan: 3 },
            tahun: [],
            definitif: [
              definitif(10, "Uji Satu, S.Tr.Stat."),
              definitif(11, "Uji Dua Gelar Menempel SE"),
              definitif(12, "Uji Tiga"),
            ],
          },
        ],
        diLuarFormasi: [],
      },
    ],
    stats: { numberedRows: 3, definitifNames: 3, tugasBelajarNames: 0 },
  };
  const roster: AbkEmployeeRosterRow[] = [
    { nip: "199001012099011001", nama: "Uji Satu", wilayah: "Prov. Kalimantan Utara" },
    { nip: "199002012099012002", nama: "Uji Dua", wilayah: "Prov. Kalimantan Utara" },
    { nip: "199003012099011003", nama: "Uji Tiga", wilayah: "Kab. Nunukan" },
  ];
  const overrides: AbkNameOverride[] = [
    {
      kodeBps: "6500",
      namaSumber: "Uji Dua Gelar Menempel SE",
      nip: "199002012099012002",
      alasan: "test",
    },
  ];

  it("matches exact names in the same satker, applies overrides, and flags other satkers", () => {
    const matched = matchAbkEmployees(parsed, roster, overrides);

    assert.deepEqual(matched.stats, {
      exact: 1,
      override: 1,
      satkerConflict: 1,
      unmatched: 0,
    });
    const rows = getSatker(matched, "6500").jabatan[0].definitif;
    assert.deepEqual(
      rows.map((row) => [row.matchStatus, row.nip]),
      [
        ["EXACT", "199001012099011001"],
        ["OVERRIDE", "199002012099012002"],
        ["SATKER_CONFLICT", "199003012099011003"],
      ]
    );
  });

  it("rejects an override that points to a NIP missing from the roster", () => {
    assert.throws(
      () =>
        matchAbkEmployees(parsed, roster, [
          { ...overrides[0], nip: "199009012099019999" },
        ]),
      /tidak ada/
    );
  });
});

describe("ABK database import plan", () => {
  const fixture: MatchedAbkWorkbook = {
    source: { regulation: "test", workbook: "test.xlsx" },
    satker: [
      {
        kodeBps: "6500",
        jabatan: [
          {
            nama: "Statistisi Ahli Pertama",
            sourceRows: [10],
            snapshot: { kebutuhan: 2 },
            tahun: [
              { tahun: 2025, kebutuhan: 2 },
              { tahun: 2026, kebutuhan: 3 },
              { tahun: 2027, kebutuhan: 4 },
            ],
            definitif: [
              {
                sourceRow: 10,
                namaSumber: "Satu Pegawai",
                catatan: null,
                matchStatus: "EXACT",
                nip: "123",
              },
            ],
          },
        ],
        diLuarFormasi: [],
      },
    ],
    conflicts: [],
    stats: { exact: 1, override: 0, satkerConflict: 0, unmatched: 0 },
  };

  const emptySnapshot: AbkDatabaseSnapshot = {
    units: [{ id: "unit-6500", kodeBps: "6500" }],
    jenjang: [{ id: "jenjang-pertama", nama: "Ahli Pertama" }],
    // Katalog jabatan wajib terisi: nama workbook yang belum dikenal jadi
    // blocker, bukan formasi baru diam-diam.
    jabatan: [
      {
        id: "jabatan-statistisi-pertama",
        nama: "Statistisi Ahli Pertama",
        jenjangJabatanId: "jenjang-pertama",
      },
    ],
    alias: [
      {
        alias: "statistisi ahli pertama",
        jabatanId: "jabatan-statistisi-pertama",
      },
    ],
    employees: [
      {
        id: "pegawai-123",
        nip: "123",
        unitKerjaId: "unit-6500",
        status: StatusPegawai.AKTIF,
        tmtJabatan: new Date("2025-01-01T00:00:00.000Z"),
        deletedAt: null,
      },
    ],
    formasi: [],
    kebutuhan: [],
    kebutuhanDetails: [],
    assignments: [],
    demoEmployees: [],
  };

  it("creates deterministic formasi, three yearly rows, and an assignment", () => {
    const plan = buildAbkImportPlan(fixture, emptySnapshot);

    assert.deepEqual(plan.blockers, []);
    assert.equal(plan.formasiCreates.length, 1);
    assert.equal(plan.kebutuhanUpserts.length, 3);
    assert.equal(plan.assignmentCreates.length, 1);
    assert.equal(
      plan.formasiCreates[0].id,
      stableAbkUuid("formasi", "6500:Statistisi Ahli Pertama")
    );
    assert.equal(
      plan.assignmentCreates[0].tglMulai?.toISOString().slice(0, 10),
      "2025-01-01"
    );
  });

  it("is a no-op when deterministic records already contain the same values", () => {
    const first = buildAbkImportPlan(fixture, emptySnapshot);
    const formasi = first.formasiCreates[0];
    const kebutuhan = first.kebutuhanUpserts.map((row) => ({
      id: row.id,
      formasiJabatanId: row.formasiJabatanId,
      tahun: row.tahun,
      kebutuhan: row.kebutuhan,
    }));
    const assignment = first.assignmentCreates[0];
    const details = first.kebutuhanDetailUpserts.map((row) => ({ ...row }));

    const rerun = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      formasi: [{ ...formasi, namaJabatan: "Statistisi Ahli Pertama", deletedAt: null }],
      kebutuhan,
      kebutuhanDetails: details,
      assignments: [
        {
          id: assignment.id,
          formasiJabatanId: assignment.formasiJabatanId,
          pegawaiId: assignment.pegawaiId,
          tglSelesai: null,
        },
      ],
    });

    assert.equal(rerun.formasiCreates.length, 0);
    assert.equal(rerun.formasiUpdates.length, 0);
    assert.equal(rerun.kebutuhanUpserts.length, 0);
    assert.equal(rerun.kebutuhanDetailUpserts.length, 0);
    assert.equal(rerun.kebutuhanDetailDeletes.length, 0);
    assert.equal(rerun.assignmentCreates.length, 0);
    assert.deepEqual(rerun.blockers, []);
  });

  it("blocks rather than replacing an employee's manual active assignment", () => {
    const plan = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      assignments: [
        {
          id: "manual-assignment",
          formasiJabatanId: "another-formasi",
          pegawaiId: "pegawai-123",
          tglSelesai: null,
        },
      ],
    });

    assert.equal(plan.assignmentCreates.length, 0);
    assert.match(plan.blockers.join("\n"), /penugasan aktif lain/i);
  });

  it("blocks a closed historical assignment with the deterministic import ID", () => {
    const first = buildAbkImportPlan(fixture, emptySnapshot);
    const desired = first.assignmentCreates[0];
    const plan = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      assignments: [
        {
          id: desired.id,
          formasiJabatanId: desired.formasiJabatanId,
          pegawaiId: desired.pegawaiId,
          tglSelesai: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    });

    assert.equal(plan.assignmentCreates.length, 0);
    assert.match(plan.blockers.join("\n"), /riwayat tertutup/i);
  });

  it("blocks another active assignment even when the desired assignment is active", () => {
    const first = buildAbkImportPlan(fixture, emptySnapshot);
    const desired = first.assignmentCreates[0];
    const plan = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      assignments: [
        {
          id: desired.id,
          formasiJabatanId: desired.formasiJabatanId,
          pegawaiId: desired.pegawaiId,
          tglSelesai: null,
        },
        {
          id: "manual-other-active",
          formasiJabatanId: "another-formasi",
          pegawaiId: desired.pegawaiId,
          tglSelesai: null,
        },
      ],
    });

    assert.match(plan.blockers.join("\n"), /penugasan aktif lain/i);
  });

  it("repairs need details independently when the parent values are unchanged", () => {
    const first = buildAbkImportPlan(fixture, emptySnapshot);
    const formasi = first.formasiCreates[0];
    const kebutuhan = first.kebutuhanUpserts.map((row) => ({
      id: row.id,
      formasiJabatanId: row.formasiJabatanId,
      tahun: row.tahun,
      kebutuhan: row.kebutuhan,
    }));
    const details = first.kebutuhanDetailUpserts.map((row, index) =>
      index === 0 ? { ...row, jumlah: 999 } : { ...row }
    );
    const stale = {
      id: "stale-detail",
      kebutuhanPegawaiId: kebutuhan[0].id,
      jenjangJabatanId: "stale-jenjang",
      jumlah: 7,
    };

    const plan = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      formasi: [{ ...formasi, namaJabatan: "Statistisi Ahli Pertama", deletedAt: null }],
      kebutuhan,
      kebutuhanDetails: [...details, stale],
    });

    assert.equal(plan.kebutuhanUpserts.length, 0);
    assert.deepEqual(
      plan.kebutuhanDetailUpserts.map((row) => row.id),
      [details[0].id]
    );
    assert.deepEqual(plan.kebutuhanDetailDeletes, [stale.id]);
  });

  it("blocks non-active employees and reports demo data", () => {
    const plan = buildAbkImportPlan(fixture, {
      ...emptySnapshot,
      employees: [
        { ...emptySnapshot.employees[0], status: StatusPegawai.CUTI },
      ],
      demoEmployees: [
        { nip: "199203152014102001", email: "nadya@menara.dev" },
      ],
    });

    assert.match(plan.blockers.join("\n"), /bukan AKTIF/i);
    assert.match(plan.warnings.join("\n"), /data demo aktif/i);
  });

  it("keeps writes inside one transaction and exposes rollback on failure", async () => {
    const plan = buildAbkImportPlan(fixture, emptySnapshot);
    const committed: string[] = [];
    let transactionCalls = 0;
    const prisma = {
      async $transaction(
        callback: (tx: Record<string, unknown>) => Promise<void>
      ): Promise<void> {
        transactionCalls += 1;
        const staged: string[] = [];
        const tx = {
          formasiJabatan: {
            async create() {
              staged.push("formasi");
            },
            async update() {
              staged.push("formasi-update");
            },
          },
          kebutuhanPegawai: {
            async upsert(args: { create: { id: string } }) {
              staged.push("kebutuhan");
              return { id: args.create.id };
            },
          },
          kebutuhanPegawaiDetail: {
            async upsert() {
              staged.push("detail");
            },
            async deleteMany() {
              staged.push("detail-delete");
            },
          },
          penugasanJabatan: {
            async create() {
              throw new Error("simulated assignment failure");
            },
          },
        };
        try {
          await callback(tx);
          committed.push(...staged);
        } catch (error) {
          throw error;
        }
      },
    };

    await assert.rejects(
      applyAbkDatabaseImport(prisma as never, plan),
      /simulated assignment failure/
    );
    assert.equal(transactionCalls, 1);
    assert.deepEqual(committed, []);
  });
});
