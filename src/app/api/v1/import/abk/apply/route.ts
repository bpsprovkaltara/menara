import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { readImportFile } from "../../_shared";
import { applyAbkUploadPlan, buildAbkUploadPlan } from "../_service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();
    const payload = await readImportFile(req);
    const { preview, plan } = await buildAbkUploadPlan(payload);
    if (!preview.canApply) {
      throw new ValidationError("Impor ABK masih memiliki blocker.", preview.blockers);
    }

    await applyAbkUploadPlan(plan);
    revalidatePath("/perencanaan");
    revalidatePath("/perencanaan/peta-jabatan");
    revalidatePath("/pegawai/status-data");

    return ok({
      kind: "ABK",
      fileName: payload.fileName,
      summary: preview.summary,
      applied: true,
    });
  });
}
