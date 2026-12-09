import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "bun:test";

import {
  nilaiBukti,
  putuskanPromosi,
  type BuktiImage,
  type PermintaanPromosi,
} from "../scripts/bukti-image";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVISI = "0123456789abcdef0123456789abcdef01234567";
const REVISI_LAIN = "fedcba9876543210fedcba9876543210fedcba98";
const DIGEST = `sha256:${"ab".repeat(32)}`;
const DIGEST_LAIN = `sha256:${"cd".repeat(32)}`;

function permintaan(ubah: Partial<PermintaanPromosi> = {}): PermintaanPromosi {
  return {
    revisiSumber: REVISI,
    digest: DIGEST,
    platform: "linux/amd64",
    tujuan: "http://127.0.0.1:5000/v2/menara/manifests/uji-42",
    bukti: {
      revisiSumber: REVISI,
      digest: DIGEST,
      platform: "linux/amd64",
      hasil: "lulus",
      peristiwa: "push",
      runId: "42",
    },
    digestTujuan: DIGEST,
    ...ubah,
  };
}

function denganBukti(
  ubah: Partial<NonNullable<PermintaanPromosi["bukti"]>>,
): PermintaanPromosi {
  const dasar = permintaan();
  return { ...dasar, bukti: { ...dasar.bukti!, ...ubah } };
}

describe("nilaiBukti", () => {
  it("mengizinkan bukti lulus untuk revisi, digest, dan platform yang sama", () => {
    expect(nilaiBukti(permintaan())).toEqual({ boleh: true });
  });

  it("mengizinkan bukti pull request hanya untuk revisi image yang sama", () => {
    expect(nilaiBukti(denganBukti({ peristiwa: "pull_request" }))).toEqual({ boleh: true });
  });

  it("menolak tag mutable sebagai identitas", () => {
    expect(nilaiBukti(permintaan({ digest: "menara:ci" }))).toEqual({
      boleh: false,
      alasan: "digest-bukan-identitas",
    });
  });

  it("menolak bukti yang hilang", () => {
    expect(nilaiBukti(permintaan({ bukti: null }))).toEqual({
      boleh: false,
      alasan: "bukti-hilang",
    });
  });

  it("menolak bukti yang gagal", () => {
    expect(nilaiBukti(denganBukti({ hasil: "gagal" }))).toEqual({
      boleh: false,
      alasan: "bukti-gagal",
    });
  });

  it("menolak digest yang berbeda dari bukti", () => {
    expect(nilaiBukti(permintaan({ digest: DIGEST_LAIN }))).toEqual({
      boleh: false,
      alasan: "digest-berbeda",
    });
  });

  it("menolak bukti pull request untuk bangun gabungan yang lain", () => {
    expect(
      nilaiBukti(denganBukti({ peristiwa: "pull_request", revisiSumber: REVISI_LAIN })),
    ).toEqual({ boleh: false, alasan: "bukti-pr-untuk-bangun-lain" });
  });

  it("menolak revisi lain meskipun peristiwanya push", () => {
    expect(nilaiBukti(denganBukti({ revisiSumber: REVISI_LAIN }))).toEqual({
      boleh: false,
      alasan: "revisi-berbeda",
    });
  });

  it("menolak platform yang berbeda", () => {
    expect(nilaiBukti(permintaan({ platform: "linux/arm64" }))).toEqual({
      boleh: false,
      alasan: "platform-berbeda",
    });
  });

  it("menolak tujuan di luar registry sekali pakai", () => {
    expect(
      nilaiBukti(
        permintaan({ tujuan: "https://menara.kaltarastats.id/v2/menara/manifests/uji-42" }),
      ),
    ).toEqual({ boleh: false, alasan: "bukan-tujuan-sekali-pakai" });
  });

  it("menerima port loopback dinamis tetapi menolak host lain, port tak sah, atau repo lain", () => {
    const tujuan = (t: string) => nilaiBukti(permintaan({ tujuan: t }));
    expect(tujuan("http://127.0.0.1:41873/v2/menara/manifests/uji-42")).toEqual({ boleh: true });
    for (const salah of [
      "http://10.0.0.5:41873/v2/menara/manifests/uji-42",
      "http://127.0.0.1:0/v2/menara/manifests/uji-42",
      "http://127.0.0.1:123456/v2/menara/manifests/uji-42",
      "http://127.0.0.1/v2/menara/manifests/uji-42",
      "http://127.0.0.1:41873/v2/lain/manifests/uji-42",
    ]) {
      expect(tujuan(salah)).toEqual({ boleh: false, alasan: "bukan-tujuan-sekali-pakai" });
    }
  });
});

describe("putuskanPromosi", () => {
  it("menolak bila digest tujuan tidak sama dengan digest yang diuji", () => {
    expect(putuskanPromosi(permintaan({ digestTujuan: DIGEST_LAIN }))).toEqual({
      boleh: false,
      alasan: "digest-tujuan-berbeda",
    });
  });

  it("menerima promosi bila digest tujuan sama", () => {
    expect(putuskanPromosi(permintaan())).toEqual({ boleh: true });
  });
});

