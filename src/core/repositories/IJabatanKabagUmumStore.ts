import type { AuditAction, JenisSatker } from "@/generated/prisma/enums";

export interface UnitKerjaKabagUmumRow {
  id: string;
  jenisSatker: JenisSatker | null;
  jabatanKabagUmumId: string | null;
}

/** Payload audit dihitung use case — `entity`/`entityId` diisi implementasi. */
export interface JabatanKabagUmumAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
  catatan?: string | null;
}

/** Port penunjukan jabatan Kepala Bagian Umum. Mutasi kolom dan audit satu transaksi. */
export interface IJabatanKabagUmumStore {
  findUnitKerjaAktif(unitKerjaId: string): Promise<UnitKerjaKabagUmumRow | null>;
  findJabatan(jabatanId: string): Promise<{ id: string; aktif: boolean } | null>;
  tetapkanDenganAudit(
    unitKerjaId: string,
    jabatanId: string | null,
    audit: JabatanKabagUmumAuditInput
  ): Promise<void>;
}
