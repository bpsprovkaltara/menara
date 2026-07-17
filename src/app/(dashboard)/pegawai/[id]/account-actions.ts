"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AdminRole, AppRole, StatusPegawai } from "@/generated/prisma/client";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requireRole } from "@/shared/lib/authz";
import { hashPassword } from "@/shared/utils/password";
import {
  canManageRole,
  defaultActiveRole,
  isAppRole,
  normalizeOwnedRoles,
} from "@/shared/lib/roles";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";

const accountSchema = z.object({
  pegawaiId: z.string().uuid(),
  email: z.string().email().max(255),
  name: z.string().min(1).max(255),
  password: z.string().min(8).max(128),
});

const accountStatusSchema = z.object({
  pegawaiId: z.string().uuid(),
  userId: z.string().uuid(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

const accountPasswordSchema = z.object({
  pegawaiId: z.string().uuid(),
  userId: z.string().uuid(),
  password: z.string().min(8).max(128),
});

const ACCOUNT_ELIGIBLE_STATUSES: StatusPegawai[] = [
  StatusPegawai.AKTIF,
  StatusPegawai.CUTI,
];

const KEPALA_COUPLING_WARNING =
  "Role KEPALA diberikan, tetapi pegawai ini belum ditetapkan sebagai kepala satker mana pun. Fitur KEPALA akan tampil kosong sampai ditetapkan di halaman Unit Kerja.";

function parseRoles(formData: FormData, actorRole: AppRole): AppRole[] {
  const requested = formData
    .getAll("roles")
    .filter(isAppRole);
  const roles = normalizeOwnedRoles(requested, true);

  for (const role of roles) {
    if (!canManageRole(actorRole, role)) {
      throw new AuthorizationError();
    }
  }

  return roles;
}

export async function createPegawaiAccountAction(formData: FormData) {
  const actor = await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const parsed = accountSchema.safeParse({
    pegawaiId: formData.get("pegawaiId"),
    email: formData.get("email"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);

  const roles = parseRoles(formData, actor.user.role);
  const activeRole = defaultActiveRole(roles, AppRole.PEGAWAI);

  const pegawai = await prisma.pegawai.findFirst({
    where: { id: parsed.data.pegawaiId, deletedAt: null },
    select: {
      id: true,
      status: true,
      userAkun: { select: { id: true, deletedAt: true } },
    },
  });
  if (!pegawai) throw new NotFoundError("Pegawai tidak ditemukan.");
  if (!ACCOUNT_ELIGIBLE_STATUSES.includes(pegawai.status)) {
    throw new ConflictError("Akun hanya dapat dibuat untuk pegawai aktif atau cuti.");
  }
  if (pegawai.userAkun && !pegawai.userAkun.deletedAt) {
    throw new ConflictError("Pegawai sudah memiliki akun.");
  }

  const password = await hashPassword(parsed.data.password);
  await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name,
        password,
        isActive: true,
        pegawaiId: pegawai.id,
        activeRole,
        legacyRole:
          AppRole.PEGAWAI === activeRole ? AdminRole.EMPLOYEE : AdminRole.HR_VIEWER,
        roles: {
          create: roles.map((role) => ({ role })),
        },
      },
    });
    await tx.auditLog.create({
      data: {
        entity: "user_role",
        entityId: created.id,
        action: "CREATE",
        actorId: actor.user.id,
        after: { roles, activeRole, isActive: true },
        catatan: "Akun pegawai dibuat",
      },
    });
  });

  revalidatePath(`/pegawai/${pegawai.id}`);
  revalidatePath("/pegawai/status-data");
}

export async function togglePegawaiAccountStatusAction(formData: FormData) {
  const actor = await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const parsed = accountStatusSchema.safeParse({
    pegawaiId: formData.get("pegawaiId"),
    userId: formData.get("userId"),
    isActive: formData.get("isActive"),
  });
  if (!parsed.success) {
    throw new ValidationError("Parameter status akun tidak valid.", parsed.error.issues);
  }

  const user = await prisma.user.findFirst({
    where: {
      id: parsed.data.userId,
      pegawaiId: parsed.data.pegawaiId,
      deletedAt: null,
    },
    select: {
      id: true,
      isActive: true,
      activeRole: true,
      roles: { select: { role: true } },
      pegawai: { select: { status: true } },
    },
  });
  if (!user) throw new NotFoundError("Akun tidak ditemukan.");
  if (
    actor.user.role !== AppRole.SUPER_ADMIN &&
    (!canManageRole(actor.user.role, user.activeRole) ||
      user.roles.some((row) => !canManageRole(actor.user.role, row.role)))
  ) {
    throw new AuthorizationError();
  }
  if (
    parsed.data.isActive &&
    (!user.pegawai || !ACCOUNT_ELIGIBLE_STATUSES.includes(user.pegawai.status))
  ) {
    throw new ConflictError("Akun hanya dapat diaktifkan untuk pegawai aktif atau cuti.");
  }

  if (user.isActive !== parsed.data.isActive) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { isActive: parsed.data.isActive },
      });
      await tx.auditLog.create({
        data: {
          entity: "user",
          entityId: user.id,
          action: "STATUS",
          actorId: actor.user.id,
          before: { isActive: user.isActive },
          after: { isActive: parsed.data.isActive },
          catatan: parsed.data.isActive
            ? "Akun pegawai diaktifkan"
            : "Akun pegawai dinonaktifkan",
        },
      });
    });
  }

  revalidatePath(`/pegawai/${parsed.data.pegawaiId}`);
  revalidatePath("/pegawai/status-data");
  revalidatePath("/sistem/pengguna");
}

