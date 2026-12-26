import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "bun:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKRIP = join(root, "scripts/promosikan-image.sh");

const REVISI = "0123456789abcdef0123456789abcdef01234567";
const REVISI_LAIN = "fedcba9876543210fedcba9876543210fedcba98";
const RUN = "42";
const PLATFORM = "linux/amd64";

type OpsiBukti = {
  revisiSumber?: string;
  runId?: string;
  platform?: string;
  digest?: string;
  hasil?: string;
};

export type HasilJalankan = {
  status: number | null;
  stdout: string;
  stderr: string;
};

type Harness = {
  dir: string;
  log: string;
  manifest: string;
  digest: string;
  bukti: (nama: string, ubah?: OpsiBukti) => string;
  jalankan: (bukti: string, envLain?: Record<string, string>) => HasilJalankan;
  logDocker: () => string;
};

/**
 * Doubel docker/curl/sudo/sleep di PATH: setiap invokasi dicatat, registry
 * palsu disimpan sebagai berkas state. Skrip asli dijalankan utuh lewat bash.
 */
function siapkanHarness(): Harness {
  const dir = mkdtempSync(join(tmpdir(), "promosi-image-"));
  const bin = join(dir, "bin");
  const log = join(dir, "log");
  const state = join(dir, "state");
  for (const d of [bin, log, state]) mkdirSync(d, { recursive: true });

  const manifest = join(dir, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ schemaVersion: 2, mediaType: "application/vnd.docker.distribution.manifest.v2+json" }));
  const digest = `sha256:${createHash("sha256").update(readFileSync(manifest)).digest("hex")}`;

  const docker = `#!/usr/bin/env bash
set -u
printf '%s\\n' "$*" >> "$FAKE_LOG/docker.log"
if [[ -f "$FAKE_LOG/docker.fail" ]] && grep -qx "$1" "$FAKE_LOG/docker.fail"; then exit 1; fi
case "$1" in
  run) echo "cid-uji" ;;
  port) echo "\${FAKE_REGISTRY_PORT-127.0.0.1:41873}" ;;
  image) [[ "\${2-}" == inspect ]] && printf '%s\\n' "\${FAKE_IMAGE_ID-}" ;;
  push)
    tag="\${2##*:}"
    cp "$FAKE_MANIFEST" "$FAKE_STATE/manifest-$tag"
    d="$((shasum -a 256 "$FAKE_STATE/manifest-$tag" 2>/dev/null || sha256sum "$FAKE_STATE/manifest-$tag") | cut -d' ' -f1)"
    printf 'sha256:%s' "$d" > "$FAKE_STATE/digest-$tag"
    printf 'application/vnd.docker.distribution.manifest.v2+json' > "$FAKE_STATE/ctype-$tag"
    ;;
esac
exit 0
`;
  const curl = `#!/usr/bin/env bash
set -u
printf '%s\\n' "$*" >> "$FAKE_LOG/curl.log"
url=""; method="GET"; hdrfile=""; bodyfile=""; ctype=""; outfile=""
args=("$@")
n=$#
for ((i=0; i<n; i++)); do
  a="\${args[$i]}"
  case "$a" in
    -I|-[!-]*I*) method="HEAD" ;;
    -X) i=$((i+1)); method="\${args[$i]}" ;;
    -D) i=$((i+1)); hdrfile="\${args[$i]}" ;;
    -o) i=$((i+1)); outfile="\${args[$i]}" ;;
    --data-binary) i=$((i+1)); bodyfile="\${args[$i]#@}"; method="PUT" ;;
    -H) i=$((i+1)); case "\${args[$i]}" in "Content-Type: "*) ctype="\${args[$i]#Content-Type: }" ;; esac ;;
    http://*|https://*) url="$a" ;;
  esac
done
if [[ -f "$FAKE_LOG/v2.fail" ]]; then exit 1; fi
case "$url" in
  */v2/) exit 0 ;;
  */v2/menara/manifests/*)
    tag="\${url##*/}"
    if [[ "$method" == "PUT" ]]; then
      [[ -n "$bodyfile" ]] || exit 1
      cp "$bodyfile" "$FAKE_STATE/manifest-$tag"
      d="$((shasum -a 256 "$FAKE_STATE/manifest-$tag" 2>/dev/null || sha256sum "$FAKE_STATE/manifest-$tag") | cut -d' ' -f1)"
      printf 'sha256:%s' "$d" > "$FAKE_STATE/digest-$tag"
      [[ -n "$ctype" ]] && printf '%s' "$ctype" > "$FAKE_STATE/ctype-$tag"
      exit 0
    fi
    [[ -f "$FAKE_STATE/digest-$tag" ]] || exit 1
    dg="$(cat "$FAKE_STATE/digest-$tag")"
    ct="$(cat "$FAKE_STATE/ctype-$tag" 2>/dev/null || printf 'application/vnd.docker.distribution.manifest.v2+json')"
    if [[ "$method" == "HEAD" ]]; then
      printf 'HTTP/1.1 200 OK\\r\\nContent-Type: %s\\r\\nDocker-Content-Digest: %s\\r\\n\\r\\n' "$ct" "$dg"
      exit 0
    fi
    if [[ -n "$hdrfile" ]]; then
      printf 'HTTP/1.1 200 OK\\r\\nContent-Type: %s\\r\\nDocker-Content-Digest: %s\\r\\n\\r\\n' "$ct" "$dg" > "$hdrfile"
    fi
    if [[ -n "$outfile" ]]; then cat "$FAKE_STATE/manifest-$tag" > "$outfile"; else cat "$FAKE_STATE/manifest-$tag"; fi
    ;;
esac
exit 0
`;
  const sudo = `#!/usr/bin/env bash
set -u
printf '%s\\n' "$*" >> "$FAKE_LOG/sudo.log"
exit 1
`;
  const sleep = `#!/usr/bin/env bash
exit 0
`;
  for (const [nama, isi] of [["docker", docker], ["curl", curl], ["sudo", sudo], ["sleep", sleep]] as const) {
    const berkas = join(bin, nama);
    writeFileSync(berkas, isi);
    chmodSync(berkas, 0o755);
  }

  const bukti = (nama: string, ubah: OpsiBukti = {}) => {
    const berkas = join(dir, nama);
    writeFileSync(
      berkas,
      JSON.stringify({
        revisiSumber: ubah.revisiSumber ?? REVISI,
        digest: ubah.digest ?? digest,
        platform: ubah.platform ?? PLATFORM,
        hasil: ubah.hasil ?? "lulus",
        peristiwa: "push",
        runId: ubah.runId ?? RUN,
      }),
    );
    return berkas;
  };

  const jalankan = (bukti: string, envLain: Record<string, string> = {}) =>
    spawnSync("bash", [SKRIP], {
      cwd: dir,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        FAKE_LOG: log,
        FAKE_STATE: state,
        FAKE_MANIFEST: manifest,
        DOCKER_HOST: "",
        BUKTI_E2E: bukti,
        IMAGE_REF: "menara:ci",
        REVISI_SUMBER: REVISI,
        RUN_ID: RUN,
        PLATFORM,
        ...envLain,
      },
    }) as HasilJalankan;

  const logDocker = () => (existsSync(join(log, "docker.log")) ? readFileSync(join(log, "docker.log"), "utf8") : "");

  return { dir, log, manifest, digest, bukti, jalankan, logDocker };
}

