/**
 * Modul: HTTP adapter: with-error-mapping.ts
 * Tanggung jawab: HOF try/catch untuk route API; delegasi ke mapErrorToHttp.
 */

import "@/shared/validations/zod-locale";
import { NextResponse } from "next/server";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";

type Handler = () => Promise<NextResponse>;

/** Adapter HTTP: withErrorMapping. */
export async function withErrorMapping(handler: Handler): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return mapErrorToHttp(error);
  }
}
