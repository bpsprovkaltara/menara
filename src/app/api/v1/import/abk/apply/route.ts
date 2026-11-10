import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { readImportFileFromFormData } from "../../_shared";
import { applyAbkUploadPlan } from "../_service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();
    const formData = await req.formData().catch(() => null);
    const payload = await readImportFileFromFormData(formData);
    const preview = await applyAbkUploadPlan(payload, formData?.get("planDigest"));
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
