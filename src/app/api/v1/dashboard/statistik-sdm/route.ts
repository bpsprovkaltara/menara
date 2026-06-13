/**
 * Modul: API: /api/v1/dashboard/statistik-sdm
 * Tanggung jawab: Route handler REST; auth + use case.
 */

import { NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { resolveRingkasanStatistikSDMUseCase } from "@/application/composition/dashboard";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ringkasan statistik SDM untuk dashboard. */
export async function GET() {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const useCase = resolveRingkasanStatistikSDMUseCase();
    const data = unwrap(await useCase.execute());

    return ok(data);
  });
}
