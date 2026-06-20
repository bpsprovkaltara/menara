import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/infrastructure/database/prisma/client";
import { comparePassword } from "@/shared/utils/password";
import { AdminRole } from "@/generated/prisma/client";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/**
 * Hash bcrypt konstan (cost 12) untuk path "user tidak ada". Tetap menjalankan
 * `comparePassword` agar waktu respons login seragam antara email tak terdaftar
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
            role: true,
            password: true,
            pegawaiId: true,
          },
        });

        if (!user) {
          // Jalankan compare dummy agar waktu respons seragam (anti user-enumeration).
          await comparePassword(password, DUMMY_PASSWORD_HASH);
          return null;
        }

        const valid = await comparePassword(password, user.password);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          pegawaiId: user.pegawaiId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: AdminRole }).role;
        token.pegawaiId = (user as { pegawaiId?: string | null }).pegawaiId ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as AdminRole;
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
