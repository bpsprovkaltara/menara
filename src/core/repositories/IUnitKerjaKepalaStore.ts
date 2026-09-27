import type { AuditAction, StatusPegawai } from "@/generated/prisma/enums";

export interface UnitKerjaKepalaRow {
  id: string;
  kepalaId: string | null;
  jabatanKepalaId: string | null;
}

export interface PegawaiKepalaRow {
  id: string;
  namaLengkap: string;
  status: StatusPegawai;
  unitKerjaId: string;
  jabatanId: string | null;
}

/** Payload audit dihitung use case — `entity`/`entityId` diisi implementasi. */
export interface UnitKerjaKepalaAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
  catatan?: string | null;
}

/** Port penetapan kepala unit. Mutasi `kepalaId` dan audit log satu transaksi. */
export interface IUnitKerjaKepalaStore {
  findUnitKerjaAktif(unitKerjaId: string): Promise<UnitKerjaKepalaRow | null>;
  /** Pegawai belum soft-deleted, status apa pun — status diperiksa use case. */
  findPegawai(pegawaiId: string): Promise<PegawaiKepalaRow | null>;
  tetapkanKepalaDenganAudit(
    unitKerjaId: string,
    kepalaId: string | null,
    audit: UnitKerjaKepalaAuditInput
  ): Promise<void>;
}
