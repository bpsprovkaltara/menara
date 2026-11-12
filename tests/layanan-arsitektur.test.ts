import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "bun:test";
import { itRunIf } from "./helpers/bun-compat";

const ROOT = path.resolve(__dirname, "..");
const DIR_USE_CASE = path.join(ROOT, "src/core/use-cases/layanan");
const BERKAS_STORE = path.join(
  ROOT,
  "src/infrastructure/database/repositories/PrismaTiketStore.ts",
);

function sumber(berkas: string): string {
  // Buang komentar supaya penjelasan di kode tidak memicu false positive.
  return readFileSync(berkas, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

const useCase = readdirSync(DIR_USE_CASE)
  .filter((nama) => nama.endsWith(".ts"))
  .map((nama) => ({ nama, isi: sumber(path.join(DIR_USE_CASE, nama)) }));

describe("batas arsitektur modul layanan", () => {
  it("ada use case yang diperiksa", () => {
    assert.ok(useCase.length >= 8);
  });

  it("use case tidak menulis Pegawai dan tidak memakai pegawai-change-log", () => {
    for (const { nama, isi } of useCase) {
      assert.doesNotMatch(isi, /pegawai\.(create|update|upsert|delete)/, nama);
      assert.doesNotMatch(isi, /pegawai-change-log/, nama);
    }
  });

  it("use case tidak mengimpor infrastruktur, Prisma, atau Next.js (core bebas framework)", () => {
    for (const { nama, isi } of useCase) {
      assert.doesNotMatch(isi, /from\s+["']@\/infrastructure/, nama);
      assert.doesNotMatch(isi, /from\s+["']@\/generated\/prisma/, nama);
      assert.doesNotMatch(isi, /from\s+["']next\//, nama);
    }
  });

  it("use case tidak mengubah atau menghapus entri tiket", () => {
    for (const { nama, isi } of useCase) {
      assert.doesNotMatch(isi, /tiketEntri\.(update|delete)/, nama);
    }
  });

  itRunIf(existsSync(BERKAS_STORE))(
    "PrismaTiketStore tidak mengubah kolom identitas tiket dan tidak menyentuh entri",
    () => {
      const isi = sumber(BERKAS_STORE);
      assert.doesNotMatch(isi, /pegawai\.(create|update|upsert|delete)/);
      assert.doesNotMatch(isi, /pegawai-change-log/);
      assert.doesNotMatch(isi, /tiketEntri\.(update|delete)/);
      // Blok `data:` dari tiket.update/updateMany tidak boleh memuat kolom identitas.
      const blokUpdate = isi.match(/tiket\.update(Many)?\(\{[\s\S]*?\n\s*\}\)/g) ?? [];
      for (const blok of blokUpdate) {
        assert.doesNotMatch(
          blok,
          /\b(jalur|dikecualikanPegawaiIds|satkerId|pemilikPegawaiId|dibuatOlehPegawaiId)\s*:/,
          blok,
        );
      }
    },
  );

  itRunIf(existsSync(BERKAS_STORE))(
    "isi lampiran hanya dimuat ambilLampiran (ADR 0015)",
    () => {
      const isi = sumber(BERKAS_STORE);
      // `include` memuat semua skalar, termasuk `bytea`.
      assert.doesNotMatch(isi, /\binclude\s*:/);
      const meta = isi.match(/const SELECT_LAMPIRAN_META = \{[\s\S]*?\}/)?.[0] ?? "";
      assert.ok(meta, "SELECT_LAMPIRAN_META ada");
      assert.doesNotMatch(meta, /\bisi\b/);
      // Setiap relasi `lampiran` dipilih lewat SELECT_LAMPIRAN_META.
      for (const blok of isi.match(/\blampiran:\s*\{[^}]*/g) ?? []) {
        assert.match(blok, /select:\s*SELECT_LAMPIRAN_META/, blok);
      }
      // Hanya satu query ke tabel lampiran yang membaca, yaitu ambilLampiran.
      const baca = isi.match(/tiketLampiran\.find\w*/g) ?? [];
      assert.deepEqual(baca, ["tiketLampiran.findFirst"]);
      const ambil = isi.match(/async ambilLampiran[\s\S]*?\n {2}\}/)?.[0] ?? "";
      assert.match(ambil, /tiketLampiran\.findFirst/);
    },
  );
});
