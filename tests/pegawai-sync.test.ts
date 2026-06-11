import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPegawaiSyncPlan,
  normalizeRosterRow,
  parseRosterDate,
  type ExistingPegawaiSnapshot,
  type PegawaiSyncReferences,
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
        NIP: "197712082000121002",
        Nama: "Dr. Mustaqim, SST., SE., M.Si.",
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
        Username: "mustaqim",
      },
      2
    );

    assert.equal(row.nipBps, "340016185");
    assert.equal(row.nip, "197712082000121002");
    assert.equal(row.nama, "Dr. Mustaqim, SST., SE., M.Si.");
    assert.equal(row.golongan, "IV/c");
    assert.equal(row.tmtGolongan?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(row.statusKepegawaian, StatusKepegawaian.PNS);
  });

  it("builds a non-destructive full sync plan", () => {
    const existing: ExistingPegawaiSnapshot[] = [
      {
        nip: "197712082000121002",
        email: "old.mustaqim@bps.go.id",
        status: StatusPegawai.NON_AKTIF,
      },
      {
        nip: "199901012020121001",
        email: "pegawai.lama@bps.go.id",
        status: StatusPegawai.AKTIF,
      },
    ];

    const plan = buildPegawaiSyncPlan({
      rows: [
        normalizeRosterRow(
          {
            NIP: "197712082000121002",
            Nama: "Dr. Mustaqim, SST., SE., M.Si.",
            Jabatan: "Statistisi Ahli Madya BPS Provinsi",
            Wilayah: "Prov. Kalimantan Utara",
            "Gol.Akhir": "IV/c",
            Status: "PNS",
            Username: "mustaqim",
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
          rows: [
            normalizeRosterRow(
              {
                NIP: "197712082000121002",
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
      /Baris 7.*wilayah/i
    );
  });

  it("parses Indonesian day-month-year dates predictably", () => {
    assert.equal(parseRosterDate("01-05-2026")?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(parseRosterDate("2026-05-01")?.toISOString().slice(0, 10), "2026-05-01");
    assert.equal(parseRosterDate("")?.toISOString(), undefined);
  });
});
