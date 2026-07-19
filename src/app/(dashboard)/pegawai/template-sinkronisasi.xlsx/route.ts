import { NextResponse } from "next/server";
import { AppRole } from "@/generated/prisma/client";
import { requireRole } from "@/shared/lib/authz";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { buildPegawaiSyncTemplate } from "@/infrastructure/pegawai/build-pegawai-sync-template";

export const runtime = "nodejs";

export async function GET() {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
    const buffer = buildPegawaiSyncTemplate();
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="template-sinkronisasi-pegawai.xlsx"',
        "Cache-Control": "private, max-age=3600",
      },
    });
  });
}
