// Membuat API client untuk aplikasi konsumen sync.
// Pakai: pnpm tsx prisma/create-api-client.ts <nama-client> [scope ...]
// Contoh: pnpm tsx prisma/create-api-client.ts capaian-kinerja pegawai:read
//
// UI `/sistem/api-client` (SUPER_ADMIN) adalah jalur utama untuk menerbitkan,
// memutar, dan mencabut key. Script ini hanya untuk keadaan darurat saat UI
// atau login SUPER_ADMIN tak bisa dipakai — sengaja create-only (bukan
// upsert) agar tidak bisa menimpa key maupun menghidupkan kembali client yang
// sudah dicabut lewat jalur bayangan di luar use case. Untuk mengganti key
// client yang sudah ada, pakai fitur rotate di UI.
import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

async function main() {
  const [name, ...scopes] = process.argv.slice(2);
  if (!name) {
    console.error(
      "Pakai: pnpm tsx prisma/create-api-client.ts <nama-client> [scope ...]"
    );
    process.exit(1);
  }

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });

  const key = `mnr_${randomBytes(32).toString("base64url")}`;
  const keyHash = createHash("sha256").update(key).digest("hex");
  const keyPrefix = key.slice(0, 12);
  const effectiveScopes = scopes.length > 0 ? scopes : ["pegawai:read"];

  const client = await prisma.apiClient.create({
    data: { name, keyHash, keyPrefix, scopes: effectiveScopes },
  });

  console.log(`API client "${client.name}" dibuat.`);
  console.log(`Scopes : ${client.scopes.join(", ")}`);
  console.log(`API key: ${key}`);
  console.log(
    "Simpan key ini sekarang — hanya hash yang tersimpan di database."
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
