import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveKelolaPemetaanNama } from "@/application/composition/abk-name-mapping";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ValidationError } from "@/core/errors/domain-error";
import { abkNameMappingSchema } from "@/shared/validations/abk-name-mapping.validation";

export async function GET() { return withErrorMapping(async () => {
  await requireWrite();
  return ok(unwrap(await resolveKelolaPemetaanNama().list()));
}); }
export async function POST(req: NextRequest) { return withErrorMapping(async () => {
  const session = await requireWrite();
  const parsed = abkNameMappingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ValidationError("Pemetaan tidak valid.", parsed.error.issues);
  return created(unwrap(await resolveKelolaPemetaanNama().save(null, parsed.data, session.user.id)));
}); }
