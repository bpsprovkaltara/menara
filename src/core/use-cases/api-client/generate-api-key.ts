import { createHash, randomBytes } from "node:crypto";

// Key hanya ada di memori satu kali: dikembalikan ke pembuatnya, lalu hanya
// hash-nya yang disimpan. Tidak ada jalur pemulihan — itu memang tujuannya.

const PREFIX = "mnr_";
const PREFIX_LENGTH = 12;

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): { key: string; keyHash: string; keyPrefix: string } {
  const key = `${PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, keyHash: hashApiKey(key), keyPrefix: key.slice(0, PREFIX_LENGTH) };
}
