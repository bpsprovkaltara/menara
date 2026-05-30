import { AdminRole } from "@/generated/prisma/client";
import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: AdminRole;
      pegawaiId: string | null;
    };
  }

  interface User {
    id?: string;
    role?: AdminRole;
    pegawaiId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: AdminRole;
    pegawaiId?: string | null;
  }
}
