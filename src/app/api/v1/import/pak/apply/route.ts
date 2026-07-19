import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { readImportFile } from "../../_shared";
import { applyPakUploadPlan, buildPakUploadPlan } from "../_service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const payload = await readImportFile(req);
    const { preview, plan } = await buildPakUploadPlan(payload);
    if (!preview.canApply) {
      throw new ValidationError("Impor PAK masih memiliki blocker.", preview.blockers);
    }

    const result = await applyPakUploadPlan(plan, session.user.id);
    revalidatePath("/kenaikan-pangkat");
    revalidatePath("/kenaikan-pangkat/pegawai");
    revalidatePath("/pegawai/status-data");

    return ok({
      kind: "PAK",
      fileName: payload.fileName,
      summary: preview.summary,
      applied: !result.alreadyApplied,
      alreadyApplied: result.alreadyApplied,
      batchId: result.batchId,
      imported: result.imported,
      unchanged: result.unchanged,
    });
  });
}
