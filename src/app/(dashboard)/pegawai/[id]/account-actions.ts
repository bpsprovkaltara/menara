"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRole, AppRole } from "@/generated/prisma/client";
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
    select: { id: true, userAkun: { select: { id: true } } },
  });
  if (!pegawai) throw new NotFoundError("Pegawai tidak ditemukan.");
  if (pegawai.userAkun) throw new ConflictError("Pegawai sudah memiliki akun.");

  const created = await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      password: await hashPassword(parsed.data.password),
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
  await prisma.auditLog.create({
    data: {
      entity: "user_role",
      entityId: created.id,
      action: "CREATE",
      actorId: actor.user.id,
      after: { roles, activeRole },
      catatan: "Akun pegawai dibuat",
    },
  });

  revalidatePath(`/pegawai/${pegawai.id}`);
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

  revalidatePath(`/pegawai/${pegawaiId}`);
}
