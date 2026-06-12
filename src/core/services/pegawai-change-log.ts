import type {
  ChangeAction,
  JenisJabatan,
  Prisma,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/client";

/**
 * Sumber mutasi pegawai yang tercatat di changelog.
 */
export type PegawaiChangeSource = "excel-sync" | "crud-api" | "backfill";

/**
 * Subset kolom pegawai yang dibutuhkan untuk membangun payload sync.
 * Struktural — baris hasil query Prisma `pegawai` memenuhinya langsung.
 */
export type PegawaiSyncSourceRow = {
  id: string;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  username: string | null;
  unitKerjaId: string;
  atasanId: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golongan: string;
  golonganId: string | null;
  eselon: string | null;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  tanggalMasuk: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

/**
 * Bentuk payload publik yang dikirim ke aplikasi konsumen.
 * Field internal (role, kinaraUserId) dan data pribadi sensitif
 * (alamat, nomor HP, tanggal lahir, agama) tidak diekspos.
 */
export type PegawaiSyncPayload = {
  id: string;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  username: string | null;
  unitKerjaId: string;
  atasanId: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golongan: string;
  golonganId: string | null;
  eselon: string | null;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  tmtCpns: string | null;
  tmtGolongan: string | null;
  tmtJabatan: string | null;
  tanggalMasuk: string;
  updatedAt: string;
  deleted: boolean;
};

function isoDate(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export function buildPegawaiSyncPayload(
  row: PegawaiSyncSourceRow
): PegawaiSyncPayload {
  return {
    id: row.id,
    nip: row.nip,
    nipBps: row.nipBps,
    namaLengkap: row.namaLengkap,
    email: row.email,
    username: row.username,
    unitKerjaId: row.unitKerjaId,
    atasanId: row.atasanId,
    jabatan: row.jabatan,
    jabatanPenugasan: row.jabatanPenugasan,
    jenisJabatan: row.jenisJabatan,
    jenjangJabatanId: row.jenjangJabatanId,
    golongan: row.golongan,
    golonganId: row.golonganId,
    eselon: row.eselon,
    status: row.status,
    statusKepegawaian: row.statusKepegawaian,
    tmtCpns: isoDate(row.tmtCpns),
    tmtGolongan: isoDate(row.tmtGolongan),
    tmtJabatan: isoDate(row.tmtJabatan),
    tanggalMasuk: row.tanggalMasuk.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deleted: row.deletedAt !== null,
  };
}

/**
 * Mencatat satu mutasi pegawai ke outbox. Wajib dipanggil dengan client
 * transaksi yang sama dengan mutasi datanya agar data dan changelog
 * selalu konsisten (transactional outbox).
 */
export async function recordPegawaiChange(
  tx: Prisma.TransactionClient,
  row: PegawaiSyncSourceRow,
  action: ChangeAction,
  source: PegawaiChangeSource
): Promise<void> {
  await tx.pegawaiChangeLog.create({
    data: {
      pegawaiId: row.id,
      nip: row.nip,
      action,
      payload: buildPegawaiSyncPayload(row),
      source,
    },
  });
}

/** Varian bulk dari {@link recordPegawaiChange}. */
export async function recordPegawaiChanges(
  tx: Prisma.TransactionClient,
  rows: PegawaiSyncSourceRow[],
  action: ChangeAction,
  source: PegawaiChangeSource
): Promise<void> {
  if (rows.length === 0) return;
  await tx.pegawaiChangeLog.createMany({
    data: rows.map((row) => ({
      pegawaiId: row.id,
      nip: row.nip,
      action,
      payload: buildPegawaiSyncPayload(row),
      source,
    })),
  });
}
