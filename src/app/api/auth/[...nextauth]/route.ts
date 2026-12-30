import type { NextRequest } from "next/server";
import { handlers } from "@/infrastructure/auth";
import { isAccountsSsoEnabled, withAccountsDeadline } from "@/infrastructure/auth/accounts-sso";
import { finishSso } from "@/infrastructure/auth/sso-flow";

export const { POST } = handlers;

export async function GET(req: NextRequest) {
  return isAccountsSsoEnabled() && req.nextUrl.pathname === "/api/auth/callback/accounts"
    ? withAccountsDeadline(() => finishSso(req, () => handlers.GET(req)))
    : handlers.GET(req);
}
