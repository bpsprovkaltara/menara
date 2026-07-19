import { NextRequest } from "next/server";
import { AppRole } from "@/generated/prisma/client";
import { requireRole } from "@/shared/lib/authz";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { readImportFile } from "../../_shared";
import { buildAbkUploadPlan } from "../_service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
    const payload = await readImportFile(req);
    const { preview } = await buildAbkUploadPlan(payload);
    return ok(preview);
  });
}
