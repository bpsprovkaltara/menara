import type { AppRole, StatusPegawai } from "@/generated/prisma/enums";

/** Kondisi pegawai untuk pembuatan akun. */
export interface PegawaiAccountEligibility {
  status: StatusPegawai;
  /** true bila sudah ada akun live (belum soft-delete) milik pegawai. */
  hasLiveAccount: boolean;
}

/** Snapshot user untuk aksi akun — cukup untuk keputusan otorisasi/bisnis. */
export interface UserAccountRecord {
  id: string;
  isActive: boolean;
  activeRole: AppRole;
  roles: AppRole[];
  pegawaiId: string | null;
  pegawaiStatus: StatusPegawai | null;
}

export interface CreateUserAccountInput {
  email: string;
  name: string;
  passwordHash: string;
  pegawaiId: string;
  roles: AppRole[];
  activeRole: AppRole;
  actorId: string;
}

/** Tulis user + audit log dalam satu transaksi. */
export interface IUserAccountRepository {
  findPegawaiAccountEligibility(
    pegawaiId: string
  ): Promise<PegawaiAccountEligibility | null>;
  /** `pegawaiId` opsional — memastikan akun memang milik pegawai itu. */
  findUserAccount(
    userId: string,
    pegawaiId?: string
  ): Promise<UserAccountRecord | null>;
  /** user + roles + audit CREATE dalam satu transaksi; id user baru. */
  createUserAccount(input: CreateUserAccountInput): Promise<string>;
  /** update isActive + audit STATUS dalam satu transaksi. */
  setUserActive(input: {
    userId: string;
    isActive: boolean;
    actorId: string;
  }): Promise<void>;
  /** update password + audit UPDATE dalam satu transaksi. */
  resetUserPassword(input: {
    userId: string;
    passwordHash: string;
    actorId: string;
  }): Promise<void>;
  /** ganti seluruh roles + activeRole + audit UPDATE dalam satu transaksi. */
  replaceUserRoles(input: {
    userId: string;
    roles: AppRole[];
    activeRole: AppRole;
    actorId: string;
  }): Promise<void>;
  /** update activeRole + audit UPDATE dalam satu transaksi (switch profil). */
  switchActiveRole(input: {
    userId: string;
    activeRole: AppRole;
    actorId: string;
  }): Promise<void>;
  /** Apakah pegawai ini ditetapkan sebagai kepala pada unit kerja aktif. */
  isKepalaSatker(pegawaiId: string): Promise<boolean>;
}
