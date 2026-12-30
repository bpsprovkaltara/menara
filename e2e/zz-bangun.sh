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
# Pembanding: kode main (next/font/google) di port 4999, DB dan rahasia yang sama.
rm -rf ../zz-lama; cp -al . ../zz-lama; cd ../zz-lama
rm -rf .next src/app/layout.tsx; cp e2e/zz-layout-lama.txt src/app/layout.tsx
bun run build >/tmp/bangun-lama.log 2>&1 || { tail -40 /tmp/bangun-lama.log; exit 1; }
echo "BANGUN lama server=[$(grep -rhoE '__variable_[0-9a-f]{6}' .next/server | sort -u | tr '\n' ' ')] css=[$(cat .next/static/css/*.css | grep -oE '__variable_[0-9a-f]{6}' | sort -u | tr '\n' ' ')]"
(NEXTAUTH_URL=http://127.0.0.1:4999 nohup bun --bun next start -H 127.0.0.1 -p 4999 >/tmp/lama.log 2>&1 &)
