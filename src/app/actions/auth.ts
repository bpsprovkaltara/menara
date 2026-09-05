"use server";

import { redirect } from "next/navigation";
import { signOut, auth, updateSession } from "@/infrastructure/auth";
import { resolveSwitchActiveRoleUseCase } from "@/application/composition/auth";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AuthorizationError, AuthenticationError } from "@/core/errors/domain-error";
import { isAppRole, roleHomePath } from "@/shared/lib/roles";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function switchRoleAction(formData: FormData) {
  const session = await auth();
  if (!session) throw new AuthenticationError();

  const requestedRole = formData.get("role");
  if (!isAppRole(requestedRole)) throw new AuthorizationError();

  const { activeRole } = unwrap(
    await resolveSwitchActiveRoleUseCase().execute({
      userId: session.user.id,
      requestedRole,
    })
  );

  await updateSession({ user: { role: activeRole } });
  redirect(roleHomePath(activeRole));
}
