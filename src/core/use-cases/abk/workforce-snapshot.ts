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
  /** Tautan katalog jabatan. Opsional: pemanggil lama tidak menyediakannya. */
  jabatanId?: string | null;
}

/**
 * Kenapa seorang pegawai aktif belum terpetakan. Tiga keadaan ini menuntut
 * tindakan yang berbeda, tapi selama ini dilabeli sama sehingga operator tidak
 * bisa membedakan mana yang tinggal ditautkan.
 */
export type AlasanBelumTerpetakan =
  /** Ada kursi sejenis di satkernya yang masih kosong — tinggal ditempatkan. */
  | "ADA_KURSI_KOSONG"
  /** Kursi sejenis ada tapi sudah penuh — butuh formasi, bukan penempatan. */
  | "TANPA_KURSI_KOSONG"
  /** `jabatanId` kosong: teks jabatannya bukan nama jabatan ("Staf …"). */
  | "JABATAN_TIDAK_DIKENAL";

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
  /**
   * Hanya terisi saat `bucket === "belumTerpetakan"` DAN pemanggil menyediakan
   * `jabatanId` di kedua sisi input. Tanpa itu dibiarkan `undefined` — lebih
   * baik tidak menjawab daripada menebak.
   */
  alasanBelumTerpetakan?: AlasanBelumTerpetakan;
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
  formasi: Array<{ id: string; satkerId: string; jabatanId?: string | null }>;
  pegawai: AbkWorkforceEmployeeInput[];
  penugasan: AbkWorkforceAssignmentInput[];
  conflictEmployeeIds?: ReadonlySet<string>;
}): AbkWorkforceSnapshot {
  const formasiById = new Map(input.formasi.map((row) => [row.id, row]));
  // Cacah kursi per (satker, jabatan) dan berapa yang sudah terisi — dasar
  // membedakan "tinggal ditempatkan" dari "kursinya memang habis".
  const kursiTerisi = new Map<string, number>();
  for (const row of input.penugasan) {
    if (!effectiveOnDate(row, input.tanggalAcuan)) continue;
    kursiTerisi.set(
      row.formasiJabatanId,
      (kursiTerisi.get(row.formasiJabatanId) ?? 0) + 1
    );
  }
  const adaJabatanId = input.formasi.some((row) => row.jabatanId !== undefined);
  const kursiKosongPerKunci = new Map<string, boolean>();
  if (adaJabatanId) {
    for (const row of input.formasi) {
      if (!row.jabatanId) continue;
      const kunci = `${row.satkerId}:${row.jabatanId}`;
      const kosong = (kursiTerisi.get(row.id) ?? 0) === 0;
      kursiKosongPerKunci.set(kunci, (kursiKosongPerKunci.get(kunci) ?? false) || kosong);
    }
  }
  const alasanUntuk = (
    employee: AbkWorkforceEmployeeInput
  ): AlasanBelumTerpetakan | undefined => {
    if (!adaJabatanId || employee.jabatanId === undefined) return undefined;
    if (!employee.jabatanId) return "JABATAN_TIDAK_DIKENAL";
    const kunci = `${employee.unitKerjaId}:${employee.jabatanId}`;
    if (!kursiKosongPerKunci.has(kunci)) return "TANPA_KURSI_KOSONG";
    return kursiKosongPerKunci.get(kunci)
      ? "ADA_KURSI_KOSONG"
      : "TANPA_KURSI_KOSONG";
  };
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

    const alasan =
      bucket === "belumTerpetakan" ? alasanUntuk(employee) : undefined;
    byEmployeeId[employee.id] = {
      pegawaiId: employee.id,
      satkerId: employee.unitKerjaId,
      bucket,
      formasiJabatanId,
      ...(alasan ? { alasanBelumTerpetakan: alasan } : {}),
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
