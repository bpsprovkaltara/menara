// Membuat API client untuk aplikasi konsumen sync.
// Pakai: pnpm tsx prisma/create-api-client.ts <nama-client> [scope ...]
// Contoh: pnpm tsx prisma/create-api-client.ts capaian-kinerja pegawai:read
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
  const effectiveScopes = scopes.length > 0 ? scopes : ["pegawai:read"];

  const client = await prisma.apiClient.upsert({
    where: { name },
    update: { keyHash, scopes: effectiveScopes, isActive: true },
    create: { name, keyHash, scopes: effectiveScopes },
  });

  console.log(`API client "${client.name}" dibuat/diperbarui.`);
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
