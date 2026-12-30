/**
 * Modul: Infrastructure: PrismaTiketStore.ts
 * Tanggung jawab: Persistensi tiket layanan (spec §7). Setiap tulisan pada tiket
 * yang ada berjalan dalam satu transaksi dengan CAS status (lihat `tulisPadaTiketTerbuka`)
 * lebih dulu; baru setelah lolos entri, bacaan, dan audit ditulis (spec §7.4).
 * Tidak ada tulis ke Pegawai, tidak ada update/hapus entri (append-only).
 * Lampiran (ADR 0015): `isi` hanya dibaca oleh `ambilLampiran`; query lain
 * memakai `SELECT_LAMPIRAN_META`.
 */

import type {
  AuditTiket,
  BuatTiketData,
  DaftarTiketItem,
  EntriRow,
  ITiketStore,
  KelompokTiket,
  LampiranBaru,
  LampiranBerisi,
  ModeDaftarTiket,
  TiketRingkasTautan,
  TiketRow,
  TulisPadaTiketTerbuka,
  SelesaikanSuratTugasData,
  UbahSuratTugasData,
  UbahSuratTugasPetugasData,
  KunciSuratTugasData,
  BukaKunciSuratTugasData,
} from "@/core/repositories/ITiketStore";
import type { KriteriaAksesTiket } from "@/core/services/akses-tiket";
import { recordAuditLog } from "@/core/services/audit-log";
import type {
  BidangPetugas,
  SuratTugasDiubah,
  SuratTugasTermuat,
} from "@/core/services/surat-tugas";
import { STATUS_AKTIF } from "@/core/services/tiket-transisi";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

