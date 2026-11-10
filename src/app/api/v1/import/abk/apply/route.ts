import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { readImportFileFromFormData } from "../../_shared";
import { ConflictError } from "@/core/errors/domain-error";
import { applyAbkUploadPlan, buildAbkUploadPlan } from "../_service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();
    const formData = await req.formData().catch(() => null);
    const payload = await readImportFileFromFormData(formData);
    const { preview, plan, parsed, mappingDigest } = await buildAbkUploadPlan(payload);
    if (formData?.get("planDigest") !== preview.planDigest) {
      throw new ConflictError("Data atau berkas berubah. Buat preview baru sebelum menerapkan ABK.");
    }
    if (!preview.canApply) {
      throw new ValidationError("Impor ABK masih memiliki blocker.", preview.blockers);
    }

    await applyAbkUploadPlan(plan, parsed, mappingDigest);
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
