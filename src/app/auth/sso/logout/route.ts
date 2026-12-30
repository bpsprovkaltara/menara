import type { NextRequest } from "next/server";
import { isDocumentNavigation, isOwnOrigin, logout } from "@/infrastructure/auth/sso-flow";

/** Tombol Keluar. GET biasa (kontrak SSO); prefetch dan situs lain ditolak supaya tidak bisa mengeluarkan pengguna. */
export async function GET(req: NextRequest) {
  if (!isDocumentNavigation(req)) return new Response(null, { status: 204 });
  if (!isOwnOrigin(req)) return new Response(null, { status: 302, headers: { location: "/" } });
  return logout(req);
}
