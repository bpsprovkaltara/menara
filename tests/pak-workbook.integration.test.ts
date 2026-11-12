import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import * as XLSX from "@e965/xlsx";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { PrismaClient } from "../src/generated/prisma/client";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";
import { makeSyntheticWorkbook } from "./helpers/pak-workbook";
import type { buildPakUploadPlan, applyPakUploadPlan } from "../src/app/api/v1/import/pak/_service";

const databaseUrl = safeTestDatabaseUrl();
const unitId = randomUUID();
const employeeIds = [randomUUID(), randomUUID()];
const nips = ["111111111111111111", "222222222222222222"];
const buffer = readFileSync(join(__dirname, "fixtures/pak-sintetis.xlsx"));
const payload = (bytes: Buffer, fileName = "pak-sintetis.xlsx") => ({
  buffer: bytes, fileName, sha256: createHash("sha256").update(bytes).digest("hex"),
});

describe("synthetic PAK workbook through preview and transactional apply", () => {
  let prisma: PrismaClient;
  let build: typeof buildPakUploadPlan;
  let apply: typeof applyPakUploadPlan;
  const originalUrl = process.env.DATABASE_URL;
  const hashes = new Set<string>();
  // Prisma's cached client is intentionally rebound to the disposable URL.
  const prismaGlobal = globalThis as typeof globalThis & { prisma?: PrismaClient };

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl!;
    delete prismaGlobal.prisma;
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    // Static loading would bind the singleton before DATABASE_URL is changed.
    const service = await import("../src/app/api/v1/import/pak/_service");
    build = service.buildPakUploadPlan;
    apply = service.applyPakUploadPlan;
    await prisma.unitKerja.create({ data: { id: unitId, code: `pak-${unitId}`, name: "Unit PAK Sintetis" } });
    const golongan = await prisma.golongan.upsert({ where: { jenis_kode: { jenis: "PNS", kode: "III/a" } }, update: {}, create: { kode: "III/a" } });
    await prisma.pegawai.createMany({ data: employeeIds.map((id, index) => ({
      id, nip: nips[index], namaLengkap: index === 0 ? "Alpha, S.Tr.Stat." : "Beta, S.Tr.Stat.",
      email: `pak-${id}@test.local`, jabatan: "Statistisi Ahli Pertama", jenisJabatan: "FUNGSIONAL", golongan: "III/a", golonganId: golongan.id,
      tanggalMasuk: new Date("2020-01-01T00:00:00Z"), unitKerjaId: unitId,
    })) });
  });

  afterAll(async () => {
    try {
      if (!prisma) return;
      const rows = await prisma.penetapanPak.findMany({ where: { pegawaiId: { in: employeeIds } }, select: { id: true } });
      await prisma.auditLog.deleteMany({ where: { entity: "penetapan_pak", entityId: { in: rows.map((row) => row.id) } } });
      await prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: employeeIds } } });
      await prisma.pakImportBatch.deleteMany({ where: { fileSha256: { in: [...hashes] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: employeeIds } } });
      await prisma.unitKerja.delete({ where: { id: unitId } });
    } finally {
      await prisma?.$disconnect();
      await prismaGlobal.prisma?.$disconnect();
      delete prismaGlobal.prisma;
      if (originalUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = originalUrl;
    }
  });

  it("masks rejected identities and refuses missing reference sheets during preview", async () => {
    const workbook = makeSyntheticWorkbook();
    workbook.Sheets["Daftar Pegawai (New)"].C2 = { t: "s", v: "999999999999999999" };
    const { preview } = await build(payload(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })));
    expect(preview.canApply).toBe(false);
    expect(preview.rejected).toEqual(expect.arrayContaining([expect.objectContaining({ code: "EMPLOYEE_NOT_FOUND", nip: "**************9999" })]));
    expect(JSON.stringify(preview)).not.toContain("999999999999999999");
    expect(preview.blockers).toHaveLength(1);
    await expect(build(payload(XLSX.write(makeSyntheticWorkbook({ omitAkFungsional: true }), { type: "buffer", bookType: "xlsx" })))).rejects.toThrow(/AK_Fungsional/);
  });

  it("rolls back anchors, references, audit and pending batch when the second anchor cannot resolve", async () => {
    const workbook = makeSyntheticWorkbook();
    workbook.Sheets["Daftar Pegawai (New)"].O3 = { t: "s", v: "III/tidak-ada" };
    workbook.Sheets.Jafung.C3 = { t: "n", v: 13.75 };
    const upload = payload(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }));
    hashes.add(upload.sha256);
    const beforeReference = await prisma.jenjangJabatan.findUnique({ where: { nama: "Ahli Pertama" } });
    const beforeAudit = await prisma.auditLog.count({ where: { entity: "penetapan_pak" } });
    const { plan } = await build(upload);
    expect(plan.core.stats.creates).toBe(2);
    await expect(apply(plan)).rejects.toThrow(/Referensi anchor baris 3/);
    expect(await prisma.penetapanPak.count({ where: { pegawaiId: { in: employeeIds } } })).toBe(0);
    expect(await prisma.pakImportBatch.findUnique({ where: { fileSha256: upload.sha256 } })).toBeNull();
    expect(await prisma.auditLog.count({ where: { entity: "penetapan_pak" } })).toBe(beforeAudit);
    expect(await prisma.jenjangJabatan.findUnique({ where: { nama: "Ahli Pertama" } })).toEqual(beforeReference);
  });

  it("applies canonical anchors and audit atomically and reuses an APPLIED hash even after rename", async () => {
    const upload = payload(buffer);
    hashes.add(upload.sha256);
    const { preview, plan } = await build(upload);
    expect(preview.canApply).toBe(true);
    expect(preview.summary).toMatchObject({ employeeRows: 2, validAnchors: 2, creates: 2, conflicts: 0, rejected: 0, workbookIssues: 0 });
    expect(plan.parsed.references.akFungsional[0]).toMatchObject({ gabungan: "Ahli Pertama III/a", nilaiBatasBaru: 50 });
    const result = await apply(plan);
    expect(result).toMatchObject({ imported: 2, alreadyApplied: false });
    const batch = await prisma.pakImportBatch.findUniqueOrThrow({ where: { fileSha256: upload.sha256 } });
    expect(batch).toMatchObject({ id: result.batchId, status: "APPLIED", importedRows: 2 });
    expect(batch.completedAt).not.toBeNull();
    const anchors = await prisma.penetapanPak.findMany({ where: { importBatchId: batch.id }, orderBy: { sourceRow: "asc" } });
    expect(anchors.map((row) => row.nilaiAkKumulatif)).toEqual([50, 90]);
    for (const row of anchors) {
      expect(row).toMatchObject({ basisAk: "KONVERSI", sumberData: "EXCEL_IMPORT", targetAkSnapshot: 50, koefisienTahunanSnapshot: 12.5, sourceSheet: "Daftar Pegawai (New)" });
      expect(row.tanggalPak.toISOString()).toBe("2025-12-31T00:00:00.000Z");
    }
    expect(await prisma.auditLog.count({ where: { entity: "penetapan_pak", entityId: { in: anchors.map((row) => row.id) } } })).toBe(2);
    const replay = await build(payload(buffer, "diganti-nama.xlsx"));
    expect(replay.preview.summary).toMatchObject({ creates: 0, unchanged: 2, existingBatchStatus: "APPLIED" });
    expect(await apply(replay.plan)).toMatchObject({ batchId: batch.id, imported: 0, unchanged: 2, alreadyApplied: true });
    expect(await prisma.penetapanPak.count({ where: { importBatchId: batch.id } })).toBe(2);
    expect(await prisma.auditLog.count({ where: { entity: "penetapan_pak", entityId: { in: anchors.map((row) => row.id) } } })).toBe(2);
    expect(await prisma.pakImportBatch.count({ where: { fileSha256: upload.sha256 } })).toBe(1);
  });
});