const SELECT_TIKET = {
  id: true,
  laci: true,
  jenisPermintaan: true,
  kategoriPerubahanData: true,
  asalTiketId: true,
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

const SELECT_TAUTAN = {
  id: true,
  judul: true,
  laci: true,
  jenisPermintaan: true,
  status: true,
  pemilikPegawaiId: true,
  jalur: true,
  dikecualikanPegawaiIds: true,
  satkerId: true,
} as const;

/** Metadata lampiran. Jangan menambah `isi` di sini (test `layanan-arsitektur`). */
const SELECT_LAMPIRAN_META = {
  id: true,
  namaTampil: true,
  mimeType: true,
  ukuran: true,
} as const;

/**
 * Filter akses daftar (spec §7.3). `null` berarti hasil kosong tanpa query.
 * Jebakan NULL: bila `petugasDiSatkerId` null, klausa `satkerId` dihilangkan;
 * `satkerId: { not: null }` tidak boleh ditulis.
 */
export function petakanWhereAkses(
  k: KriteriaAksesTiket,
  mode: ModeDaftarTiket,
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

type Tx = Prisma.TransactionClient;

async function catatBacaan(tx: Tx, tiketId: string, pegawaiId: string, pada: Date) {
  await tx.tiketBacaan.upsert({
    where: { tiketId_pegawaiId: { tiketId, pegawaiId } },
    create: { tiketId, pegawaiId, terakhirDibacaPada: pada },
    update: { terakhirDibacaPada: pada },
  });
}

async function simpanLampiran(
  tx: Tx,
  tiketId: string,
  entriId: string,
  lampiran: readonly LampiranBaru[],
) {
  if (lampiran.length === 0) return;
  await tx.tiketLampiran.createMany({
    data: lampiran.map((l, urutan) => ({
      tiketId,
      entriId,
      urutan,
      namaTampil: l.namaTampil,
      mimeType: l.mimeType,
      ukuran: l.ukuran,
      sha256: l.sha256,
      isi: l.isi,
    })),
  });
}

/** Kolom `@db.Date` dibaca/ditulis sebagai tengah malam UTC. */
const keTanggal = (s: string) => new Date(`${s}T00:00:00Z`);
const dariTanggal = (d: Date) => d.toISOString().slice(0, 10);

function kolomSuratTugas(d: SuratTugasDiubah) {
  return {
    kegiatan: d.kegiatan,
    lokasi: d.lokasi,
    tanggalMulai: keTanggal(d.tanggalMulai),
    tanggalSelesai: keTanggal(d.tanggalSelesai),
    untuk: d.untuk,
    rujukanPengirim: d.rujukanPengirim,
    rujukanNomor: d.rujukanNomor,
    rujukanTanggal: d.rujukanTanggal ? keTanggal(d.rujukanTanggal) : null,
  };
}

function kolomPetugas(p: BidangPetugas) {
  return {
    menimbang: p.menimbang,
    mengingat: p.mengingat,
    nomor: p.nomor,
    tanggalSurat: p.tanggalSurat ? keTanggal(p.tanggalSurat) : null,
    penandatanganPegawaiId: p.penandatanganPegawaiId,
    penandatanganSebutan: p.penandatanganSebutan,
  };
}

/** Gagal di tengah transaksi: melempar membatalkan tulisan sebelumnya, `false` bila bukan galat lain. */
class CasGagal extends Error {}

async function dalamCas(prisma: PrismaClient, fn: (tx: Tx) => Promise<void>): Promise<boolean> {
  try {
    await prisma.$transaction(fn);
    return true;
  } catch (e) {
    if (e instanceof CasGagal) return false;
    throw e;
  }
}

/** Kunci baris tiket lebih dulu: sunting, kunci, dan buka kunci saling menunggu. */
async function casDiproses(tx: Tx, tiketId: string, data: Prisma.TiketUpdateManyMutationInput) {
  const cas = await tx.tiket.updateMany({ where: { id: tiketId, status: "DIPROSES" }, data });
  if (cas.count === 0) throw new CasGagal();
}

async function catatEntriPetugas(tx: Tx, tiketId: string, pegawaiId: string, isi: string, pada: Date) {
  await tx.tiketEntri.create({
    data: { tiketId, pengirimPegawaiId: pegawaiId, jenis: "PESAN", isi, createdAt: new Date() },
  });
  await catatBacaan(tx, tiketId, pegawaiId, pada);
}

const barisPenerima = (d: SuratTugasDiubah) => d.penerima.map((p, urutan) => ({ ...p, urutan }));

/** Audit tanpa isi tiket (spec §13). */
async function catatAudit(tx: Tx, tiketId: string, audit: AuditTiket) {
  await recordAuditLog(tx, {
    entity: "tiket",
    entityId: tiketId,
    action: audit.action,
    actorId: audit.actorUserId,
    before: audit.before,
    after: audit.after,
    catatan: null,
  });
}

export class PrismaTiketStore implements ITiketStore {
  /** `catatPesanWa`: false saat new-reminder belum dikonfigurasi, supaya pesan lama tidak terkirim saat dinyalakan. */
  constructor(
    private readonly prisma: PrismaClient,
    private readonly opsi: { catatPesanWa: boolean } = { catatPesanWa: false },
  ) {}

  async cariTiket(id: string): Promise<TiketRow | null> {
    return this.prisma.tiket.findUnique({ where: { id }, select: SELECT_TIKET });
  }

  async muatUtas(tiketId: string): Promise<EntriRow[]> {
    const entri = await this.prisma.tiketEntri.findMany({
      where: { tiketId },
      orderBy: { urutan: "asc" },
      select: {
        id: true,
        jenis: true,
        isi: true,
        statusLama: true,
        statusBaru: true,
        createdAt: true,
        pengirim: { select: { id: true, namaLengkap: true } },
        lampiran: { select: SELECT_LAMPIRAN_META, orderBy: { urutan: "asc" } },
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
      lampiran: e.lampiran,
    }));
  }

  async ambilLampiran(tiketId: string, lampiranId: string): Promise<LampiranBerisi | null> {
    return this.prisma.tiketLampiran.findFirst({
      where: { id: lampiranId, tiketId },
      select: { ...SELECT_LAMPIRAN_META, isi: true },
    });
  }

  async daftarTiket(
    kriteria: KriteriaAksesTiket,
    mode: ModeDaftarTiket,
    filter: { kelompok: KelompokTiket; skip: number; take: number },
  ): Promise<{ rows: DaftarTiketItem[]; total: number }> {
    const akses = petakanWhereAkses(kriteria, mode);
    if (!akses) return { rows: [], total: 0 };
    const where: Prisma.TiketWhereInput = {
      ...akses,
      status: filter.kelompok === "TERBUKA" ? { in: [...STATUS_AKTIF] } : { notIn: [...STATUS_AKTIF] },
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
          jenisPermintaan: true,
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

  async muatTautan(
    tiketId: string,
  ): Promise<{ asal: TiketRingkasTautan | null; turunan: TiketRingkasTautan[] }> {
    const tiket = await this.prisma.tiket.findUnique({
      where: { id: tiketId },
      select: {
        asal: { select: SELECT_TAUTAN },
        turunan: { select: SELECT_TAUTAN, orderBy: { createdAt: "asc" } },
      },
    });
    return { asal: tiket?.asal ?? null, turunan: tiket?.turunan ?? [] };
  }

  async buatTiket(
    input: BuatTiketData,
  ): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const tiket = await tx.tiket.create({
        data: {
          laci: input.laci,
          jenisPermintaan: input.jenisPermintaan ?? null,
          kategoriPerubahanData: input.kategoriPerubahanData ?? null,
          asalTiketId: input.asalTiketId ?? null,
          judul: input.judul,
          pemilikPegawaiId: input.pemilikPegawaiId,
          dibuatOlehPegawaiId: input.dibuatOlehPegawaiId,
          satkerId: input.satkerId,
          jalur: input.jalur,
          dikecualikanPegawaiIds: [...input.dikecualikanPegawaiIds],
          status: "TERBUKA",
          menungguPetugasSejak: input.pada,
          aktivitasPemilikTerakhir: input.pada,
          aktivitasPetugasTerakhir: input.aktivitasPetugasTerakhir ? input.pada : null,
        },
        select: { id: true },
      });
      const entri = await tx.tiketEntri.create({
        data: {
          tiketId: tiket.id,
          pengirimPegawaiId: input.dibuatOlehPegawaiId,
          jenis: "PESAN",
          isi: input.uraian,
          createdAt: input.pada,
        },
        select: { id: true },
      });
      await simpanLampiran(tx, tiket.id, entri.id, input.lampiran);
      if (input.suratTugas) {
        await tx.suratTugas.create({
          data: {
            tiketId: tiket.id,
            ...kolomSuratTugas(input.suratTugas),
            menimbang: input.suratTugas.menimbang,
            mengingat: input.suratTugas.mengingat,
            penerima: { createMany: { data: barisPenerima(input.suratTugas) } },
          },
        });
      }
      await catatBacaan(tx, tiket.id, input.dibuatOlehPegawaiId, input.pada);
      await catatAudit(tx, tiket.id, input.audit);
      return { id: tiket.id };
    });
  }

  async muatSuratTugas(tiketId: string): Promise<SuratTugasTermuat | null> {
    const baris = await this.prisma.suratTugas.findUnique({
      where: { tiketId },
      select: {
        kegiatan: true,
        lokasi: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        untuk: true,
        rujukanPengirim: true,
        rujukanNomor: true,
        rujukanTanggal: true,
        menimbang: true,
        mengingat: true,
        nomor: true,
        tanggalSurat: true,
        penandatanganPegawaiId: true,
        penandatanganSebutan: true,
        penandatanganNama: true,
        siapTtdPada: true,
        penerima: {
          orderBy: { urutan: "asc" },
          select: { jenis: true, pegawaiId: true, nama: true, nomorInduk: true, golongan: true, jabatan: true },
        },
      },
    });
    if (!baris) return null;
    return {
      ...baris,
      tanggalMulai: dariTanggal(baris.tanggalMulai),
      tanggalSelesai: dariTanggal(baris.tanggalSelesai),
      rujukanTanggal: baris.rujukanTanggal && dariTanggal(baris.rujukanTanggal),
      tanggalSurat: baris.tanggalSurat && dariTanggal(baris.tanggalSurat),
      penandatanganSebutan: baris.penandatanganSebutan as SuratTugasTermuat["penandatanganSebutan"],
    };
  }

  async ubahSuratTugasPetugas(input: UbahSuratTugasPetugasData): Promise<boolean> {
    return dalamCas(this.prisma, async (tx) => {
      const { tiketId, pada } = input;
      await casDiproses(tx, tiketId, { judul: input.judul, updatedAt: pada });
      const cas = await tx.suratTugas.updateMany({
        where: { tiketId, siapTtdPada: null },
        data: { ...kolomSuratTugas(input.data), ...kolomPetugas(input.petugas) },
      });
      if (cas.count === 0) throw new CasGagal();
      await tx.suratTugasPenerima.deleteMany({ where: { tiketId } });
      await tx.suratTugasPenerima.createMany({
        data: barisPenerima(input.data).map((p) => ({ ...p, tiketId })),
      });
      await catatAudit(tx, tiketId, input.audit);
    });
  }

  async kunciSuratTugas(input: KunciSuratTugasData): Promise<boolean> {
    return dalamCas(this.prisma, async (tx) => {
      const { tiketId, pada } = input;
      await casDiproses(tx, tiketId, { menungguPetugasSejak: null, aktivitasPetugasTerakhir: pada });
      const cas = await tx.suratTugas.updateMany({
        where: {
          tiketId,
          siapTtdPada: null,
          nomor: input.nomorDibaca,
          tanggalSurat: input.tanggalSuratDibaca ? keTanggal(input.tanggalSuratDibaca) : null,
        },
        data: {
          siapTtdPada: pada,
          penandatanganPegawaiId: input.penandatanganPegawaiId,
          penandatanganSebutan: input.penandatanganSebutan,
          penandatanganNama: input.penandatanganNama,
        },
      });
      if (cas.count === 0) throw new CasGagal();
      // Hanya baris pegawai: data mitra tidak punya sumber lain untuk dibaca ulang.
      for (const [urutan, p] of input.penerima.entries()) {
        if (p.jenis !== "PEGAWAI") continue;
        // Baris harus masih orang yang sama; sunting yang menyela menukar baris, jadi kunci batal.
        const baris = await tx.suratTugasPenerima.updateMany({
          where: { tiketId, urutan, jenis: "PEGAWAI", pegawaiId: p.pegawaiId },
          data: { nama: p.nama, nomorInduk: p.nomorInduk, golongan: p.golongan, jabatan: p.jabatan },
        });
        if (baris.count !== 1) throw new CasGagal();
      }
      await catatEntriPetugas(tx, tiketId, input.penulisPegawaiId, input.entri, pada);
      await catatAudit(tx, tiketId, input.audit);
    });
  }

  async bukaKunciSuratTugas(input: BukaKunciSuratTugasData): Promise<boolean> {
    return dalamCas(this.prisma, async (tx) => {
      const { tiketId, pada } = input;
      await casDiproses(tx, tiketId, { menungguPetugasSejak: null, aktivitasPetugasTerakhir: pada });
      const cas = await tx.suratTugas.updateMany({
        where: { tiketId, siapTtdPada: { not: null } },
        data: { siapTtdPada: null, penandatanganNama: null },
      });
      if (cas.count === 0) throw new CasGagal();
      await catatEntriPetugas(tx, tiketId, input.penulisPegawaiId, input.entri, pada);
      await catatAudit(tx, tiketId, input.audit);
    });
  }

  async selesaikanSuratTugas(input: SelesaikanSuratTugasData): Promise<boolean> {
    return dalamCas(this.prisma, async (tx) => {
      const { tiketId, pada, penulisPegawaiId } = input;
      await casDiproses(tx, tiketId, {
        status: "DIKABULKAN",
        ditutupPada: pada,
        menungguPetugasSejak: null,
        aktivitasPetugasTerakhir: pada,
      });
      // Nilai tepat, bukan "tidak null": buka kunci lalu kunci ulang menghasilkan waktu lain.
      const cas = await tx.suratTugas.updateMany({
        where: { tiketId, siapTtdPada: input.siapTtdPadaDibaca },
        data: { siapTtdPada: input.siapTtdPadaDibaca },
      });
      if (cas.count === 0) throw new CasGagal();
      const pesan = await tx.tiketEntri.create({
        data: { tiketId, pengirimPegawaiId: penulisPegawaiId, jenis: "PESAN", isi: input.entri, createdAt: new Date() },
        select: { id: true },
      });
      await simpanLampiran(tx, tiketId, pesan.id, [input.lampiran]);
      await tx.tiketEntri.create({
        data: {
          tiketId,
          pengirimPegawaiId: penulisPegawaiId,
          jenis: "PERUBAHAN_STATUS",
          statusLama: "DIPROSES",
          statusBaru: "DIKABULKAN",
          createdAt: new Date(),
        },
      });
      await catatBacaan(tx, tiketId, penulisPegawaiId, pada);
      if (this.opsi.catatPesanWa) {
        await tx.pesanWaTiket.create({ data: { tiketId, statusTiket: "DIKABULKAN" } });
      }
      await catatAudit(tx, tiketId, input.audit);
    });
  }

  async ubahSuratTugas(input: UbahSuratTugasData): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { tiketId, pada } = input;
      // CAS tepat TERBUKA: sunting yang berpacu dengan "Proses" harus kalah.
      const cas = await tx.tiket.updateMany({
        where: { id: tiketId, status: "TERBUKA" },
        data: { judul: input.judul, aktivitasPemilikTerakhir: pada },
      });
      if (cas.count === 0) return false;
      await tx.tiket.updateMany({
        where: { id: tiketId, menungguPetugasSejak: null },
        data: { menungguPetugasSejak: pada },
      });

      await tx.suratTugas.update({ where: { tiketId }, data: kolomSuratTugas(input.data) });
      await tx.suratTugasPenerima.deleteMany({ where: { tiketId } });
      await tx.suratTugasPenerima.createMany({
        data: barisPenerima(input.data).map((p) => ({ ...p, tiketId })),
      });
      await tx.tiketEntri.create({
        data: {
          tiketId,
          pengirimPegawaiId: input.penulisPegawaiId,
          jenis: "PESAN",
          isi: input.entri,
          createdAt: new Date(),
        },
      });
      await catatBacaan(tx, tiketId, input.penulisPegawaiId, pada);
      await catatAudit(tx, tiketId, input.audit);
      return true;
    });
  }

  async tulisPadaTiketTerbuka(
    input: TulisPadaTiketTerbuka,
  ): Promise<{ entriId: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const { set, pada, entri: e } = input;
      const ubahStatus = e.jenis === "PERUBAHAN_STATUS" ? e : null;
      // CAS: baris dikunci sampai transaksi selesai, sehingga tulisan lain menunggu.
      // Perubahan status memakai status tepat yang divalidasi: batal dari bacaan TERBUKA
      // yang basi tidak boleh lolos setelah tiket DIPROSES.
      const cas = await tx.tiket.updateMany({
        where: {
          id: input.tiketId,
          status: ubahStatus?.statusLama ?? { in: [...STATUS_AKTIF] },
        },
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

      // INSERT setelah kunci baris CAS didapat: `urutan` (sequence) diambil dalam
      // urutan commit, jadi balas ∥ tutup tidak pernah terbalik di utas.
      const entri = await tx.tiketEntri.create({
        data: {
          tiketId: input.tiketId,
          pengirimPegawaiId: input.penulisPegawaiId,
          jenis: e.jenis,
          isi: e.isi,
          statusLama: ubahStatus?.statusLama ?? null,
          statusBaru: ubahStatus?.statusBaru ?? null,
          createdAt: new Date(),
        },
        select: { id: true },
      });
      await simpanLampiran(tx, input.tiketId, entri.id, input.lampiran ?? []);
      await catatBacaan(tx, input.tiketId, input.penulisPegawaiId, pada);
      if (input.beriTahuPemilik && this.opsi.catatPesanWa) {
        await tx.pesanWaTiket.create({
          data: { tiketId: input.tiketId, statusTiket: ubahStatus?.statusBaru ?? null },
        });
      }
      if (input.audit) await catatAudit(tx, input.tiketId, input.audit);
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
   * dijawab petugas setelah terakhir dibaca. `menunggu`: tiket `STATUS_AKTIF` yang dapat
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
            AND t.status::text IN (${Prisma.join(STATUS_AKTIF)})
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
