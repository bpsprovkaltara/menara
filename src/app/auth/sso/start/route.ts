import type { NextRequest } from "next/server";
import { isAccountsSsoEnabled, withAccountsDeadline } from "@/infrastructure/auth/accounts-sso";
import { isDocumentNavigation, startSso } from "@/infrastructure/auth/sso-flow";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";

/** Mulai masuk lewat Accounts: `mode=silent` memeriksa sesi tanpa interaksi, selain itu redirect biasa. */
export async function GET(req: NextRequest) {
  // Router Next.js mengulang sebagai navigasi penuh bila balasannya bukan RSC.
  if (!isDocumentNavigation(req)) return new Response(null, { status: 204 });
  if (!isAccountsSsoEnabled()) return new Response(null, { status: 302, headers: { location: "/login?local=1" } });
  const query = req.nextUrl.searchParams;
  return withAccountsDeadline(() =>
    startSso({
      mode: query.get("mode") === "silent" ? "silent" : "redirect",
      next: sanitizeInternalPath(query.get("next")),
      retried: false,
    }),
  );
}
