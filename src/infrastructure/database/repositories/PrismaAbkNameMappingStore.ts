import type { PrismaClient } from "@/generated/prisma/client";
import { ABK_SHEET_CODES } from "@/core/use-cases/abk/import-types";
import type { AbkMappingTransaction, IAbkNameMappingStore } from "@/core/repositories/IAbkNameMappingStore";
import { ConflictError } from "@/core/errors/domain-error";

const select = {
  id: true,
  satkerId: true,
  namaSumber: true,
  namaNormal: true,
  pegawaiId: true,
  alasan: true,
  satker: { select: { id: true, name: true, kodeBps: true } },
  pegawai: { select: { id: true, namaLengkap: true } },
} as const;

export class PrismaAbkNameMappingStore implements IAbkNameMappingStore {
  constructor(private readonly db: PrismaClient) {}

  list() {
    return this.db.abkNameMapping.findMany({
      select,
      orderBy: [{ satkerId: "asc" }, { namaNormal: "asc" }],
    });
  }

  async options() {
    const [satker, pegawai] = await Promise.all([
      this.db.unitKerja.findMany({
        where: { deletedAt: null, kodeBps: { in: [...ABK_SHEET_CODES] } },
        select: { id: true, name: true, kodeBps: true },
        orderBy: { kodeBps: "asc" },
      }),
      this.db.pegawai.findMany({
        where: {
          deletedAt: null, status: "AKTIF",
          unitKerja: { deletedAt: null, kodeBps: { in: [...ABK_SHEET_CODES] } },
        },
        select: { id: true, namaLengkap: true, nip: true, unitKerjaId: true },
        orderBy: { namaLengkap: "asc" },
      }),
    ]);
    return {
      satker,
      pegawai: pegawai.map(({ nip, ...row }) => ({
        ...row,
        nipMasked: `${"*".repeat(Math.max(0, nip.length - 4))}${nip.slice(-4)}`,
      })),
    };
  }

  async transaction<T>(work: (tx: AbkMappingTransaction) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(async (db) => {
        // The same lock protects the mapping re-check immediately before ABK apply.
        await db.$executeRaw`SELECT pg_advisory_xact_lock(610056::bigint)`;
        return work({
          find: (id) => db.abkNameMapping.findUnique({ where: { id }, select }),
          findKey: (satkerId, namaNormal) => db.abkNameMapping.findUnique({
            where: { satkerId_namaNormal: { satkerId, namaNormal } },
            select: { id: true },
          }),
          validTarget: async (satkerId, pegawaiId) => (await db.pegawai.count({
            where: {
              id: pegawaiId, status: "AKTIF", deletedAt: null, unitKerjaId: satkerId,
              unitKerja: { deletedAt: null, kodeBps: { in: [...ABK_SHEET_CODES] } },
            },
          })) === 1,
          save: (id, data) => id
            ? db.abkNameMapping.update({ where: { id }, data, select })
            : db.abkNameMapping.create({ data, select }),
          remove: async (id) => { await db.abkNameMapping.delete({ where: { id } }); },
          audit: async ({ id, actorId, alasan, before, after }) => {
            await db.auditLog.create({
              data: {
                entity: "abk_name_mapping", entityId: id, actorId,
                action: !before ? "CREATE" : !after ? "DELETE" : "UPDATE",
                catatan: alasan,
                ...(before ? { before: { ...before } } : {}),
                ...(after ? { after: { ...after } } : {}),
              },
            });
          },
        });
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && ["P2002", "P2034"].includes(String(error.code))) {
        throw new ConflictError("Pemetaan berubah atau ejaan sumber sudah digunakan. Muat ulang daftar.");
      }
      throw error;
    }
  }
}
