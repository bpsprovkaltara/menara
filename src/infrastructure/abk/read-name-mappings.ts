import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { ParsedAbkWorkbook } from "@/core/use-cases/abk/import-types";
import { normalizeAbkPersonName, type AbkNameOverride } from "@/core/use-cases/abk/import-match-employees";
import { ValidationError } from "@/core/errors/domain-error";

type Reader = Pick<PrismaClient, "abkNameMapping"> | Pick<Prisma.TransactionClient, "abkNameMapping">;
export async function readAbkNameMappings(db: Reader, parsed: ParsedAbkWorkbook) {
  const keys = parsed.satker.flatMap((satker) => [...satker.jabatan, ...satker.diLuarFormasi].flatMap((position) => position.definitif.map((person) => ({ satker: { kodeBps: satker.kodeBps }, namaNormal: normalizeAbkPersonName(person.namaSumber) }))));
  const rows = keys.length ? await db.abkNameMapping.findMany({
    where: { OR: keys }, orderBy: { id: "asc" },
    include: { satker: { select: { kodeBps: true, deletedAt: true } }, pegawai: { select: { nip: true, status: true, deletedAt: true, unitKerjaId: true } } },
  }) : [];
  const overrides: AbkNameOverride[] = rows.map((row) => {
    if (row.satker.deletedAt || row.pegawai.deletedAt || row.pegawai.status !== "AKTIF" || row.pegawai.unitKerjaId !== row.satkerId) throw new ValidationError("Pemetaan ABK tidak lagi sah. Periksa satker dan pegawai tujuan sebelum preview baru.");
    return { kodeBps: row.satker.kodeBps as AbkNameOverride["kodeBps"], namaSumber: row.namaSumber, nip: row.pegawai.nip, alasan: row.alasan };
  });
  return { overrides, digest: createHash("sha256").update(JSON.stringify(rows)).digest("hex") };
}
