/**
 * Modul: Infrastructure: PrismaTiketStore.ts
 * Tanggung jawab: Persistensi tiket layanan (spec §7). Setiap tulisan pada tiket
 * yang ada berjalan dalam satu transaksi dengan CAS `WHERE status = 'TERBUKA'`
 * lebih dulu; baru setelah lolos entri, bacaan, dan audit ditulis (spec §7.4).
 * Tidak ada tulis ke Pegawai, tidak ada update/hapus entri (append-only).
 */

import type {
  DaftarTiketItem,
  EntriRow,
  ITiketStore,
  TiketRow,
  TulisPadaTiketTerbuka,
} from "@/core/repositories/ITiketStore";
import type { KriteriaAksesTiket } from "@/core/services/akses-tiket";
import { recordAuditLog } from "@/core/services/audit-log";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

const SELECT_TIKET = {
  id: true,
  laci: true,
  judul: true,
  pemilikPegawaiId: true,
  satkerId: true,
  jalur: true,
  dikecualikanPegawaiIds: true,
  status: true,
  menungguPetugasSejak: true,
  aktivitasPemilikTerakhir: true,
  aktivitasPetugasTerakhir: true,
  ditutupPada: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Filter akses daftar (spec §7.3). `null` berarti hasil kosong tanpa query.
 * Jebakan NULL: bila `petugasDiSatkerId` null, klausa `satkerId` dihilangkan;
 * `satkerId: { not: null }` tidak boleh ditulis.
 */
export function petakanWhereAkses(
  k: KriteriaAksesTiket,
  mode: "SAYA" | "ANTREAN",
): Prisma.TiketWhereInput | null {
  if (mode === "SAYA") return { pemilikPegawaiId: k.pegawaiId };
  if (k.tertutup) return null;

  const cabang: Prisma.TiketWhereInput[] = [];
  if (k.adminProvinsi) cabang.push({ jalur: "SATKER" });
  if (k.petugasDiSatkerId !== null) {
    cabang.push({ jalur: "SATKER", satkerId: k.petugasDiSatkerId });
  }
  if (k.adminProvinsi) {
    cabang.push({
      jalur: "PROVINSI",
      NOT: { dikecualikanPegawaiIds: { has: k.pegawaiId } },
      ...(k.petugasDiSatkerId !== null
        ? { satkerId: { not: k.petugasDiSatkerId } }
        : {}),
    });
  }
  if (cabang.length === 0) return null;
  return { pemilikPegawaiId: { not: k.pegawaiId }, OR: cabang };
}

export class PrismaTiketStore implements ITiketStore {
  constructor(private readonly prisma: PrismaClient) {}

  async cariTiket(id: string): Promise<TiketRow | null> {
    return this.prisma.tiket.findUnique({ where: { id }, select: SELECT_TIKET });
  }

  async muatUtas(tiketId: string): Promise<EntriRow[]> {
    const entri = await this.prisma.tiketEntri.findMany({
      where: { tiketId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        jenis: true,
        isi: true,
        statusLama: true,
        statusBaru: true,
        createdAt: true,
        pengirim: { select: { id: true, namaLengkap: true } },
      },
    });
    return entri.map((e) => ({
      id: e.id,
      jenis: e.jenis,
      isi: e.isi,
      statusLama: e.statusLama,
      statusBaru: e.statusBaru,
      createdAt: e.createdAt,
      pengirim: { pegawaiId: e.pengirim.id, nama: e.pengirim.namaLengkap },
    }));
  }

  async daftarTiket(
    kriteria: KriteriaAksesTiket,
    mode: "SAYA" | "ANTREAN",
    filter: { kelompok: "TERBUKA" | "DITUTUP"; skip: number; take: number },
  ): Promise<{ rows: DaftarTiketItem[]; total: number }> {
    const akses = petakanWhereAkses(kriteria, mode);
    if (!akses) return { rows: [], total: 0 };
    const where: Prisma.TiketWhereInput = {
      ...akses,
      status: filter.kelompok === "TERBUKA" ? "TERBUKA" : { not: "TERBUKA" },
    };
    const [rows, total] = await Promise.all([
      this.prisma.tiket.findMany({
        where,
        orderBy:
          mode === "ANTREAN"
            ? [{ menungguPetugasSejak: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }]
            : [{ updatedAt: "desc" }],
        skip: filter.skip,
        take: filter.take,
        select: {
          id: true,
          laci: true,
          judul: true,
          status: true,
          jalur: true,
          satkerId: true,
          pemilikPegawaiId: true,
          dikecualikanPegawaiIds: true,
          menungguPetugasSejak: true,
          createdAt: true,
          updatedAt: true,
          pemilik: { select: { namaLengkap: true } },
          satker: { select: { name: true } },
        },
      }),
      this.prisma.tiket.count({ where }),
    ]);
    return {
      total,
      rows: rows.map(({ pemilik, satker, ...baris }) => ({
        ...baris,
        pemilikNama: pemilik.namaLengkap,
        satkerNama: satker.name,
      })),
    };
  }

  async buatTiket(
    input: Parameters<ITiketStore["buatTiket"]>[0],
  ): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const tiket = await tx.tiket.create({
        data: {
          laci: input.laci,
          judul: input.judul,
          pemilikPegawaiId: input.pemilikPegawaiId,
          dibuatOlehPegawaiId: input.dibuatOlehPegawaiId,
          satkerId: input.satkerId,
          jalur: input.jalur,
          dikecualikanPegawaiIds: [...input.dikecualikanPegawaiIds],
          status: "TERBUKA",
          menungguPetugasSejak: input.pada,
          aktivitasPemilikTerakhir: input.pada,
          aktivitasPetugasTerakhir: null,
        },
        select: { id: true },
      });
      await tx.tiketEntri.create({
        data: {
          tiketId: tiket.id,
          pengirimPegawaiId: input.dibuatOlehPegawaiId,
          jenis: "PESAN",
          isi: input.uraian,
          createdAt: input.pada,
        },
      });
      await tx.tiketBacaan.upsert({
        where: {
          tiketId_pegawaiId: { tiketId: tiket.id, pegawaiId: input.dibuatOlehPegawaiId },
        },
        create: {
          tiketId: tiket.id,
          pegawaiId: input.dibuatOlehPegawaiId,
          terakhirDibacaPada: input.pada,
        },
        update: { terakhirDibacaPada: input.pada },
      });
      await recordAuditLog(tx, {
        entity: "tiket",
        entityId: tiket.id,
        action: input.audit.action,
        actorId: input.audit.actorUserId,
        before: input.audit.before,
        after: input.audit.after,
        catatan: null,
      });
      return { id: tiket.id };
    });
  }

  async tulisPadaTiketTerbuka(
    input: TulisPadaTiketTerbuka,
  ): Promise<{ entriId: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const { set, pada } = input;
      // CAS: baris dikunci sampai transaksi selesai, sehingga tulisan lain menunggu.
      const cas = await tx.tiket.updateMany({
        where: { id: input.tiketId, status: "TERBUKA" },
        data: {
          ...(set.menungguPetugasSejak === null ? { menungguPetugasSejak: null } : {}),
          ...(set.menungguPetugasSejak === "now" ? { menungguPetugasSejak: pada } : {}),
          ...(set.aktivitasPemilikTerakhir ? { aktivitasPemilikTerakhir: pada } : {}),
          ...(set.aktivitasPetugasTerakhir ? { aktivitasPetugasTerakhir: pada } : {}),
          ...(set.status ? { status: set.status } : {}),
          ...(set.ditutupPada ? { ditutupPada: pada } : {}),
        },
      });
      if (cas.count === 0) return null;

      if (set.menungguPetugasSejak === "coalesce-now") {
        // COALESCE(lama, now): hanya mengisi bila masih kosong.
        await tx.tiket.updateMany({
          where: { id: input.tiketId, menungguPetugasSejak: null },
          data: { menungguPetugasSejak: pada },
        });
      }

      // createdAt diambil setelah kunci baris didapat, supaya urutan utas
      // mengikuti urutan commit (balas ∥ tutup tidak pernah terbalik).
      const entri = await tx.tiketEntri.create({
        data: {
          tiketId: input.tiketId,
          pengirimPegawaiId: input.penulisPegawaiId,
          jenis: input.entri.jenis,
          isi: input.entri.isi,
          statusLama: input.entri.statusLama ?? null,
          statusBaru: input.entri.statusBaru ?? null,
          createdAt: new Date(),
        },
        select: { id: true },
      });
      await tx.tiketBacaan.upsert({
        where: {
          tiketId_pegawaiId: { tiketId: input.tiketId, pegawaiId: input.penulisPegawaiId },
        },
        create: {
          tiketId: input.tiketId,
          pegawaiId: input.penulisPegawaiId,
          terakhirDibacaPada: pada,
        },
        update: { terakhirDibacaPada: pada },
      });
      if (input.audit) {
        await recordAuditLog(tx, {
          entity: "tiket",
          entityId: input.tiketId,
          action: input.audit.action,
          actorId: input.audit.actorUserId,
          before: input.audit.before,
          after: input.audit.after,
          catatan: null,
        });
      }
      return { entriId: entri.id };
    });
  }

  async tandaiDibaca(tiketId: string, pegawaiId: string, pada: Date): Promise<void> {
    await this.prisma.tiketBacaan.upsert({
      where: { tiketId_pegawaiId: { tiketId, pegawaiId } },
      create: { tiketId, pegawaiId, terakhirDibacaPada: pada },
      update: { terakhirDibacaPada: pada },
    });
  }

  /**
   * Satu query berparameter (spec §12). `tanggapan`: tiket milik sendiri yang
   * dijawab petugas setelah terakhir dibaca. `menunggu`: tiket TERBUKA yang dapat
   * dijawab pembaca dan dibalas pemilik setelah terakhir dibaca.
   */
  async hitungPemberitahuan(
    k: KriteriaAksesTiket,
  ): Promise<{ tanggapanUntukPemilik: number; menungguPenjawab: number }> {
    const belumDibaca = (kolom: Prisma.Sql) =>
      Prisma.sql`${kolom} > COALESCE(b.terakhir_dibaca_pada, '-infinity'::timestamp)`;

    const tanggapan = Prisma.sql`t.pemilik_pegawai_id = ${k.pegawaiId}
      AND t.aktivitas_petugas_terakhir IS NOT NULL
      AND ${belumDibaca(Prisma.sql`t.aktivitas_petugas_terakhir`)}`;

    const cabang: Prisma.Sql[] = [];
    if (k.petugasDiSatkerId !== null) {
      cabang.push(
        Prisma.sql`(t.jalur::text = 'SATKER' AND t.satker_id = ${k.petugasDiSatkerId})`,
      );
    }
    if (k.adminProvinsi) {
      cabang.push(
        Prisma.sql`(t.jalur::text = 'PROVINSI'
          AND NOT (${k.pegawaiId} = ANY(t.dikecualikan_pegawai_ids))
          ${
            k.petugasDiSatkerId !== null
              ? Prisma.sql`AND t.satker_id IS DISTINCT FROM ${k.petugasDiSatkerId}`
              : Prisma.empty
          })`,
      );
    }
    const menunggu =
      k.tertutup || cabang.length === 0
        ? Prisma.sql`FALSE`
        : Prisma.sql`t.pemilik_pegawai_id <> ${k.pegawaiId}
            AND t.status::text = 'TERBUKA'
            AND t.menunggu_petugas_sejak IS NOT NULL
            AND ${belumDibaca(Prisma.sql`t.aktivitas_pemilik_terakhir`)}
            AND (${Prisma.join(cabang, " OR ")})`;

    const [baris] = await this.prisma.$queryRaw<
      Array<{ tanggapan: number; menunggu: number }>
    >(Prisma.sql`
      SELECT
        (COUNT(*) FILTER (WHERE ${tanggapan}))::int AS tanggapan,
        (COUNT(*) FILTER (WHERE ${menunggu}))::int AS menunggu
      FROM tiket t
      LEFT JOIN tiket_bacaan b ON b.tiket_id = t.id AND b.pegawai_id = ${k.pegawaiId}
    `);
    return {
      tanggapanUntukPemilik: baris?.tanggapan ?? 0,
      menungguPenjawab: baris?.menunggu ?? 0,
    };
  }
}
