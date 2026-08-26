import type { PrismaClient, Prisma } from "@/generated/prisma/client";

export interface PaginateArgs<TWhere, TOrderBy, TInclude = undefined> {
  page?: number;
  limit?: number;
  where: TWhere;
  orderBy: TOrderBy;
  /** Relasi yang di-include di findMany (count tidak pakai include). */
  include?: TInclude;
  /** Level isolasi transaksi (default: ikut default Prisma). */
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

export interface PaginateResult<TRow> {
  rows: TRow[];
  total: number;
}

/**
 * Skip/take + count, dibungkus satu `$transaction` agar kedua bacaan melihat
 * snapshot konsisten. Generik atas delegate model Prisma — pemanggil
 * menyuplai aksesor `(tx) => tx.<model>` supaya findMany/count berjalan di
 * dalam transaksi yang sama (bukan koneksi luar).
 *
 * `any` di batas delegate sengaja: tipe args delegate Prisma spesifik per
 * model dan tidak bisa diabstraksikan tanpa `as any` di 12 call site. Pusat
 * `any` ada di helper ini saja; `where`/`orderBy` pemanggil tetap type-checked
 * di call site (variabel pemanggil bertipe `Prisma.<Model>WhereInput`).
 */
type Delegate<TRow> = {
  findMany(args: unknown): Promise<readonly TRow[]>;
  count(args: unknown): Promise<number>;
};

export async function paginate<TRow, TWhere, TOrderBy, TInclude = undefined>(
  prisma: PrismaClient,
  getModel: (tx: Prisma.TransactionClient) => Delegate<TRow>,
  args: PaginateArgs<TWhere, TOrderBy, TInclude>
): Promise<PaginateResult<TRow>> {
  const { page = 1, limit = 20, where, orderBy, include, isolationLevel } = args;
  const skip = (page - 1) * limit;

  const [rows, total] = await prisma.$transaction(
    async (tx) => {
      const model = getModel(tx);
      const rows = await model.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        ...(include !== undefined ? { include } : {}),
      });
      const total = await model.count({ where });
      return [rows, total] as const;
    },
    isolationLevel ? { isolationLevel } : undefined
  );

  return { rows: rows as TRow[], total };
}
