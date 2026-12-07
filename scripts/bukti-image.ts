import { readFileSync } from "node:fs";

export type PeristiwaCi = "pull_request" | "push";
export type HasilBukti = "lulus" | "gagal";

export type BuktiImage = {
  revisiSumber: string;
  digest: string;
  platform: string;
  hasil: HasilBukti;
  peristiwa: PeristiwaCi;
  runId: string;
};

export type PermintaanPromosi = {
  revisiSumber: string;
  digest: string;
  platform: string;
  tujuan: string;
  bukti: BuktiImage | null;
  digestTujuan?: string;
};

export type AlasanPromosi =
  | "bukan-tujuan-sekali-pakai"
  | "bukti-hilang"
  | "bukti-gagal"
  | "digest-bukan-identitas"
  | "platform-tak-sah"
  | "platform-berbeda"
  | "bukti-pr-untuk-bangun-lain"
  | "revisi-berbeda"
  | "digest-berbeda"
  | "digest-tujuan-hilang"
  | "digest-tujuan-berbeda"
  | "peristiwa-tak-dikenal";

export type KeputusanPromosi = { boleh: true } | { boleh: false; alasan: AlasanPromosi };

const REVISI = /^[0-9a-f]{40}$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const PLATFORM = /^linux\/(amd64|arm64)$/;
// Port registry sekali pakai dipilih Docker per invocation, jadi hanya loopback + nama repo yang dipaku.
const TUJUAN = /^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}\/v2\/menara\/manifests\/uji-([1-9][0-9]*)$/;
const RUN = /^[1-9][0-9]*$/;

function tolak(alasan: AlasanPromosi): KeputusanPromosi {
  return { boleh: false, alasan };
}

function teks(nilai: unknown): nilai is string {
  return typeof nilai === "string";
}

export function nilaiBukti(permintaan: PermintaanPromosi): KeputusanPromosi {
  const tujuan = teks(permintaan.tujuan) ? TUJUAN.exec(permintaan.tujuan) : null;
  if (!tujuan) return tolak("bukan-tujuan-sekali-pakai");
  if (!teks(permintaan.revisiSumber) || !REVISI.test(permintaan.revisiSumber)) {
    return tolak("revisi-berbeda");
  }
  if (!teks(permintaan.digest) || !DIGEST.test(permintaan.digest)) {
    return tolak("digest-bukan-identitas");
  }
  if (!teks(permintaan.platform) || !PLATFORM.test(permintaan.platform)) {
    return tolak("platform-tak-sah");
  }

  const bukti = permintaan.bukti;
  if (!bukti || typeof bukti !== "object") return tolak("bukti-hilang");
  if (!teks(bukti.revisiSumber) || !teks(bukti.digest) || !teks(bukti.platform) || !teks(bukti.runId)) {
    return tolak("bukti-hilang");
  }
  if (!REVISI.test(bukti.revisiSumber) || !DIGEST.test(bukti.digest) || !RUN.test(bukti.runId)) {
    return tolak("bukti-hilang");
  }
  if (bukti.peristiwa !== "pull_request" && bukti.peristiwa !== "push") {
    return tolak("peristiwa-tak-dikenal");
  }
  if (!PLATFORM.test(bukti.platform)) return tolak("platform-tak-sah");
  if (tujuan[1] !== bukti.runId) return tolak("bukan-tujuan-sekali-pakai");
  if (bukti.hasil !== "lulus" && bukti.hasil !== "gagal") return tolak("bukti-hilang");
  if (bukti.hasil !== "lulus") return tolak("bukti-gagal");
  if (bukti.platform !== permintaan.platform) return tolak("platform-berbeda");
  if (bukti.peristiwa === "pull_request" && bukti.revisiSumber !== permintaan.revisiSumber) {
    return tolak("bukti-pr-untuk-bangun-lain");
  }
  if (bukti.revisiSumber !== permintaan.revisiSumber) return tolak("revisi-berbeda");
  if (bukti.digest !== permintaan.digest) return tolak("digest-berbeda");
  return { boleh: true };
}

