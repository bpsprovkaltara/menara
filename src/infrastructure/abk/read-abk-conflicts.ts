import type { Prisma } from "@/generated/prisma/client";

/** Historical observations only warn while source and current satker differ.
 * Valid effective placements are classified by the shared workforce snapshot. */
export async function readAbkConflicts(
  tx: Prisma.TransactionClient,
  pegawaiIds: string[]
) {
  if (pegawaiIds.length === 0) return [];
  const observations = await tx.abkConflictObservation.findMany({
    where: { pegawaiId: { in: pegawaiIds } },
    select: {
      pegawaiId: true,
      satkerSumberId: true,
      namaJabatanSumber: true,
      pegawai: { select: { nip: true, unitKerjaId: true } },
      satkerSumber: { select: { kodeBps: true } },
    },
    orderBy: [{ observedAt: "asc" }, { id: "asc" }],
  });
  return observations.flatMap((row) =>
    row.pegawai.unitKerjaId !== row.satkerSumberId
      ? [{
          pegawaiId: row.pegawaiId,
          nip: row.pegawai.nip,
          kodeBpsSumber: row.satkerSumber.kodeBps ?? row.satkerSumberId,
          namaJabatanSumber: row.namaJabatanSumber,
        }]
      : []
  );
}
