/** Penjaga: hanya layanan sinkronisasi (store) yang menulis salinan baca tim Kinara. */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";
import { BacaStatusSinkronTim } from "../src/core/use-cases/tim-sync/BacaStatusSinkronTim";

const TULIS = /\.(kinaraTimKeanggotaan|kinaraTimSyncState)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\b|(INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(\s+TABLE)?)\s+"?kinara_tim_/i;
const PENULIS = "src/infrastructure/database/repositories/PrismaKinaraTimSyncStore.ts";

describe("penjaga salinan baca tim", () => {
  it("tidak ada penulis selain PrismaKinaraTimSyncStore di src/", () => {
    const pelanggar = [...new Glob("src/**/*.{ts,tsx}").scanSync(".")].filter(
      (f) => f !== PENULIS && !f.startsWith("src/generated/") && TULIS.test(readFileSync(f, "utf8")),
    );
    expect(pelanggar).toEqual([]);
  });
});

describe("pola penjaga", () => {
  it.each([
    "await tx.kinaraTimKeanggotaan.upsert({})",
    "db.kinaraTimKeanggotaan.deleteMany()",
    "prisma.kinaraTimSyncState.update({})",
    "tx.$executeRaw`UPDATE kinara_tim_keanggotaan SET nip = ''`",
    "tx.$executeRawUnsafe('DELETE FROM kinara_tim_keanggotaan')",
    "tx.$executeRaw`TRUNCATE kinara_tim_keanggotaan`",
  ])("menangkap penulisan: %s", (kode) => expect(TULIS.test(kode)).toBe(true));

  it("tidak menandai pembacaan", () => {
    for (const kode of ["db.kinaraTimKeanggotaan.findMany({})", "tx.kinaraTimKeanggotaan.count()", "SELECT * FROM kinara_tim_keanggotaan"]) {
      expect(TULIS.test(kode)).toBe(false);
    }
  });
});

describe("BacaStatusSinkronTim", () => {
  it("menambahkan penanda konfigurasi pada keadaan store", async () => {
    const keadaan = { status: "IDLE", cursor: null, cursorJenis: "SNAPSHOT" as const, lastSuccessAt: null, lastFailureAt: null, lastFailureMessage: null, summary: null, totalBaris: 0, belumCocok: 0 } as const;
    const store = { baca: async () => keadaan } as never;
    const r = await new BacaStatusSinkronTim(store, false).execute();
    expect(r.ok && r.value).toEqual({ dikonfigurasi: false, ...keadaan });
  });
});
