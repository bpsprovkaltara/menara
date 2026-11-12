/**
 * Padanan helper Vitest yang tidak ada di `bun:test` (ADR 0003). Eksplisit,
 * bukan monkeypatch `vi`, supaya TypeScript dan pembaca tahu asalnya.
 */
import { describe, it } from "bun:test";

/** Padanan `vi.hoisted`: mock.module Bun memakai live binding, jadi cukup dijalankan. */
export const hoisted = <T>(fn: () => T): T => fn();

const envAsli = new Map<string, string | undefined>();
/** Padanan `vi.stubEnv`; pulihkan dengan `unstubAllEnvs()`. */
export function stubEnv(nama: string, nilai: string): void {
  if (!envAsli.has(nama)) envAsli.set(nama, process.env[nama]);
  process.env[nama] = nilai;
}
export function unstubAllEnvs(): void {
  for (const [nama, asli] of envAsli) {
    if (asli === undefined) delete process.env[nama];
    else process.env[nama] = asli;
  }
  envAsli.clear();
}

/** Padanan `describe.runIf(kondisi)`. */
export const describeRunIf = (kondisi: unknown) => (kondisi ? describe : describe.skip);
/** Padanan `it.runIf(kondisi)`. */
export const itRunIf = (kondisi: unknown) => (kondisi ? it : it.skip);

/**
 * Padanan sempit `expect.poll(fn).toBe(nilai)`: ulangi `fn` sampai hasilnya
 * sama dengan `nilai` atau waktu habis. Hanya `toBe` yang dipakai di repo ini.
 */
export function poll<T>(fn: () => T | Promise<T>, opsi: { timeout?: number; interval?: number } = {}) {
  const { timeout = 5000, interval = 50 } = opsi;
  return {
    async toBe(diharapkan: T): Promise<void> {
      const batas = Date.now() + timeout;
      let terakhir: T | undefined;
      for (;;) {
        terakhir = await fn();
        if (Object.is(terakhir, diharapkan)) return;
        if (Date.now() > batas) {
          throw new Error(`poll: diharapkan ${String(diharapkan)}, terakhir ${String(terakhir)} setelah ${timeout}ms`);
        }
        await new Promise((r) => setTimeout(r, interval));
      }
    },
  };
}
