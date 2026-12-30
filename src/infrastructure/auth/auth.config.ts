import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/infrastructure/database/prisma/client";
import { BunPasswordHasher } from "./BunPasswordHasher";
import { AppRole, AuditAction, type Prisma } from "@/generated/prisma/client";
import {
  defaultActiveRole,
  isAppRole,
  normalizeOwnedRoles,
  SESSION_ELIGIBLE_PEGAWAI_STATUSES,
} from "@/shared/lib/roles";
import { isPasswordEmergencyOnly } from "@/shared/config/accounts-sso";
import { accountsProvider, isAccountsSsoEnabled, verifiedMenaraId } from "./accounts-sso";
import { z } from "zod";

const passwordHasher = new BunPasswordHasher();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/**
 * Hash bcrypt konstan (cost 12) untuk path "user tidak ada". Tetap menjalankan
 * `passwordHasher.verify` agar waktu respons login seragam antara email tak terdaftar
 * dan password salah — menutup user-enumeration via timing.
 */
const DUMMY_PASSWORD_HASH =
  "$2b$12$W1m6JZboBbRZohKC7VEy6uQkQKu4pYmJ0guNwYH8WcmTxvPREIM7u";

/** Umur sesi SSO sejak masuk, selaras dengan sesi Accounts. */
const SSO_SESSION_MS = 12 * 60 * 60 * 1000;

const authUserSelect = {
  id: true,
  email: true,
  name: true,
  activeRole: true,
  pegawaiId: true,
  roles: { select: { role: true } },
} satisfies Prisma.UserSelect;

/** Data pengguna yang dibawa ke JWT saat masuk, sama untuk kata sandi dan SSO. */
function toAuthUser(user: Prisma.UserGetPayload<{ select: typeof authUserSelect }>) {
  const roles = normalizeOwnedRoles(
    user.roles.map((row) => row.role),
    user.pegawaiId != null
  );
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: defaultActiveRole(roles, user.activeRole),
    roles,
    pegawaiId: user.pegawaiId,
  };
}

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const emergencyOnly = isAccountsSsoEnabled() && isPasswordEmergencyOnly();
        const { email, password } = parsed.data;

        const user = await prisma.user.findFirst({
          where: { email, deletedAt: null, isActive: true },
          select: { ...authUserSelect, password: true },
        });

        // Jalankan compare dummy bila user tidak ada, dan periksa kebijakan darurat sesudahnya agar waktu respons seragam.
        const valid = await passwordHasher.verify(password, user?.password ?? DUMMY_PASSWORD_HASH);
        if (!valid || !user || (emergencyOnly && user.pegawaiId !== null)) return null;

        return toAuthUser(user);
      },
    }),
    ...(isAccountsSsoEnabled() ? [accountsProvider()] : []),
  ],
  events: {
    // Sesudah sesi terbit, jadi masuk yang gagal di tengah jalan tidak tercatat.
    async signIn({ user, account }) {
      if (account?.provider === "credentials" && isAccountsSsoEnabled() && user.id) {
        await prisma.auditLog.create({
          data: {
            entity: "user",
            entityId: user.id,
            action: AuditAction.STATUS,
            actorId: user.id,
            after: { event: "emergency_local_login" },
            catatan: "emergency_local_login",
          },
        });
      }
    },
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "accounts") return true;
      const menaraId = await verifiedMenaraId(account.id_token ?? "");
      // `menara_id` adalah ID Pegawai; email dan sub tidak pernah dipakai mencocokkan.
      const dbUser =
        menaraId &&
        (await prisma.user.findFirst({
          where: {
            pegawaiId: menaraId,
            isActive: true,
            deletedAt: null,
            pegawai: { deletedAt: null, status: { in: [...SESSION_ELIGIBLE_PEGAWAI_STATUSES] } },
          },
          select: authUserSelect,
        }));
      // Tidak pernah membuat akun saat masuk.
      if (!dbUser) return "/login?sso_error=no_access";
      // Auth.js meneruskan objek `user` yang sama ke callback `jwt`.
      Object.assign(user, toAuthUser(dbUser));
      return true;
    },
    async jwt({ token, user, account, trigger, session }) {
      // `maxAge` Auth.js diperpanjang setiap sesi dibaca. Batas absolut diperiksa di sini
      // karena proxy dan guard sama-sama lewat callback ini; `null` menghapus cookie sesi.
      if (typeof token.ssoExpiresAt === "number" && Date.now() >= token.ssoExpiresAt) return null;
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: AppRole }).role;
        token.roles = (user as { roles?: AppRole[] }).roles ?? [];
        token.pegawaiId = (user as { pegawaiId?: string | null }).pegawaiId ?? null;
        if (account?.provider === "accounts") {
          token.authMethod = "sso";
          token.ssoExpiresAt = Date.now() + SSO_SESSION_MS;
          // Petunjuk keluar untuk Accounts. Jangan pernah disalin ke objek sesi.
          token.idToken = account.id_token;
        }
      }
      if (trigger === "update") {
        const requestedRole = (session as { user?: { role?: unknown }; role?: unknown })
          ?.user?.role ?? (session as { role?: unknown })?.role;
        const roles = Array.isArray(token.roles) ? (token.roles as AppRole[]) : [];
        if (isAppRole(requestedRole) && roles.includes(requestedRole)) {
          token.role = requestedRole;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as AppRole;
        session.user.roles = (token.roles as AppRole[] | undefined) ?? [];
        session.user.pegawaiId = (token.pegawaiId as string | null) ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
};