describe("CLI bukti promosi", () => {
  function jalankan(mode: "nilai" | "putuskan", data: PermintaanPromosi) {
    const dir = mkdtempSync(join(tmpdir(), "bukti-promosi-"));
    const berkas = join(dir, "permintaan.json");
    writeFileSync(berkas, JSON.stringify(data));
    return spawnSync("bun", ["scripts/bukti-image.ts", mode, berkas], {
      cwd: root,
      encoding: "utf8",
    });
  }

  it("keluar 1 dan menyimpan alasan saat digest berbeda", () => {
    const hasil = jalankan("putuskan", permintaan({ digest: DIGEST_LAIN }));
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "digest-berbeda" });
  });
});

describe("CLI nilai-bukti — bukti terikat identitas invocation", () => {
  function jalankanBukti(
    ubahBukti: Partial<BuktiImage> | "rusak",
    harap: Partial<Record<"revisi" | "run" | "platform", string>> = {},
  ) {
    const dir = mkdtempSync(join(tmpdir(), "bukti-nilai-"));
    const berkas = join(dir, "bukti.json");
    if (ubahBukti === "rusak") writeFileSync(berkas, "{bukan json");
    else writeFileSync(berkas, JSON.stringify({ ...permintaan().bukti!, ...ubahBukti }));
    return spawnSync(
      "bun",
      [
        "scripts/bukti-image.ts",
        "nilai-bukti",
        berkas,
        "--revisi",
        harap.revisi ?? REVISI,
        "--run",
        harap.run ?? "42",
        "--platform",
        harap.platform ?? "linux/amd64",
      ],
      { cwd: root, encoding: "utf8" },
    );
  }

  it("menerima bukti yang cocok dengan revisi, run, dan platform invocation", () => {
    const hasil = jalankanBukti({});
    expect(hasil.status).toBe(0);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: true });
  });

  it("menolak bukti revisi lain walau bentuknya sah", () => {
    const hasil = jalankanBukti({ revisiSumber: REVISI_LAIN });
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "revisi-berbeda" });
  });

  it("menolak bukti run lain: tujuan tidak cocok", () => {
    const hasil = jalankanBukti({ runId: "7" });
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "bukan-tujuan-sekali-pakai" });
  });

  it("menolak bukti platform lain", () => {
    const hasil = jalankanBukti({ platform: "linux/arm64" });
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "platform-berbeda" });
  });

  it("menolak bukti yang tidak lulus", () => {
    const hasil = jalankanBukti({ hasil: "gagal" });
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "bukti-gagal" });
  });

  it("menolak berkas yang bukan JSON", () => {
    const hasil = jalankanBukti("rusak");
    expect(hasil.status).toBe(1);
    expect(JSON.parse(hasil.stdout)).toEqual({ boleh: false, alasan: "bukti-hilang" });
  });

  it("keluar 2 bila identitas invocation tidak lengkap", () => {
    const dir = mkdtempSync(join(tmpdir(), "bukti-nilai-"));
    const berkas = join(dir, "bukti.json");
    writeFileSync(berkas, JSON.stringify(permintaan().bukti));
    const hasil = spawnSync("bun", ["scripts/bukti-image.ts", "nilai-bukti", berkas], {
      cwd: root,
      encoding: "utf8",
    });
    expect(hasil.status).toBe(2);
  });
});

describe("batas rilis CI", () => {
  it("memeriksa bukti sebelum mutasi docker dan tidak membangun image kedua", () => {
    const skrip = readFileSync(resolve(root, "scripts/promosikan-image.sh"), "utf8");
    const nilai = skrip.indexOf("nilai-bukti");
    const dockerRun = skrip.indexOf("docker run -d");
    const putuskan = skrip.indexOf('bukti-image.ts" putuskan');
    expect(skrip).not.toMatch(/docker buildx build/);
    expect(skrip).not.toMatch(/docker build(\s|$)/);
    expect(skrip).not.toMatch(/sudo\s/);
    expect(skrip).not.toContain("/etc/docker");
    expect(skrip).not.toContain("imagetools");
    expect(skrip).toContain("-p 127.0.0.1::5000");
    expect(skrip).not.toContain("127.0.0.1:5000:5000");
    expect(nilai).toBeGreaterThan(-1);
    expect(dockerRun).toBeGreaterThan(nilai);
    expect(putuskan).toBeGreaterThan(dockerRun);
  });

  it("membangun image sekali, lalu mengunggah bukti tanpa secret deploy", () => {
    const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
    expect(ci.match(/docker build/g)).toHaveLength(1);
    const e2e = ci.indexOf("bunx playwright test");
    const promosi = ci.indexOf("scripts/promosikan-image.sh");
    expect(promosi).toBeGreaterThan(e2e);
    expect(ci).toContain("REVISI_SUMBER: ${{ github.sha }}");
    expect(ci).toContain("name: bukti-promosi");
    const langkah = ci.slice(promosi, ci.indexOf("name: bukti-promosi"));
    expect(langkah).not.toContain("secrets.");
    expect(langkah).toContain("RUN_ID: ${{ github.run_id }}");
    expect(langkah).toContain("PLATFORM: ${{ env.IMAGE_PLATFORM }}");
  });
});
