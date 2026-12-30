import type {
  ChangeAction,
  JenisJabatan,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";
import { ValidationError } from "@/core/errors/domain-error";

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
  nomorHp: string | null;
  foto: string | null;
  username: string | null;
  unitKerjaId: string;
  unitKerja: {
    id: string;
    code: string;
    kodeBps: string | null;
    name: string;
  };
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
 * (alamat, tanggal lahir, agama) tidak diekspos. Nomor HP merupakan data
 * terbatas yang hanya tersedia bagi API client berscope `pegawai:read`.
 */
export type PegawaiSyncPayload = {
  id: string;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  foto: string | null;
  username: string | null;
  unitKerjaId: string;
  unitKerja: {
    id: string;
    code: string;
    kodeBps: string | null;
    name: string;
  };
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

function validateFotoUrl(value: string | null): string | null {
  if (value === null) return null;
  try {
    if (new URL(value).protocol === "https:") return value;
  } catch {
    // Diterjemahkan menjadi ValidationError terketik di bawah.
  }
  throw new ValidationError("Foto pegawai harus berupa URL HTTPS", {
    field: "foto",
  });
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
    nomorHp: row.nomorHp,
    foto: validateFotoUrl(row.foto),
    username: row.username,
    unitKerjaId: row.unitKerjaId,
    unitKerja: row.unitKerja,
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

/** Parse cursor desimal non-negatif tanpa konversi melalui JS number. */
export function parseSyncCursor(value: string, parameter: string): bigint {
  if (!/^\d+$/.test(value)) {
    throw new ValidationError(
      `Parameter ${parameter} harus berupa digit non-negatif`,
    );
  }
  return BigInt(value);
}

export type PegawaiSyncInputRow = Omit<PegawaiSyncSourceRow, "unitKerja">;

type UnitKerjaRef = PegawaiSyncSourceRow["unitKerja"];

type PegawaiChangeLogCreateData = {
  pegawaiId: string;
  nip: string;
  action: ChangeAction;
  payload: PegawaiSyncPayload;
  source: PegawaiChangeSource;
};

/**
 * Port struktural transaksi untuk outbox pegawai: subset minimal kemampuan
 * yang dibutuhkan. `Prisma.TransactionClient` asli memenuhinya secara
 * struktural, sehingga core tidak perlu mengimpor tipe Prisma.
 */
export interface PegawaiOutboxTx {
  $executeRaw(
    sql: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<number>;
  unitKerja: {
    findUniqueOrThrow(args: {
      where: { id: string };
      select: { id: true; code: true; kodeBps: true; name: true };
    }): Promise<UnitKerjaRef>;
    findMany(args: {
      where:
        | { id: { in: string[] } }
        | { deletedAt: null; kodeBps: { not: null } };
      select: { id: true; code: true; kodeBps: true; name: true };
    }): Promise<UnitKerjaRef[]>;
  };
  pegawaiChangeLog: {
    create(args: { data: PegawaiChangeLogCreateData }): Promise<unknown>;
    createMany(args: {
      data: PegawaiChangeLogCreateData[];
    }): Promise<unknown>;
  };
}

export const PEGAWAI_OUTBOX_ADVISORY_LOCK_ID = 6_504_701;

// `pg_advisory_xact_lock` mengembalikan `void`; `$queryRaw` mencoba mendekode
// baris hasilnya dan `@prisma/adapter-pg` menolaknya dengan
// `UnsupportedNativeDataType` (P2010). `$executeRaw` menjalankan pernyataan
// yang sama tanpa membaca hasil, jadi lock tetap dipegang sampai commit.
//
// Diekspor untuk pemanggil yang membaca ulang baris pegawai tanpa mengubahnya:
// ambil lock sebelum membaca, agar payload lama tidak mendapat cursor lebih baru.
export async function lockOutbox(tx: PegawaiOutboxTx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PEGAWAI_OUTBOX_ADVISORY_LOCK_ID})`;
}

/** Batas transaksi pemakai `kunciTulisPegawai`: cukup untuk menunggu impor selesai (bawaan Prisma 5 detik). */
export const BATAS_TRANSAKSI_PEGAWAI_MS = 60_000;

/**
 * Tahan semua penulis lain tabel pegawai sampai commit; pembaca tetap jalan.
 * Panggil sebagai pernyataan PERTAMA transaksi: `LOCK TABLE` belum mengambil
 * snapshot, jadi transaksi Serializable pun membaca keadaan setelah menunggu.
 * `lockOutbox` tidak bisa menggantikannya karena SELECT-nya sudah mengambil snapshot.
 */
export async function kunciTulisPegawai(tx: Pick<PegawaiOutboxTx, "$executeRaw">): Promise<void> {
  await tx.$executeRaw`LOCK TABLE pegawai IN SHARE ROW EXCLUSIVE MODE`;
}

async function attachUnitKerja(
  tx: PegawaiOutboxTx,
  row: PegawaiSyncInputRow,
): Promise<PegawaiSyncSourceRow> {
  const unitKerja = await tx.unitKerja.findUniqueOrThrow({
    where: { id: row.unitKerjaId },
    select: { id: true, code: true, kodeBps: true, name: true },
  });
  return { ...row, unitKerja };
}

/**
 * Mencatat satu mutasi pegawai ke outbox. Wajib dipanggil dengan client
 * transaksi yang sama dengan mutasi datanya agar data dan changelog
 * selalu konsisten (transactional outbox).
 */
export async function recordPegawaiChange(
  tx: PegawaiOutboxTx,
  row: PegawaiSyncInputRow,
  action: ChangeAction,
  source: PegawaiChangeSource
): Promise<void> {
  await lockOutbox(tx);
  const payloadRow = await attachUnitKerja(tx, row);
  await tx.pegawaiChangeLog.create({
    data: {
      pegawaiId: row.id,
      nip: row.nip,
      action,
      payload: buildPegawaiSyncPayload(payloadRow),
      source,
    },
  });
}

/** Varian bulk dari {@link recordPegawaiChange}. */
export async function recordPegawaiChanges(
  tx: PegawaiOutboxTx,
  rows: PegawaiSyncInputRow[],
  action: ChangeAction,
  source: PegawaiChangeSource
): Promise<void> {
  if (rows.length === 0) return;
  await lockOutbox(tx);
  const units = await tx.unitKerja.findMany({
    where: { id: { in: [...new Set(rows.map((row) => row.unitKerjaId))] } },
    select: { id: true, code: true, kodeBps: true, name: true },
  });
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));
  await tx.pegawaiChangeLog.createMany({
    data: rows.map((row) => {
      const unitKerja = unitsById.get(row.unitKerjaId);
      if (!unitKerja) {
        throw new Error(`Unit kerja ${row.unitKerjaId} tidak ditemukan`);
      }
      return {
        pegawaiId: row.id,
        nip: row.nip,
        action,
        payload: buildPegawaiSyncPayload({ ...row, unitKerja }),
        source,
      };
    }),
  });
}
