import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveKelolaPemetaanNama } from "@/application/composition/abk-name-mapping";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ValidationError } from "@/core/errors/domain-error";
import { abkNameMappingSchema, deleteAbkNameMappingSchema } from "@/shared/validations/abk-name-mapping.validation";

type Context = { params: Promise<{ id: string }> };
export async function PUT(req: NextRequest, ctx: Context) { return withErrorMapping(async () => {
  const session = await requireWrite();
  const parsed = abkNameMappingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ValidationError("Pemetaan tidak valid.", parsed.error.issues);
  return ok(unwrap(await resolveKelolaPemetaanNama().save((await ctx.params).id, parsed.data, session.user.id)));
}); }
export async function DELETE(req: NextRequest, ctx: Context) { return withErrorMapping(async () => {
  const session = await requireWrite();
  const parsed = deleteAbkNameMappingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ValidationError("Alasan penghapusan wajib diisi.", parsed.error.issues);
  unwrap(await resolveKelolaPemetaanNama().remove((await ctx.params).id, parsed.data.alasan, session.user.id));
  return noContent();
}); }
