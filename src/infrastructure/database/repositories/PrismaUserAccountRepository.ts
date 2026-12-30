/**
 * Modul: PrismaUserAccountRepository
 * Tanggung jawab: Implementasi port IUserAccountRepository — semua mutasi
 * user ditulis bersama audit log dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { BATAS_TRANSAKSI_PEGAWAI_MS, kunciTulisPegawai } from "@/core/services/pegawai-change-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { ACCOUNT_ELIGIBLE_STATUSES } from "@/core/use-cases/pegawai/CreatePegawaiAccount";
import { AdminRole, AppRole } from "@/generated/prisma/enums";
import type {
  CreateUserAccountInput,
  IUserAccountRepository,
  PegawaiAccountEligibility,
  UserAccountRecord,
} from "@/core/repositories/IUserAccountRepository";

export class PrismaUserAccountRepository implements IUserAccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findPegawaiAccountEligibility(
    pegawaiId: string
  ): Promise<PegawaiAccountEligibility | null> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        status: true,
        userAkun: { select: { id: true, deletedAt: true } },
      },
    });
    if (!pegawai) return null;
    return {
      status: pegawai.status,
      hasLiveAccount: !!pegawai.userAkun && !pegawai.userAkun.deletedAt,
    };
  }

  async findUserAccount(
    userId: string,
    pegawaiId?: string
  ): Promise<UserAccountRecord | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, ...(pegawaiId && { pegawaiId }) },
      select: {
        id: true,
        isActive: true,
        activeRole: true,
        pegawaiId: true,
        roles: { select: { role: true } },
        pegawai: { select: { status: true } },
      },
    });
    if (!user) return null;
    return {
      id: user.id,
      isActive: user.isActive,
      activeRole: user.activeRole,
      roles: user.roles.map((r) => r.role),
      pegawaiId: user.pegawaiId,
      pegawaiStatus: user.pegawai?.status ?? null,
    };
  }

  async createUserAccount(input: CreateUserAccountInput): Promise<string> {
    return withPrismaErrorMapping(() => this.prisma.$transaction(async (tx) => {
      // Impor bisa menghapus pegawai setelah use-case memeriksa kelayakannya.
      await kunciTulisPegawai(tx);
      const layak = await tx.pegawai.count({
        where: {
          id: input.pegawaiId,
          deletedAt: null,
          status: { in: ACCOUNT_ELIGIBLE_STATUSES },
        },
      });
      if (layak === 0) {
        throw new ConflictError("Akun hanya dapat dibuat untuk pegawai aktif atau cuti.");
      }
      const created = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          password: input.passwordHash,
          isActive: true,
          pegawaiId: input.pegawaiId,
          activeRole: input.activeRole,
          legacyRole:
            input.activeRole === AppRole.PEGAWAI
              ? AdminRole.EMPLOYEE
              : AdminRole.HR_VIEWER,
          roles: { create: input.roles.map((role) => ({ role })) },
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          entity: "user_role",
          entityId: created.id,
          action: "CREATE",
          actorId: input.actorId,
          after: {
            roles: input.roles,
            activeRole: input.activeRole,
            isActive: true,
          },
          catatan: "Akun pegawai dibuat",
        },
      });
      return created.id;
    }, { timeout: BATAS_TRANSAKSI_PEGAWAI_MS }));
  }

  async setUserActive(input: {
    userId: string;
    isActive: boolean;
    actorId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id: input.userId },
        select: { isActive: true },
      });
      await tx.user.update({
        where: { id: input.userId },
        data: { isActive: input.isActive },
      });
      await tx.auditLog.create({
        data: {
          entity: "user",
          entityId: input.userId,
          action: "STATUS",
          actorId: input.actorId,
          before: { isActive: before?.isActive ?? null },
          after: { isActive: input.isActive },
          catatan: input.isActive
            ? "Akun pegawai diaktifkan"
            : "Akun pegawai dinonaktifkan",
        },
      });
    });
  }

  async resetUserPassword(input: {
    userId: string;
    passwordHash: string;
    actorId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: input.userId },
        data: { password: input.passwordHash },
      });
      await tx.auditLog.create({
        data: {
          entity: "user",
          entityId: input.userId,
          action: "UPDATE",
          actorId: input.actorId,
          catatan: "Password akun direset",
        },
      });
    });
  }

  async replaceUserRoles(input: {
    userId: string;
    roles: AppRole[];
    activeRole: AppRole;
    actorId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id: input.userId },
        select: { activeRole: true, roles: { select: { role: true } } },
      });
      await tx.userRole.deleteMany({ where: { userId: input.userId } });
      await tx.userRole.createMany({
        data: input.roles.map((role) => ({ userId: input.userId, role })),
      });
      await tx.user.update({
        where: { id: input.userId },
        data: { activeRole: input.activeRole },
      });
      await tx.auditLog.create({
        data: {
          entity: "user_role",
          entityId: input.userId,
          action: "UPDATE",
          actorId: input.actorId,
          before: {
            activeRole: before?.activeRole,
            roles: before?.roles.map((r) => r.role) ?? [],
          },
          after: { activeRole: input.activeRole, roles: input.roles },
          catatan: "Role akun pegawai diperbarui",
        },
      });
    });
  }

  async switchActiveRole(input: {
    userId: string;
    activeRole: AppRole;
    actorId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id: input.userId },
        select: { activeRole: true },
      });
      await tx.user.update({
        where: { id: input.userId },
        data: { activeRole: input.activeRole },
      });
      await tx.auditLog.create({
        data: {
          entity: "user_role",
          entityId: input.userId,
          action: "UPDATE",
          actorId: input.actorId,
          before: { activeRole: before?.activeRole ?? null },
          after: { activeRole: input.activeRole },
          catatan: "Switch profil aktif",
        },
      });
    });
  }

  async isKepalaSatker(pegawaiId: string): Promise<boolean> {
    const unit = await this.prisma.unitKerja.findFirst({
      where: { kepalaId: pegawaiId, deletedAt: null },
      select: { id: true },
    });
    return !!unit;
  }
}
