import type { ReactNode } from "react";
import { AppRole } from "@/generated/prisma/enums";
import type { Session } from "next-auth";

export function RoleGuard({
  allow,
  session,
  children,
}: {
  allow: AppRole[];
  session: Session;
  children: ReactNode;
}) {
  if (!allow.includes(session.user.role)) return null;
  return <>{children}</>;
}