export function putuskanPromosi(permintaan: PermintaanPromosi): KeputusanPromosi {
  const keputusan = nilaiBukti(permintaan);
  if (!keputusan.boleh) return keputusan;
  if (!teks(permintaan.digestTujuan) || permintaan.digestTujuan.length === 0) {
    return tolak("digest-tujuan-hilang");
  }
  if (!DIGEST.test(permintaan.digestTujuan)) return tolak("digest-bukan-identitas");
  if (permintaan.digestTujuan !== permintaan.digest) return tolak("digest-tujuan-berbeda");
  return { boleh: true };
}

function rekaman(nilai: unknown): PermintaanPromosi | null {
  if (!nilai || typeof nilai !== "object") return null;
  const baris = nilai as PermintaanPromosi;
  if (!teks(baris.revisiSumber) || !teks(baris.digest) || !teks(baris.platform) || !teks(baris.tujuan)) {
    return null;
  }
  if (baris.bukti !== null && (typeof baris.bukti !== "object" || !baris.bukti)) return null;
  return baris;
}

function tulis(keputusan: KeputusanPromosi): never {
  process.stdout.write(`${JSON.stringify(keputusan)}\n`);
  process.exit(keputusan.boleh ? 0 : 1);
}

function pakai(): never {
  process.stderr.write("pakai: bukti-image.ts nilai|putuskan <berkas.json>\n");
  process.stderr.write("     bukti-image.ts nilai-bukti <bukti.json> --revisi <sha> --run <id> --platform <p>\n");
  process.exit(2);
}

/**
 * Validasi bukti E2E terhadap identitas invocation (revisi/run/platform dari
 * environment CI), bukan terhadap nilai yang dibawa bukti itu sendiri.
 */
function nilaiBuktiCli(argv: string[]): never {
  const berkas = argv[0];
  if (!berkas) pakai();
  const harap: Record<string, string> = {};
  for (let i = 1; i < argv.length; i += 2) {
    const kunci = argv[i];
    if (!kunci?.startsWith("--") || i + 1 >= argv.length || !argv[i + 1]) pakai();
    harap[kunci.slice(2)] = argv[i + 1];
  }
  for (const wajib of ["revisi", "run", "platform"]) {
    if (!harap[wajib]) pakai();
  }
  let mentah: unknown;
  try {
    mentah = JSON.parse(readFileSync(berkas, "utf8"));
  } catch {
    tulis(tolak("bukti-hilang"));
  }
  const bukti = (mentah ?? {}) as Partial<BuktiImage>;
  if (typeof bukti.digest !== "string") tulis(tolak("bukti-hilang"));
  tulis(
    nilaiBukti({
      revisiSumber: harap.revisi,
      digest: bukti.digest,
      platform: harap.platform,
      // Pra-cek sebelum registry ada: port belum diketahui, hanya bentuk tujuan yang diperiksa.
      tujuan: `http://127.0.0.1:1/v2/menara/manifests/uji-${harap.run}`,
      bukti: bukti as BuktiImage,
    }),
  );
}

function main(): void {
  const mode = process.argv[2];
  const berkas = process.argv[3];
  if (!berkas) pakai();
  if (mode === "nilai-bukti") {
    nilaiBuktiCli(process.argv.slice(3));
  }
  if (mode !== "nilai" && mode !== "putuskan") pakai();
  let mentah: unknown;
  try {
    mentah = JSON.parse(readFileSync(berkas, "utf8"));
  } catch {
    tulis(tolak("bukti-hilang"));
  }
  const permintaan = rekaman(mentah);
  if (!permintaan) tulis(tolak("bukti-hilang"));
  tulis(mode === "nilai" ? nilaiBukti(permintaan) : putuskanPromosi(permintaan));
}

if (import.meta.main) main();
