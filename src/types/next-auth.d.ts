import { AppRole } from "@/generated/prisma/client";
import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: AppRole;
      roles: AppRole[];
      pegawaiId: string | null;
    };
  }

  interface User {
    id?: string;
    role?: AppRole;
    roles?: AppRole[];
    pegawaiId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: AppRole;
    roles?: AppRole[];
    pegawaiId?: string | null;
    authMethod?: "sso";
    /** Batas absolut sesi SSO (epoch ms), tidak pernah diperbarui. */
    ssoExpiresAt?: number;
    /** Petunjuk keluar untuk Accounts; tidak pernah masuk objek sesi. */
    idToken?: string;
  }
}
