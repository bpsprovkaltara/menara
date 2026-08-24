import type { PrismaClient } from "@/generated/prisma/client";

/**
 * Kumpulkan seluruh id unit kerja dalam subtree yang berakar pada `rootId`
 * lewat BFS atas daftar unit `{ id, parentId }`. Aman terhadap siklus
 * (pengecekan `Set`) dan unit tanpa induk. Fungsi murni tanpa akses Prisma
 * maupun I/O; dipakai bersama oleh resolusi scope KEPALA
 * (`resolveKepalaUnitScope`) dan validasi keanggotaan utama tim lintas
 * satker.
 */
export function kumpulkanSubtreeUnit(
  units: Array<{ id: string; parentId: string | null }>,
  rootId: string
): string[] {
  const childrenByParent = new Map<string, string[]>();
  for (const unit of units) {
    if (!unit.parentId) continue;
    childrenByParent.set(unit.parentId, [
      ...(childrenByParent.get(unit.parentId) ?? []),
      unit.id,
    ]);
  }

  const scoped = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (scoped.has(id)) continue;
    scoped.add(id);
    queue.push(...(childrenByParent.get(id) ?? []));
  }

  return [...scoped];
}

export async function resolveKepalaUnitScope(
  prisma: PrismaClient,
  pegawaiId: string | null
): Promise<string[]> {
  if (!pegawaiId) return [];

  const units = await prisma.unitKerja.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true, kepalaId: true },
  });

  const roots = units.filter((unit) => unit.kepalaId === pegawaiId);
  if (roots.length === 0) return [];

  const scoped = new Set<string>();
  for (const root of roots) {
    for (const id of kumpulkanSubtreeUnit(units, root.id)) {
      scoped.add(id);
    }
  }

  return [...scoped];
}
