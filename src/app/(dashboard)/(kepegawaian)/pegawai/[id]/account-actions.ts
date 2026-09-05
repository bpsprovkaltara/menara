"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AppRole } from "@/generated/prisma/enums";
import {
  resolveCreatePegawaiAccountUseCase,
  resolveTogglePegawaiAccountStatusUseCase,
  resolveResetPegawaiAccountPasswordUseCase,
  resolveUpdatePegawaiAccountRolesUseCase,
} from "@/application/composition/pegawai";
import { requireRole } from "@/shared/lib/authz";
import { hashPassword } from "@/shared/utils/password";
import {
  canManageRole,
  defaultActiveRole,
  isAppRole,
  normalizeOwnedRoles,
} from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AuthorizationError, ValidationError } from "@/core/errors/domain-error";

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

const KEPALA_COUPLING_WARNING =
  "Role KEPALA diberikan, tetapi pegawai ini belum ditetapkan sebagai kepala satker mana pun. Fitur KEPALA akan tampil kosong sampai ditetapkan lewat Peta Jabatan.";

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

  unwrap(
    await resolveCreatePegawaiAccountUseCase().execute({
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash: await hashPassword(parsed.data.password),
      pegawaiId: parsed.data.pegawaiId,
      roles,
      activeRole,
      actorId: actor.user.id,
    })
  );

  revalidatePath(`/pegawai/${parsed.data.pegawaiId}`);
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

  unwrap(
    await resolveTogglePegawaiAccountStatusUseCase().execute({
      userId: parsed.data.userId,
      pegawaiId: parsed.data.pegawaiId,
      isActive: parsed.data.isActive,
      actorRole: actor.user.role,
      actorId: actor.user.id,
    })
  );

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

  unwrap(
    await resolveResetPegawaiAccountPasswordUseCase().execute({
      userId: parsed.data.userId,
      pegawaiId: parsed.data.pegawaiId,
      passwordHash: await hashPassword(parsed.data.password),
      actorRole: actor.user.role,
      actorId: actor.user.id,
    })
  );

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
  const { needsKepalaCouplingWarning } = unwrap(
    await resolveUpdatePegawaiAccountRolesUseCase().execute({
      userId,
      pegawaiId,
      roles,
      actorRole: actor.user.role,
      actorId: actor.user.id,
    })
  );

  revalidatePath("/pegawai/status-data");
  revalidatePath("/sistem/pengguna");

  // Peringatan lunak: KEPALA tanpa kopling ke UnitKerja.kepalaId membuat
  // fitur KEPALA tampil kosong senyap. Bukan error keras — Plt/pjs harus
  // tetap bisa diberi role sebelum kopling ditetapkan.
  if (needsKepalaCouplingWarning) {
    redirect(
      `/pegawai/${pegawaiId}?akunWarning=${encodeURIComponent(KEPALA_COUPLING_WARNING)}#akses-akun`
    );
  }

  revalidatePath(`/pegawai/${pegawaiId}`);
}
