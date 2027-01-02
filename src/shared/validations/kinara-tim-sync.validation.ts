/**
 * Modul: Validasi kontrak Sync API tim Kinara (bpsprovkaltara/kinara-app,
 * docs/sync-api-tim.md). Menara hanya mengonsumsi; bentuk mengikuti
 * `SyncTimMembershipSnapshotSchema` / `SyncTimMembershipChangesPageSchema` di Kinara.
 * Field tak dikenal dibuang (kontrak berevolusi aditif).
 */
import { z } from "zod";

const waktu = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "bukan waktu ISO");

/** `id` is Kinara's own UUID; only `menaraUnitKerjaId` may be matched against Menara's `unit_kerja`. */
const unitKerjaKinara = z.object({ id: z.string(), name: z.string(), code: z.string(), menaraUnitKerjaId: z.string().nullable() });
const periodeKinara = z.object({ id: z.string(), name: z.string(), year: z.number().int(), startDate: z.iso.date(), endDate: z.iso.date() });

/** Full membership state; snapshot rows and every changes entry share this shape. */
export const KinaraKeanggotaanSchema = z.object({
  id: z.string().min(1),
  timId: z.string().min(1),
  pegawaiId: z.string().min(1),
  isKetua: z.boolean(),
  tanggalMulai: waktu,
  tanggalSelesai: waktu.nullable(),
  sumber: z.enum(["MANUAL", "KIPAPP"]),
  status: z.string(),
  catatan: z.string().nullable(),
  deletedAt: waktu.nullable(),
  statusUpdatedAt: waktu.nullable(),
  updatedAt: waktu,
  tim: z.object({
    id: z.string().min(1),
    name: z.string(),
    kipappTimId: z.string().nullable(),
    unitKerja: unitKerjaKinara.nullable(),
    periode: periodeKinara.nullable(),
    deletedAt: waktu.nullable(),
  }),
  pegawai: z.object({
    nip: z.string(),
    menaraPegawaiId: z.string().nullable(),
  }),
});

export const KinaraSnapshotPageSchema = z.object({
  items: z.array(KinaraKeanggotaanSchema),
  snapshotCursor: z.string().min(1),
  nextAfterId: z.string().nullable(),
  hasMore: z.boolean(),
});

export const KinaraChangeItemSchema = z.object({
  cursor: z.string().min(1),
  changeType: z.enum(["TAMBAH", "KELUAR", "UBAH_PERAN", "UBAH_STATUS", "TIM_DIUBAH", "TIM_DIHAPUS"]),
  occurredAt: waktu,
  membership: KinaraKeanggotaanSchema,
});

export const KinaraChangesPageSchema = z.object({
  items: z.array(KinaraChangeItemSchema),
  nextCursor: z.string().min(1),
  hasMore: z.boolean(),
});

export type KinaraKeanggotaan = z.infer<typeof KinaraKeanggotaanSchema>;
export type KinaraSnapshotPage = z.infer<typeof KinaraSnapshotPageSchema>;
export type KinaraChangesPage = z.infer<typeof KinaraChangesPageSchema>;
export type KinaraChangeItem = z.infer<typeof KinaraChangeItemSchema>;
