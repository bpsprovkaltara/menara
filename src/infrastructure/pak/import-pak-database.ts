import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import {
  buildPakImportPlan,
  stablePakImportUuid,
  type PakImportPlan,
} from "@/core/use-cases/pak-import/build-pak-import-plan";
import type {
  ParsedPakEmployeeRecord,
  ParsedPakWorkbook,
} from "@/core/use-cases/pak-import/import-types";

export interface PakDatabaseImportPlan {
  fileSha256: string;
  core: PakImportPlan;
  recordsByNip: ReadonlyMap<string, ParsedPakEmployeeRecord>;
  parsed: ParsedPakWorkbook;
  existingBatch: { id: string; status: string } | null;
}

export interface PakDatabaseImportResult {
  batchId: string;
  imported: number;
  unchanged: number;
  alreadyApplied: boolean;
}

export function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export async function planPakDatabaseImport(
  prisma: PrismaClient,
  parsed: ParsedPakWorkbook,
  fileSha256: string
): Promise<PakDatabaseImportPlan> {
  const [employees, penetapanPak, existingBatch] = await Promise.all([
    prisma.pegawai.findMany({
      where: { nip: { in: parsed.anchors.map((row) => row.nip) } },
      select: { id: true, nip: true, golonganId: true, deletedAt: true },
    }),
    prisma.penetapanPak.findMany({
      select: {
        id: true,
        pegawaiId: true,
        golonganId: true,
        tanggalPak: true,
        nilaiPakLama: true,
        nilaiAkIntegrasi: true,
        bahanDinilai: true,
        periodeAkhir: true,
        nilaiAkKumulatif: true,
        targetAkSnapshot: true,
        basisAk: true,
        sumberData: true,
        pegawaiNipSnapshot: true,
        jenjangNamaSnapshot: true,
        golonganKodeSnapshot: true,
        koefisienTahunanSnapshot: true,
        sourceSheet: true,
        sourceRow: true,
        golongan: { select: { kode: true } },
      },
    }),
    prisma.pakImportBatch.findUnique({
      where: { fileSha256 },
      select: { id: true, status: true },
    }),
  ]);

  const core = buildPakImportPlan(parsed, { employees, penetapanPak });
  const driftedNips = parsed.anchors.flatMap((anchor) => {
    const id = stablePakImportUuid(
      "penetapan-pak",
      `${parsed.source.anchorYear}:${anchor.nip}`
    );
    const existing = penetapanPak.find((row) => row.id === id);
    if (!existing) return [];
    const record = parsed.records.find((row) => row.nip === anchor.nip);
    const jenjang = parsed.references.jafung.find(
      (row) => row.nama.toLocaleLowerCase("id-ID") === record?.jenjang.toLocaleLowerCase("id-ID")
    );
    const akFungsional = parsed.references.akFungsional.find(
      (row) =>
        row.jenjang.toLocaleLowerCase("id-ID") === record?.jenjang.toLocaleLowerCase("id-ID") &&
        row.golongan.toLocaleLowerCase("id-ID") === anchor.golonganKode.toLocaleLowerCase("id-ID")
    );
    const expectedDate = new Date(Date.UTC(parsed.source.anchorYear, 11, 31));
    const matches =
      existing.sumberData === "EXCEL_IMPORT" &&
      existing.basisAk === "KONVERSI" &&
      existing.nilaiAkKumulatif === anchor.nilaiPakTerbaru &&
      existing.periodeAkhir.getTime() === expectedDate.getTime() &&
      existing.targetAkSnapshot === akFungsional?.nilaiBatasBaru &&
      existing.pegawaiNipSnapshot === anchor.nip &&
      existing.jenjangNamaSnapshot === record?.jenjang &&
      existing.golonganKodeSnapshot === anchor.golonganKode &&
      existing.golongan?.kode.toLocaleLowerCase("id-ID") ===
        anchor.golonganKode.toLocaleLowerCase("id-ID") &&
      existing.koefisienTahunanSnapshot === jenjang?.koefisienTahunan &&
      existing.sourceSheet === parsed.source.sheet &&
      existing.sourceRow === anchor.sourceRow;
    return matches ? [] : [anchor];
  });
  const coreWithCanonicalDrift = driftedNips.reduce<PakImportPlan>(
    (current, anchor) => {
      if (
        current.conflicts.some(
          (conflict) =>
            conflict.code === "IMPORTED_PAK_DRIFT" && conflict.nip === anchor.nip
        )
      ) {
        return current;
      }
      return {
        ...current,
        conflicts: [
          ...current.conflicts,
          {
            code: "IMPORTED_PAK_DRIFT",
            nip: anchor.nip,
            sourceRow: anchor.sourceRow,
            message: "Anchor impor ada, tetapi nilai kanonis atau provenance berbeda.",
          },
        ],
        stats: {
          ...current.stats,
          unchanged: Math.max(0, current.stats.unchanged - 1),
          conflicts: current.stats.conflicts + 1,
        },
      };
    },
    core
  );

  return {
    fileSha256,
    core: coreWithCanonicalDrift,
    recordsByNip: new Map(parsed.records.map((row) => [row.nip, row])),
    parsed,
    existingBatch,
  };
}

