/**
 * Smoke test for the composition root: every `resolve*` export builds its
 * dependency and returns the class its name promises. `resolveXUseCase`
 * must return an `X`; the few resolvers whose name differs from the class are
 * listed in KELAS_BERBEDA, so a resolver wired to the wrong class fails here.
 * Resolvers only construct objects; no query reaches the database.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Glob } from "bun";

const KELAS_BERBEDA: Record<string, string> = {
  resolvePasswordHasher: "BunPasswordHasher",
  resolveStatusDataKepegawaianUseCase: "KesehatanDataPegawai",
  resolvePeriodeKenaikanPangkatRepository: "PrismaPeriodeKenaikanPangkatRepository",
  resolveEnsurePeriodePerencanaanUseCase: "EnsurePeriodePerencanaanAktifDanBerikutnya",
  resolveRekomendasiKepalaRepository: "PrismaRekomendasiKepalaRepository",
  resolveSkenarioProyeksiRepository: "PrismaSkenarioProyeksiRepository",
  resolveJabatanKabagUmumStore: "PrismaJabatanKabagUmumStore",
};

const berkas = [...new Glob("src/application/composition/*.ts").scanSync(".")].sort();

const databaseUrlAwal = process.env.DATABASE_URL;

beforeAll(() => {
  // The Prisma client reads DATABASE_URL at import time but connects lazily.
  process.env.DATABASE_URL ??= "postgresql://tidak-dipakai:tidak-dipakai@127.0.0.1:1/tidak_ada";
});

afterAll(() => {
  if (databaseUrlAwal === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = databaseUrlAwal;
});

function kelasDiharapkan(nama: string): string {
  return KELAS_BERBEDA[nama] ?? nama.replace(/^resolve/, "").replace(/UseCase$/, "");
}

describe("composition resolvers", () => {
  it("finds the composition modules", () => {
    expect(berkas.length).toBeGreaterThan(20);
  });

  for (const f of berkas) {
    it(`${f} returns the class each resolver name promises`, async () => {
      const modul = (await import(`${process.cwd()}/${f}`)) as Record<string, unknown>;
      const nama = Object.keys(modul);
      const hasil = nama.map((n) => {
        const resolver = modul[n];
        const instance = typeof resolver === "function" ? (resolver as () => object)() : undefined;
        return { resolver: n, kelas: instance?.constructor?.name, diharapkan: kelasDiharapkan(n) };
      });

      expect(nama.length).toBeGreaterThan(0);
      expect(hasil.filter((h) => !h.resolver.startsWith("resolve"))).toEqual([]);
      expect(hasil.filter((h) => h.kelas !== h.diharapkan)).toEqual([]);
    });
  }

  it("lists no exception that no longer exists", async () => {
    const semuaNama = new Set<string>();
    for (const f of berkas) {
      const modul = (await import(`${process.cwd()}/${f}`)) as Record<string, unknown>;
      for (const n of Object.keys(modul)) semuaNama.add(n);
    }
    expect(Object.keys(KELAS_BERBEDA).filter((n) => !semuaNama.has(n))).toEqual([]);
  });
});
