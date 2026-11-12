import { readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import * as XLSX from "@e965/xlsx";
import { buildPegawaiSyncPlan, parsePegawaiWorkbook, PegawaiSyncValidationError } from "../src/core/use-cases/pegawai/SyncPegawaiFromExcel";
import { readImportFileFromFormData } from "../src/app/api/v1/import/_shared";
import { MAX_PEGAWAI_SYNC_FILE_SIZE, validateWorkbookSignature } from "../src/app/api/v1/pegawai/sync/_shared";

const buffer = readFileSync(new URL("./fixtures/pegawai-impor.xlsx", import.meta.url));
const references = {
  unitByKodeBps: new Map([["6500", "unit"]]),
  golonganByKode: new Map([["III/a", "gol"]]),
  jenjangByNama: new Map([["Ahli Pertama", "jenjang"]]),
  jabatanByNama: new Map([["Statistisi Ahli Pertama", "jabatan"]]),
};

describe("fixture roster UI sintetis", () => {
  it("parses the committed SIMPEG workbook and resolves its canonical catalog", () => {
    const rows = parsePegawaiWorkbook(buffer);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ nama: "Pegawai Sintetis Impor", jenisKelamin: "LK", statusKepegawaian: "CPNS" });
    const plan = buildPegawaiSyncPlan({ mode: "SAFE_MERGE", rows, references, existingPegawai: [] });
    expect(plan.records[0].data).toMatchObject({ jabatanId: "jabatan", jenjangJabatanId: "jenjang", golonganId: "gol", jenisJabatan: "FUNGSIONAL" });
    expect(plan.warnings).toEqual([]);
  });

  it("accepts native Excel dates and the Nama Lengkap header", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["NIP", "Nama Lengkap", "Jabatan", "Wilayah", "Gol.Akhir", "TMT CPNS"],
      ["209901012099011059", "Pegawai Sintetis Impor", "Statistisi Ahli Pertama", "Prov. Kalimantan Utara", "III/a", new Date(Date.UTC(2020, 0, 2))],
    ]), "Pegawai");
    const [row] = parsePegawaiWorkbook(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }));
    expect(row.tmtCpns?.toISOString()).toBe("2020-01-02T00:00:00.000Z");
    expect(row.rowNumber).toBe(2);
  });

  it("reports the real worksheet row after a title and empty rows", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["Roster sintetis"],
      ["NIP", "Nama", "Jabatan", "Wilayah", "Gol.Akhir"],
      [],
      ["209901012099011059", "Pegawai Sintetis Impor", "Pelaksana", "Prov. Kalimantan Utara", "III/a"],
    ]), "Pegawai");
    expect(parsePegawaiWorkbook(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }))[0].rowNumber).toBe(4);
  });

  it("resolves normalized catalog aliases but never creates an unknown reference", () => {
    const [row] = parsePegawaiWorkbook(buffer);
    const aliased = buildPegawaiSyncPlan({
      mode: "SAFE_MERGE",
      rows: [{ ...row, jabatan: "Alias Sintetis" }],
      references: { ...references, jabatanByAlias: new Map([["alias sintetis", "jabatan"]]) },
      existingPegawai: [],
    });
    expect(aliased.records[0].data.jabatanId).toBe("jabatan");
    const unresolved = buildPegawaiSyncPlan({
      mode: "SAFE_MERGE", rows: [row],
      references: { ...references, jabatanByNama: new Map() }, existingPegawai: [],
    });
    expect(unresolved.records[0].data.jabatanId).toBeNull();
    expect(unresolved.warnings).toHaveLength(1);
  });

  it("accepts legacy binary xls without relaxing the parser bounds", () => {
    const workbook = XLSX.read(buffer);
    const xls = XLSX.write(workbook, { type: "buffer", bookType: "xls" }) as Buffer;
    validateWorkbookSignature(xls);
    expect(parsePegawaiWorkbook(xls)[0].nama).toBe("Pegawai Sintetis Impor");
    workbook.Sheets.Pegawai["!ref"] = "A1:A10001";
    expect(() => parsePegawaiWorkbook(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }))).toThrow(PegawaiSyncValidationError);
  });

  it("does not recreate a soft-deleted identity", () => {
    expect(() => buildPegawaiSyncPlan({ mode: "SAFE_MERGE", rows: parsePegawaiWorkbook(buffer), references, existingPegawai: [{ nip: "209901012099011059", email: "sintetis@test.local", status: "NON_AKTIF", deletedAt: new Date() }] })).toThrow(PegawaiSyncValidationError);
  });

  it("accepts exactly 20 MB and rejects one byte more and wrong multipart fields", async () => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(20 * 1024 * 1024)], "roster.xlsx"));
    expect((await readImportFileFromFormData(form, { maxFileSize: MAX_PEGAWAI_SYNC_FILE_SIZE })).buffer.length).toBe(20 * 1024 * 1024);
    form.set("file", new File([new Uint8Array(20 * 1024 * 1024 + 1)], "roster.xlsx"));
    await expect(readImportFileFromFormData(form, { maxFileSize: MAX_PEGAWAI_SYNC_FILE_SIZE })).rejects.toThrow(/20 MB/);
    form.delete("file");
    form.set("workbook", new File([new Uint8Array(buffer)], "roster.xlsx"));
    await expect(readImportFileFromFormData(form)).rejects.toThrow(/wajib/);
    expect(() => validateWorkbookSignature(Buffer.from("not excel"))).toThrow(/valid/);
  });
});
