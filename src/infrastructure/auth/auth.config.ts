import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/infrastructure/database/prisma/client";
import { BunPasswordHasher } from "./BunPasswordHasher";
import { AppRole } from "@/generated/prisma/client";
import {
  defaultActiveRole,
  isAppRole,
  normalizeOwnedRoles,
} from "@/shared/lib/roles";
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

        const { email, password } = parsed.data;

        const user = await prisma.user.findFirst({
          where: { email, deletedAt: null, isActive: true },
          select: {
            id: true,
            email: true,
            name: true,
            activeRole: true,
            password: true,
            pegawaiId: true,
            roles: {
              select: { role: true },
            },
          },
        });

        if (!user) {
          // Jalankan compare dummy agar waktu respons seragam (anti user-enumeration).
          await passwordHasher.verify(password, DUMMY_PASSWORD_HASH);
          return null;
        }

        const valid = await passwordHasher.verify(password, user.password);
        if (!valid) return null;

        const roles = normalizeOwnedRoles(
          user.roles.map((row) => row.role),
          user.pegawaiId != null
        );
        const activeRole = defaultActiveRole(roles, user.activeRole);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: activeRole,
          roles,
          pegawaiId: user.pegawaiId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: AppRole }).role;
        token.roles = (user as { roles?: AppRole[] }).roles ?? [];
        token.pegawaiId = (user as { pegawaiId?: string | null }).pegawaiId ?? null;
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
