import type { JenisSatker } from "@/generated/prisma/enums";

/**
 * Pohon satker mengikuti Peraturan BPS 5/2023 Pasal 8: BPS Kabupaten/Kota
 * berada di bawah BPS Provinsi. Seluruh node adalah satker.
 */
export type UnitSatkerNode = {
  id: string;
  parentId: string | null;
  jenisSatker: JenisSatker | null;
};

/** `[unitId, induk, …, akar]`; berhenti bila bertemu siklus. */
export function jalurKeAkar(
  units: ReadonlyArray<{ id: string; parentId: string | null }>,
  unitId: string
): string[] {
  const byId = new Map(units.map((u) => [u.id, u]));
  const jalur: string[] = [];
  let current = byId.get(unitId);
  while (current && !jalur.includes(current.id)) {
    jalur.push(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return jalur;
}
