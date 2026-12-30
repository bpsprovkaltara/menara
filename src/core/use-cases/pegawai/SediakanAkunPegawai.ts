import { randomBytes, randomUUID } from "node:crypto";
import { AdminRole, AppRole, AuditAction, type StatusPegawai } from "@/generated/prisma/enums";
import type { PasswordHasher } from "@/core/ports/PasswordHasher";
import type { PegawaiChangeSource } from "@/core/services/pegawai-change-log";
import { ACCOUNT_ELIGIBLE_STATUSES } from "./CreatePegawaiAccount";

export type PegawaiAkunRef = { id: string; nip: string; namaLengkap: string };

export type HasilPenyediaanAkun = {
  dibuat: PegawaiAkunRef[];
  /** Email pegawai sudah dipakai akun lain; akun tidak dibuat. */
  bentrokEmail: PegawaiAkunRef[];
  /** Akunnya ada tetapi nonaktif, terhapus, atau tertaut ke baris pegawai lama ber-NIP sama. */
  perluDitinjau: PegawaiAkunRef[];
};

/** Port struktural transaksi, sepola `PegawaiOutboxTx`: dipenuhi `Prisma.TransactionClient`. */
export interface PenyediaanAkunTx {
  pegawai: {
    findMany(args: {
      where: { status: { in: StatusPegawai[] }; deletedAt: null; nip?: { in: string[] } };
      select: { id: true; nip: true; namaLengkap: true; email: true };
      orderBy: { nip: "asc" };
    }): Promise<Array<PegawaiAkunRef & { email: string }>>;
  };
  user: {
    findMany(args: {
      where?: { pegawaiId: { in: string[] } };
      select: {
        email: true;
        isActive: true;
        deletedAt: true;
        pegawaiId: true;
        pegawai: { select: { nip: true } };
      };
    }): Promise<
      Array<{
        email: string;
        isActive: boolean;
        deletedAt: Date | null;
        pegawaiId: string | null;
        pegawai: { nip: string } | null;
      }>
    >;
    createManyAndReturn(args: {
      data: Array<{
        id: string;
        email: string;
        name: string;
        password: string;
        pegawaiId: string;
        activeRole: AppRole;
        legacyRole: AdminRole;
      }>;
      skipDuplicates: true;
      select: { id: true };
    }): Promise<Array<{ id: string }>>;
  };
  userRole: {
    createMany(args: { data: Array<{ userId: string; role: AppRole }> }): Promise<unknown>;
  };
  auditLog: {
    createMany(args: {
      data: Array<{
        entity: string;
        entityId: string;
        action: AuditAction;
        actorId: string | null;
        after: { roles: AppRole[]; activeRole: AppRole; isActive: boolean; source: string };
        catatan: string;
      }>;
    }): Promise<unknown>;
  };
}

/**
 * Hash dari kata sandi acak yang langsung dibuang. Panggil SEBELUM transaksi:
 * bcrypt lambat, sedangkan transaksi memegang lock outbox. Satu hash cukup untuk
 * satu operasi massal karena kata sandi 256-bit-nya tidak diketahui siapa pun.
 */
export function hashKataSandiAcak(hasher: PasswordHasher): Promise<string> {
  return hasher.hash(randomBytes(32).toString("base64url"));
}

const PILIH_AKUN = {
  email: true,
  isActive: true,
  deletedAt: true,
  pegawaiId: true,
  pegawai: { select: { nip: true } },
} as const;

const kunciEmail = (email: string) => email.trim().toLowerCase();

/**
 * Buat akun `PEGAWAI` bagi pegawai layak (AKTIF/CUTI) yang belum pernah punya
 * akun; akun yang sudah ada tidak pernah diubah. Panggil dengan transaksi yang
 * sama dengan mutasi pegawainya, SESUDAH outbox dicatat. Operasi massal wajib
 * memegang `kunciTulisPegawai` sejak awal transaksi.
 * Tanpa `nips`, semua pegawai diperiksa.
 */
