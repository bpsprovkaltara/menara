import { describe, expect, test } from "vitest";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";

// Adapter asli di bawah Bun (Vitest project unit, `bun --bun`), bukan mock.
const hasher = new BunPasswordHasher(4);
const comparePassword = (password: string, hash: string) => hasher.verify(password, hash);

// Dibuat dengan bcryptjs 3 (cost 10) sebelum migrasi ke Bun.password.
const long = "a".repeat(80);
const fixtures = [
  ["Pegawai123!", "$2b$10$ojUz7l8OiiCg/JRemzp1AuVnAuDrksricjaPGcdzhGOPji/wxdh2q"],
  ["Pegawai123!", "$2a$10$ojUz7l8OiiCg/JRemzp1AuVnAuDrksricjaPGcdzhGOPji/wxdh2q"],
  ["kata sandi ünïcödé 🔐", "$2b$10$Yew5Hl2FSGqkzaoGjPtzJ.fuPy7yzCpkPQBEO33HCeiTxZwuddp0W"],
  [long, "$2b$10$wLJjQXbIxNRT36b6vzK3nuGpL5JyY3G/VrSeb3/j9mOaBBJWEHmZS"],
] as const;

describe("BunPasswordHasher", () => {
  test.each(fixtures)("memverifikasi hash bcryptjs lama untuk %j", async (password, hash) => {
    await expect(comparePassword(password, hash)).resolves.toBe(true);
    await expect(comparePassword("salah", hash)).resolves.toBe(false);
  });

  test("hanya 72 byte pertama yang dihitung, seperti bcryptjs", async () => {
    const hash = fixtures[3][1];
    await expect(comparePassword("a".repeat(72), hash)).resolves.toBe(true);
    await expect(comparePassword("a".repeat(71), hash)).resolves.toBe(false);
  });

  test("hash baru berformat bcrypt dan terverifikasi", async () => {
    const hash = await hasher.hash("rahasia");
    expect(hash).toMatch(/^\$2[ab]\$04\$/);
    await expect(comparePassword("rahasia", hash)).resolves.toBe(true);
    await expect(comparePassword("rahasia salah", hash)).resolves.toBe(false);
  });
});
