/**
 * Bangun ulang `prisma/seed-data/pegawai.json` (sintetis, ter-commit) dari
 * roster asli di `prisma/seed-data/private/pegawai.json` (di-gitignore).
 *
 * Deterministik: baris ke-i selalu menjadi "Uji Pegawai <i>" dengan NIP
 * palsu berformat valid. Kolom kategorikal (jabatan, wilayah, kodeOrg,
 * golongan, status, pendidikan, jenis kelamin, jabatan penugasan)
 * dipertahankan supaya test katalog jabatan dan impor tetap bermakna; semua
 * kolom identitas, tanggal pribadi, dan agama diganti.
 *
 *   bun run db:generate-synthetic-pegawai
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type RosterRow = Record<string, string | null> & { nip: string; nama: string | null };

const root = join(__dirname, "..");
const source = join(root, "prisma", "seed-data", "private", "pegawai.json");
const target = join(root, "prisma", "seed-data", "pegawai.json");
const AGAMA = ["Islam", "Protestan", "Katholik"];

const pad = (n: number, width: number) => String(n).padStart(width, "0");

export function synthesize(row: RosterRow, i: number): RosterRow {
  const seq = i + 1;
  const tahunLahir = 1970 + (seq % 30);
  const tanggalLahir = `${tahunLahir}-${pad((seq % 12) + 1, 2)}-01`;
  const kodeKelamin = row.jenisKelamin === "PR" ? "2" : "1";
  return {
    ...row,
    // YYYYMMDD lahir + TMT CPNS 2099-01 (jelas palsu) + kode kelamin + urutan.
    nip: `${tanggalLahir.replaceAll("-", "")}209901${kodeKelamin}${pad(seq, 3)}`,
    nipBps: `998${pad(seq, 6)}`, // 999xxxxxx dipakai pegawai demo seed
    nama: `Uji Pegawai ${pad(seq, 3)}`,
    username: `uji.pegawai${pad(seq, 3)}`,
    tempatLahir: "Kota Uji",
    tanggalLahir,
    agama: AGAMA[seq % AGAMA.length],
    tmtCpns: `${tahunLahir + 25}-01-01`,
    tglIjazah: `${tahunLahir + 22}-08-01`,
    tmtGolongan: "2024-04-01",
    tmtJabatan: "2024-01-01",
  };
}

function main(): void {
  const real = JSON.parse(readFileSync(source, "utf-8")) as RosterRow[];
  const synthetic = real.map(synthesize);
  const realNip = new Set(real.map((row) => row.nip));
  const realNama = new Set(real.map((row) => row.nama));
  const leak = synthetic.find((row) => realNip.has(row.nip) || realNama.has(row.nama));
  if (leak) throw new Error(`Baris sintetis ${leak.nama} masih memuat identitas asli.`);
  if (new Set(synthetic.map((row) => row.nip)).size !== synthetic.length) {
    throw new Error("NIP sintetis tidak unik.");
  }
  writeFileSync(target, `${JSON.stringify(synthetic, null, 2)}\n`);
  console.log(`${synthetic.length} pegawai sintetis ditulis ke ${target}`);
}

if (import.meta.main) main();
