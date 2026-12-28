import { createHash, timingSafeEqual } from "node:crypto";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** `Authorization: Bearer $CRON_SECRET`. Secret kosong selalu ditolak. */
export function cronBerizin(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization");
  if (!secret || !header?.startsWith("Bearer ")) return false;
  // Hash dulu agar panjang sama; perbandingan waktu-konstan.
  return timingSafeEqual(sha(header.slice(7)), sha(secret));
}