export async function sediakanAkunPegawai(
  tx: PenyediaanAkunTx,
  input: {
    nips?: string[];
    passwordHash: string;
    actorId: string | null;
    source: PegawaiChangeSource;
  }
): Promise<HasilPenyediaanAkun> {
  const hasil: HasilPenyediaanAkun = { dibuat: [], bentrokEmail: [], perluDitinjau: [] };
  const pegawaiLayak = await tx.pegawai.findMany({
    where: {
      status: { in: ACCOUNT_ELIGIBLE_STATUSES },
      deletedAt: null,
      ...(input.nips && { nip: { in: input.nips } }),
    },
    select: { id: true, nip: true, namaLengkap: true, email: true },
    orderBy: { nip: "asc" },
  });
  if (pegawaiLayak.length === 0) return hasil;

  // shortcut: seluruh akun dibaca agar email dibanding tanpa beda huruf besar/kecil;
  // ganti ke filter di DB bila akun mencapai puluhan ribu.
  const semuaAkun = await tx.user.findMany({ select: PILIH_AKUN });
  const akunHidup = semuaAkun.filter((akun) => !akun.deletedAt);
  const punyaAkunAktif = new Set(
    akunHidup.filter((akun) => akun.isActive).map((akun) => akun.pegawaiId)
  );
  const nipPernahPunyaAkun = new Set(semuaAkun.map((akun) => akun.pegawai?.nip));
  const emailTerpakai = new Set(akunHidup.map((akun) => kunciEmail(akun.email)));

  const calon: Array<{ userId: string; email: string; ref: PegawaiAkunRef }> = [];
  for (const { email, ...ref } of pegawaiLayak) {
    if (punyaAkunAktif.has(ref.id)) continue;
    if (nipPernahPunyaAkun.has(ref.nip)) {
      hasil.perluDitinjau.push(ref);
    } else if (emailTerpakai.has(kunciEmail(email))) {
      hasil.bentrokEmail.push(ref);
    } else {
      emailTerpakai.add(kunciEmail(email));
      calon.push({ userId: randomUUID(), email: email.trim(), ref });
    }
  }
  if (calon.length === 0) return hasil;

  // `skipDuplicates`: akun yang dibuat admin di sela pembacaan tadi tidak boleh
  // memicu galat unik, karena itu membatalkan seluruh transaksi PostgreSQL.
  const tersimpan = new Set(
    (
      await tx.user.createManyAndReturn({
        data: calon.map(({ userId, email, ref }) => ({
          id: userId,
          email,
          name: ref.namaLengkap,
          password: input.passwordHash,
          pegawaiId: ref.id,
          activeRole: AppRole.PEGAWAI,
          legacyRole: AdminRole.EMPLOYEE,
        })),
        skipDuplicates: true,
        select: { id: true },
      })
    ).map((akun) => akun.id)
  );
  const terlewati = calon.filter(({ userId }) => !tersimpan.has(userId)).map(({ ref }) => ref);
  hasil.dibuat = calon.filter(({ userId }) => tersimpan.has(userId)).map(({ ref }) => ref);
  if (terlewati.length > 0) {
    // Terlewati karena akun pegawai itu sendiri baru dibuat admin, atau emailnya dipakai akun lain.
    const akunBaru = await tx.user.findMany({
      where: { pegawaiId: { in: terlewati.map((ref) => ref.id) } },
      select: PILIH_AKUN,
    });
    for (const ref of terlewati) {
      const milik = akunBaru.filter((akun) => akun.pegawaiId === ref.id);
      if (milik.some((akun) => akun.isActive && !akun.deletedAt)) continue;
      (milik.length > 0 ? hasil.perluDitinjau : hasil.bentrokEmail).push(ref);
    }
  }

  const userIds = [...tersimpan];
  await tx.userRole.createMany({
    data: userIds.map((userId) => ({ userId, role: AppRole.PEGAWAI })),
  });
  await tx.auditLog.createMany({
    data: userIds.map((userId) => ({
      entity: "user_role",
      entityId: userId,
      action: AuditAction.CREATE,
      actorId: input.actorId,
      after: {
        roles: [AppRole.PEGAWAI],
        activeRole: AppRole.PEGAWAI,
        isActive: true,
        source: input.source,
      },
      catatan: "Akun pegawai dibuat otomatis",
    })),
  });
  return hasil;
}
