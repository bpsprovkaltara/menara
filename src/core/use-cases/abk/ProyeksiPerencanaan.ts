/**
 * Use case: proyeksi kebutuhan vs ketersediaan pegawai multi-tahun, dengan
 * rencana penugasan (promosi/mutasi/pegawai baru/keluar) dan BUP di-overlay
 * di atas snapshot ABK aktual. Lihat ADR 2026-08-03, bagian 3c.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type {
  IPetaJabatanRepository,
  PetaJabatanFormasiSnapshot,
  PetaJabatanPegawaiSnapshot,
  PetaJabatanSatkerSnapshot,
} from "@/core/repositories/IPetaJabatanRepository";
import type { IRencanaPenugasanRepository } from "@/core/repositories/IRencanaPenugasanRepository";
import type { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { JenisRencana, StatusPegawai } from "@/generated/prisma/enums";
import { ok, type Result } from "@/shared-kernel/result";
import { hitungTanggalPensiun } from "@/shared/utils/masa-kerja";
import {
  classifyWorkforceSnapshot,
  referenceDateForYear,
} from "./workforce-snapshot";
import {
  applyRencanaOverlayByPeriode,
  type RencanaOverlayEmployee,
  type RencanaOverlayIgnored,
  type RencanaOverlayPeriodeRencanaInput,
} from "./rencana-overlay";

export interface ProyeksiOrangSel {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  asal: "aktual" | "rencana";
  rencanaId?: string;
  /**
   * `PeriodePerencanaan` yang membuat rencana ini — untuk tautan balik ke
   * `/perencanaan/rencana/{periodeId}`. `null` untuk baris `asal: "aktual"`
   * dan untuk rencana legacy pra-periode.
   */
  periodeId: string | null;
}

export interface ProyeksiAnonimSel {
  jumlah: number;
  rencanaId: string;
}

export interface ProyeksiSelTahun {
  kebutuhan: number;
  proyeksiTerisi: number;
  detail: { orang: ProyeksiOrangSel[]; anonim: ProyeksiAnonimSel[] };
}

export interface ProyeksiFormasiRow {
  id: string;
  namaJabatan: string;
  jenjangJabatan: string | null;
  /** null = tidak ada baris `KebutuhanPegawai` untuk tahun itu → tampilkan "—". */
  perTahun: Record<number, ProyeksiSelTahun | null>;
}

export interface ProyeksiFooterTahun {
  belumTerpetakan: number;
  konflik: number;
}

export interface ProyeksiSatkerOption {
  id: string;
  nama: string;
  kode: string | null;
  totalKebutuhan: number;
  totalAktual: number;
}

export interface ProyeksiSatker {
  id: string;
  nama: string;
  kode: string | null;
  formasi: ProyeksiFormasiRow[];
  footerPerTahun: Record<number, ProyeksiFooterTahun>;
}

export interface ProyeksiRencanaDiabaikan {
  rencanaId: string;
  alasan: RencanaOverlayIgnored["alasan"];
  /** Label dari baris rencana terkait — dibangun dari data yang sudah dimuat. */
  jenis: JenisRencana;
  tahun: number;
  pegawaiNama: string | null;
  jabatanNama: string | null;
}

export interface ProyeksiPerencanaanResult {
  tahunBerjalan: number;
  tahunKolom: number[];
  satkerOptions: ProyeksiSatkerOption[];
  satkerAktif: string | null;
  satker: ProyeksiSatker[];
  rencanaDiabaikan: ProyeksiRencanaDiabaikan[];
}

export interface ProyeksiPerencanaanFilter {
  satkerId?: string;
  /**
   * Scope KEPALA (subtree unit, aturan satu ujung). `[]` eksplisit berarti
   * tidak ada satker yang boleh dilihat — JANGAN diteruskan ke repository
   * tanpa batas. `undefined` = tanpa batas (SUPER_ADMIN/ADMIN).
   */
  satkerIds?: string[];
}

const EMPTY_RESULT = (tahunBerjalan: number): ProyeksiPerencanaanResult => ({
  tahunBerjalan,
  tahunKolom: [],
  satkerOptions: [],
  satkerAktif: null,
  satker: [],
  rencanaDiabaikan: [],
});

