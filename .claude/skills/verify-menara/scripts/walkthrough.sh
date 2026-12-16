#!/usr/bin/env bash
# Usage: scripts/walkthrough.sh <feature-id>   (instance sudah di-launch)
# Menjalankan walkthroughs/<feature-id>.walk.ts, menggabungkan rekamannya (urut nama) menjadi
# test-results/verify/<feature-id>/walkthrough.mp4. WALKTHROUGH_SKIP_REKAM=1 hanya menggabung ulang.
set -euo pipefail
fitur="${1:?feature-id wajib, mis. layanan-surat-tugas}"
cd "$(dirname "$0")/../../../.."
masuk="test-results/verify/.walkthrough/$fitur"
if [ -z "${WALKTHROUGH_SKIP_REKAM:-}" ]; then
  rm -rf "$masuk"
  bunx playwright test -c .claude/skills/verify-menara/playwright.walkthrough.config.ts -g "$fitur"
fi
bagian=$(mktemp -d)
daftar="$bagian/daftar.txt"
# `-ss`: Playwright membuka tiap rekaman dengan frame putih kosong sebelum halaman pertama.
# Tiap bagian di-encode sendiri supaya pemotongan tepat, lalu disambung tanpa encode ulang.
for f in "$masuk"/*.webm; do
  keluar="$bagian/$(basename "$f" .webm).mp4"
  ffmpeg -y -loglevel error -ss 0.9 -i "$f" -vf "fps=25,format=yuv420p" \
    -c:v libx264 -crf 23 -preset slow -movflags +faststart "$keluar"
  echo "file '$keluar'" >> "$daftar"
done
mkdir -p "test-results/verify/$fitur"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$daftar" -c copy -movflags +faststart "test-results/verify/$fitur/walkthrough.mp4"
echo "VIDEO test-results/verify/$fitur/walkthrough.mp4"
