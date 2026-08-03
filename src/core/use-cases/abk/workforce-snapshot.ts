import {
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";

export type AbkWorkforceBucket =
  | "terpetakan"
  | "belumTerpetakan"
  | "konflik"
  | "tugasBelajar"
  | "statusTidakLengkap";

export interface AbkWorkforceEmployeeInput {
  id: string;
  unitKerjaId: string;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  deletedAt: Date | null;
}

export interface AbkWorkforceAssignmentInput {
  id: string;
  pegawaiId: string;
  formasiJabatanId: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface AbkWorkforceClassification {
  pegawaiId: string;
  satkerId: string;
  bucket: AbkWorkforceBucket;
  formasiJabatanId: string | null;
}

export interface AbkWorkforceTotals {
  pegawaiAktif: number;
  pegawaiTersedia: number;
  terpetakan: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
}

export interface AbkWorkforceSnapshot {
  byEmployeeId: Record<string, AbkWorkforceClassification>;
  totals: AbkWorkforceTotals;
}

export function effectiveOnDate(
  row: { tglMulai: Date | null; tglSelesai: Date | null },
  tanggalAcuan: Date
): boolean {
  const target = formatAbkSnapshotDate(tanggalAcuan);
  const start = row.tglMulai?.toISOString().slice(0, 10) ?? null;
  const end = row.tglSelesai?.toISOString().slice(0, 10) ?? null;
  return (
    (start === null || start <= target) &&
    (end === null || end >= target)
  );
}

export function formatAbkSnapshotDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function classifyWorkforceSnapshot(input: {
  tanggalAcuan: Date;
  formasi: Array<{ id: string; satkerId: string }>;
  pegawai: AbkWorkforceEmployeeInput[];
  penugasan: AbkWorkforceAssignmentInput[];
  conflictEmployeeIds?: ReadonlySet<string>;
}): AbkWorkforceSnapshot {
  const formasiById = new Map(input.formasi.map((row) => [row.id, row]));
  const assignmentByEmployee = Map.groupBy(
    input.penugasan.filter((row) => effectiveOnDate(row, input.tanggalAcuan)),
    (row) => row.pegawaiId
  );
  const byEmployeeId: Record<string, AbkWorkforceClassification> = {};

  for (const employee of input.pegawai) {
    if (employee.status !== StatusPegawai.AKTIF || employee.deletedAt !== null) {
      continue;
    }

    const current = assignmentByEmployee.get(employee.id) ?? [];
    let bucket: AbkWorkforceBucket;
    let formasiJabatanId: string | null = null;

    if (employee.statusKepegawaian === StatusKepegawaian.PNS_TB) {
      bucket = "tugasBelajar";
    } else if (
      employee.statusKepegawaian === null ||
      ![
        StatusKepegawaian.PNS,
        StatusKepegawaian.CPNS,
        StatusKepegawaian.PPPK,
      ].includes(employee.statusKepegawaian)
    ) {
      bucket = "statusTidakLengkap";
    } else if (
      current.length === 0 &&
      input.conflictEmployeeIds?.has(employee.id)
    ) {
      bucket = "konflik";
    } else if (current.length === 0) {
      bucket = "belumTerpetakan";
    } else if (current.length !== 1) {
      bucket = "konflik";
    } else {
      const formasi = formasiById.get(current[0].formasiJabatanId);
      if (!formasi || formasi.satkerId !== employee.unitKerjaId) {
        bucket = "konflik";
      } else {
        bucket = "terpetakan";
        formasiJabatanId = formasi.id;
      }
    }

    byEmployeeId[employee.id] = {
      pegawaiId: employee.id,
      satkerId: employee.unitKerjaId,
      bucket,
      formasiJabatanId,
    };
  }

  const values = Object.values(byEmployeeId);
  const count = (bucket: AbkWorkforceBucket) =>
    values.filter((row) => row.bucket === bucket).length;
  const terpetakan = count("terpetakan");
  const belumTerpetakan = count("belumTerpetakan");
  const konflik = count("konflik");

  return {
    byEmployeeId,
    totals: {
      pegawaiAktif: values.length,
      pegawaiTersedia: terpetakan + belumTerpetakan + konflik,
      terpetakan,
      belumTerpetakan,
      konflik,
      tugasBelajar: count("tugasBelajar"),
      statusTidakLengkap: count("statusTidakLengkap"),
    },
  };
}

export function selectAbkYear(
  tahunTersedia: number[],
  requestedYear: number | undefined,
  currentYear: number
): number | null {
  if (requestedYear !== undefined && tahunTersedia.includes(requestedYear)) {
    return requestedYear;
  }
  if (tahunTersedia.includes(currentYear)) return currentYear;
  return tahunTersedia.length > 0 ? Math.max(...tahunTersedia) : null;
}

/**
 * "Existing tahun X" adalah snapshot titik-waktu 31 Des tahun X. Untuk tahun
 * berjalan (== currentYear versi Asia/Makassar), pakai `now` apa adanya.
 */
export function referenceDateForYear(tahun: number, now: Date): Date {
  const currentYear = Number(formatAbkSnapshotDate(now).slice(0, 4));
  return tahun === currentYear ? now : new Date(Date.UTC(tahun, 11, 31));
}

export interface AbkRecapSnapshotRow {
  satkerId: string;
  satkerNama: string;
  tahun: number;
  kebutuhan: number;
  pegawaiAktif: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
  selisihRiil: number;
  selisihFormasi: number;
}

export function buildAbkRecapSnapshot(input: {
  tahunDipilih: number;
  tanggalAcuan: Date;
  classifications: AbkWorkforceSnapshot;
  kebutuhan: Array<{
    satkerId: string;
    satkerNama: string;
    tahun: number;
    kebutuhan: number;
  }>;
}) {
  const selected = input.kebutuhan.filter(
    (row) => row.tahun === input.tahunDipilih
  );
  const needs = new Map<string, { satkerNama: string; kebutuhan: number }>();
  for (const row of selected) {
    const current = needs.get(row.satkerId);
    needs.set(row.satkerId, {
      satkerNama: row.satkerNama,
      kebutuhan: (current?.kebutuhan ?? 0) + row.kebutuhan,
    });
  }

  const classified = Object.values(input.classifications.byEmployeeId);
  const baris: AbkRecapSnapshotRow[] = [...needs.entries()].map(
    ([satkerId, need]) => {
      const employees = classified.filter((row) => row.satkerId === satkerId);
      const count = (bucket: AbkWorkforceBucket) =>
        employees.filter((row) => row.bucket === bucket).length;
      const terpetakanFormasi = count("terpetakan");
      const belumTerpetakan = count("belumTerpetakan");
      const konflik = count("konflik");
      const pegawaiTersedia = terpetakanFormasi + belumTerpetakan + konflik;
      return {
        satkerId,
        satkerNama: need.satkerNama,
        tahun: input.tahunDipilih,
        kebutuhan: need.kebutuhan,
        pegawaiAktif: employees.length,
        pegawaiTersedia,
        terpetakanFormasi,
        belumTerpetakan,
        konflik,
        tugasBelajar: count("tugasBelajar"),
        statusTidakLengkap: count("statusTidakLengkap"),
        selisihRiil: need.kebutuhan - pegawaiTersedia,
        selisihFormasi: need.kebutuhan - terpetakanFormasi,
      };
    }
  );

  const total = baris.reduce(
    (acc, row) => ({
      kebutuhan: acc.kebutuhan + row.kebutuhan,
      pegawaiAktif: acc.pegawaiAktif + row.pegawaiAktif,
      pegawaiTersedia: acc.pegawaiTersedia + row.pegawaiTersedia,
      terpetakanFormasi: acc.terpetakanFormasi + row.terpetakanFormasi,
      belumTerpetakan: acc.belumTerpetakan + row.belumTerpetakan,
      konflik: acc.konflik + row.konflik,
      tugasBelajar: acc.tugasBelajar + row.tugasBelajar,
      statusTidakLengkap: acc.statusTidakLengkap + row.statusTidakLengkap,
      selisihRiil: acc.selisihRiil + row.selisihRiil,
      selisihFormasi: acc.selisihFormasi + row.selisihFormasi,
      kekuranganBruto: acc.kekuranganBruto + Math.max(row.selisihRiil, 0),
      kelebihanBruto: acc.kelebihanBruto + Math.max(-row.selisihRiil, 0),
    }),
    {
      kebutuhan: 0,
      pegawaiAktif: 0,
      pegawaiTersedia: 0,
      terpetakanFormasi: 0,
      belumTerpetakan: 0,
      konflik: 0,
      tugasBelajar: 0,
      statusTidakLengkap: 0,
      selisihRiil: 0,
      selisihFormasi: 0,
      kekuranganBruto: 0,
      kelebihanBruto: 0,
    }
  );

  return { baris, total, tanggalAcuan: input.tanggalAcuan };
}
