import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiSyncStore } from "@/infrastructure/database/repositories/PrismaPegawaiSyncStore";
import { requireWrite } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { AuthorizationError } from "@/core/errors/domain-error";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { maskSensitiveImportValue, readImportFileFromFormData } from "@/app/api/v1/import/_shared";
import { resolvePasswordHasher } from "@/application/composition/auth";
import { applyPegawaiSync } from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";
import {
  MAX_PEGAWAI_SYNC_FILE_SIZE,
  parseSyncMode,
  requiredDigest,
  validateWorkbookSignature,
} from "../_shared";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const formData = await req.formData().catch(() => null);
    const payload = await readImportFileFromFormData(formData, {
      maxFileSize: MAX_PEGAWAI_SYNC_FILE_SIZE,
    });
    validateWorkbookSignature(payload.buffer);
    const mode = parseSyncMode(formData?.get("mode") ?? null);
    if (mode === "FULL_SNAPSHOT" && session.user.role !== AppRole.SUPER_ADMIN) {
      throw new AuthorizationError("Mode snapshot penuh hanya untuk Super Admin.");
    }
    const result = await applyPegawaiSync(new PrismaPegawaiSyncStore(prisma), {
      buffer: payload.buffer,
      fileSha256: payload.sha256,
      mode,
      expectedPlanDigest: requiredDigest(formData?.get("planDigest") ?? null),
      confirmFullSnapshot: formData?.get("confirmFullSnapshot") === "true",
      actorId: session.user.id,
      passwordHasher: resolvePasswordHasher(),
    });
    revalidatePath("/pegawai");
    revalidatePath("/pegawai/status-data");
    return ok(maskSensitiveImportValue({ kind: "PEGAWAI", fileName: payload.fileName, applied: true, ...result }));
  });
}
