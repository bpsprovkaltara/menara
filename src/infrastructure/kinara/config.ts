/**
 * Konfigurasi klien Kinara dari environment. Salah satu kosong = fitur mati dengan
 * tenang (tanpa panggilan keluar). Nilai kunci tidak pernah dikembalikan ke luar modul ini
 * selain ke klien HTTP.
 */
import { KinaraTimHttpClient } from "./KinaraTimHttpClient";

export function bacaKonfigurasiKinara(env: Record<string, string | undefined> = process.env) {
  const baseUrl = env.KINARA_BASE_URL?.trim();
  const apiKey = env.KINARA_SYNC_API_KEY?.trim();
  return baseUrl && apiKey && urlAman(baseUrl) ? { baseUrl, apiKey } : null;
}

// Kunci Bearer tidak boleh lewat cleartext: wajib https, kecuali loopback.
export function urlAman(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname));
  } catch {
    return false;
  }
}

export function buatKlienKinaraDariEnv(env: Record<string, string | undefined> = process.env) {
  const cfg = bacaKonfigurasiKinara(env);
  return cfg ? new KinaraTimHttpClient(cfg) : null;
}