/** Penolakan karena bukti tidak sah TIDAK BOLEH memanggil docker sama sekali. */
function expectTolakTanpaDocker(h: Harness, hasil: HasilJalankan) {
  expect(hasil.status).not.toBe(0);
  expect(h.logDocker()).toBe("");
  expect(existsSync(join(h.dir, "bukti-promosi.json"))).toBe(false);
}

describe("promosikan-image.sh — penolakan tanpa mutasi", () => {
  it("menolak bukti yang hilang tanpa memanggil docker", () => {
    const h = siapkanHarness();
    try {
      expectTolakTanpaDocker(h, h.jalankan(join(h.dir, "tidak-ada.json")));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak bukti yang bukan JSON tanpa memanggil docker", () => {
    const h = siapkanHarness();
    try {
      writeFileSync(join(h.dir, "rusak.json"), "{bukan json");
      expectTolakTanpaDocker(h, h.jalankan(join(h.dir, "rusak.json")));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak bukti berhasil=gagal tanpa memanggil docker", () => {
    const h = siapkanHarness();
    try {
      expectTolakTanpaDocker(h, h.jalankan(h.bukti("gagal.json", { hasil: "gagal" })));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak bukti revisi lama untuk revisi invocation ini", () => {
    const h = siapkanHarness();
    try {
      expectTolakTanpaDocker(h, h.jalankan(h.bukti("stale-revisi.json", { revisiSumber: REVISI_LAIN })));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak bukti run id lain untuk run invocation ini", () => {
    const h = siapkanHarness();
    try {
      expectTolakTanpaDocker(h, h.jalankan(h.bukti("run-lain.json", { runId: "7" })));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak bukti platform lain untuk platform invocation ini", () => {
    const h = siapkanHarness();
    try {
      expectTolakTanpaDocker(h, h.jalankan(h.bukti("platform-lain.json", { platform: "linux/arm64" })));
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });
});

describe("promosikan-image.sh — alur promosi", () => {
  it("memromosikan digest yang sama lewat registry loopback tanpa sudo", () => {
    const h = siapkanHarness();
    try {
      const hasil = h.jalankan(h.bukti("lulus.json"));
      expect(hasil.status).toBe(0);

      const dockerLog = h.logDocker().trim().split("\n");
      expect(dockerLog[0]).toMatch(/^run -d --name registry-uji-\S+ -p 127\.0\.0\.1::5000 registry:2$/);
      expect(dockerLog.filter((l) => l.startsWith("rm -f "))).toHaveLength(1);
      expect(dockerLog.filter((l) => l.startsWith("rm -f "))[0]).toMatch(/^rm -f registry-uji-\S+$/);
      expect(dockerLog).toContain(`image rm --no-prune 127.0.0.1:41873/menara:kandidat-${RUN}`);
      expect(existsSync(join(h.log, "sudo.log"))).toBe(false);

      const curlLog = readFileSync(join(h.log, "curl.log"), "utf8");
      expect(curlLog).not.toContain("https://");

      const buktiPromosi = JSON.parse(readFileSync(join(h.dir, "bukti-promosi.json"), "utf8"));
      expect(buktiPromosi.digest).toBe(h.digest);
      expect(buktiPromosi.digestTujuan).toBe(h.digest);
      expect(buktiPromosi.tujuan).toBe(`http://127.0.0.1:41873/v2/menara/manifests/uji-${RUN}`);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak saat digest registry kandidat berbeda dari bukti", () => {
    const h = siapkanHarness();
    try {
      const digestLain = `sha256:${"cd".repeat(32)}`;
      const hasil = h.jalankan(h.bukti("digest-beda.json", { digest: digestLain }));
      expect(hasil.status).not.toBe(0);
      expect(existsSync(join(h.dir, "bukti-promosi.json"))).toBe(false);
      // Cleanup tetap terbatas pada container milik invocation ini.
      const rm = h.logDocker().trim().split("\n").filter((l) => l.startsWith("rm -f "));
      expect(rm).toHaveLength(1);
      expect(rm[0]).toMatch(/^rm -f registry-uji-\S+$/);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("memromosikan image dari image store klasik lewat digest config", () => {
    const h = siapkanHarness();
    try {
      // Image store klasik: bukti mencatat ID image (= digest config), sedangkan
      // docker push menyusun manifest baru dengan digest yang berbeda.
      const idImage = `sha256:${"ab".repeat(32)}`;
      writeFileSync(
        h.manifest,
        JSON.stringify({
          schemaVersion: 2,
          mediaType: "application/vnd.docker.distribution.manifest.v2+json",
          config: { mediaType: "application/vnd.docker.container.image.v1+json", digest: idImage },
        }),
      );
      const hasil = h.jalankan(h.bukti("klasik.json", { digest: idImage }), { FAKE_IMAGE_ID: idImage });
      expect(hasil.status).toBe(0);
      const buktiPromosi = JSON.parse(readFileSync(join(h.dir, "bukti-promosi.json"), "utf8"));
      expect(buktiPromosi.digest).toBe(idImage);
      expect(buktiPromosi.digestTujuan).toBe(idImage);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("menolak digest config yang cocok bila ID image lokal berbeda", () => {
    const h = siapkanHarness();
    try {
      const idImage = `sha256:${"ab".repeat(32)}`;
      writeFileSync(
        h.manifest,
        JSON.stringify({ schemaVersion: 2, config: { digest: idImage } }),
      );
      const hasil = h.jalankan(h.bukti("klasik-lain.json", { digest: idImage }), {
        FAKE_IMAGE_ID: `sha256:${"ef".repeat(32)}`,
      });
      expect(hasil.status).not.toBe(0);
      expect(existsSync(join(h.dir, "bukti-promosi.json"))).toBe(false);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("gagal bersih saat registry tidak pernah siap", () => {
    const h = siapkanHarness();
    try {
      writeFileSync(join(h.log, "v2.fail"), "");
      const hasil = h.jalankan(h.bukti("registry-mati.json"));
      expect(hasil.status).not.toBe(0);
      const dockerLog = h.logDocker().trim().split("\n");
      expect(dockerLog[0]).toMatch(/^run -d /);
      expect(dockerLog.filter((l) => l.startsWith("rm -f "))).toHaveLength(1);
      expect(existsSync(join(h.dir, "bukti-promosi.json"))).toBe(false);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("gagal bersih saat port registry tidak terbaca, tanpa bukti promosi", () => {
    const h = siapkanHarness();
    try {
      const hasil = h.jalankan(h.bukti("port-rusak.json"), { FAKE_REGISTRY_PORT: "" });
      expect(hasil.status).not.toBe(0);
      const dockerLog = h.logDocker().trim().split("\n");
      expect(dockerLog.filter((l) => l.startsWith("rm -f "))).toHaveLength(1);
      expect(dockerLog.some((l) => l.startsWith("push "))).toBe(false);
      expect(existsSync(join(h.dir, "bukti-promosi.json"))).toBe(false);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });

  it("tidak menghapus container bila docker run gagal membuatnya", () => {
    const h = siapkanHarness();
    try {
      writeFileSync(join(h.log, "docker.fail"), "run\n");
      const hasil = h.jalankan(h.bukti("run-gagal.json"));
      expect(hasil.status).not.toBe(0);
      expect(h.logDocker().trim().split("\n").filter((l) => l.startsWith("rm"))).toHaveLength(0);
    } finally {
      rmSync(h.dir, { recursive: true, force: true });
    }
  });
});
