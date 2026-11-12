import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { PenetapanPak } from "../src/core/entities/PenetapanPak";
import type { IPenetapanPakRepository } from "../src/core/repositories/IPenetapanPakRepository";
import { DeletePenetapanPak } from "../src/core/use-cases/penetapan-pak/DeletePenetapanPak";
import { UpdatePenetapanPak } from "../src/core/use-cases/penetapan-pak/UpdatePenetapanPak";

function anchor(sumberData: "MANUAL" | "EXCEL_IMPORT" = "EXCEL_IMPORT"): PenetapanPak {
  const date = new Date("2025-12-31T00:00:00.000Z");
  return PenetapanPak.reconstitute({
    id: "pak-import",
    pegawaiId: "pegawai-1",
    golonganId: "golongan-1",
    tanggalPak: date,
    periodeAkhir: date,
    nilaiAkKumulatif: 96.5,
    targetAkSnapshot: 100,
    basisAk: "KONVERSI",
    sumberData,
    pegawaiNipSnapshot: "******************",
    pegawaiNamaSnapshot: "Pegawai Uji",
    jenjangNamaSnapshot: "Ahli Pertama",
    golonganKodeSnapshot: "III/a",
    koefisienTahunanSnapshot: 12.5,
    akFungsionalGabunganSnapshot: "Ahli Pertama III/a",
    sourceSheet: "Daftar Pegawai (New)",
    sourceRow: 2,
    nilaiPakLama: 96.5,
    nilaiAkIntegrasi: 0,
    bahanDinilai: "Impor workbook",
    createdAt: date,
    updatedAt: date,
  });
}

function repository(
  writeCalls: { count: number },
  existing: PenetapanPak | null = anchor()
): IPenetapanPakRepository {
  return {
    findById: async () => existing,
    findAll: async () => ({ data: existing ? [existing] : [], total: existing ? 1 : 0 }),
    findPegawaiIdsDenganPenetapanPak: async () => [],
    create: async () => anchor("MANUAL"),
    update: async () => {
      writeCalls.count += 1;
      return anchor("MANUAL");
    },
    delete: async () => {
      writeCalls.count += 1;
    },
  };
}

describe("proteksi anchor PAK hasil impor", () => {
  it("menolak update biasa", async () => {
    const writes = { count: 0 };
    const result = await new UpdatePenetapanPak(repository(writes)).execute(
      "pak-import",
      { nilaiPakLama: 99 }
    );

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(writes.count, 0);
  });

  it("menolak hard delete biasa", async () => {
    const writes = { count: 0 };
    const result = await new DeletePenetapanPak(repository(writes)).execute(
      "pak-import"
    );

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(writes.count, 0);
  });

  it("tetap mengizinkan update dan delete anchor manual", async () => {
    const writes = { count: 0 };
    const repo = repository(writes, anchor("MANUAL"));

    const updateResult = await new UpdatePenetapanPak(repo).execute(
      "pak-manual",
      { nilaiPakLama: 99 }
    );
    const deleteResult = await new DeletePenetapanPak(repo).execute("pak-manual");

    assert.equal(updateResult.ok, true);
    assert.equal(deleteResult.ok, true);
    assert.equal(writes.count, 2);
  });

  it("mengembalikan not found tanpa menulis", async () => {
    const writes = { count: 0 };
    const repo = repository(writes, null);

    const updateResult = await new UpdatePenetapanPak(repo).execute("missing", {});
    const deleteResult = await new DeletePenetapanPak(repo).execute("missing");

    assert.equal(updateResult.ok, false);
    assert.equal(deleteResult.ok, false);
    if (!updateResult.ok) assert.equal(updateResult.error.code, "NOT_FOUND");
    if (!deleteResult.ok) assert.equal(deleteResult.error.code, "NOT_FOUND");
    assert.equal(writes.count, 0);
  });
});