function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function maskSensitiveReportValue(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(/\d{18}/g, (nip) => `${"*".repeat(14)}${nip.slice(-4)}`);
  }
  if (Array.isArray(value)) return value.map(maskSensitiveReportValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        maskSensitiveReportValue(item),
      ])
    );
  }
  return value;
}

function kategoriJenjang(nama: string): "KEAHLIAN" | "KETERAMPILAN" {
  return nama.toLocaleLowerCase("id-ID").startsWith("ahli")
    ? "KEAHLIAN"
    : "KETERAMPILAN";
}

export async function applyPakDatabaseImport(
  prisma: PrismaClient,
  plan: PakDatabaseImportPlan,
  createdBy?: string | null
): Promise<PakDatabaseImportResult> {
  const canonicalDrift = plan.core.conflicts.filter(
    (conflict) => conflict.code === "IMPORTED_PAK_DRIFT"
  );
  if (canonicalDrift.length > 0) {
    throw new Error(
      `${canonicalDrift.length} anchor impor mengalami drift kanonis; impor dihentikan.`
    );
  }
  if (plan.existingBatch?.status === "APPLIED") {
    return {
      batchId: plan.existingBatch.id,
      imported: 0,
      unchanged: plan.core.stats.unchanged,
      alreadyApplied: true,
    };
  }

  const batchId =
    plan.existingBatch?.id ??
    stablePakImportUuid("batch", plan.fileSha256);
  const report = {
    workbookStats: plan.parsed.stats,
    importStats: plan.core.stats,
    workbookIssues: plan.parsed.issues,
    conflicts: plan.core.conflicts,
    rejected: plan.core.rejected,
  };

  await prisma.$transaction(async (tx) => {
    await tx.pakImportBatch.upsert({
      where: { fileSha256: plan.fileSha256 },
      update: {
        status: "PENDING",
        report: jsonValue(maskSensitiveReportValue(report)),
        createdBy: createdBy ?? null,
      },
      create: {
        id: batchId,
        fileName: plan.parsed.source.workbook,
        fileSha256: plan.fileSha256,
        status: "PENDING",
        totalRows: plan.parsed.stats.employeeRows,
        matchedRows:
          plan.core.stats.creates + plan.core.stats.unchanged,
        importedRows: 0,
        skippedRows:
          plan.core.stats.unchanged + plan.core.stats.conflicts,
        errorRows:
          plan.core.stats.rejected +
          plan.parsed.issues.filter((issue) =>
            ["INVALID_NIP", "INVALID_LATEST_AK"].includes(issue.code)
          ).length,
        report: jsonValue(maskSensitiveReportValue(report)),
        createdBy: createdBy ?? null,
      },
    });

    for (const reference of plan.parsed.references.jafung) {
      await tx.jenjangJabatan.upsert({
        where: { nama: reference.nama },
        update: {
          kategori: kategoriJenjang(reference.nama),
          koefisienTahunan: reference.koefisienTahunan,
        },
        create: {
          nama: reference.nama,
          kategori: kategoriJenjang(reference.nama),
          koefisienTahunan: reference.koefisienTahunan,
        },
      });
    }
    for (const reference of plan.parsed.references.nilaiSkp) {
      await tx.predikatSkp.upsert({
        where: { nama: reference.nama },
        update: { nilaiSkp: reference.nilaiSkp, pengali: reference.pengali },
        create: {
          nama: reference.nama,
          nilaiSkp: reference.nilaiSkp,
          pengali: reference.pengali,
        },
      });
    }
    for (const reference of plan.parsed.references.akFungsional) {
      await tx.akFungsional.upsert({
        where: { gabungan: reference.gabungan },
        update: {
          kategori: reference.kategori,
          jenjang: reference.jenjang,
          golongan: reference.golongan,
          batasBawah: reference.batasBawah,
          batasAtas: reference.batasAtas,
          nilaiDasar: reference.nilaiDasar,
          nilaiBatasBaru: reference.nilaiBatasBaru,
        },
        create: {
          kategori: reference.kategori,
          jenjang: reference.jenjang,
          golongan: reference.golongan,
          gabungan: reference.gabungan,
          batasBawah: reference.batasBawah,
          batasAtas: reference.batasAtas,
          nilaiDasar: reference.nilaiDasar,
          nilaiBatasBaru: reference.nilaiBatasBaru,
        },
      });
    }

    const [jenjangRows, golonganRows, akFungsionalRows, employeeRows] = await Promise.all([
      tx.jenjangJabatan.findMany(),
      tx.golongan.findMany(),
      tx.akFungsional.findMany(),
      tx.pegawai.findMany({
        where: {
          id: { in: plan.core.penetapanPakCreates.map((row) => row.pegawaiId) },
        },
        select: { id: true, nip: true, namaLengkap: true },
      }),
    ]);
    const jenjangByNama = new Map(
      jenjangRows.map((row) => [row.nama.toLocaleLowerCase("id-ID"), row])
    );
    const akFungsionalByGabungan = new Map(
      akFungsionalRows.map((row) => [
        row.gabungan.toLocaleLowerCase("id-ID"),
        row,
      ])
    );
    const golonganByKode = new Map(
      golonganRows.map((row) => [
        row.kode.toLocaleLowerCase("id-ID"),
        row,
      ])
    );
    const employeeById = new Map(employeeRows.map((row) => [row.id, row]));

    for (const desired of plan.core.penetapanPakCreates) {
      const employee = employeeById.get(desired.pegawaiId);
      if (!employee) throw new Error("Pegawai target impor tidak ditemukan.");
      const source = plan.recordsByNip.get(employee.nip);
      if (!source) throw new Error("Baris sumber anchor tidak ditemukan.");

      const jenjang = jenjangByNama.get(
        source.jenjang.toLocaleLowerCase("id-ID")
      );
      const gabungan = `${source.jenjang} ${source.golonganKode}`;
      const akFungsional = akFungsionalByGabungan.get(
        gabungan.toLocaleLowerCase("id-ID")
      );
      const golongan = golonganByKode.get(
        source.golonganKode.toLocaleLowerCase("id-ID")
      );
      if (!jenjang || !golongan || !akFungsional) {
        throw new Error(
          `Referensi anchor baris ${source.sourceRow} tidak dapat diselesaikan.`
        );
      }

      await tx.penetapanPak.create({
        data: {
          ...desired,
          golonganId: golongan.id,
          jenjangJabatanId: jenjang.id,
          akFungsionalId: akFungsional.id,
          importBatchId: batchId,
          periodeAkhir: desired.tanggalPak,
          nilaiAkKumulatif: desired.nilaiPakLama,
          targetAkSnapshot: akFungsional.nilaiBatasBaru,
          basisAk: "KONVERSI",
          sumberData: "EXCEL_IMPORT",
          pegawaiNipSnapshot: employee.nip,
          pegawaiNamaSnapshot: employee.namaLengkap,
          jenjangNamaSnapshot: source.jenjang,
          golonganKodeSnapshot: source.golonganKode,
          koefisienTahunanSnapshot: jenjang.koefisienTahunan,
          akFungsionalGabunganSnapshot: akFungsional.gabungan,
          sourceSheet: plan.parsed.source.sheet,
          sourceRow: source.sourceRow,
        },
      });
      await tx.auditLog.create({
        data: {
          entity: "penetapan_pak",
          entityId: desired.id,
          action: "CREATE",
          actorId: createdBy ?? null,
          after: jsonValue({
            source: "EXCEL_IMPORT",
            importBatchId: batchId,
            sourceSheet: plan.parsed.source.sheet,
            sourceRow: source.sourceRow,
          }),
          catatan: "Impor anchor PAK dari workbook terverifikasi.",
        },
      });
    }

    await tx.pakImportBatch.update({
      where: { id: batchId },
      data: {
        status: "APPLIED",
        importedRows: plan.core.penetapanPakCreates.length,
        completedAt: new Date(),
      },
    });
  });

  return {
    batchId,
    imported: plan.core.penetapanPakCreates.length,
    unchanged: plan.core.stats.unchanged,
    alreadyApplied: false,
  };
}
