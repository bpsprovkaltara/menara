import type { DomainError } from "@/core/errors/domain-error";
import type {
  IPetaJabatanRepository,
  PetaJabatanPegawaiSnapshot,
  PetaJabatanPenugasanSnapshot,
  PetaJabatanSatkerSnapshot,
  PetaJabatanSnapshot,
} from "@/core/repositories/IPetaJabatanRepository";
import {
  nilaiKelayakanKepala,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";
import {
  StatusPegawai,
  StatusPengisian,
  type JenisJabatan,
} from "@/generated/prisma/enums";
import { ok, type Result } from "@/shared-kernel/result";
import {
  classifyWorkforceSnapshot,
  formatAbkSnapshotDate,
  referenceDateForYear,
} from "./workforce-snapshot";
import type { AlasanBelumTerpetakan } from "./workforce-snapshot";

export const PETA_JABATAN_STATUSES = [
  "TERISI",
  "KOSONG",
  "BELUM_TERPETAKAN",
  "KONFLIK",
  "TUGAS_BELAJAR",
  "STATUS_TIDAK_LENGKAP",
] as const;

export type PetaJabatanStatus = (typeof PETA_JABATAN_STATUSES)[number];

export interface PetaJabatanFilter {
  tahun?: number;
  satkerId?: string;
  search?: string;
  status?: PetaJabatanStatus;
  jenisJabatan?: JenisJabatan;
  /**
   * Lewati default "satu satker aktif" dan kembalikan seluruh satker.
   * Hanya untuk konsumen internal (mis. KesehatanDataPegawai) yang butuh
   * snapshot lintas-satker; halaman peta jabatan tidak memakainya.
   */
  allSatker?: boolean;
}

export type PetaPegawaiStatus =
  | "TERPETAKAN"
  | "BELUM_TERPETAKAN"
  | "KONFLIK"
  | "TUGAS_BELAJAR"
  | "STATUS_TIDAK_LENGKAP";

export interface PetaPegawai {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  status: PetaPegawaiStatus;
  /**
   * Hanya untuk status `BELUM_TERPETAKAN`. Membedakan "tinggal ditempatkan"
   * dari "kursinya habis" dan dari "teks jabatannya bukan nama jabatan" —
   * tiga keadaan yang menuntut tindakan berbeda.
   */
  alasanBelumTerpetakan?: AlasanBelumTerpetakan;
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  statusPengisian: StatusPengisian | null;
  formasiAsal?: {
    namaJabatan: string;
    satkerNama: string;
    satkerKode: string | null;
  };
}

export interface PetaFormasi {
  id: string;
  /** Tautan katalog — kunci join ke jabatan pegawai, dan default form edit. */
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  /** Id mentah jenjang — untuk defaults form edit; nama ada di `jenjangJabatan`. */
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  /**
   * `false` berarti belum ada baris `KebutuhanPegawai` untuk tahun terpilih —
   * beda dari `kebutuhan === 0` yang berarti barisnya ada tapi bernilai nol.
   */
  adaKebutuhanTahunIni: boolean;
  existingAktual: number;
  gapAktual: number;
  pegawai: PetaPegawai[];
}

export interface PetaSatker {
  id: string;
  nama: string;
  kode: string | null;
  /**
   * Formasi kepala satker: formasi di satker ini yang jabatannya sama dengan
   * `jabatanKepalaId` satker.
   */
  formasiKepalaId: string | null;
  /** Kepala satker tercatat — penentu scope data role KEPALA. */
  kepalaId: string | null;
  /** Nama kepala tercatat; `null` bila belum ditetapkan atau tidak terbaca. */
  namaKepala: string | null;
  /** Jabatan resmi kepala satker ini (katalog); `null` bila belum ditentukan. */
  jabatanKepalaId: string | null;
  /** Nama jabatan kepala satker ini; `null` bila belum ditentukan. */
  namaJabatanKepala: string | null;
  /** Alasan kepala tercatat tidak lagi layak (`nilaiKelayakanKepala`); kosong = layak/tanpa kepala. */
  alasanDriftKepala: AlasanKepalaTidakLayak[];
  formasi: PetaFormasi[];
  belumTerpetakan: PetaPegawai[];
  konflik: PetaPegawai[];
  tugasBelajar: PetaPegawai[];
  statusTidakLengkap: PetaPegawai[];
}

export interface PetaJabatanRingkasan {
  pegawaiAktif: number;
  terpetakan: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
}

export interface PetaJabatanResult {
  tahun: number;
  tahunTersedia: number[];
  satkerOptions: Array<{
    id: string;
    nama: string;
    kode: string | null;
    totalKebutuhan: number;
    totalAktual: number;
  }>;
  /** Options form formasi — satker dari snapshot, jenjang diteruskan dari snapshot. */
  jenjangOptions: Array<{ id: string; nama: string }>;
  /** Katalog jabatan aktif — options form tambah/edit formasi. */
  jabatanOptions: Array<{ id: string; nama: string; keterangan: string }>;
  satkerAktif: string | null;
  /**
   * `true` bila hasil tidak dikunci ke satu satker — pencarian tanpa satker
   * eksplisit menjangkau seluruh satker, jadi UI harus merender semua blok
   * `satker`, bukan hanya yang pertama.
   */
  lintasSatker: boolean;
  satker: PetaSatker[];
  ringkasan: PetaJabatanRingkasan;
}

type ClassifiedEmployee = {
  pegawai: PetaPegawai;
  formasiId: string | null;
};

const STATUS_PRIORITY: Record<StatusPengisian, number> = {
  [StatusPengisian.DEFINITIF]: 0,
  [StatusPengisian.PENUGASAN]: 1,
  [StatusPengisian.PLT]: 2,
};

function normalizeSearch(value: string | undefined): string {
  return value?.trim().toLocaleLowerCase("id-ID") ?? "";
}

function compareAssignment(
  left: PetaJabatanPenugasanSnapshot,
  right: PetaJabatanPenugasanSnapshot
): number {
  return (
    STATUS_PRIORITY[left.statusPengisian] -
      STATUS_PRIORITY[right.statusPengisian] ||
    (right.tglMulai?.getTime() ?? 0) - (left.tglMulai?.getTime() ?? 0) ||
    left.id.localeCompare(right.id)
  );
}

function employeeMatches(pegawai: PetaPegawai, search: string): boolean {
  if (!search) return true;
  return [pegawai.namaLengkap, pegawai.nip, pegawai.jabatan].some((value) =>
    value.toLocaleLowerCase("id-ID").includes(search)
  );
}

function createEmployee(
  raw: PetaJabatanPegawaiSnapshot,
  satker: PetaJabatanSatkerSnapshot,
  status: PetaPegawaiStatus,
  assignment: PetaJabatanPenugasanSnapshot | null,
  formasiAsal?: PetaPegawai["formasiAsal"],
  alasanBelumTerpetakan?: AlasanBelumTerpetakan
): PetaPegawai {
  return {
    id: raw.id,
    namaLengkap: raw.namaLengkap,
    nip: raw.nip,
    jabatan: raw.jabatan,
    status,
    satkerId: satker.id,
    satkerNama: satker.nama,
    satkerKode: satker.kode,
    statusPengisian: assignment?.statusPengisian ?? null,
    ...(formasiAsal ? { formasiAsal } : {}),
    ...(status === "BELUM_TERPETAKAN" && alasanBelumTerpetakan
      ? { alasanBelumTerpetakan }
      : {}),
  };
}

function classifyEmployees(
  snapshot: PetaJabatanSnapshot,
  tanggalAcuan: Date
): ClassifiedEmployee[] {
  const satkerById = new Map(snapshot.satker.map((satker) => [satker.id, satker]));
  const conflictByNip = new Map(
    snapshot.conflicts.map((conflict) => [conflict.nip, conflict])
  );
  const satkerByKode = new Map(
    snapshot.satker.flatMap((satker) =>
      satker.kode ? [[satker.kode, satker] as const] : []
    )
  );
  const assignments = snapshot.formasi.flatMap((formasi) =>
    formasi.penugasan.map((assignment) => ({ assignment, formasi }))
  );
  // Group assignments by pegawaiId sekali di muka → O(1) lookup per
  // pegawai di flatMap di bawah, bukan O(assignments) per pegawai.
  const assignmentsByPegawaiId = new Map<
    string,
    Array<(typeof assignments)[number]>
  >();
  for (const entry of assignments) {
    const list = assignmentsByPegawaiId.get(entry.assignment.pegawaiId) ?? [];
    list.push(entry);
    assignmentsByPegawaiId.set(entry.assignment.pegawaiId, list);
  }
  const workforce = classifyWorkforceSnapshot({
    tanggalAcuan,
    formasi: snapshot.formasi.map((formasi) => ({
      id: formasi.id,
      satkerId: formasi.satkerId,
      jabatanId: formasi.jabatanId,
    })),
    pegawai: snapshot.pegawai.map((pegawai) => ({
      id: pegawai.id,
      unitKerjaId: pegawai.unitKerjaId,
      status: StatusPegawai.AKTIF,
      statusKepegawaian: pegawai.statusKepegawaian,
      deletedAt: null,
      jabatanId: pegawai.jabatanId,
    })),
    penugasan: assignments.map(({ assignment, formasi }) => ({
      id: assignment.id,
      pegawaiId: assignment.pegawaiId,
      formasiJabatanId: formasi.id,
      tglMulai: assignment.tglMulai,
      tglSelesai: assignment.tglSelesai,
    })),
    conflictEmployeeIds: new Set(
      snapshot.pegawai
        .filter((pegawai) =>
          snapshot.conflicts.some((conflict) => conflict.nip === pegawai.nip)
        )
        .map((pegawai) => pegawai.id)
    ),
  });
  const targetDate = formatAbkSnapshotDate(tanggalAcuan);
  const isCurrent = (row: PetaJabatanPenugasanSnapshot) =>
    (row.tglMulai === null || row.tglMulai.toISOString().slice(0, 10) <= targetDate) &&
    (row.tglSelesai === null || row.tglSelesai.toISOString().slice(0, 10) >= targetDate);

  return snapshot.pegawai.flatMap<ClassifiedEmployee>((raw) => {
    const satker = satkerById.get(raw.unitKerjaId);
    if (!satker) return [];

    const employeeAssignments = (assignmentsByPegawaiId.get(raw.id) ?? [])
      .filter(({ assignment }) => isCurrent(assignment))
      .sort((left, right) =>
        compareAssignment(left.assignment, right.assignment)
      );
    const classification = workforce.byEmployeeId[raw.id];

    if (classification?.bucket === "tugasBelajar") {
      return [
        {
          pegawai: createEmployee(
            raw,
            satker,
            "TUGAS_BELAJAR",
            employeeAssignments[0]?.assignment ?? null
          ),
          formasiId: null,
        },
      ];
    }

    if (classification?.bucket === "statusTidakLengkap") {
      return [
        {
          pegawai: createEmployee(
            raw,
            satker,
            "STATUS_TIDAK_LENGKAP",
            null
          ),
          formasiId: null,
        },
      ];
    }

    if (classification?.bucket === "terpetakan") {
      const mapped = employeeAssignments.find(
        ({ formasi }) => formasi.id === classification.formasiJabatanId
      );
      return [
        {
          pegawai: createEmployee(
            raw,
            satker,
            "TERPETAKAN",
            mapped?.assignment ?? null
          ),
          formasiId: classification.formasiJabatanId,
        },
      ];
    }

    const knownConflict = conflictByNip.get(raw.nip);
    if (classification?.bucket === "konflik" && knownConflict) {
      const sourceSatker = satkerByKode.get(knownConflict.kodeBpsSumber);
      return [
        {
          pegawai: createEmployee(raw, satker, "KONFLIK", null, {
            namaJabatan: knownConflict.namaJabatanSumber,
            satkerNama: sourceSatker?.nama ?? knownConflict.kodeBpsSumber,
            satkerKode: knownConflict.kodeBpsSumber,
          }),
          formasiId: null,
        },
      ];
    }

    if (classification?.bucket === "konflik" && employeeAssignments.length > 0) {
      const conflict = employeeAssignments[0];
      const conflictSatker = satkerById.get(conflict.formasi.satkerId);
      return [
        {
          pegawai: createEmployee(
            raw,
            satker,
            "KONFLIK",
            conflict.assignment,
            {
              namaJabatan:
                conflict.formasi.namaJabatan,
              satkerNama: conflictSatker?.nama ?? conflict.formasi.satkerId,
              satkerKode: conflictSatker?.kode ?? null,
            }
          ),
          formasiId: null,
        },
      ];
    }

    return [
      {
        pegawai: createEmployee(
          raw,
          satker,
          "BELUM_TERPETAKAN",
          null,
          undefined,
          classification?.alasanBelumTerpetakan
        ),
        formasiId: null,
      },
    ];
  });
}

function buildFullMap(
  snapshot: PetaJabatanSnapshot,
  classified: ClassifiedEmployee[]
): PetaSatker[] {
  return snapshot.satker.map((satker) => {
    const employees = classified
      .map(({ pegawai }) => pegawai)
      .filter((pegawai) => pegawai.satkerId === satker.id);
    const formasi = snapshot.formasi
      .filter((row) => row.satkerId === satker.id)
      .map<PetaFormasi>((row) => {
        const mapped = classified
          .filter(({ formasiId }) => formasiId === row.id)
          .map(({ pegawai }) => pegawai)
          .sort((left, right) =>
            left.namaLengkap.localeCompare(right.namaLengkap, "id-ID")
          );
        return {
          id: row.id,
          jabatanId: row.jabatanId,
          namaJabatan: row.namaJabatan,
          jenisJabatan: row.jenisJabatan,
          jenjangJabatanId: row.jenjangJabatanId,
          jenjangJabatan: row.jenjangJabatan,
          kebutuhan: row.kebutuhan,
          adaKebutuhanTahunIni: row.adaKebutuhanTahunIni,
          existingAktual: mapped.length,
          gapAktual: mapped.length - row.kebutuhan,
          pegawai: mapped,
        };
      })
      .sort((left, right) =>
        left.namaJabatan.localeCompare(right.namaJabatan, "id-ID")
      );

    const bucket = (status: PetaPegawaiStatus) =>
      employees
        .filter((pegawai) => pegawai.status === status)
        .sort((left, right) =>
          left.namaLengkap.localeCompare(right.namaLengkap, "id-ID")
        );

    // Bila (data tidak konsisten) ada lebih dari satu formasi berjabatan sama
    // dengan `jabatanKepalaId` di satker ini, pilih id terkecil supaya
    // hasilnya deterministik.
    const formasiKepalaId =
      satker.jabatanKepalaId === null
        ? null
        : snapshot.formasi
            .filter(
              (row) =>
                row.satkerId === satker.id &&
                row.jabatanId === satker.jabatanKepalaId
            )
            .map((row) => row.id)
            .sort()[0] ?? null;
    const namaJabatanKepala =
      snapshot.formasi.find((row) => row.jabatanId === satker.jabatanKepalaId)
        ?.namaJabatan ?? null;

    return {
      id: satker.id,
      nama: satker.nama,
      kode: satker.kode,
      formasiKepalaId,
      kepalaId: satker.kepalaId,
      namaKepala: satker.kepala?.namaLengkap ?? null,
      jabatanKepalaId: satker.jabatanKepalaId,
      namaJabatanKepala,
      alasanDriftKepala: satker.kepala
        ? nilaiKelayakanKepala(satker, satker.kepala)
        : [],
      formasi,
      belumTerpetakan: bucket("BELUM_TERPETAKAN"),
      konflik: bucket("KONFLIK"),
      tugasBelajar: bucket("TUGAS_BELAJAR"),
      statusTidakLengkap: bucket("STATUS_TIDAK_LENGKAP"),
    };
  });
}

function filterMap(
  rows: PetaSatker[],
  filter: PetaJabatanFilter
): PetaSatker[] {
  const search = normalizeSearch(filter.search);
  const isExceptionFilter = [
    "BELUM_TERPETAKAN",
    "KONFLIK",
    "TUGAS_BELAJAR",
    "STATUS_TIDAK_LENGKAP",
  ].includes(filter.status ?? "");

  return rows
    .filter((satker) => !filter.satkerId || satker.id === filter.satkerId)
    .map((satker) => {
      const formasi = isExceptionFilter
        ? []
        : satker.formasi
            .filter(
              (row) =>
                !filter.jenisJabatan || row.jenisJabatan === filter.jenisJabatan
            )
            .filter((row) => {
              if (filter.status === "TERISI") return row.existingAktual > 0;
              if (filter.status === "KOSONG") return row.existingAktual === 0;
              return true;
            })
            .flatMap((row) => {
              const formasiMatches = row.namaJabatan
                .toLocaleLowerCase("id-ID")
                .includes(search);
              const pegawai = formasiMatches
                ? row.pegawai
                : row.pegawai.filter((employee) =>
                    employeeMatches(employee, search)
                  );
              if (search && !formasiMatches && pegawai.length === 0) return [];
              return [{ ...row, pegawai }];
            });

      const filteredBucket = (
        bucket: PetaPegawai[],
        status: PetaJabatanStatus
      ) =>
        filter.status && filter.status !== status
          ? []
          : bucket.filter((pegawai) => employeeMatches(pegawai, search));

      return {
        ...satker,
        formasi,
        belumTerpetakan: filteredBucket(
          satker.belumTerpetakan,
          "BELUM_TERPETAKAN"
        ),
        konflik: filteredBucket(satker.konflik, "KONFLIK"),
        tugasBelajar: filteredBucket(
          satker.tugasBelajar,
          "TUGAS_BELAJAR"
        ),
        statusTidakLengkap: filteredBucket(
          satker.statusTidakLengkap,
          "STATUS_TIDAK_LENGKAP"
        ),
      };
    })
    .filter(
      (satker) =>
        (!search && !filter.status) ||
        satker.formasi.length > 0 ||
        satker.belumTerpetakan.length > 0 ||
        satker.konflik.length > 0 ||
        satker.tugasBelajar.length > 0
        || satker.statusTidakLengkap.length > 0
    );
}

function summarize(
  classified: ClassifiedEmployee[],
  satkerId?: string
): PetaJabatanRingkasan {
  const employees = classified
    .map(({ pegawai }) => pegawai)
    .filter((pegawai) => !satkerId || pegawai.satkerId === satkerId);
  const count = (status: PetaPegawaiStatus) =>
    employees.filter((pegawai) => pegawai.status === status).length;
  return {
    pegawaiAktif: employees.length,
    terpetakan: count("TERPETAKAN"),
    belumTerpetakan: count("BELUM_TERPETAKAN"),
    konflik: count("KONFLIK"),
    tugasBelajar: count("TUGAS_BELAJAR"),
    statusTidakLengkap: count("STATUS_TIDAK_LENGKAP"),
  };
}

export class PetaJabatan {
  constructor(
    private readonly repository: IPetaJabatanRepository,
    private readonly currentYear: () => number = () => new Date().getFullYear(),
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    filter: PetaJabatanFilter = {}
  ): Promise<Result<PetaJabatanResult, DomainError>> {
    const tahunTersedia = await this.repository.findTahunTersedia();
    const defaultYear = tahunTersedia.includes(this.currentYear())
      ? this.currentYear()
      : (tahunTersedia.at(-1) ?? this.currentYear());
    const tahun = filter.tahun ?? defaultYear;
    const snapshot = await this.repository.loadSnapshot(tahun);
    const classified = classifyEmployees(
      snapshot,
      referenceDateForYear(tahun, this.clock())
    );
    const fullMap = buildFullMap(snapshot, classified);
    const fullMapById = new Map(fullMap.map((satker) => [satker.id, satker]));

    // Field disebut satu per satu, bukan `...satker`: ini payload chip filter
    // yang dikirim ke client, jadi jangan ikut membawa `kepalaId` dan penanda
    // slot yang tidak dipakai di sana.
    const satkerOptions = snapshot.satker.map((satker) => {
      const totals = fullMapById.get(satker.id);
      return {
        id: satker.id,
        kode: satker.kode,
        nama: satker.nama,
        totalKebutuhan:
          totals?.formasi.reduce((sum, formasi) => sum + formasi.kebutuhan, 0) ?? 0,
        totalAktual:
          totals?.formasi.reduce((sum, formasi) => sum + formasi.existingAktual, 0) ?? 0,
      };
    });

    const satkerAktif =
      filter.satkerId && satkerOptions.some((option) => option.id === filter.satkerId)
        ? filter.satkerId
        : (satkerOptions[0]?.id ?? null);
    // Pencarian tanpa satker eksplisit berlaku lintas satker. Daftar formasi
    // lama mencari ke seluruh satker; mengunci ke satker aktif membuat jabatan
    // milik satker lain terbaca "tidak ditemukan" padahal ada.
    const lintasSatker =
      !filter.allSatker &&
      !filter.satkerId &&
      normalizeSearch(filter.search).length > 0;
    const scopedSatkerId =
      filter.allSatker || lintasSatker
        ? filter.satkerId
        : (satkerAktif ?? undefined);

    return ok({
      tahun,
      tahunTersedia,
      satkerOptions,
      jenjangOptions: snapshot.jenjang,
      jabatanOptions: snapshot.jabatan,
      satkerAktif: lintasSatker ? null : satkerAktif,
      lintasSatker,
      satker: filterMap(fullMap, { ...filter, satkerId: scopedSatkerId }),
      ringkasan: summarize(classified, scopedSatkerId),
    });
  }
}
