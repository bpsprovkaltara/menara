import type { PrismaClient } from "@/generated/prisma/client";

export async function resolveKepalaUnitScope(
  prisma: PrismaClient,
  pegawaiId: string | null
): Promise<string[]> {
  if (!pegawaiId) return [];

  const units = await prisma.unitKerja.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true, kepalaId: true },
  });

  const roots = units
    .filter((unit) => unit.kepalaId === pegawaiId)
    .map((unit) => unit.id);
  if (roots.length === 0) return [];

  const childrenByParent = new Map<string, string[]>();
  for (const unit of units) {
    if (!unit.parentId) continue;
    childrenByParent.set(unit.parentId, [
      ...(childrenByParent.get(unit.parentId) ?? []),
      unit.id,
    ]);
  }

  const scoped = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (scoped.has(id)) continue;
    scoped.add(id);
    queue.push(...(childrenByParent.get(id) ?? []));
  }

  return [...scoped];
}
