import type { ReactNode } from "react";
import { AdminRole } from "@/generated/prisma/client";
import type { Session } from "next-auth";

export function RoleGuard({
  allow,
  session,
  children,
}: {
  allow: AdminRole[];
  session: Session;
  children: ReactNode;
}) {
  if (!allow.includes(session.user.role)) return null;
  return <>{children}</>;
}
