import { describe, expect, it, vi } from "bun:test";
import {
  buildPegawaiSyncPayload,
  parseSyncCursor,
  recordPegawaiChange,
  recordPegawaiChanges,
} from "../src/core/services/pegawai-change-log";
import { ChangeAction, type Prisma } from "../src/generated/prisma/client";
import { ValidationError } from "../src/core/errors/domain-error";

const sourceRow = {
  id: "pegawai-1",
  nip: "199001012020011001",
  nipBps: "340012345",
  namaLengkap: "Pegawai Uji",
  email: "pegawai@example.test",
  nomorHp: null,
  foto: "https://example.test/foto.jpg",
  username: "pegawai.uji",
  unitKerjaId: "unit-1",
  unitKerja: {
    id: "unit-1",
    code: "BPS-65",
    kodeBps: "6500",
    name: "BPS Provinsi Kalimantan Utara",
  },
  atasanId: null,
  jabatan: "Pranata Komputer",
  jabatanPenugasan: null,
  jenisJabatan: "FUNGSIONAL" as const,
  jenjangJabatanId: null,
  golongan: "III/a",
  golonganId: null,
  eselon: null,
  status: "AKTIF" as const,
  statusKepegawaian: "PNS" as const,
  tmtCpns: null,
  tmtGolongan: null,
  tmtJabatan: null,
  tanggalMasuk: new Date("2020-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-07-19T00:00:00.000Z"),
  deletedAt: null,
};

describe("pegawai sync contract", () => {
  it("includes restricted contact/photo fields and a complete unit descriptor", () => {
    expect(buildPegawaiSyncPayload(sourceRow)).toMatchObject({
      nomorHp: null,
      foto: "https://example.test/foto.jpg",
      unitKerjaId: "unit-1",
      unitKerja: sourceRow.unitKerja,
    });
  });

  it("keeps the fase-1 jabatanPenugasan string on the sync payload", () => {
    expect(buildPegawaiSyncPayload(sourceRow)).toMatchObject({
      jabatanPenugasan: null,
    });
    expect(
      buildPegawaiSyncPayload({
        ...sourceRow,
        jabatanPenugasan: "Ketua Tim Sosial",
      }),
    ).toMatchObject({
      jabatanPenugasan: "Ketua Tim Sosial",
    });
  });

  it("allows a null or HTTPS photo reference", () => {
    expect(buildPegawaiSyncPayload({ ...sourceRow, foto: null }).foto).toBeNull();
    expect(buildPegawaiSyncPayload(sourceRow).foto).toBe(
      "https://example.test/foto.jpg",
    );
  });

  it.each(["http://example.test/foto.jpg", "foto/pegawai.jpg", "not-a-url"])(
    "rejects a non-HTTPS photo reference: %s",
    (foto) => {
      expect(() => buildPegawaiSyncPayload({ ...sourceRow, foto })).toThrow(
        ValidationError,
      );
    },
  );

  it("rejects negative, signed, decimal, and malformed cursors", () => {
    for (const value of ["-1", "+1", "1.5", " 1", "abc", ""]) {
      expect(() => parseSyncCursor(value, "since")).toThrow();
    }
  });

  it("preserves cursors above JavaScript's safe integer range", () => {
    expect(parseSyncCursor("9007199254740993", "since")).toBe(
      BigInt("9007199254740993"),
    );
  });

  it("takes the transaction advisory lock before allocating an outbox cursor", async () => {
    const calls: string[] = [];
    const tx = {
      $executeRaw: async () => { calls.push("lock"); },
      unitKerja: {
        findUniqueOrThrow: async () => {
          calls.push("unit");
          return sourceRow.unitKerja;
        },
      },
      pegawaiChangeLog: {
        create: async () => { calls.push("insert"); },
      },
    } as unknown as Prisma.TransactionClient;

    const row = { ...sourceRow, unitKerja: undefined };
    await recordPegawaiChange(tx, row, ChangeAction.UPSERT, "crud-api");

    expect(calls).toEqual(["lock", "unit", "insert"]);
  });

  it("locks once and embeds unit descriptors for a bulk outbox write", async () => {
    const calls: string[] = [];
    let inserted: Array<{ payload: unknown }> = [];
    const tx = {
      $executeRaw: async () => { calls.push("lock"); },
      unitKerja: {
        findMany: async () => {
          calls.push("units");
          return [sourceRow.unitKerja];
        },
      },
      pegawaiChangeLog: {
        createMany: async ({ data }: { data: Array<{ payload: unknown }> }) => {
          calls.push("insert");
          inserted = data;
        },
      },
    } as unknown as Prisma.TransactionClient;
    const row = { ...sourceRow, unitKerja: undefined };

    await recordPegawaiChanges(tx, [row], ChangeAction.UPSERT, "excel-sync");

    expect(calls).toEqual(["lock", "units", "insert"]);
    expect(inserted[0].payload).toMatchObject({ unitKerja: sourceRow.unitKerja });
  });

  it("does not lock or insert an empty bulk outbox write", async () => {
    const query = vi.fn();
    const tx = { $executeRaw: query } as unknown as Prisma.TransactionClient;
    await recordPegawaiChanges(tx, [], ChangeAction.UPSERT, "excel-sync");
    expect(query).not.toHaveBeenCalled();
  });
});
