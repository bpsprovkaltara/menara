/**
 * Modul: Use case SaranPromosi (Stage 4, ADR 2026-08-03).
 * Tanggung jawab: saran promosi read-only, diturunkan dari proyeksi
 * kecukupan angka kredit (`HitungSkenarioProyeksi`) + urutan jenjang
 * (`koefisienTahunan` menaik ketat per `kategori`, lihat
 * `prisma/seed-data/jenjang-jabatan.json` dan test penjaga
 * `tests/jenjang-jabatan-monoton.test.ts`).
 *
 * Sifat advisory — tidak bisa dinegosiasikan:
 * - Tidak pernah menulis apa pun (tidak membuat rencana, tidak mengubah
 *   pegawai, tidak menyentuh database selain membaca).
 * - PAK memprediksi KECUKUPAN ANGKA KREDIT, bukan promosi. Ketersediaan
 *   formasi, uji kompetensi, dan gerbang golongan tidak dimodelkan di sini.
 *   Disclaimer ini WAJIB ditampilkan di UI (lihat panel saran di
 *   `/perencanaan/rencana`), bukan hanya komentar kode.
 */

import {
  JenisSkenario,
  KategoriJenjang,
  StatusPegawai,
  type PrismaClient,
} from "@/generated/prisma/client";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import type {
  HitungSkenarioBatchInput,
  SkenarioHasilProyeksi,
} from "@/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi";
import { cariPeriodeUsulanTerdekat, toPeriodeUsulanInfo } from "@/shared/utils/pak";

export interface SaranPromosiFilter {
  /**
   * Scope KEPALA dari `resolveUnitScopeForSession()`, berdasarkan
   * `pegawai.unitKerjaId`. `[]` eksplisit → hasil kosong, JANGAN diteruskan
   * ke query sebagai tanpa batas. `undefined` = tanpa batas
   * (SUPER_ADMIN/ADMIN).
   */
  unitKerjaIds?: string[];
  /**
   * Batasi perhitungan ke pegawai tertentu — dipakai halaman rencana yang
   * hanya butuh saran untuk baris halaman aktif. `[]` = hasil kosong
   * eksplisit (sama seperti `unitKerjaIds`), JANGAN dibaca sebagai tanpa
   * batas. `undefined` = seluruh pegawai dalam scope.
   */
  pegawaiIds?: string[];
}

export interface SaranPromosiItem {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jenjangSekarangId: string;
  jenjangSekarangNama: string;
  jenjangTujuanId: string;
  jenjangTujuanNama: string;
  tahunPerkiraan: number;
  bulanPerkiraan: number;
  /** null = belum ada formasi jenjang tujuan di satker pegawai. */
  formasiTujuanId: string | null;
  /**
   * Periode usulan KP terdekat setelah bulan perkiraan naik (strictly-after),
   * hasil reuse `cariPeriodeUsulanTerdekat`. `null` = tidak ada periode aktif
   * setelah bulan perkiraan.
   */
  periodeUsulanKp: { id: string; nama: string; tanggalEfektif: Date } | null;
  keterangan: string[];
}

/** Subset `HitungSkenarioProyeksi` yang dipakai — memudahkan injeksi fake di test. */
export interface HitungSkenarioPort {
  executeBatch(
    input: HitungSkenarioBatchInput
  ): Promise<Result<Map<string, SkenarioHasilProyeksi>, DomainError>>;
}

export interface JenjangRow {
  id: string;
  nama: string;
  kategori: KategoriJenjang;
  koefisienTahunan: number;
}

/**
 * Jenjang berikutnya dalam kategori yang sama = koefisienTahunan terkecil
 * yang masih lebih besar dari koefisien jenjang sekarang. Mengembalikan
 * `null` bila pegawai sudah di puncak kategori (tidak ada saran).
 */
export function resolveJenjangBerikutnya(
  current: JenjangRow,
  semuaJenjang: JenjangRow[]
): JenjangRow | null {
  const kandidat = semuaJenjang
    .filter(
      (j) =>
        j.kategori === current.kategori &&
        j.koefisienTahunan > current.koefisienTahunan
    )
    .sort((a, b) => a.koefisienTahunan - b.koefisienTahunan);
  return kandidat[0] ?? null;
}

