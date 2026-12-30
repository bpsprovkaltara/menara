#!/usr/bin/env bash
# SEMENTARA: tiga build bersih dengan Google diblokir, lalu cocokkan kelas huruf server dan klien.
set -eo pipefail
for i in 1 2 3; do
  rm -rf .next
  HTTPS_PROXY=http://127.0.0.1:9 https_proxy=http://127.0.0.1:9 HTTP_PROXY=http://127.0.0.1:9 http_proxy=http://127.0.0.1:9 bun run build >/tmp/bangun.log 2>&1 || { tail -40 /tmp/bangun.log; exit 1; }
  srv=$(grep -rhoE '__variable_[0-9a-f]{6}' .next/server | sort -u | tr '\n' ' ')
  css=$(cat .next/static/css/*.css | grep -oE '__variable_[0-9a-f]{6}' | sort -u | tr '\n' ' ')
  goo=$(grep -rlE 'fonts\.(googleapis|gstatic)\.com' .next/server .next/static | wc -l || true)
  fnt=$(cd .next/static/media && ls *.woff2 | tr '\n' ' ')
  echo "BANGUN $i server=[$srv] css=[$css] sama=$([ "$srv" = "$css" ] && echo ya || echo TIDAK) google=$goo berkas=[$fnt]"
  [ "$srv" = "$css" ]
done
