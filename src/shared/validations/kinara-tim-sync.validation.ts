/**
 * Modul: Validasi kontrak Sync API tim Kinara (bpsprovkaltara/kinara-app,
 * docs/sync-api-tim.md). Menara hanya mengonsumsi; bentuk mengikuti
 * `SyncTimMembershipSnapshotSchema` / `SyncTimMembershipChangesPageSchema` di Kinara.
 * Field tak dikenal dibuang (kontrak berevolusi aditif).
 */
import { z } from "zod";

const waktu = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "bukan waktu ISO");

const unitKerjaKinara = z.object({ id: z.string(), name: z.string(), code: z.string() });
const periodeKinara = z.object({ id: z.string(), name: z.string(), year: z.number().int() });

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
  tim: z.object({
    id: z.string().min(1),
    name: z.string(),
    unitKerja: unitKerjaKinara.nullable(),
    periode: periodeKinara.nullable(),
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

/** Entri changes: `membership` memuat keadaan lengkap; `tim` hanya pada TIM_DIUBAH/TIM_DIHAPUS. */
const KinaraChangeStateSchema = KinaraKeanggotaanSchema.omit({ tim: true, pegawai: true }).extend({
  tim: z
    .object({
      id: z.string(),
      name: z.string(),
      unitKerja: unitKerjaKinara.nullable(),
      periode: periodeKinara.nullable(),
      deletedAt: waktu.nullable(),
    })
    .optional(),
});

export const KinaraChangeItemSchema = z.object({
  cursor: z.string().min(1),
  changeType: z.enum(["TAMBAH", "KELUAR", "UBAH_PERAN", "UBAH_STATUS", "TIM_DIUBAH", "TIM_DIHAPUS"]),
  occurredAt: waktu,
  membership: KinaraChangeStateSchema,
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