export class SaranPromosi {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly hitungSkenario: HitungSkenarioPort,
    private readonly currentYear: () => number = () =>
      new Date().getFullYear(),
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    filter: SaranPromosiFilter = {}
  ): Promise<Result<SaranPromosiItem[], DomainError>> {
    // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan diteruskan
    // ke query sebagai "tanpa batas".
    if (filter.unitKerjaIds && filter.unitKerjaIds.length === 0) {
      return ok([]);
    }
    // `pegawaiIds: []` — sama, hasil kosong eksplisit (baris halaman aktif
    // kosong), JANGAN dibaca sebagai tanpa batas.
    if (filter.pegawaiIds && filter.pegawaiIds.length === 0) {
      return ok([]);
    }

    const pegawaiRows = await this.prisma.pegawai.findMany({
      where: {
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        jenjangJabatanId: { not: null },
        ...(filter.unitKerjaIds
          ? { unitKerjaId: { in: filter.unitKerjaIds } }
          : {}),
        ...(filter.pegawaiIds ? { id: { in: filter.pegawaiIds } } : {}),
      },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        unitKerjaId: true,
        jenjangJabatanId: true,
      },
      orderBy: { namaLengkap: "asc" },
    });
    if (pegawaiRows.length === 0) return ok([]);

    const jenjangRows: JenjangRow[] = await this.prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true, kategori: true, koefisienTahunan: true },
    });
    const jenjangById = new Map(jenjangRows.map((j) => [j.id, j]));

    const predikatBaik = await this.prisma.predikatSkp.findUnique({
      where: { nama: "Baik" },
      select: { id: true },
    });

    const tahunMulai = this.currentYear();
    const bulanMulai = this.clock().getMonth() + 1;

    // Resolusi jenjang sekarang/tujuan di memori dulu — hanya pegawai dengan
    // jenjang valid dan jenjang tujuan yang ada yang perlu dihitung skenario.
    type KandidatJenjang = {
      pegawai: (typeof pegawaiRows)[number];
      jenjangSekarang: JenjangRow;
      jenjangTujuan: JenjangRow;
    };
    const kandidatJenjang: KandidatJenjang[] = [];
    for (const pegawai of pegawaiRows) {
      const jenjangSekarang = pegawai.jenjangJabatanId
        ? jenjangById.get(pegawai.jenjangJabatanId)
        : undefined;
      if (!jenjangSekarang) continue;

      const jenjangTujuan = resolveJenjangBerikutnya(jenjangSekarang, jenjangRows);
      if (!jenjangTujuan) continue;

      kandidatJenjang.push({ pegawai, jenjangSekarang, jenjangTujuan });
    }
    if (kandidatJenjang.length === 0) return ok([]);

    // Satu panggilan batch untuk seluruh kandidat, bukan N+1 sekuensial.
    const hasilBatch = await this.hitungSkenario.executeBatch({
      pegawaiIds: kandidatJenjang.map((k) => k.pegawai.id),
      jenis: JenisSkenario.FIXED_PREDIKAT,
      tahunMulai,
      bulanMulai,
      predikatAsumsiId: predikatBaik?.id ?? null,
    });
    if (!hasilBatch.ok) return hasilBatch;
    const hasilByPegawaiId = hasilBatch.value;

    const kandidat: Array<{
      pegawai: (typeof pegawaiRows)[number];
      jenjangSekarang: JenjangRow;
      jenjangTujuan: JenjangRow;
      naik: { tahun: number; bulan: number };
    }> = [];
    for (const k of kandidatJenjang) {
      const hasil = hasilByPegawaiId.get(k.pegawai.id);
      if (!hasil) continue; // pegawai absen dari map batch (mis. tidak ditemukan)
      if (!hasil.naik) continue;
      kandidat.push({ ...k, naik: hasil.naik });
    }
    if (kandidat.length === 0) return ok([]);

    // Buang pegawai yang sudah punya rencana (jenis apa pun) di PERIODE
    // (semester) naik-nya — bukan se-tahun penuh, supaya kandidat yang
    // rencananya ada di semester lain tahun yang sama tetap muncul.
    // Fallback ke kunci "legacy:{tahun}" untuk baris tanpa periodeId (baris
    // lama sebelum konsep periode ada) DAN untuk periode yang belum pernah
    // dibuat (target di masa depan jauh) — tetap dicocokkan per-tahun supaya
    // tidak regresi ke "selalu muncul".
    const semesterDari = (bulan: number) => (bulan <= 6 ? 1 : 2);
    const tupleTarget = [
      ...new Set(kandidat.map((k) => `${k.naik.tahun}:${semesterDari(k.naik.bulan)}`)),
    ].map((key) => {
      const [tahun, semester] = key.split(":").map(Number);
      return { tahun, semester };
    });
    const periodeRows = tupleTarget.length
      ? await this.prisma.periodePerencanaan.findMany({
          where: { OR: tupleTarget },
          select: { id: true, tahun: true, semester: true },
        })
      : [];
    const periodeIdByTupleKey = new Map(
      periodeRows.map((p) => [`${p.tahun}:${p.semester}`, p.id])
    );
    const kunciTarget = (k: (typeof kandidat)[number]) => {
      const tupleKey = `${k.naik.tahun}:${semesterDari(k.naik.bulan)}`;
      return periodeIdByTupleKey.get(tupleKey) ?? `legacy:${k.naik.tahun}`;
    };

    const rencanaRows = await this.prisma.rencanaPenugasan.findMany({
      where: {
        deletedAt: null,
        pegawaiId: { in: kandidat.map((k) => k.pegawai.id) },
      },
      select: { pegawaiId: true, tahun: true, periodeId: true },
    });
    const kunciRencanaByPegawai = new Map<string, Set<string>>();
    for (const r of rencanaRows) {
      if (!r.pegawaiId) continue;
      const kunci = r.periodeId ?? `legacy:${r.tahun}`;
      const set = kunciRencanaByPegawai.get(r.pegawaiId) ?? new Set<string>();
      set.add(kunci);
      kunciRencanaByPegawai.set(r.pegawaiId, set);
    }
    const sisa = kandidat.filter(
      (k) => !kunciRencanaByPegawai.get(k.pegawai.id)?.has(kunciTarget(k))
    );
    if (sisa.length === 0) return ok([]);

    // Formasi tujuan per (satker, jenjang tujuan) — satu query batch, bukan N+1.
    const formasiRows = await this.prisma.formasiJabatan.findMany({
      where: {
        deletedAt: null,
        jabatan: {
          jenjangJabatanId: {
            in: [...new Set(sisa.map((k) => k.jenjangTujuan.id))],
          },
        },
        satkerId: { in: [...new Set(sisa.map((k) => k.pegawai.unitKerjaId))] },
      },
      select: {
        id: true,
        satkerId: true,
        jabatan: { select: { nama: true, jenjangJabatanId: true } },
      },
      orderBy: { jabatan: { nama: "asc" } },
    });
    const formasiByKey = new Map<string, string>();
    for (const f of formasiRows) {
      const key = `${f.satkerId}:${f.jabatan.jenjangJabatanId}`;
      if (!formasiByKey.has(key)) formasiByKey.set(key, f.id);
    }

    // Periode usulan KP terdekat (Bagian 2, ADR 2026-08-23) — reuse
    // `cariPeriodeUsulanTerdekat`, jangan tulis pencocokan baru. Query
    // read-only, konsisten dengan invariant advisory di header file ini.
    const periodeKpRows = await this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
    const periodesKp = toPeriodeUsulanInfo(periodeKpRows);

    const items: SaranPromosiItem[] = sisa.map((k) => {
      const formasiTujuanId =
        formasiByKey.get(`${k.pegawai.unitKerjaId}:${k.jenjangTujuan.id}`) ?? null;
      const keterangan: string[] = [];
      if (!formasiTujuanId) {
        keterangan.push(
          `Belum ada formasi ${k.jenjangTujuan.nama} di satuan kerja ini.`
        );
      }
      const periodeTerdekat = cariPeriodeUsulanTerdekat(
        { tahun: k.naik.tahun, bulan: k.naik.bulan },
        periodesKp
      );
      return {
        pegawaiId: k.pegawai.id,
        namaLengkap: k.pegawai.namaLengkap,
        nip: k.pegawai.nip,
        jenjangSekarangId: k.jenjangSekarang.id,
        jenjangSekarangNama: k.jenjangSekarang.nama,
        jenjangTujuanId: k.jenjangTujuan.id,
        jenjangTujuanNama: k.jenjangTujuan.nama,
        tahunPerkiraan: k.naik.tahun,
        bulanPerkiraan: k.naik.bulan,
        formasiTujuanId,
        periodeUsulanKp: periodeTerdekat
          ? {
              id: periodeTerdekat.id,
              nama: periodeTerdekat.nama,
              tanggalEfektif: periodeTerdekat.tanggalEfektif,
            }
          : null,
        keterangan,
      };
    });

    items.sort(
      (a, b) =>
        a.tahunPerkiraan - b.tahunPerkiraan ||
        a.namaLengkap.localeCompare(b.namaLengkap, "id-ID")
    );

    return ok(items);
  }
}
