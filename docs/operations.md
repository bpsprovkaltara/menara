# Operasional Menara

## Environment

| Lingkungan | URL / port | Database / runtime |
|---|---|---|
| Lokal | http://localhost:3002 | PostgreSQL host-local menara |
| Test CI | tanpa deployment publik | Bun 1.3.14, PostgreSQL16; integrasi `menara_<slug>_<run-id>_test` (globalSetup), E2E image `menara_ci_e2e_test` |
| Compose deployment | http://localhost:3001 bila tanpa proxy | `oven/bun:1.3.14-slim`, PostgreSQL16, service db |
| Production tercatat | https://menara.kaltarastats.id | Coolify Dockerfile buildpack, DB resource terpisah |

Branch produksi tercatat main pada panduan deployment; konfirmasi branch/URL staging, pemilik host, dan SLA belum dipelihara — diisi operator. Compose adalah surface staging/production, bukan DB lokal/test. Host mapping DB Compose 127.0.0.1:5434 → db:5432, volume db-data persisten.

## Environment variables

| Variabel | Kebutuhan |
|---|---|
| DATABASE_URL | Wajib; PostgreSQL + schema=public. Compose override host ke db; Coolify memakai hostname internal resource |
| NEXTAUTH_SECRET | Wajib secret stabil; generate openssl rand -base64 32 |
| NEXTAUTH_URL | URL publik; dev 3002, start/image 3001, produksi domain HTTPS |
| AUTH_TRUST_HOST | true untuk reverse proxy produksi |
| INTERNAL_API_KEY | Secret integrasi legacy; openssl rand -hex 32; konsumen baru memakai Bearer ApiClient |
| NODE_ENV / PORT | development untuk dev; production / 3001 di runner |
| POSTGRES_USER/PASSWORD/DB | Compose DB; ganti password default sebelum deployment |
| SEED_ADMIN_EMAIL/PASSWORD | Override bootstrap admin; password wajib saat seed production |

Jangan mencetak environment/URL bercredential. NEXTAUTH_DEBUG bukan variabel kontrak yang dibuktikan source. Source: .env.example, auth config, Dockerfile, Compose, seed.

## Build dan image

