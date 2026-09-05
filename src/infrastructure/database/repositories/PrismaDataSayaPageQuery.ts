/**
 * Modul: PrismaDataSayaPageQuery
 * Tanggung jawab: Query read-only halaman Data Saya — klon perilaku query
 * asli di page sebelum migrasi arsitektur.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IDataSayaPageQuery,
  DokumenSayaRow,
  PenetapanPakSayaRow,
  ProfilSaya,
  RiwayatJabatanSayaRow,
  UsulanSayaTerbaru,
} from "@/core/repositories/IDataSayaPageQuery";

export class PrismaDataSayaPageQuery implements IDataSayaPageQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findProfilSaya(pegawaiId: string): Promise<ProfilSaya | null> {
    const p = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      include: {
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
        golonganRef: { select: { kode: true } },
      },
    });
    if (!p) return null;
    return {
      namaLengkap: p.namaLengkap,
      nip: p.nip,
      nipBps: p.nipBps,
      jabatan: p.jabatan,
      unitKerjaNama: p.unitKerja.name,
      golongan: p.golongan,
      golonganKode: p.golonganRef?.kode ?? null,
      jenjangNama: p.jenjangJabatan?.nama ?? null,
      statusKepegawaian: p.statusKepegawaian,
      status: p.status,
      tempatLahir: p.tempatLahir,
      tanggalLahir: p.tanggalLahir,
      jenisKelamin: p.jenisKelamin,
      agama: p.agama,
      pendidikanTerakhir: p.pendidikanTerakhir,
      tmtCpns: p.tmtCpns,
      tmtGolongan: p.tmtGolongan,
      tmtJabatan: p.tmtJabatan,
      tanggalMasuk: p.tanggalMasuk,
    };
  }

  async findRiwayatJabatanPaged(pegawaiId: string, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      this.prisma.riwayatJabatan.findMany({
        where: { pegawaiId },
        include: { unitKerja: { select: { name: true } } },
        orderBy: { tglMulai: "desc" },
        skip,
        take,
      }),
      this.prisma.riwayatJabatan.count({ where: { pegawaiId } }),
    ]);
    return {
      rows: rows.map<RiwayatJabatanSayaRow>((r) => ({
        id: r.id,
        jabatan: r.jabatan,
        unitKerjaNama: r.unitKerja.name,
        tglMulai: r.tglMulai,
        tglSelesai: r.tglSelesai,
      })),
      total,
    };
  }

  async listDokumen(pegawaiId: string): Promise<DokumenSayaRow[]> {
    const rows = await this.prisma.dokumenKepegawaian.findMany({
      where: { pegawaiId, deletedAt: null },
      orderBy: { uploadedAt: "desc" },
    });
    return rows.map((d) => ({
      id: d.id,
      nama: d.nama,
      jenis: d.jenis,
      fileUrl: d.fileUrl,
    }));
  }

  async findPenetapanPakPaged(pegawaiId: string, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      this.prisma.penetapanPak.findMany({
        where: { pegawaiId },
        include: { golongan: { select: { kode: true } } },
        orderBy: { tanggalPak: "desc" },
        skip,
        take,
      }),
      this.prisma.penetapanPak.count({ where: { pegawaiId } }),
    ]);
    return {
      rows: rows.map<PenetapanPakSayaRow>((p) => ({
        id: p.id,
        tanggalPak: p.tanggalPak,
        golonganKode: p.golongan?.kode ?? null,
        nilaiPakLama: p.nilaiPakLama,
        nilaiAkIntegrasi: p.nilaiAkIntegrasi,
      })),
      total,
    };
  }

  async findUsulanTerbaru(
    pegawaiId: string
  ): Promise<UsulanSayaTerbaru | null> {
    const u = await this.prisma.usulanKenaikanPangkat.findFirst({
      where: { pegawaiId },
      orderBy: { createdAt: "desc" },
    });
    if (!u) return null;
    return {
      statusUsulan: u.statusUsulan,
      statusAk: u.statusAk,
      golonganAwalId: u.golonganAwalId,
      golonganTujuanId: u.golonganTujuanId,
      statusDokumen: u.statusDokumen,
      statusUjiKompetensi: u.statusUjiKompetensi,
      periodeId: u.periodeId,
      periodeNamaSnapshot: u.periodeNamaSnapshot,
      catatanVerifikator: u.catatanVerifikator,
    };
  }
}
