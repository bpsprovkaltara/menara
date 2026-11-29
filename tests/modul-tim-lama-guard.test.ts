/**
 * Guard: modul tim lama (tim kerja, fungsi tim, jabatan penugasan, keanggotaan
 * tim) sudah dihapus (#80, ADR 0018) dan tidak boleh diam-diam kembali.
 *
 * Yang dipindai: kode (src, prisma kecuali migrasi, scripts, tests, e2e),
 * package.json, dan dokumen di luar docs/adr (ADR menyimpan riwayat).
 * Pencocokan memakai batas kata utuh, sehingga nama tabel/berkas baru yang
 * berbeda (mis. salinan baca Kinara) tidak terkena. Kolom teks
 * `Pegawai.jabatanPenugasan` sengaja tetap ada dan tidak dilarang.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "bun:test";

const ROOT = join(import.meta.dir, "..");
const DIRS = ["src", "prisma", "scripts", "tests", "e2e", "docs"];
const FILES = ["package.json", "AGENTS.md", "README.md", "DESIGN.md", "PRODUCT.md"];
const SKIP_DIRS = new Set(["node_modules", "generated", "migrations", "adr", ".next"]);
const SELF = "tests/modul-tim-lama-guard.test.ts";

const PENANDA_ISI = [
  /\b(TimKerja|FungsiTim|KeanggotaanTim|TimJabatanPenugasan|JabatanPenugasan|SumberKeanggotaan)\b/,
  /\b(timKerja|fungsiTim|keanggotaanTim|timJabatanPenugasan|timDiketuai|slotTim)\b/,
  /\b(prisma|tx|db)\.jabatanPenugasan\b/,
  /\b(tim_kerja|fungsi_tim|keanggotaan_tim|tim_jabatan_penugasan)\b/,
  /\bTIM_SDM\b|KODE_FUNGSI_TIM_SDM/,
];
const PENANDA_PATH = /(^|\/)(tim-kerja|tim-sdm|tim-organik|seed-tim-organik|migrate-tim-seragam|fungsi-tim|jabatan-penugasan)(\/|\.|$)/;

function kumpulkan(dir: string, hasil: string[] = []): string[] {
  for (const nama of readdirSync(dir)) {
    if (SKIP_DIRS.has(nama)) continue;
    const penuh = join(dir, nama);
    if (statSync(penuh).isDirectory()) kumpulkan(penuh, hasil);
    else hasil.push(penuh);
  }
  return hasil;
}

const semua = [
  ...DIRS.flatMap((d) => kumpulkan(join(ROOT, d))),
  ...FILES.map((f) => join(ROOT, f)),
]
  .map((p) => relative(ROOT, p))
  .filter((p) => p !== SELF);

describe("modul tim lama tidak kembali", () => {
  it("tidak ada berkas bernama modul tim lama", () => {
    assert.deepEqual(semua.filter((p) => PENANDA_PATH.test(p)), []);
  });

  it("tidak ada rujukan ke tabel, model, atau konstanta modul tim lama", () => {
    const temuan: string[] = [];
    for (const p of semua) {
      if (!/\.(ts|tsx|mjs|json|md|sh)$/.test(p)) continue;
      const baris = readFileSync(join(ROOT, p), "utf8").split("\n");
      baris.forEach((isi, i) => {
        if (PENANDA_ISI.some((re) => re.test(isi))) temuan.push(`${p}:${i + 1}: ${isi.trim().slice(0, 100)}`);
      });
    }
    assert.deepEqual(temuan, []);
  });
});
