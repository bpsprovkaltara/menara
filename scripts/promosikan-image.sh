#!/usr/bin/env bash
# Promosikan image yang sudah lulus E2E ke tag uji di registry sekali pakai.
# Jangan membangun ulang. Identitas invocation (revisi/run/platform) datang dari
# environment CI, bukan dari bukti; bukti yang tidak cocok ditolak SEBELUM
# docker dipanggil sama sekali. Registry hanya loopback HTTP tanpa sudo/TLS.
set -euo pipefail

: "${BUKTI_E2E:?}"
: "${IMAGE_REF:?}"
: "${REVISI_SUMBER:?}"
: "${RUN_ID:?}"
: "${PLATFORM:?}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="menara"
TAG_KANDIDAT="kandidat-${RUN_ID}"
TAG_TUJUAN="uji-${RUN_ID}"
KONTAINER="registry-uji-$$"
ACCEPT="application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json, application/vnd.docker.distribution.manifest.list.v2+json"
milik=0
etiket=""
bersihkan() {
  local status=$?
  # Hanya container dan tag yang benar-benar dibuat invocation ini; tanpa pre-delete nama tetap.
  if [[ "$milik" == 1 ]]; then docker rm -f "$KONTAINER" >/dev/null 2>&1 || true; fi
  if [[ -n "$etiket" ]]; then docker image rm --no-prune "$etiket" >/dev/null 2>&1 || true; fi
  rm -rf "${WORKDIR:-}"
  exit "$status"
}

# 1) Validasi bukti terhadap identitas invocation — sebelum mutasi apa pun.
bun "$ROOT/scripts/bukti-image.ts" nilai-bukti "$BUKTI_E2E" \
  --revisi "$REVISI_SUMBER" --run "$RUN_ID" --platform "$PLATFORM"
HARAP_DIGEST="$(jq -er '.digest' "$BUKTI_E2E")"
WORKDIR="$(mktemp -d)"

# 2) Registry sekali pakai: loopback, HTTP, nama unik, tanpa sudo/tanpa trust global.
#    Port host dipilih Docker (dinamis) agar beberapa job promosi di runner yang sama
#    tidak berebut satu port tetap; port dibaca balik dari container ini sendiri.
trap bersihkan EXIT
docker run -d --name "$KONTAINER" -p 127.0.0.1::5000 registry:2 >/dev/null
milik=1
PORT="$(docker port "$KONTAINER" 5000/tcp | awk -F: 'NR==1 {print $NF}')"
if [[ ! "$PORT" =~ ^[1-9][0-9]{0,4}$ ]]; then echo "port registry sekali pakai tidak terbaca" >&2; exit 1; fi
REGISTRY="127.0.0.1:${PORT}"

siap=0
for _ in $(seq 1 30); do
  if curl -fsS "http://${REGISTRY}/v2/" >/dev/null 2>&1; then siap=1; break; fi
  sleep 1
done
if [[ "$siap" != 1 ]]; then echo "registry sekali pakai tidak siap" >&2; exit 1; fi

# 3) Dorong kandidat, lalu baca digest-nya dari registry (bukan dari inspect lokal).
docker tag "$IMAGE_REF" "${REGISTRY}/${REPO}:${TAG_KANDIDAT}" >/dev/null
etiket="${REGISTRY}/${REPO}:${TAG_KANDIDAT}"
docker push "${REGISTRY}/${REPO}:${TAG_KANDIDAT}" >/dev/null
digest_header() {
  curl -fsSI -H "Accept: ${ACCEPT}" "http://${REGISTRY}/v2/${REPO}/manifests/$1" \
    | tr -d '\r' | awk -F': ' 'tolower($1)=="docker-content-digest" {print $2}'
}
config_digest() {
  curl -fsS -H "Accept: ${ACCEPT}" "http://${REGISTRY}/v2/${REPO}/manifests/$1" \
    | jq -r '.config.digest // empty' 2>/dev/null || true
}
DIGEST_KANDIDAT="$(digest_header "$TAG_KANDIDAT")"
# Image store containerd (runner self-hosted) mencatat digest manifest, jadi
# digest registry harus sama persis. Image store klasik (runner GitHub-hosted)
# mencatat ID image = digest config; `docker push` menyusun ulang manifest
# sehingga digest manifest berbeda, tetapi config (berisi diff_id setiap layer)
# tetap identik. Mode config hanya dipakai bila ID image lokal memang sama
# dengan bukti DAN config manifest di registry juga sama.
MODE_DIGEST="manifest"
if [[ "$DIGEST_KANDIDAT" != "$HARAP_DIGEST" ]]; then
  ID_LOKAL="$(docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null || true)"
  CONFIG_KANDIDAT="$(config_digest "$TAG_KANDIDAT")"
  if [[ "$ID_LOKAL" == "$HARAP_DIGEST" && "$CONFIG_KANDIDAT" == "$HARAP_DIGEST" ]]; then
    MODE_DIGEST="config"
  else
    echo "digest registry kandidat ${DIGEST_KANDIDAT:-<kosong>} berbeda dari bukti ${HARAP_DIGEST}" >&2
    exit 1
  fi
fi

# 4) Promosi: salin manifest di sisi registry, lalu verifikasi digest tag tujuan dari registry.
curl -fsS -D "$WORKDIR/headers" -H "Accept: ${ACCEPT}" \
  -o "$WORKDIR/manifest.json" "http://${REGISTRY}/v2/${REPO}/manifests/${TAG_KANDIDAT}"
CTYPE="$(tr -d '\r' < "$WORKDIR/headers" | awk -F': ' 'tolower($1)=="content-type" {print $2; exit}')"
curl -fsS -X PUT -H "Content-Type: ${CTYPE}" --data-binary "@$WORKDIR/manifest.json" \
  "http://${REGISTRY}/v2/${REPO}/manifests/${TAG_TUJUAN}" >/dev/null
DIGEST_TUJUAN="$(digest_header "$TAG_TUJUAN")"
if [[ "$MODE_DIGEST" == "config" ]]; then
  # Tag tujuan harus menunjuk manifest yang sama dengan kandidat; identitas
  # yang dibandingkan validator adalah digest config-nya.
  if [[ "$DIGEST_TUJUAN" != "$DIGEST_KANDIDAT" ]]; then DIGEST_TUJUAN=""; else DIGEST_TUJUAN="$(config_digest "$TAG_TUJUAN")"; fi
fi

# 5) Keputusan akhir tetap lewat validator; bukti promosi ditulis hanya bila lolos.
jq -n \
  --slurpfile bukti "$BUKTI_E2E" \
  --arg revisi "$REVISI_SUMBER" \
  --arg platform "$PLATFORM" \
  --arg run "$RUN_ID" \
  --arg registry "$REGISTRY" \
  --arg digestTujuan "${DIGEST_TUJUAN:-}" \
  '{
    revisiSumber: $revisi,
    digest: $bukti[0].digest,
    platform: $platform,
    tujuan: ("http://" + $registry + "/v2/menara/manifests/uji-" + $run),
    bukti: $bukti[0],
    digestTujuan: $digestTujuan,
  }' > "$WORKDIR/permintaan.json"
bun "$ROOT/scripts/bukti-image.ts" putuskan "$WORKDIR/permintaan.json"
cp "$WORKDIR/permintaan.json" bukti-promosi.json
