# Operasional Menara

## Environment

| Lingkungan | URL / port | Database / runtime |
|---|---|---|
| Lokal | http://localhost:3002 | PostgreSQL host-local menara |
| Test CI | tanpa deployment publik | Bun 1.3.14, PostgreSQL16; integrasi `menara_<slug>_<run-id>_test` (`scripts/test.ts`), E2E image `menara_ci_e2e_test` |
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
| KINARA_BASE_URL / KINARA_SYNC_API_KEY | Opsional; alamat dan kunci Bearer (cakupan `tim:read`) Sync API tim Kinara. Salah satu kosong = sinkronisasi tim mati tanpa panggilan keluar; halaman `/sistem/sinkronisasi-tim` menyatakan belum dikonfigurasi. Kunci dibuat di Kinara; jangan dicetak atau dicatat |
| CRON_SECRET | Opsional; rahasia Bearer untuk `POST /api/cron/sinkronisasi-tim` (openssl rand -hex 32). Kosong = route selalu 401. Jangan dicetak atau dicatat |
| NODE_ENV / PORT | development untuk dev; production / 3001 di runner |
| POSTGRES_USER/PASSWORD/DB | Compose DB; ganti password default sebelum deployment |
| SEED_ADMIN_EMAIL/PASSWORD | Override bootstrap admin; password wajib saat seed production |

Jangan mencetak environment/URL bercredential. NEXTAUTH_DEBUG bukan variabel kontrak yang dibuktikan source. Source: .env.example, auth config, Dockerfile, Compose, seed.

## Build and image

Dockerfile tahap deps → builder → runner, `oven/bun:1.3.14-slim`. deps memasang frozen lock; builder generate Prisma, membundel seed referensi, dan membangun Next standalone. DATABASE_URL dummy saat build tidak membuka DB nyata. Runner memakai user non-root `bun`, CLI Prisma, generated client, serta `prisma/seed.mjs`; tidak membawa sumber private atau pintu CLI impor pegawai/ABK lama. Port 3001; health setiap 30 detik, timeout 5 detik, grace 20 detik, retry 3.

CI runner capacity, the `CI_RUNNER` emergency switch and host steps are in [ci-runners](ci-runners.md).

## Deploy procedure

```mermaid
flowchart LR
    Source[Source + frozen lock] --> Build[Build image]
    Build --> Backup[Backup DB dan catat revision]
    Backup --> Start[Start app]
    Start --> Migration[entrypoint: prisma migrate deploy]
    Migration --> Server[bun server.js]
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
SEED_DEMO_DATA=false SEED_ADMIN_EMAIL='<email-admin-asli>' SEED_ADMIN_PASSWORD='<password-kuat>' bun prisma/seed.mjs
```

Instalasi baru hanya mempunyai referensi dan akun bootstrap, tanpa pegawai atau ABK contoh. Setelah login, ADMIN/SUPER_ADMIN mengunggah daftar pegawai di **Pegawai → Import Excel**, memeriksa preview Gabung aman, lalu menerapkan. Hanya SUPER_ADMIN boleh memilih Snapshot penuh; pegawai aktif/cuti yang hilang di-soft-delete, akun aktif terkait dinonaktifkan, dan konsumen Sync API menerima tombstone. Konfirmasi penonaktifan wajib.

Selanjutnya kelola ejaan yang diperlukan di **Perencanaan → Pemetaan Nama ABK**, lalu unggah workbook di **Import ABK**. Batas berkas `.xls`/`.xlsx` 20 MB; reverse proxy harus menerima multipart sedikitnya 21 MB. Preview/apply tetap memvalidasi workbook dan blocker. **ABK belum diimpor** bukan kebutuhan nol. Jangan mengisi produksi dengan seed demo, menyalin roster ke container, atau menjalankan ulang seed untuk memperbarui data instalasi lama.

Bundel dibuat oleh `db:bundle-scripts`; operator memverifikasi target serta izin sebelum bootstrap/migrasi aktual. Prosedur berikut menjaga data instalasi lama. Versi/konfigurasi DB resource Coolify aktual belum dipelihara — diisi operator.

