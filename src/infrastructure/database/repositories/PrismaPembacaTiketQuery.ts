/**
 * Modul: Infrastructure: PrismaPembacaTiketQuery.ts
 * Tanggung jawab: Menurunkan `PembacaTiket` dari User/UserRole/Pegawai/UnitKerja
 * (spec §7.2). Dibaca ulang dari DB di setiap pemanggilan. `select` eksplisit:
 * tidak pernah memuat password, NIP, atau email.
 */

import type {
  IPembacaTiketQuery,
  PegawaiPenerima,
  PembacaTiketTermuat,
  SatkerNaskahTermuat,
} from "@/core/repositories/IPembacaTiketQuery";
import type { PembacaTiket } from "@/core/services/gerbang-layanan";
import type { PrismaClient } from "@/generated/prisma/client";

const SELECT_PENGGUNA = {
  id: true,
  activeRole: true,
  roles: { select: { role: true } },
  pegawai: {
    select: {
      id: true,
      unitKerjaId: true,
      jabatanId: true,
      deletedAt: true,
      unitKerja: {
        select: {
          jenisSatker: true,
          deletedAt: true,
          jabatanKepalaId: true,
          jabatanKabagUmumId: true,
        },
      },
    },
  },
} as const;

type Pengguna = {
  activeRole: string;
  roles: Array<{ role: string }>;
  pegawai: {
    id: string;
    unitKerjaId: string;
    jabatanId: string | null;
    deletedAt: Date | null;
    unitKerja: {
      jenisSatker: string | null;
      deletedAt: Date | null;
      jabatanKepalaId: string | null;
      jabatanKabagUmumId: string | null;
    };
  } | null;
};

const KOSONG: PembacaTiketTermuat = {
  pegawaiId: null,
  satkerId: null,
  adminProvinsi: false,
  superAdmin: false,
  kepalaSatker: false,
  kepalaBagianUmum: false,
};

export class PrismaPembacaTiketQuery implements IPembacaTiketQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async muatPembaca(userId: string): Promise<PembacaTiketTermuat> {
    const pengguna = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: SELECT_PENGGUNA,
    });
    if (!pengguna) return KOSONG;
    const [hasil] = await this.turunkan([pengguna], false);
    return hasil ?? { ...KOSONG, superAdmin: punyaRole(pengguna, "SUPER_ADMIN") };
  }

  async muatSatkerNaskah(satkerId: string): Promise<SatkerNaskahTermuat | null> {
    const satker = await this.prisma.unitKerja.findFirst({
      where: { id: satkerId, deletedAt: null },
      select: { name: true, kotaPenetapan: true, kepalaId: true },
    });
    if (!satker) return null;
    const kepala = satker.kepalaId
      ? await this.prisma.pegawai.findFirst({
          where: { id: satker.kepalaId, deletedAt: null },
          select: { namaLengkap: true },
        })
      : null;
    return {
      nama: satker.name,
      kotaPenetapan: satker.kotaPenetapan?.trim() || null,
      kepalaId: kepala ? satker.kepalaId : null,
      kepalaNama: kepala?.namaLengkap ?? null,
    };
  }

  async muatPegawaiAktif(ids?: readonly string[]): Promise<PegawaiPenerima[]> {
    const baris = await this.prisma.pegawai.findMany({
      where: { status: "AKTIF", deletedAt: null, ...(ids ? { id: { in: [...ids] } } : {}) },
      orderBy: { namaLengkap: "asc" },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        golongan: true,
        jabatan: true,
        unitKerja: { select: { name: true } },
      },
    });
    return baris.map((p) => ({
      pegawaiId: p.id,
      nama: p.namaLengkap,
      nip: p.nip,
      golongan: p.golongan,
      jabatan: p.jabatan,
      unitKerjaNama: p.unitKerja.name,
    }));
  }

  async muatKandidatPenjawab(
    petugasPegawaiIds: readonly string[],
  ): Promise<PembacaTiket[]> {
    const pengguna = await this.prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        OR: [
          { pegawaiId: { in: [...petugasPegawaiIds] } },
          {
            roles: { some: { role: "ADMIN" } },
            pegawai: {
              deletedAt: null,
              unitKerja: { jenisSatker: "PROVINSI", deletedAt: null },
            },
          },
        ],
      },
      select: SELECT_PENGGUNA,
    });
    // Kandidat bisa beralih peran (D23): ADMIN dinilai dari UserRole, bukan activeRole.
    const hasil = await this.turunkan(pengguna, true);
    // `user.pegawai_id` unik untuk akun belum terhapus, jadi Map ini hanya pengaman.
    const unik = new Map(hasil.map((h) => [h.pegawaiId, h]));
    return [...unik.values()].map((h) => ({
      pegawaiId: h.pegawaiId,
      adminProvinsi: h.adminProvinsi,
      superAdmin: h.superAdmin,
      kepalaSatker: h.kepalaSatker,
      kepalaBagianUmum: h.kepalaBagianUmum,
    }));
  }

  /** Turunan flag secara batch: satu query kepala. */
  private async turunkan(
    pengguna: Pengguna[],
    adminDariRole: boolean,
  ): Promise<PembacaTiketTermuat[]> {
    const aktif = pengguna.filter(
      (p): p is Pengguna & { pegawai: NonNullable<Pengguna["pegawai"]> } =>
        p.pegawai !== null && p.pegawai.deletedAt === null,
    );
    if (aktif.length === 0) return [];

    const pegawaiIds = [...new Set(aktif.map((p) => p.pegawai.id))];
    const kepala = await this.prisma.unitKerja.findMany({
      where: {
        kepalaId: { in: pegawaiIds },
        deletedAt: null,
        jenisSatker: { not: null },
      },
      select: { kepalaId: true },
    });
    const kepalaIds = new Set(kepala.map((k) => k.kepalaId));

    return aktif.map((p) => {
      const pegawai = p.pegawai;
      const jenis = jenisSatker(pegawai);
      const admin = adminDariRole
        ? punyaRole(p, "ADMIN")
        : p.activeRole === "ADMIN";
      const kepalaLewatJabatan =
        pegawai.unitKerja.jabatanKepalaId !== null &&
        pegawai.unitKerja.jabatanKepalaId === pegawai.jabatanId;
      return {
        pegawaiId: pegawai.id,
        satkerId: pegawai.unitKerjaId,
        adminProvinsi: admin && jenis === "PROVINSI",
        superAdmin: punyaRole(p, "SUPER_ADMIN"),
        kepalaSatker: kepalaIds.has(pegawai.id) || kepalaLewatJabatan,
        kepalaBagianUmum:
          jenis === "PROVINSI" &&
          pegawai.jabatanId !== null &&
          pegawai.jabatanId === pegawai.unitKerja.jabatanKabagUmumId,
      };
    });
  }
}

function punyaRole(pengguna: Pick<Pengguna, "roles">, role: string): boolean {
  return pengguna.roles.some((r) => r.role === role);
}

function jenisSatker(pegawai: NonNullable<Pengguna["pegawai"]>): string | null {
  return pegawai.unitKerja.deletedAt ? null : pegawai.unitKerja.jenisSatker;
}