export async function resetPegawaiAccountPasswordAction(formData: FormData) {
  const actor = await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const parsed = accountPasswordSchema.safeParse({
    pegawaiId: formData.get("pegawaiId"),
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    throw new ValidationError("Parameter reset password tidak valid.", parsed.error.issues);
  }

  const user = await prisma.user.findFirst({
    where: { id: parsed.data.userId, pegawaiId: parsed.data.pegawaiId, deletedAt: null },
    select: { id: true, activeRole: true, roles: { select: { role: true } } },
  });
  if (!user) throw new NotFoundError("Akun tidak ditemukan.");
  if (
    actor.user.role !== AppRole.SUPER_ADMIN &&
    (!canManageRole(actor.user.role, user.activeRole) ||
      user.roles.some((row) => !canManageRole(actor.user.role, row.role)))
  ) {
    throw new AuthorizationError();
  }

  const password = await hashPassword(parsed.data.password);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { password } });
    await tx.auditLog.create({
      data: {
        entity: "user",
        entityId: user.id,
        action: "UPDATE",
        actorId: actor.user.id,
        catatan: "Password akun direset",
      },
    });
  });

  revalidatePath(`/pegawai/${parsed.data.pegawaiId}`);
  revalidatePath("/sistem/pengguna");
}

export async function updatePegawaiAccountRolesAction(formData: FormData) {
  const actor = await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const userId = formData.get("userId");
  const pegawaiId = formData.get("pegawaiId");
  if (typeof userId !== "string" || typeof pegawaiId !== "string") {
    throw new ValidationError("Parameter akun tidak valid.", []);
  }

  const roles = parseRoles(formData, actor.user.role);
  const user = await prisma.user.findFirst({
    where: { id: userId, pegawaiId, deletedAt: null },
    select: { id: true, activeRole: true, roles: { select: { role: true } } },
  });
  if (!user) throw new NotFoundError("Akun tidak ditemukan.");
  if (
    actor.user.role !== AppRole.SUPER_ADMIN &&
    user.roles.some((row) => !canManageRole(actor.user.role, row.role))
  ) {
    throw new AuthorizationError();
  }

  const activeRole = defaultActiveRole(roles, user.activeRole);
  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: user.id } });
    await tx.userRole.createMany({
      data: roles.map((role) => ({ userId: user.id, role })),
    });
    await tx.user.update({
      where: { id: user.id },
      data: { activeRole },
    });
    await tx.auditLog.create({
      data: {
        entity: "user_role",
        entityId: user.id,
        action: "UPDATE",
        actorId: actor.user.id,
        before: {
          activeRole: user.activeRole,
          roles: user.roles.map((row) => row.role),
        },
        after: { activeRole, roles },
        catatan: "Role akun pegawai diperbarui",
      },
    });
  });

  revalidatePath("/pegawai/status-data");
  revalidatePath("/sistem/pengguna");

  // Peringatan lunak: KEPALA tanpa kopling ke UnitKerja.kepalaId membuat
  // fitur KEPALA tampil kosong senyap. Bukan error keras — Plt/pjs harus
  // tetap bisa diberi role sebelum kopling ditetapkan.
  if (roles.includes(AppRole.KEPALA)) {
    const isKepalaSatker = await prisma.unitKerja.findFirst({
      where: { kepalaId: pegawaiId, deletedAt: null },
      select: { id: true },
    });
    if (!isKepalaSatker) {
      redirect(
        `/pegawai/${pegawaiId}?akunWarning=${encodeURIComponent(KEPALA_COUPLING_WARNING)}#akses-akun`
      );
    }
  }

  revalidatePath(`/pegawai/${pegawaiId}`);
}