/** Pensiun (BUP) sebelum tanggal acuan → dibuang dari himpunan tahun itu. */
function pensiunSebelum(
  pegawai: Pick<
    PetaJabatanPegawaiSnapshot,
    "tanggalLahir" | "jenisJabatan" | "jenjangJabatan"
  >,
  tanggalAcuan: Date
): boolean {
  if (!pegawai.tanggalLahir) return false;
  const tglPensiun = hitungTanggalPensiun(
    pegawai.tanggalLahir,
    pegawai.jenisJabatan,
    pegawai.jenjangJabatan
  );
  return tglPensiun.getTime() < tanggalAcuan.getTime();
}

export class ProyeksiPerencanaan {
  constructor(
    private readonly petaRepo: IPetaJabatanRepository,
    private readonly rencanaRepo: IRencanaPenugasanRepository,
    private readonly periodeRepo: IPeriodePerencanaanRepository,
    private readonly currentYear: () => number = () => new Date().getFullYear(),
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    filter: ProyeksiPerencanaanFilter = {}
  ): Promise<Result<ProyeksiPerencanaanResult, DomainError>> {
    const tahunBerjalan = this.currentYear();

    // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan diteruskan
    // ke repository sebagai "tanpa batas".
    if (filter.satkerIds && filter.satkerIds.length === 0) {
      return ok(EMPTY_RESULT(tahunBerjalan));
    }

    const tahunTersediaSemua = await this.petaRepo.findTahunTersedia();
    const tahunKolom = tahunTersediaSemua
      .filter((tahun) => tahun >= tahunBerjalan)
      .sort((a, b) => a - b);
    if (tahunKolom.length === 0) {
      return ok(EMPTY_RESULT(tahunBerjalan));
    }

    // ponytail: satu halaman untuk semua rencana relevan — skala BPS Kaltara
    // kecil (puluhan formasi). Naikkan ke pagination internal kalau volume
    // rencana membesar jauh melampaui itu.
    const { data: rencanaRows } = await this.rencanaRepo.findAll({
      satkerIds: filter.satkerIds,
      limit: 10_000,
    });
    // Rencana yang sudah terealisasi (realisasiPada != null) sudah tercermin
    // di snapshot aktual (PenugasanJabatan nyata) — kalau tetap di-overlay,
    // pergerakannya terhitung dua kali di atas kenyataan. Disaring di sini
    // (bukan di query repository) karena `findAll` juga dipakai listing UI
    // `/perencanaan/rencana`, yang justru harus menampilkan baris
    // terealisasi (ditandai, tombol nonaktif).
    const rencanaAktif = rencanaRows.filter((r) => r.realisasiPada === null);
    // Reuse baris rencana yang sudah dimuat (bukan query kedua) untuk
    // menautkan tiap sel proyeksi ber-asal "rencana" balik ke periode yang
    // membuatnya.
    const periodeIdByRencanaId = new Map(rencanaAktif.map((r) => [r.id, r.periodeId]));

    // Urutan periode-aware untuk tie-break di dalam tahun yang sama (bukan
    // untuk membatasi cakupan — Proyeksi tetap menampilkan seluruh rencana
    // draft, cakupan tetap disaring per-tahun di bawah). Baris lama tanpa
    // periodeId (sebelum konsep periode ada) fallback ke "semester 1" tahun
    // itu (urutan genap) — perkiraan wajar tanpa info lebih baik.
    const semuaPeriode = await this.periodeRepo.list();
    const urutanByPeriodeId = new Map(semuaPeriode.map((p) => [p.id, p.urutan]));

    const rencanaInput: RencanaOverlayPeriodeRencanaInput[] = rencanaAktif.map((r) => ({
      id: r.id,
      tahun: r.tahun,
      pegawaiId: r.pegawaiId,
      formasiJabatanId: r.formasiJabatanId,
      tanggalEfektif: r.tanggalEfektif,
      jumlah: r.jumlah,
      createdAt: r.createdAt,
      periodeUrutan: r.periodeId
        ? (urutanByPeriodeId.get(r.periodeId) ?? r.tahun * 2)
        : r.tahun * 2,
    }));

    const ignoredById = new Map<string, RencanaOverlayIgnored>();
    const overlayByYear = new Map<
      number,
      { employees: RencanaOverlayEmployee[]; kebutuhanByFormasi: Map<string, { kebutuhan: number; ada: boolean }> }
    >();
    let referenceSatker: PetaJabatanSatkerSnapshot[] = [];
    let referenceFormasi: PetaJabatanFormasiSnapshot[] = [];
    const pegawaiById = new Map<string, PetaJabatanPegawaiSnapshot>();

    // Fetch baseline (year-invariant) sekali, kebutuhan per tahun paralel —
    // bukan loadSnapshot(tahun) penuh per tahun yang refetch data sama.
    const baseline = await this.petaRepo.loadBaseline();
    const kebutuhanByTahun = await Promise.all(
      tahunKolom.map((tahun) => this.petaRepo.loadKebutuhanForYear(tahun))
    );

    for (const [index, tahun] of tahunKolom.entries()) {
      const kebutuhanMap = kebutuhanByTahun[index].byFormasiId;
      const formasi: PetaJabatanFormasiSnapshot[] = baseline.formasi.map((f) => ({
        ...f,
        kebutuhan: kebutuhanMap.get(f.id)?.kebutuhan ?? 0,
        adaKebutuhanTahunIni: kebutuhanMap.has(f.id),
      }));
      if (tahun === tahunKolom[0]) {
        referenceSatker = baseline.satker;
        referenceFormasi = formasi;
      }
      for (const pegawai of baseline.pegawai) {
        if (!pegawaiById.has(pegawai.id)) pegawaiById.set(pegawai.id, pegawai);
      }

      const tanggalAcuan = referenceDateForYear(tahun, this.clock());
      const classification = classifyWorkforceSnapshot({
        tanggalAcuan,
        formasi: formasi.map((f) => ({ id: f.id, satkerId: f.satkerId })),
        pegawai: baseline.pegawai
          .filter((p) => !pensiunSebelum(p, tanggalAcuan))
          .map((p) => ({
            id: p.id,
            unitKerjaId: p.unitKerjaId,
            status: StatusPegawai.AKTIF,
            statusKepegawaian: p.statusKepegawaian,
            deletedAt: null,
          })),
        penugasan: formasi.flatMap((f) =>
          f.penugasan.map((pen) => ({
            id: pen.id,
            pegawaiId: pen.pegawaiId,
            formasiJabatanId: f.id,
            tglMulai: pen.tglMulai,
            tglSelesai: pen.tglSelesai,
          }))
        ),
        conflictEmployeeIds: new Set(
          baseline.pegawai
            .filter((p) => baseline.conflicts.some((c) => c.nip === p.nip))
            .map((p) => p.id)
        ),
      });

      // Rencana tahun lewat (< tahunBerjalan) atau melewati tahun target
      // bukan anomali — cukup belum relevan untuk kolom tahun ini, tidak
      // dilaporkan sebagai diabaikan.
      const relevanTahunIni = rencanaInput.filter(
        (r) => r.tahun >= tahunBerjalan && r.tahun <= tahun
      );
      const overlay = applyRencanaOverlayByPeriode(
        {
          employees: Object.values(classification.byEmployeeId),
          formasi: formasi.map((f) => ({ id: f.id, satkerId: f.satkerId })),
        },
        relevanTahunIni
      );
      for (const ig of overlay.ignored) ignoredById.set(ig.rencanaId, ig);

      overlayByYear.set(tahun, {
        employees: overlay.employees,
        kebutuhanByFormasi: new Map(
          formasi.map((f) => [
            f.id,
            { kebutuhan: f.kebutuhan, ada: f.adaKebutuhanTahunIni },
          ])
        ),
      });
    }

    const satkerPool = filter.satkerIds
      ? referenceSatker.filter((s) => filter.satkerIds!.includes(s.id))
      : referenceSatker;

    const totalsByYear0 = overlayByYear.get(tahunKolom[0])!;
    const satkerOptions: ProyeksiSatkerOption[] = satkerPool.map((s) => {
      const formasiIds = new Set(
        referenceFormasi.filter((f) => f.satkerId === s.id).map((f) => f.id)
      );
      const totalKebutuhan = [...formasiIds].reduce(
        (sum, id) => sum + (totalsByYear0.kebutuhanByFormasi.get(id)?.kebutuhan ?? 0),
        0
      );
      const totalAktual = totalsByYear0.employees
        .filter((e) => e.formasiJabatanId && formasiIds.has(e.formasiJabatanId) && e.bucket === "terpetakan")
        .reduce((sum, e) => sum + e.jumlah, 0);
      return { id: s.id, nama: s.nama, kode: s.kode, totalKebutuhan, totalAktual };
    });

    const satkerAktifId =
      filter.satkerId && satkerOptions.some((o) => o.id === filter.satkerId)
        ? filter.satkerId
        : (satkerOptions[0]?.id ?? null);

    let satker: ProyeksiSatker[] = [];
    if (satkerAktifId) {
      const formasiRows = referenceFormasi
        .filter((f) => f.satkerId === satkerAktifId)
        .sort((a, b) => a.namaJabatan.localeCompare(b.namaJabatan, "id-ID"))
        .map<ProyeksiFormasiRow>((f) => {
          const perTahun: Record<number, ProyeksiSelTahun | null> = {};
          for (const tahun of tahunKolom) {
            const yearData = overlayByYear.get(tahun)!;
            const keb = yearData.kebutuhanByFormasi.get(f.id);
            if (!keb || !keb.ada) {
              perTahun[tahun] = null;
              continue;
            }
            const disini = yearData.employees.filter(
              (e) => e.formasiJabatanId === f.id && e.bucket === "terpetakan"
            );
            const proyeksiTerisi = disini.reduce((sum, e) => sum + e.jumlah, 0);
            const orang: ProyeksiOrangSel[] = disini
              .filter((e): e is RencanaOverlayEmployee & { pegawaiId: string } => e.pegawaiId !== null)
              .map((e) => {
                const p = pegawaiById.get(e.pegawaiId);
                return {
                  pegawaiId: e.pegawaiId,
                  namaLengkap: p?.namaLengkap ?? e.pegawaiId,
                  nip: p?.nip ?? "",
                  asal: e.asal.tipe,
                  periodeId:
                    e.asal.tipe === "rencana"
                      ? (periodeIdByRencanaId.get(e.asal.rencanaId) ?? null)
                      : null,
                  ...(e.asal.tipe === "rencana" ? { rencanaId: e.asal.rencanaId } : {}),
                };
              });
            const anonim: ProyeksiAnonimSel[] = disini
              .filter((e) => e.pegawaiId === null && e.asal.tipe === "rencana")
              .map((e) => ({
                jumlah: e.jumlah,
                rencanaId: (e.asal as { tipe: "rencana"; rencanaId: string }).rencanaId,
              }));
            perTahun[tahun] = { kebutuhan: keb.kebutuhan, proyeksiTerisi, detail: { orang, anonim } };
          }
          return { id: f.id, namaJabatan: f.namaJabatan, jenjangJabatan: f.jenjangJabatan, perTahun };
        });

      const footerPerTahun: Record<number, ProyeksiFooterTahun> = {};
      for (const tahun of tahunKolom) {
        const yearData = overlayByYear.get(tahun)!;
        const inSatker = yearData.employees.filter((e) => e.satkerId === satkerAktifId);
        footerPerTahun[tahun] = {
          belumTerpetakan: inSatker.filter((e) => e.bucket === "belumTerpetakan").length,
          konflik: inSatker.filter((e) => e.bucket === "konflik").length,
        };
      }

      const satkerRef = satkerPool.find((s) => s.id === satkerAktifId)!;
      satker = [
        {
          id: satkerRef.id,
          nama: satkerRef.nama,
          kode: satkerRef.kode,
          formasi: formasiRows,
          footerPerTahun,
        },
      ];
    }

    return ok({
      tahunBerjalan,
      tahunKolom,
      satkerOptions,
      satkerAktif: satkerAktifId,
      satker,
      rencanaDiabaikan: [...ignoredById.values()].map((i) => {
        // Label dari data yang sudah dimuat: baris rencana (jenis/tahun),
        // baseline pegawai + formasi (nama). Referensi yang sudah terhapus
        // dari baseline menghasilkan null — halaman merender tanpa nama.
        const r = rencanaAktif.find((x) => x.id === i.rencanaId);
        return {
          rencanaId: i.rencanaId,
          alasan: i.alasan,
          jenis: r?.jenis as JenisRencana,
          tahun: r?.tahun as number,
          pegawaiNama: r?.pegawaiId
            ? (pegawaiById.get(r.pegawaiId)?.namaLengkap ?? null)
            : null,
          jabatanNama: r?.formasiJabatanId
            ? (baseline.formasi.find((f) => f.id === r.formasiJabatanId)
                ?.namaJabatan ?? null)
            : null,
        };
      }),
    });
  }
}
