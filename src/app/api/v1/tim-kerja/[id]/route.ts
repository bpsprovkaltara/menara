/**
 * Modul: API: /api/v1/tim-kerja/[id]
 * Tanggung jawab: Route handler REST GET/PATCH/DELETE. GET: dashboard read +
 * object-level scope (tim di luar subtree → 404, bukan 403, spec §9.2).
 * PATCH/DELETE: requireWrite.
 */

import { NextRequest } from "next/server";
import {
  requireDashboardRead,
  requireWrite,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import {
  resolveGetTimKerjaUseCase,
  resolveUpdateTimKerjaUseCase,
  resolveDeleteTimKerjaUseCase,
} from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { updateTimKerjaSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

function parsePada(req: NextRequest): Date | undefined {
  const raw = req.nextUrl.searchParams.get("pada");
  if (!raw) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new ValidationError("Format tanggal pada YYYY-MM-DD");
  }
  return new Date(`${raw}T00:00:00.000Z`);
}

/** GET — Detail tim + anggota berlaku-pada + anomali. */
export async function GET(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireDashboardRead();
    const { id } = await ctx.params;
    const pada = parsePada(req);
    const unitKerjaIds = await resolveUnitScopeForSession(session);

    const useCase = resolveGetTimKerjaUseCase();
    const out = unwrap(await useCase.execute({ id, pada, unitKerjaIds }));

    return ok({
      tim: out.tim.toJSON(),
      anggota: out.anggota,
    });
  });
}

/** PATCH — Memperbarui tim (nama/deskripsi/cakupan/slot/masa aktif; fungsiTimId immutable). */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await ctx.params;

    const body = await req.json().catch(() => null);
    const parsed = updateTimKerjaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdateTimKerjaUseCase();
    const tim = unwrap(await useCase.execute({ id, ...parsed.data }));

    return ok(tim.toJSON());
  });
}

/** DELETE — Menghapus (soft) tim. Masih ada anggota aktif → 409. */
export async function DELETE(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await ctx.params;

    const useCase = resolveDeleteTimKerjaUseCase();
    unwrap(await useCase.execute({ id }));

    return noContent();
  });
}