Dockerfile tahap deps → builder → runner, `oven/bun:1.3.14-slim`. deps memasang `bun install --frozen-lockfile` tanpa token (komponen DS sudah di repo sebagai salinan registry). builder generate Prisma, bundle scripts seed/import, Next standalone. Build DATABASE_URL dummy hanya untuk eager initialization, tidak membuka DB nyata. Runner non-root nextjs, global Prisma7.8.0, generated client dan prisma/*.mjs, EXPOSE3001. Health tiap30s, timeout5s, grace20s, retry3.

## Deploy procedure

```mermaid
flowchart LR
    Source[Source + frozen lock] --> Build[Build image]
    Build --> Backup[Backup DB dan catat revision]
    Backup --> Start[Start app]
    Start --> Migration[entrypoint: prisma migrate deploy]
    Migration --> Server[node server.js]
    Server --> Verify[health, login, role/scope]
```

Operator memastikan backup dan target DB benar sebelum deploy:

```bash
docker compose up -d --build
docker compose ps
curl --fail http://localhost:3001/api/health
```

Compose menunggu pg_isready; entrypoint set -e dan migrate deploy sebelum server. Kegagalan migration menggagalkan startup. Jangan db:push pada produksi. Untuk deployment non-image gunakan bun install --frozen-lockfile, bun run db:generate, bun run build, lalu bun run start setelah migrate deploy dengan environment yang tepat.

### Coolify

Resource app source bpsprovkaltara/menara, main, Dockerfile, exposed port3001. Resource PostgreSQL terpisah, DATABASE_URL internal, domain produksi dan Let's Encrypt, AUTH_TRUST_HOST=true. Build tidak butuh variabel GITHUB_TOKEN. Bootstrap sekali setelah pemeriksaan operator, via terminal container:

```sh
SEED_ADMIN_EMAIL='<email-admin-asli>' SEED_ADMIN_PASSWORD='<password-kuat>' node prisma/seed.mjs
# roster asli tidak ada di image; siapkan dulu, mis. dari host:
#   docker exec <container> mkdir -p /app/prisma/seed-data/private
#   docker cp pegawai.json <container>:/app/prisma/seed-data/private/pegawai.json
node prisma/import-pegawai.mjs
```

Image hanya membawa roster sintetis. Di `NODE_ENV=production` `import-pegawai.mjs` menolak berjalan tanpa `prisma/seed-data/private/pegawai.json`, supaya pegawai "Uji …" tidak masuk database produksi.

Bundel ada dari db:bundle-scripts, tidak perlu tsx/source di runner. Bootstrap memakai data instansi dan mengubah DB; hindari seed ulang tanpa meninjau dampak. Versi/konfigurasi DB resource Coolify aktual belum dipelihara — diisi operator.

### Peralihan privat pemetaan nama ABK

Migrasi `20261110020000_abk_name_mapping` hanya membuat tabel dan batas
keunikan; tidak menyalin nama/NIP, mengubah satker, atau mengimpor ulang ABK.
Untuk instalasi lama, lakukan langkah berikut sebelum sumber statis
`kepka-182-name-overrides.json` dipensiunkan:

1. Operator berwenang mencadangkan database dan mengarsipkan sumber pemetaan
   lama beserta workbook terkait di penyimpanan privat berizin terbatas,
   di luar checkout, image, tiket, dan artefak CI. Catat revision dan jumlah
   entri, bukan nama/NIP dalam laporan publik. Jangan menjalankan ulang seed.
2. Setelah migrasi diterapkan dalam deployment yang disetujui, pastikan
   roster tujuan telah tersedia, pegawainya aktif, dan satker sumber/tujuan
   masih sama. Entri lama yang tidak sah harus diselesaikan oleh pengelola
   data, bukan dipaksa cocok atau dibuang tanpa keputusan tercatat.
3. ADMIN/SUPER_ADMIN membuka **Perencanaan → Pemetaan Nama ABK**, memilih
   satker, memasukkan ejaan sumber persis dari arsip privat, memilih pegawai
   tujuan, dan mencatat alasan berikut rujukan pemeriksaan privat. Akhiran
   NIP yang dimasking membantu membedakan nama pegawai yang sama.
   Keunikan mengikuti normalisasi matcher per satker, bukan nama global;
   gabungkan duplikat normalisasi hanya setelah konfirmasi pengelola data.
4. Cocokkan inventaris privat dengan daftar database melalui UI, termasuk
   alasan setiap entri yang tidak dipindahkan. Tambah, ubah, dan hapus
   pemetaan membuat audit actor/alasan dalam transaksi yang sama; menghapus
   pemetaan tidak menghapus riwayat audit.
5. Unggah workbook terkait melalui **Import ABK**, periksa jumlah override,
   unmatched, konflik satker, blocker, dan dampak formasi/penugasan.
   Pemetaan untuk nama/satker lain tidak menghalangi unggahan ini.
   Jika pemetaan atau data berubah setelah preview, buat preview baru;
   apply yang memakai dampak lama ditolak. Terapkan hanya dampak yang sudah
   ditinjau, lalu periksa hasil perencanaan dari database.
6. Pengelola menandatangani kesiapan database, rekonsiliasi inventaris, dan
   cadangan privat sebelum penghapusan final sumber lama oleh tiket #60.
   Pertahankan arsip privat sesuai kebijakan retensi; tidak ada backfill
   PII otomatis atau penghapusan data produksi dalam prosedur ini.

## Scheduled tasks

Tidak ada scheduler aplikasi/cron deployment terdefinisi di repo. Panduan sebelumnya mengusulkan backup harian pukul02:00 di host; jadwal aktif, retensi, lokasi backup, enkripsi, alert kegagalan, dan pemilik belum dipelihara — diisi operator. Job backup dipisahkan dari request aplikasi dan kegagalan harus terlihat di monitoring operator.

## Health check dan monitoring

GET /api/health publik, query SELECT1: 200 {"status":"ok","version":"0.1.0"} dari package.json, atau 503 {"status":"degraded"} bila DB gagal. Ini bukan envelope success/error domain. Dockerfile/Compose memakai endpoint yang sama. curl --fail menangkap503; jangan menganggap /login200 membuktikan DB sehat.

Setelah deploy: /api/health, /login, dashboard dengan akun sah, API terautentikasi, empty-scope KEPALA, dan log startup tanpa PII. Dashboard monitoring, alert dan kanal eskalasi belum dipelihara — diisi operator. Periksa docker compose logs app dengan akses privat dan tanpa menyalin secret/PII.

## Backup dan restore

Dump konsisten memakai pg_dump; pilih nama/user sesuai POSTGRES_* aktual, simpan file berizin terbatas di luar repo:

```bash
docker compose exec -T db pg_dump -U menara menara > backup.sql
```

Sebelum restore: tentukan titik pemulihan, hentikan writer, simpan backup kondisi sekarang, verifikasi hash/ukuran dump dan target DB. Uji restore lebih dulu pada DB terisolasi. Restore dump SQL hanya ke target kosong yang disiapkan operator:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U menara menara < backup.sql
```

Dump default tidak membersihkan DB terisi; jangan menganggap restore menimpa/undo migration otomatis. Rekonsiliasi outbox/cursor konsumen bila DB dipulihkan ke titik lama; verifikasi login, jumlah dan relasi, health sebelum membuka writer. Retensi dan bukti restore drill belum dipelihara — diisi operator.

## Rollback

Aplikasi: catat revision/image sehat, redeploy versi itu, cek kompatibilitas schema dan health. Jangan reset/revert working tree pihak lain. Prisma tidak menyediakan rollback otomatis migration: pilih forward-fix atau restore backup/PITR dengan operator. Jangan SQL korektif ad hoc tanpa tinjauan integrity/audit. Downgrade image tidak memulihkan data. Uji migrasi pada DB `*_test` memakai restore disposable dari snapshot, bukan down. Tulisan setelah snapshot tidak kembali, dan menghapus kolom baru tidak memulihkan data yang migrasi buang.

## Playbook insiden

| Gejala | Diagnosis dan tindakan |
|---|---|
| P1 layanan mati/5xx | docker compose ps/logs; cek health, migration startup, DB/network, disk/memori host; restart service terarah; rollback image sehat bila perlu |
| P2 login/401 | secret stabil, URL/domain, AUTH_TRUST_HOST, akun aktif dan role DB; jangan membuka akses untuk mengatasi401 |
| P3 sync/internal401 | client aktif/scopes/revocation, Bearer valid; untuk legacy key kedua sistem sesuai secara privat. Jangan log/cetak key atau NIP nyata |
| P4 DB503/timeout | pg_isready, koneksi/pool, resource DB/disk, target DATABASE_URL; generated client sesuai schema; restart pool setelah akar masalah diperbaiki |
| Latensi tinggi | periksa indeks filter, N+1, query plan dan koneksi; diagnostik tanpa payload PII |
| Impor gagal/blocker | preview laporan masking; cocokkan alias/anchor/canonical drift; apply ulang hanya setelah blocker selesai |
| Scope KEPALA kosong | state sah; tampilkan alasan dan verifikasi penetapan kepala, jangan ubah [] menjadi query tanpa batas |

L1 responder operator → L2 pengelola aplikasi bila tak selesai30menit → L3 administrator infrastruktur untuk DB/network/host adalah rancangan eskalasi historis; nama, kontak dan target waktunya belum dipelihara — diisi operator.

## Layanan kepegawaian

**Prasyarat data sebelum gerbang dibuka di produksi** (diperiksa operator, bukan agent):

1. Tim SDM (`tim_kerja.kode_eksternal = 'TIM_SDM'`) punya minimal satu anggota berlaku di satker provinsi.
2. Ada minimal satu akun pemilik peran ADMIN, aktif, berpegawai di satker provinsi, dan bukan anggota Tim SDM. Akun itu juga bukan SUPER_ADMIN, bukan Kepala BPS Provinsi, dan bukan Kabag Umum. Tanpa akun ini, tiket yang disembunyikan dari Tim SDM tidak punya pembaca.
3. Setiap satker kab/kota punya pemangku jabatan Kepala Subbagian Umum berstatus `AKTIF`, yaitu jabatan `jabatanKetuaId` milik tim organik Subbagian Umum (`tim_kerja.kode_eksternal = '92810'`). Bila tidak, layanan satker itu tampil "belum dibuka".
4. Tidak ada anggota Tim SDM yang juga Kepala BPS Provinsi, Kabag Umum, atau pemilik peran SUPER_ADMIN, karena orang seperti itu tidak bisa menjawab.

Rilis R1 (Konsultasi) dan R4 (lampiran) bersama migrasinya. Kategori kepegawaian Suaraku dinonaktifkan pada hari yang sama, setelah rilis terverifikasi ([kontrak §12](layanan-kepegawaian.md)).

**Ukuran lampiran.** Lampiran tiket disimpan sebagai `bytea` ([ADR 0015](adr/0015-lampiran-tiket-bytea.md)), sehingga database dan backup ikut membesar. Setelah rilis, pantau berkala `SELECT pg_size_pretty(pg_total_relation_size('tiket_lampiran'));` dan tinjau jalur keluar ke object storage bila pertumbuhannya mengganggu backup. Reverse proxy di depan aplikasi harus menerima badan permintaan paling sedikit 16 MB untuk `/api/v1/layanan/tiket*`. `experimental.proxyClientMaxBodySize: "16mb"` di `next.config.ts` berlaku untuk semua route yang dicocokkan `proxy.ts`, bukan hanya route tiket; impor ABK/PAK yang mengizinkan 20 MB tetap terpotong di atas 16 MB.

**Akses langsung DB ke tabel `tiket`, `tiket_entri`, `tiket_bacaan`, `tiket_lampiran`.** Isinya konsultasi pribadi. Tidak ada pembaca lewat aplikasi bagi SUPER_ADMIN, Kepala, atau Kabag Umum (kontrak §4). Akses langsung hanya untuk insiden dan bersifat break-glass oleh operator:

- catat sebelum akses: alasan insiden, waktu, operator, dan tabel yang dibuka; jangan catat judul, isi, atau NIP;
- baca seminimal mungkin, utamakan kolom metadata (`id`, `status`, stempel) daripada `judul` dan `isi`;
- jangan `UPDATE`/`DELETE` `tiket_entri` atau `tiket_lampiran` (append-only) dan jangan mengubah `jalur` atau `dikecualikan_pegawai_ids`;
- jangan membaca kolom `tiket_lampiran.isi` maupun `nama_tampil` kecuali insiden memang menyangkut berkas itu;
- jangan menyalin isi ke tiket insiden, chat, atau log.

Penyetuju akses dan tempat catatan disimpan belum dipelihara — diisi operator.

## Recovery

Reset password pegawai memakai workflow akun yang diaudit dan role berwenang. Recovery admin langsung DB adalah break-glass oleh operator, dengan backup, audit perubahan, hash bcrypt12, tanpa password/hash di log publik; jangan memakai password contoh tetap. Seed ulang hanya dev/staging setelah tinjauan dampak, bukan reset produksi. Regenerate client melalui bun run db:generate atau rebuild image jika schema/client drift; jangan menghapus generated di runner berjalan. Verifikasi health/session/scope setelah recovery.
