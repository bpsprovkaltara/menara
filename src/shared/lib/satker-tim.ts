import type { JenisSatker } from "@/generated/prisma/client";

export type UnitSatkerNode = {
  id: string;
  parentId: string | null;
  jenisSatker: JenisSatker | null;
};

export function naikkanKeSatker(
  units: readonly UnitSatkerNode[],
  unitId: string,
): { id: string; jenisSatker: JenisSatker } | null {
  const byId = new Map(units.map((u) => [u.id, u]));
  const seen = new Set<string>();
  let current = byId.get(unitId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.jenisSatker) {
      return { id: current.id, jenisSatker: current.jenisSatker };
    }
    if (!current.parentId) break;
    current = byId.get(current.parentId);
  }
  return null;
}

export function jenisSatkerDariUnitIds(
  units: readonly UnitSatkerNode[],
  unitIds: readonly string[],
): Set<JenisSatker> {
  const out = new Set<JenisSatker>();
  for (const id of unitIds) {
    const satker = naikkanKeSatker(units, id);
    if (satker) out.add(satker.jenisSatker);
  }
  return out;
}
