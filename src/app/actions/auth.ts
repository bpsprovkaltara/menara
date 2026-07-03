"use server";

import { redirect } from "next/navigation";
import { signOut, auth, updateSession } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { AuthorizationError, AuthenticationError } from "@/core/errors/domain-error";
import {
  defaultActiveRole,
  isAppRole,
  normalizeOwnedRoles,
  roleHomePath,
} from "@/shared/lib/roles";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function switchRoleAction(formData: FormData) {
  const session = await auth();
  if (!session) throw new AuthenticationError();

  const requestedRole = formData.get("role");
  if (!isAppRole(requestedRole)) throw new AuthorizationError();

  const user = await prisma.user.findFirst({
    where: { id: session.user.id, deletedAt: null, isActive: true },
    select: {
      id: true,
      activeRole: true,
      pegawaiId: true,
      roles: { select: { role: true } },
    },
  });

  if (!user) throw new AuthenticationError();

  const roles = normalizeOwnedRoles(
    user.roles.map((row) => row.role),
    user.pegawaiId != null
  );
  if (!roles.includes(requestedRole)) throw new AuthorizationError();

  const activeRole = defaultActiveRole(roles, requestedRole);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { activeRole },
    });
    await tx.auditLog.create({
      data: {
        entity: "user_role",
        entityId: user.id,
        action: "UPDATE",
        actorId: user.id,
        before: { activeRole: user.activeRole },
        after: { activeRole },
        catatan: "Switch profil aktif",
      },
    });
  });

  await updateSession({ user: { role: activeRole } });
  redirect(roleHomePath(activeRole));
}