### Peralihan privat sumber ABK

Migrasi konflik dan pemetaan hanya membuat penyimpanan/constraint serta pencatatan transisi; tidak menanam nama/NIP atau mengimpor ulang data. Dua JSON ABK lama tidak ada di HEAD/image baru, tetapi riwayat Git tidak ditulis ulang. Sebelum memakai image baru, siapkan arsip sumber privat dan penanggung jawab rekonsiliasi:

1. Operator berwenang mencadangkan database dan mengarsipkan kedua JSON ABK
   lama, pemetaan, serta workbook terkait di penyimpanan privat berizin terbatas,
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
   ditinjau, lalu periksa formasi, kebutuhan, penugasan, dan konflik dari database.
   Observasi konflik serta riwayat koreksi harus tersedia; peringatan hanya
   berlaku selama ketidakcocokan masih ada. Unggahan ini bukan izin menghapus
   atau mengganti data produksi yang sudah tersimpan.
6. Pengelola menandatangani kesiapan database, rekonsiliasi inventaris, dan
   cadangan privat sebelum membuang sumber terakhir. Pertahankan arsip privat
   sesuai retensi; tidak ada backfill PII otomatis dalam migrasi ini.

## Scheduled tasks

### Sinkronisasi tim Kinara

Atur `CRON_SECRET` di environment aplikasi, lalu buat Scheduled Task di Coolify (atau cron host) yang memanggil route dengan rahasia itu, misalnya tiap jam:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/sinkronisasi-tim
```

Route berada di luar `proxy.ts` dan tidak menerima sesi login. Tanpa atau salah rahasia atau `CRON_SECRET` kosong: 401. Kinara belum dikonfigurasi: 200 `DILEWATI/BELUM_DIKONFIGURASI` tanpa panggilan keluar. Bertabrakan dengan pemicu manual: 200 `DILEWATI/SEDANG_BERJALAN` (lease). Kegagalan sinkronisasi tetap 200 dengan `status: "GAGAL"`; pantau di halaman `/sistem/sinkronisasi-tim`.

Tidak ada scheduler aplikasi/cron deployment terdefinisi di repo. Panduan sebelumnya mengusulkan backup harian pukul02:00 di host; jadwal aktif, retensi, lokasi backup, enkripsi, alert kegagalan, dan pemilik belum dipelihara — diisi operator. Job backup dipisahkan dari request aplikasi dan kegagalan harus terlihat di monitoring operator.

## Health check and monitoring

GET /api/health publik, query SELECT1: 200 {"status":"ok","version":"0.1.0"} dari package.json, atau 503 {"status":"degraded"} bila DB gagal. Ini bukan envelope success/error domain. Dockerfile/Compose memakai endpoint yang sama. curl --fail menangkap503; jangan menganggap /login200 membuktikan DB sehat.

Setelah deploy: /api/health, /login, dashboard dengan akun sah, API terautentikasi, empty-scope KEPALA, dan log startup tanpa PII. Dashboard monitoring, alert dan kanal eskalasi belum dipelihara — diisi operator. Periksa docker compose logs app dengan akses privat dan tanpa menyalin secret/PII.

## Backup and restore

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

## Incident playbook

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

1. Setiap satker yang layanannya dibuka punya minimal satu petugas layanan berlaku (`petugas_layanan`, dikelola ADMIN/SUPER_ADMIN). Satker tanpa petugas tampil "belum dibuka".
2. Ada minimal satu akun pemilik peran ADMIN, aktif, berpegawai di satker provinsi, dan bukan petugas layanan provinsi. Akun itu juga bukan SUPER_ADMIN, bukan Kepala BPS Provinsi, dan bukan Kabag Umum. Tanpa akun ini, tiket yang disembunyikan dari petugas tidak punya pembaca.
3. Tidak ada petugas layanan provinsi yang juga Kepala BPS Provinsi, Kabag Umum, atau pemilik peran SUPER_ADMIN, karena orang seperti itu tidak bisa menjawab.

### Langkah setelah deploy: mengisi petugas layanan

Migrasi `petugas_layanan` membuat tabel kosong dan tim lama sudah dihapus, jadi **gerbang layanan tertutup di semua satker sampai daftar ini diisi** (tiket tidak bisa dibuat atau dijawab, tampil "belum dibuka"). Menara tidak mengisinya otomatis dan tidak mengambilnya dari Kinara. Setelah deploy:

1. Masuk sebagai ADMIN atau SUPER_ADMIN, buka `/petugas-layanan`.
2. Untuk tiap satker yang layanannya dibuka: pilih satker, pegawai aktif satker itu, dan tanggal mulai (kalender WITA); tanggal selesai boleh kosong. Hanya penetapan yang berlaku hari ini yang memberi hak baca.
3. Periksa tiga prasyarat di atas (satu ADMIN provinsi non-petugas, tidak ada petugas yang juga Kepala/Kabag Umum/SUPER_ADMIN).
4. Untuk satker provinsi, tetapkan jabatan Kepala Bagian Umum di halaman detail unit kerja (`jabatan-kabag-umum`); tanpanya Kabag Umum tidak dikenali pada pembacaan tiket.

Pemilik daftar petugas dan jadwal peninjauan berkala belum dipelihara; diisi operator.

Rilis R1 (Konsultasi) dan R4 (lampiran) bersama migrasinya. Kategori kepegawaian Suaraku dinonaktifkan pada hari yang sama, setelah rilis terverifikasi ([kontrak §12](layanan-kepegawaian.md)).

**Ukuran lampiran.** Lampiran tiket disimpan sebagai `bytea` ([ADR 0015](adr/0015-lampiran-tiket-bytea.md)), sehingga database dan backup ikut membesar. Pantau ukuran tabel serta tinjau object storage bila pertumbuhan mengganggu backup. Tiket tetap dibatasi 3 × 5 MB. `experimental.proxyClientMaxBodySize: "21mb"` menyediakan pengangkutan multipart untuk workbook maksimal 20 MB; batas file dan validasi tiap route tetap berlaku. Reverse proxy harus mengizinkan envelope tersebut, tanpa menaikkan batas file aplikasi.

**Akses langsung DB ke tabel `tiket`, `tiket_entri`, `tiket_bacaan`, `tiket_lampiran`.** Isinya konsultasi pribadi. Tidak ada pembaca lewat aplikasi bagi SUPER_ADMIN, Kepala, atau Kabag Umum (kontrak §4). Akses langsung hanya untuk insiden dan bersifat break-glass oleh operator:

- catat sebelum akses: alasan insiden, waktu, operator, dan tabel yang dibuka; jangan catat judul, isi, atau NIP;
- baca seminimal mungkin, utamakan kolom metadata (`id`, `status`, stempel) daripada `judul` dan `isi`;
- jangan `UPDATE`/`DELETE` `tiket_entri` atau `tiket_lampiran` (append-only) dan jangan mengubah `jalur` atau `dikecualikan_pegawai_ids`;
- jangan membaca kolom `tiket_lampiran.isi` maupun `nama_tampil` kecuali insiden memang menyangkut berkas itu;
- jangan menyalin isi ke tiket insiden, chat, atau log.

Penyetuju akses dan tempat catatan disimpan belum dipelihara — diisi operator.

## Sinkronisasi tim Kinara

Salinan baca keanggotaan tim (`kinara_tim_keanggotaan`) hanya ditulis layanan sinkronisasi. Pintu masuk tunggal: `SinkronkanTim` (tombol di `/sistem/sinkronisasi-tim`; cron memakai pintu yang sama). Tanpa cursor: snapshot awal. Selain itu: changes dari cursor tersimpan.

- **Cursor.** Setelah snapshot, cursor = `snapshotCursor` (`cursor_jenis = SNAPSHOT`, dikirim sebagai `snapshotCursor`); setelah halaman changes pertama, cursor = `nextCursor` (`CHANGES`, dikirim sebagai `cursor`). Format keduanya berbeda di Kinara. Tiap halaman changes ditulis dan cursor dimajukan dalam satu transaksi; gagal di tengah tidak memajukan cursor, ulang melanjutkan dari halaman itu. Entri changes memuat keadaan lengkap, jadi menerapkan halaman yang sama dua kali menghasilkan keadaan yang sama.
- **Lease.** Satu penulis sekaligus (lease + fencing token). Pemegang lease yang kedaluwarsa dan sudah diambil alih tidak bisa menulis.
- **Changes tidak memuat NIP.** Kontrak Kinara (`docs/sync-api-tim.md`, kinara-app #56/#57/#58) hanya membawa `pegawaiId` Kinara, bukan NIP atau `menaraPegawaiId`. Keputusan: baris yang sudah ada mempertahankan NIP dan tautan pegawainya; keanggotaan baru meminjam NIP dan tautan dari keanggotaan lain milik orang yang sama (`kinara_pegawai_id`) dan nama/unit/periode dari tim yang sama. Bila orang atau tim itu belum dikenal, baris disimpan tak lengkap (`nip = ""` atau `tim_nama = ""`) dan sinkronisasi langsung diikuti snapshot penuh yang melengkapinya. Baris yang pegawainya belum cocok dicocokkan ulang lewat NIP pada tiap sinkronisasi.
- **Dihapus di sumber.** Keanggotaan dengan `deletedAt`, atau pada tim yang dihapus (`TIM_DIHAPUS`), ditandai `dihapus_di_sumber` dan tidak dibuang oleh changes. `dihapus` pada ringkasan changes = jumlah baris bertanda; pada snapshot = jumlah baris yang disapu.
- **Pemulihan.** Tombol "Muat ulang penuh (pemulihan)" (`POST /api/v1/sinkronisasi-tim?mode=snapshot`) memuat ulang snapshot penuh dan membuang baris yang tak lagi dikirim Kinara, sehingga salinan sama dengan Kinara. Pakai bila changes gagal terus (mis. cursor ditolak setelah Kinara dipulihkan).

### Kesenjangan kontrak Kinara

Temuan #81 dan #82 pada kontrak Sync API tim Kinara (`docs/sync-api-tim.md` di kinara-app). Belum ada jaminan bahwa Kinara akan menutupnya; Menara tidak mengarang nilainya:

- Payload snapshot tidak membawa id tim KIPAPP, waktu status berubah, waktu sumber diubah, maupun rentang periode (hanya nama dan tahun). Riwayat tim tidak bisa menampilkan atau mengurutkan berdasarkan hal-hal itu.
- Changes tidak membawa NIP; lihat penanganan di atas. Baris yang belum dilengkapi tampil tak lengkap sampai snapshot penuh berikutnya.
- Impor contoh `tim_matriks` di Kinara dan sinkronisasi ke Menara belum pernah dijalankan terhadap Kinara asli dari lingkungan pengembangan; yang terbukti hanya terhadap server Kinara palsu berisi contoh payload (`tests/fixtures/kinara/`). Verifikasi pertama terhadap Kinara asli dilakukan operator setelah deploy.

### Riwayat tim dan KEPALA

Riwayat tim tampil di profil pegawai (`/pegawai/:id`, ADMIN/SUPER_ADMIN) dan `/saya` (PEGAWAI). KEPALA saat ini **tidak punya halaman** yang menampilkannya: aturan "KEPALA hanya subtree unitnya" baru ditegakkan di use case `BacaRiwayatTimPegawai`, belum terpakai oleh halaman mana pun untuk KEPALA. Jangan menganggap KEPALA sudah dapat melihat riwayat tim; menambah halaman itu butuh keputusan terpisah.

## Recovery

Reset password pegawai memakai workflow akun yang diaudit dan role berwenang. Recovery admin langsung DB adalah break-glass oleh operator, dengan backup, audit perubahan, hash bcrypt12, tanpa password/hash di log publik; jangan memakai password contoh tetap. Seed ulang hanya dev/staging setelah tinjauan dampak, bukan reset produksi. Regenerate client melalui bun run db:generate atau rebuild image jika schema/client drift; jangan menghapus generated di runner berjalan. Verifikasi health/session/scope setelah recovery.
