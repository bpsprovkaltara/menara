/**
 * Modul: API: /api/v1/usulan-kenaikan-pangkat/[id]
 * Tanggung jawab: GET satu usulan; PATCH update/transisi status; DELETE hapus.
 */

import { NextRequest } from "next/server";
import {
  requireHrRead,
  requireWrite,
  requireRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  resolveUsulanKenaikanPangkatRepository,
  resolveUpdateUsulanUseCase,
  resolveUbahStatusUsulanUseCase,
  resolveDeleteUsulanUseCase,
} from "@/application/composition/usulan-kp";
import { ValidationError } from "@/application/errors/ValidationError";
import { NotFoundError } from "@/core/errors/domain-error";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import {
  updateUsulanSchema,
  ubahStatusUsulanSchema,
} from "@/shared/validations/usulan-kp.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Satu usulan kenaikan pangkat. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireHrRead();
    const { id } = await params;
    const usulan = await resolveUsulanKenaikanPangkatRepository().findById(id);
    if (!usulan) throw new NotFoundError(`Usulan "${id}" tidak ditemukan.`);
    return ok(usulan.toJSON());
  });
}

/** PATCH — Edit field atau transisi status.
 *  Body dengan `statusUsulan` → UbahStatusUsulan (gating enforced).
 *  Body tanpa `statusUsulan` → UpdateUsulan (edit fields).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const { id } = await params;
    const body = await req.json().catch(() => null);

    // Discriminate on presence of statusUsulan — transisi status vs. edit field.
    if (body && typeof body === "object" && "statusUsulan" in body) {
      const session = await requireRole([
        AppRole.SUPER_ADMIN,
        AppRole.ADMIN,
        AppRole.KEPALA,
      ]);
      const parsed = ubahStatusUsulanSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError("Validation failed", parsed.error.issues);
      }
      const actorAllowedUnitIds = await resolveUnitScopeForSession(session);
      const updated = unwrap(
        await resolveUbahStatusUsulanUseCase().execute({
          id,
          ...parsed.data,
          updatedBy: session.user.id,
          actorRole: session.user.role,
          actorAllowedUnitIds,
        })
      );
      return ok(updated.toJSON());
    }

    const session = await requireWrite();
    const parsed = updateUsulanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const updated = unwrap(
      await resolveUpdateUsulanUseCase().execute({
        id,
        ...parsed.data,
        updatedBy: session.user.id,
      })
    );
    return ok(updated.toJSON());
  });
}

/** DELETE — Hapus usulan. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;
    unwrap(await resolveDeleteUsulanUseCase().execute(id));
    return noContent();
  });
}
