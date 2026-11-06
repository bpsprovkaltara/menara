# Spec v4: Kanal Konsultasi dan Permintaan Layanan Kepegawaian (Irisan 2 kontrak)

> **Catatan 2026-10-13:** Entri §16 disetujui pemilik dan ditulis sebagai kontrak §11 (`docs/layanan-kepegawaian.md`), dengan tambahan: lampiran dimajukan, dikerjakan sesudah R1 dan sebelum R2, dan gerbang produksi dibuka bersamanya (KT1 dibatalkan); penyimpanan `bytea`, 5 MB, 3 berkas per pesan, PDF/JPEG/PNG, tidak dapat dihapus (KT2 ditutup, ADR 0015); `SALINAN_SK` dibuka di R2, bersama laci Permintaan dan setelah lampiran tersedia (DIKABULKAN mensyaratkan paling sedikit satu lampiran petugas); satker tanpa buku nomor tidak ditawari `NOMOR_SK`; ADMIN provinsi boleh membuat buku untuk satker lain; catatan `DITERUSKAN` berupa teks bebas wajib. Label "R4" dipertahankan untuk lampiran, tetapi urutan rilis menjadi R1 → R4 → R2 → R3. Teks §16 di bawah menjadi sejarah; kontrak §11 yang berlaku. Spec lampiran terpisah masih harus ditulis.
>
> **Catatan 2026-10-08:** KT1–KT5 disetujui pemilik dengan default (R1 tanpa lampiran, balasan setelah SELESAI hanya dibaca, satker tiket = snapshot, hanya buku SK 6500 yang di-seed, penyimpanan lampiran menunggu ADR). Refactor `requireScoped` sudah di-merge (#14); PR #13 ditutup. Entri keputusan pengubah kontrak §6 (§16) belum disetujui.

- **Tanggal:** 2026-10-06.
- **Status:** usulan, siap dieksekusi untuk R1. Entri kontrak untuk R2 dan R3 sudah disetujui (kontrak §11, 2026-10-13); R4 (lampiran) menunggu spec terpisah dan dikerjakan sebelum R2. Keputusan terbuka yang tersisa ada di §5.
- **Kontrak induk:** `docs/layanan-kepegawaian.md` (disepakati 2026-09-26). Penulisan "§n" tanpa keterangan lain merujuk ke kontrak ini. Kontrak ini mengatur siapa menjawab, siapa membaca, laci konsultasi dan permintaan, serta urutan irisan.
- **Repositori:** `/Users/fachri/Projects/01-active/menara` (Next.js 16 App Router, TypeScript, Prisma 7/PostgreSQL, Clean Architecture). Semua path di dokumen ini relatif terhadap root repo.
- Dokumen ini berdiri sendiri. Setiap definisi ditulis lengkap di sini.

## Daftar isi

1. Istilah dan singkatan
2. Ringkasan, tujuan, dan irisan rilis
3. Aktor
4. Pendekatan dan perlakuan PR #13
5. Keputusan terbuka yang tersisa
6. Keputusan yang sudah ditetapkan
7. Model data
8. Aturan akses
9. Status dan transisi
10. Kontrak API
11. UI
12. Pemberitahuan
13. Privasi, keamanan, audit
14. Kriteria penerimaan per irisan
15. Risiko
16. Usulan entri keputusan pengubah kontrak §6 (untuk R2 dan R3)
- Lampiran A. Disposisi temuan audit

---

## 1. Istilah dan singkatan

Istilah domain:

- **Satker** (satuan kerja): BPS Provinsi Kalimantan Utara dan lima BPS Kabupaten/Kota. Ini satu-satunya alamat pegawai (`Pegawai.unitKerjaId`). Kata "sub-unit" tidak dipakai.
- **Bagian Umum** (BPS Provinsi) dan **Subbagian Umum** (BPS Kabupaten/Kota) adalah tim organik, bukan baris `unit_kerja` (ADR 0014). Kode eksternal masing-masing `92100` dan `92810`.
- **Kepala Subbagian Umum (Kasubbag Umum):** pemangku jabatan ketua tim organik Subbagian Umum di satker kab/kota.
- **Kepala Bagian Umum (Kabag Umum):** pemangku jabatan ketua tim organik Bagian Umum di satker provinsi.
- **Tim SDM:** tim fungsi berkode eksternal `TIM_SDM` dengan fungsi `SDM`, hanya ada di satker provinsi (seed `6402b1a`).
- **Tim Kepegawaian:** sebutan fungsi yang menjawab layanan (§1). Dalam Menara, fungsi ini diwujudkan sebagai **petugas** gerbang.
- **Petugas:** orang yang ditetapkan `gerbangAntrean`. Di satker kab/kota petugasnya pemangku Kasubbag Umum. Di satker provinsi petugasnya anggota Tim SDM yang sedang berlaku (§3).
- **ADMIN provinsi:** akun dengan peran aktif ADMIN yang pegawainya beralamat di satker provinsi (§4, tambahan 26 September).
- **Jalur:** `SATKER` berarti tiket dijawab petugas satker tiket. `PROVINSI` berarti "kirim ke provinsi": tiket disembunyikan dari petugas satker dan dijawab ADMIN provinsi yang tidak dikecualikan (§4).
- **Dikecualikan:** daftar `pegawaiId` petugas yang dicatat saat tiket dibuat. Daftar ini tidak pernah berkurang (§4).
- **Laci:** `KONSULTASI` atau `PERMINTAAN` (§2).
- **Buku nomor SK:** daftar nomor Surat Keputusan per satker penerbit yang dicatat petugas di Menara (R3).

Singkatan:

- SK: Surat Keputusan.
- SIPECUT: sistem resmi BPS untuk cuti.
- TTE: tanda tangan elektronik.
- BSrE: Balai Sertifikasi Elektronik, penyedia TTE.
- SIMPEG/SIASN: sistem informasi kepegawaian BPS/BKN.
- WITA: Waktu Indonesia Tengah, UTC+8, zona `Asia/Makassar`.
- CAS (*compare-and-swap*): `UPDATE … WHERE status = <lama>`. Bila 0 baris berubah, berarti sudah didahului proses lain.
- IDOR: akses objek milik orang lain dengan menebak id.
- NFKC: normalisasi Unicode kompatibilitas.
- DTO: objek data polos.
- R1–R4: irisan rilis (§2).

## 2. Ringkasan, tujuan, dan irisan rilis

Pegawai butuh satu kanal resmi di Menara untuk bertanya dan memohon layanan kepegawaian kepada tim Kepegawaian, dengan privasi dan jejak yang layak produksi. Hanya urusan yang sudah menjadi tiket yang dijawab dan ditindak (§2). Irisan ini adalah irisan 2 kontrak (§9 butir 2), dibangun di atas irisan 1 (gerbang petugas) yang sudah ada di `main`.

| Irisan | Isi | Butuh entri §6 (§16)? | Titik berhenti manusia |
|---|---|---|---|
| **R1 Konsultasi** | Laci konsultasi, gerbang petugas, jalur dan pengecualian, utas, status `TERBUKA → SELESAI`, antrean, penanda baca, pemberitahuan lonceng. Tanpa lampiran, tanpa permintaan, tanpa buku nomor | **Tidak.** Patuh kontrak yang berlaku (§2–§5). Lampiran lihat KT1 | Migrasi R1 dijalankan pemilik |
| **R2 Perubahan data** | Laci permintaan dengan jenis `PERUBAHAN_DATA` (kategori `PRESENSI` dan `DATA_KEPEGAWAIAN`) dan `SALINAN_SK` (DIKABULKAN mensyaratkan paling sedikit satu lampiran petugas, dari R4), status `DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`, membuka permintaan dari konsultasi, tautan dua arah | **Ya** | Entri §6 disetujui; migrasi R2 |
| **R3 Nomor SK** | Buku nomor SK per satker penerbit, jenis `NOMOR_SK`, pencatatan nomor manual, `BATAL` beralasan, register | **Ya** | Entri §6; migrasi R3; seed buku |
| **R4 Lampiran** (dikerjakan setelah R1, sebelum R2) | Lampiran tiket pada Konsultasi (§5). `SALINAN_SK` tidak termasuk; jenis itu dibuka di R2. `bytea`, 5 MB, 3 berkas per pesan, PDF/JPEG/PNG, tidak dapat dihapus (ADR 0015) | Tidak (kontrak §11) | Migrasi. **Spec terpisah** sebelum dikerjakan. Gerbang produksi dibuka bersama rilis ini |

Urutan: R1 → R4 → R2 → R3. R1–R4 adalah sub-rilis di dalam irisan 2 (kontrak §9), dan irisan 3 (pustaka) baru dimulai setelah irisan 2 dipakai. Irisan 2 dianggap selesai setelah R3.

## 3. Aktor

| Aktor | Ditentukan oleh (dibaca ulang dari DB setiap request) | Kebutuhan |
|---|---|---|
| **Pemilik/pemohon** | `User.pegawaiId` tidak null, `Pegawai.deletedAt IS NULL`, peran apa pun. Status kepegawaian tidak diperiksa: pegawai `CUTI` boleh (keputusan pemilik). Akun nonaktif sudah ditolak `requireSession` (`src/shared/lib/authz.ts:16-28`) | Membuat tiket, membaca dan membalas tiket sendiri, membatalkan permintaan yang masih terbuka (R2), melihat nomor SK yang dicatat untuknya (R3), menerima pemberitahuan |
| **Petugas satker** | `gerbangAntrean(muatKonteks(satker))` dari `src/core/services/gerbang-layanan.ts:46-66` | Menjawab tiket jalur `SATKER` di satkernya, menutup konsultasi, memutus atau meneruskan permintaan (R2), mencatat dan membatalkan nomor di buku satkernya (R3) |
| **ADMIN provinsi** | `User.activeRole = ADMIN` dan `Pegawai.unitKerja.jenisSatker = PROVINSI` | Membaca tiket jalur `SATKER` (baca saja). Membaca dan menjawab tiket jalur `PROVINSI` bila tidak dikecualikan. Membaca register buku nomor (R3, baca saja) |
| **Kepala BPS Provinsi, Kepala BPS Kab/Kota, Kabag Umum** | `kepalaSatker`, `kepalaBagianUmum` (§8.1) | **Tidak membaca isi tiket** orang lain (§3), termasuk yang berstatus `DITERUSKAN`. Tidak membaca register. Boleh menjadi pemilik tiket sendiri |
| **SUPER_ADMIN** | Ada baris `UserRole.role = SUPER_ADMIN` | **Tidak punya jalur baca tiket atau register di aplikasi pada R1–R3.** Akses teknis lewat aplikasi **ditunda** (keputusan pemilik). Akses DB untuk insiden mengikuti prosedur `docs/operations.md` dan harus tercatat (§4). Boleh menjadi pemilik tiket sendiri bila akunnya tertaut pegawai |
| **Peran KEPALA** | `activeRole = KEPALA` | Tidak mendapat wewenang baru dari tiket (§3). Scope unit KEPALA tidak dipakai di modul ini (D7) |

Status petugas tidak bergantung pada peran aktif. Anggota Tim SDM yang sedang berperan PEGAWAI tetap petugas. Karena itu `/layanan` terbuka untuk semua peran, dan pembatasan dilakukan di use case.

## 4. Pendekatan dan perlakuan PR #13

**Rekomendasi: rewrite di atas gerbang.** PR #13 (`feature/tiket-notifikasi`) tidak di-merge dan tidak di-rebase.

### 4.1 Temuan PR #13

Semua temuan diverifikasi dengan `git show origin/feature/tiket-notifikasi:<path>`:

- **B1.** `prisma/schema.prisma` bertambah 76 baris tanpa direktori migrasi.
- **B2.** `src/presentation/lib/ds-link.tsx`: `RowDetail` diganti `<Link>` dengan glyph `↗`. Perubahan ini global.
- **B3.** `src/app/api/v1/notifikasi/route.ts` hanya menambah item hitungan `tiket-menunggu` untuk ADMIN dan SUPER_ADMIN. Tidak ada penerima, tidak ada status dibaca.
- **B4.** Tidak ada test.
- **Otorisasi objek hanya di route.** `ReplyTiket` dan `UpdateStatusTiket` tidak memeriksa aktor. Balasan diterima pada tiket `SELESAI`. Status bisa diubah bebas dua arah, tanpa tabel transisi dan tanpa audit.
- **Kode mati.** `PengelolaSapaSdm` ada sebagai model, port, adapter, dan use case, tanpa UI dan tanpa seed.
- **Kode tiket.** Dihitung dengan `countByYear + 1`: rawan race, menghitung lintas kategori, dan memakai batas UTC.
- **Kebocoran hash.** `include: { pembuat: true }` ikut memuat hash password.
- **Navigasi.** Tab memakai `<a href>` mentah, dan pengalihan memakai `window.location.href`.
- **Di luar lingkup.** `dotenv ^17.4.2` (dev) diganti `^18.0.3` (dependencies), dan lockfile ikut berubah.
- **Indeks kurang.**
- **Enum dan kebijakan.** Enum `PENGAJUAN_NOMOR_SURAT` tidak cocok dengan labelnya. Komentar kebijakan `SAPA_SDM` belum final ("konfirmasi ke pembimbing"). SUPER_ADMIN termasuk pembaca tiket konseling.
- **Bertentangan dengan kontrak.** `CUTI_IZIN` bertentangan dengan §1 dan §2. Kepemilikan per `User` mengabaikan jalur dan pengecualian (§3, §4).

### 4.2 Yang diambil dari PR #13 sebagai pola

- IDOR ditutup di use case, mengikuti `GetTiket.bolehLihat`.
- Filter pemilik dipaksa di use case.
- Zod tanpa mass assignment.
- Urutan Route V2.
- Tidak ada impor Prisma di lapisan delivery.

### 4.3 Yang dibuang

- Skema dan enum PR.
- `PengelolaSapaSdm`. Penggantinya gerbang, sebagai satu-satunya sumber kebenaran pembaca.
- Perubahan pada `ds-link.tsx`, `notifikasi/route.ts`, `package.json`, dan lockfile.
- `countByYear`.
- `include` relasi `User`.

### 4.4 Yang dibangun ulang

- Kebutuhan nomor SK yang diusulkan intern menjadi `NOMOR_SK` (R3), dengan label "Nomor Surat Keputusan".
- Kebutuhan perubahan data menjadi `PERUBAHAN_DATA` (R2).
- Indeks antrean, pemilik, dan utas ditambahkan (§7).

## 5. Keputusan terbuka yang tersisa

Setiap butir punya default. Plan memakai default itu bila pemilik tidak menjawab lain.

- **KT1. R1 dirilis tanpa lampiran.** *(Dibatalkan 2026-10-13: lampiran dikerjakan sesudah R1 dan gerbang produksi dibuka bersamanya. R1 boleh di-merge tanpa lampiran, tetapi tidak diaktifkan untuk pegawai sebelum R4. Teks default di bawah tidak lagi dipakai. Diperbarui 2026-10-18: R1 tidak di-merge sendirian; R1 dan R4 di-merge dan dirilis bersama, kontrak §12.)* §5 menyatakan "Pegawai boleh melampirkan berkas". Pemilik sudah menaruh lampiran di R4. Ketegangannya: selama R1–R3, kemampuan itu belum ada.
  - **Default:** R1 tetap dirilis. Halaman buat tiket menampilkan "Lampiran belum tersedia; kirim berkas lewat jalur resmi di luar Menara bila diperlukan." Entri §16 mencatat bahwa irisan 2 belum selesai sebelum R4.
  - Minta konfirmasi singkat dari pemilik.
- **KT2. Penyimpanan lampiran (R4).** *(Ditutup 2026-10-13: opsi (a) `bytea`, lihat ADR 0015.)*
  - Opsi: (a) `bytea` di PostgreSQL dengan batas kecil, (b) object storage S3/MinIO, (c) volume container.
  - **Default:** putuskan antara (a) dan (b) lewat ADR saat R4. Ini tidak memblokir R1–R3.
- **KT3. Balasan setelah konsultasi `SELESAI`.** §5 tidak mengatur ini, sedangkan §6 mengunci permintaan.
  - Opsi: (a) hanya bisa dibaca, (b) pemilik boleh membuka kembali dalam N hari, (c) selalu boleh dibuka kembali.
  - **Default (tidak diatur): (a).** Pertanyaan lanjutan menjadi tiket baru.
- **KT4. Satker tiket bila pemilik pindah satker.**
  - **Default:** satker tiket disimpan sebagai snapshot saat tiket dibuat. Petugas satker lama tetap menjawab, dan pemilik tetap melihat tiketnya.
  - Alternatif yang tidak dipakai: tiket mengikuti alamat terkini. Kelemahannya, isi lama ikut terbuka ke petugas baru.
- **KT5. Buku SK kab/kota (R3).**
  - **Default:** R3 hanya membuat buku "SK Kepala BPS Provinsi Kalimantan Utara" (`kodeKlasifikasi` `KPG`, satker `kodeBps` `6500`) lewat seed. Buku satker kab/kota ditambahkan lewat seed setelah Kasubbag Umum masing-masing mengonfirmasi.
  - Selama satker pemohon tidak punya buku aktif, pilihan "Nomor SK" disembunyikan dan API menolaknya dengan `BUKU_TIDAK_TERSEDIA`.
  - Pegawai kab/kota yang butuh nomor SK provinsi memakai konsultasi "kirim ke provinsi" (keputusan pemilik). Tidak ada perutean `NOMOR_SK` lintas satker.
- **Pemeriksaan sebelum entri §16 di-merge (bukan keputusan).** Label "tidak diatur" untuk buku nomor SK belum dicek terhadap pedoman tata naskah dinas BPS. Pemilik dan Kearsipan mengeceknya sebelum entri §16 disetujui. Bila ternyata ada pasal yang mengatur, kutip pasalnya dan ganti labelnya.

## 6. Keputusan yang sudah ditetapkan

| # | Keputusan | Dasar |
|---|---|---|
| D1 | Satu tabel `tiket` dengan kolom `laci` | §2 |
| D2 | Jenis permintaan: `PERUBAHAN_DATA` (R2), `NOMOR_SK` (R3), `SALINAN_SK` (R2, bersama laci Permintaan; lampiran sudah ada dari R4; **tidak ditawarkan** di UI maupun API sebelum R2). Tidak ada jenis cuti | §2, §6 + §16; keputusan pemilik |
| D3 | Jalur dan snapshot pengecualian dihitung `tetapkanJalurTiket` (`gerbang-layanan.ts:87-100`), disimpan di tiket, dan tidak pernah diubah | §4 |
| D4 | Pilihan "kirim ke provinsi" ada pada setiap tiket baru, **kecuali `NOMOR_SK`** | §4; §16 |
| D5 | Gerbang satker pemilik tertutup berarti tiket tidak dapat dibuat. Tidak ada tiket pengganti, dan ADMIN tidak membalas untuk mengisi kursi kosong. Satker yang `jenisSatker`-nya kosong atau tidak ditemukan diperlakukan sebagai "layanan belum dibuka" (`SATKER_TIDAK_TERDATA`), bukan 404 | §3 |
| D6 | Akses objek diperiksa di use case. Route hanya memeriksa sesi | §3, §4; AGENTS.md |
| D7 | Route memakai `requireSession()` dan halaman memakai `requirePageRole(Object.values(AppRole))`, keduanya sudah ada di HEAD (`authz.ts:34-71`). **Tidak memakai `requireScoped`/scope KEPALA**, karena scope KEPALA berupa subtree unit, sedangkan akses tiket ditentukan per pegawai dan jabatan. Memakai scope itu akan memberi Kepala akses yang dilarang §3 | §3 |
| D8 | Kepala satker, Kabag Umum, dan SUPER_ADMIN tertutup dari isi tiket orang lain. Tidak ada bypass peran (berbeda dari `src/shared/lib/usulan-gate.ts`, yang meloloskan SUPER_ADMIN). Akses teknis SUPER_ADMIN di aplikasi **ditunda**. Log audit boleh menampilkan nama aktor (pemohon/petugas) kepada SUPER_ADMIN di `/sistem/audit`, tetapi log tidak memuat judul, isi, perihal, catatan, maupun NIP | §3, §4; keputusan pemilik |
| D9 | Pemberitahuan hanya di dalam Menara, dalam bentuk angka. Tidak ada surel | §4 |
| D10 | Antrean diurutkan `menungguPetugasSejak ASC NULLS LAST, createdAt ASC`, dengan paginasi 20 per halaman | §4 |
| D11 | Isi percakapan disimpan di `tiket_entri`. `tiket` hanya menyimpan `judul` | Satu jalur render |
| D12 | **Tidak ada kode tiket tahunan.** Identitas tiket adalah UUID. Tampilan pendek: `#` + 8 karakter heksadesimal pertama UUID, dihitung di presenter tanpa kolom. Tampilan ini tidak membocorkan jumlah tiket | Keputusan pemilik; audit S8 |
| D13 | Setiap tulisan ke tiket berjalan dalam satu transaksi yang diawali CAS pada baris tiket (§7.4) | Race; audit S4 |
| D14 | Pemberitahuan diturunkan dari stempel aktivitas dan `tiket_bacaan`. Tidak ada tabel pemberitahuan | Daftar petugas dinamis |
| D15 | Penanda baca ditulis lewat `POST` eksplisit dari klien, tidak sebagai efek samping render | Prefetch Next 16: rute dinamis dengan `loading.js` diprefetch sampai batas loading (`node_modules/next/dist/docs/01-app/02-guides/prefetching.md`) |
| D16 | Tidak ada route GET untuk daftar atau detail. Halaman Server Component memanggil resolver composition | Permukaan minimum |
| D17 | `proxy.ts` tidak diubah. `/api/v1/layanan/*` sudah tercakup matcher `/api/v1/:path*`. Halaman `/layanan` dijaga `src/app/(dashboard)/layout.tsx` dan `requirePageRole` | `proxy.ts:45-47` |
| D18 | Sync API dan `PegawaiChangeLog` tidak berubah | AGENTS.md |
| D19 | Tipe domain berupa union string di `src/core/services/`. Adapter memetakannya ke enum Prisma yang nilainya identik | Pola `JalurTiket` (`gerbang-layanan.ts:68`) |
| D20 | Tidak ada kelas entity. Port mengembalikan DTO baris | Pola port query |
| D21 | Tiket tidak pernah menulis `Pegawai` | §3 ("Petugas antrean tidak mengubah daftar pegawai"); outbox AGENTS.md |
| D22 | `superAdmin` dibaca dari tabel `UserRole` (peran yang dimiliki). Ini menutup akses, jadi lebih luas lebih aman. `adminProvinsi` untuk membaca dan menjawab dibaca dari `User.activeRole` (peran aktif, konvensi `requireRole`). `session.user.roles` berasal dari JWT dan tidak di-refresh (`src/infrastructure/auth/auth.config.ts:86-92`), sehingga **tidak dipakai** untuk otorisasi | Audit S5, S6 |
| D23 | Pemeriksaan "ada penjawab" saat tiket dibuat memakai ADMIN provinsi yang **memiliki** peran ADMIN (`UserRole`), dengan akun aktif dan pegawai provinsi, karena yang bersangkutan dapat beralih ke ADMIN untuk menjawab. Bila satu-satunya ADMIN provinsi sedang berperan lain, pembuatan tetap lolos. Tiket jalur PROVINSI yang ada tidak terbaca siapa pun sampai ia beralih kembali. Teks bantuan halaman antrean ADMIN memberi tahu hal ini | Audit S6 |
| D24 | `JenisSk`: `PENETAPAN_TIM`, `KEPEGAWAIAN`, `PELATIHAN_DIKLAT`, `LAINNYA` (R3). Enum kecil memudahkan penyaringan register. `LAINNYA` mencegah enum membengkak. Tidak dipakai untuk validasi hukum (tidak diatur) | Keputusan pemilik K17 |
| D25 | Perbaikan presensi dilebur ke `PERUBAHAN_DATA` dengan kategori `PRESENSI`. Satu jenis menjaga menu ringkas, sementara kategori menjaga penyaringan dan teks bantuan | Keputusan pemilik K18 |
| D26 | `DITERUSKAN` adalah status akhir, hanya untuk `PERUBAHAN_DATA`, dengan catatan wajib ke siapa dan bagaimana tiket diteruskan. Tidak ada pemberitahuan ke Kepala | Keputusan pemilik |
| D27 | `DIKABULKAN` pada `PERUBAHAN_DATA` berarti petugas mencatat di mana perubahan dilakukan (modul Pegawai oleh ADMIN, atau SIMPEG/SIASN), dengan catatan wajib. Tidak ada edit data pegawai lewat tiket | Keputusan pemilik; D21 |
| D28 | Nomor SK diketik petugas secara manual. Menara hanya mencatat, tanpa counter dan tanpa trigger. Status nomor `DICATAT` atau `BATAL`. `BATAL` wajib beralasan. Baris tidak dihapus, dan tidak ada jalur aplikasi untuk mengubah nomor, tanggal, perihal, atau pemohon | Keputusan pemilik |
| D29 | Nomor ganda dicegah partial unique index `(buku_nomor_id, tahun, nomor_normal) WHERE status = 'DICATAT'`. Unique penuh tidak dipakai karena akan mengunci nomor yang salah ketik dan sudah dibatalkan, padahal nomor itu bisa sah dipakai SK lain | Keputusan pemilik; ADR 0009 butir 3 (preseden partial index) |
| D30 | Tanggal nomor boleh mundur tanpa batas bawah. Batas atasnya hari ini (WITA) + 30 hari, untuk menangkap salah ketik tahun ke depan. `tahun` diturunkan dari tanggal. Angka 30 tidak diatur | Keputusan pemilik |
| D31 | `BukuNomor.polaContoh` (misalnya `0722002/6500/KPG`) hanya dipakai sebagai placeholder input. Tidak ada validasi pola dan tidak ada peringatan pola. Yang divalidasi hanya himpunan karakter (§10.3) | Keputusan pemilik; audit C5 |
| D32 | Pencatat dan pembatal nomor adalah petugas gerbang dari satker pemilik buku (§3). ADMIN provinsi tidak mencatat. Pemohon yang sendirinya petugas satker itu memakai "Catat langsung", dan pembuatan tiketnya ditolak `CATAT_LANGSUNG` | §3 |
| D33 | Buku surat dinas tidak dikelola Menara (dicatat manual oleh Kearsipan). Keputusan 29 September 2026 bahwa naskah yang disusun Menara tidak bernomor ("opsi B") tidak tersentuh | Keputusan pemilik |

## 7. Model data

### 7.1 Skema per irisan

**R1** (migrasi `layanan_r1_konsultasi`):

```prisma
enum LaciTiket { KONSULTASI }
enum StatusTiket { TERBUKA SELESAI }
enum JalurTiket { SATKER PROVINSI }
enum JenisEntriTiket { PESAN PERUBAHAN_STATUS }

model Tiket {
  id                       String      @id @default(uuid())
  laci                     LaciTiket
  judul                    String      @db.VarChar(150)
  pemilikPegawaiId         String      @map("pemilik_pegawai_id")
  dibuatOlehPegawaiId      String      @map("dibuat_oleh_pegawai_id")
  satkerId                 String      @map("satker_id")
  jalur                    JalurTiket
  dikecualikanPegawaiIds   String[]    @default([]) @map("dikecualikan_pegawai_ids")
  status                   StatusTiket @default(TERBUKA)
  menungguPetugasSejak     DateTime?   @map("menunggu_petugas_sejak")
  aktivitasPemilikTerakhir DateTime    @map("aktivitas_pemilik_terakhir")
  aktivitasPetugasTerakhir DateTime?   @map("aktivitas_petugas_terakhir")
  ditutupPada              DateTime?   @map("ditutup_pada")
  createdAt                DateTime    @default(now()) @map("created_at")
  updatedAt                DateTime    @updatedAt @map("updated_at")

  pemilik    Pegawai       @relation("TiketPemilik", fields: [pemilikPegawaiId], references: [id], onDelete: Restrict)
  dibuatOleh Pegawai       @relation("TiketDibuatOleh", fields: [dibuatOlehPegawaiId], references: [id], onDelete: Restrict)
  satker     UnitKerja     @relation("TiketSatker", fields: [satkerId], references: [id], onDelete: Restrict)
  entri      TiketEntri[]
  bacaan     TiketBacaan[]

  @@index([pemilikPegawaiId, status])
  @@index([satkerId, jalur, status, menungguPetugasSejak])
  @@map("tiket")
}

/// Append-only: tanpa deletedAt, tanpa update (docs/database.md "Aturan akses data"; ADR 0009 butir 5).
model TiketEntri {
  id                String          @id @default(uuid())
  tiketId           String          @map("tiket_id")
  pengirimPegawaiId String          @map("pengirim_pegawai_id")
  jenis             JenisEntriTiket
  isi               String?         @db.VarChar(5000)
  statusLama        StatusTiket?    @map("status_lama")
  statusBaru        StatusTiket?    @map("status_baru")
  createdAt         DateTime        @default(now()) @map("created_at")
  tiket    Tiket   @relation(fields: [tiketId], references: [id], onDelete: Restrict)
  pengirim Pegawai @relation("TiketEntriPengirim", fields: [pengirimPegawaiId], references: [id], onDelete: Restrict)
  @@index([tiketId, createdAt])
  @@map("tiket_entri")
}

model TiketBacaan {
  tiketId            String   @map("tiket_id")
  pegawaiId          String   @map("pegawai_id")
  terakhirDibacaPada DateTime @map("terakhir_dibaca_pada")
  tiket   Tiket   @relation(fields: [tiketId], references: [id], onDelete: Restrict)
  pegawai Pegawai @relation("TiketBacaanPegawai", fields: [pegawaiId], references: [id], onDelete: Restrict)
  @@id([tiketId, pegawaiId])
  @@index([pegawaiId])
  @@map("tiket_bacaan")
}
```

Relasi balik:

- `Pegawai`: `tiketDimiliki Tiket[] @relation("TiketPemilik")`, `tiketDibuat Tiket[] @relation("TiketDibuatOleh")`, `tiketEntri TiketEntri[] @relation("TiketEntriPengirim")`, `tiketBacaan TiketBacaan[] @relation("TiketBacaanPegawai")`.
- `UnitKerja`: `tiket Tiket[] @relation("TiketSatker")`.

**Tidak ada relasi ke `User`**, sehingga hash password tidak mungkin ikut termuat. Tidak ada kolom `kode` dan tidak ada `deletedAt` (penghapusan tidak dirancang).

SQL tambahan R1, ditempel ke `migration.sql`. Semua perbandingan enum memakai `::text` agar aman bila migrasi yang sama juga menambah nilai enum:

```sql
ALTER TABLE tiket ADD CONSTRAINT tiket_ditutup_sesuai_status
  CHECK ((status::text = 'TERBUKA') = (ditutup_pada IS NULL));
ALTER TABLE tiket_entri ADD CONSTRAINT tiket_entri_bentuk
  CHECK ((jenis::text = 'PESAN' AND isi IS NOT NULL AND status_baru IS NULL)
      OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL));
```

**R2** (migrasi `layanan_r2_permintaan`):

- `enum LaciTiket` ditambah nilai `PERMINTAAN`.
- `enum StatusTiket` ditambah nilai `DIKABULKAN`, `DITOLAK`, `DITERUSKAN`, `DIBATALKAN`.
- Enum baru: `enum JenisPermintaan { PERUBAHAN_DATA SALINAN_SK }` (`SALINAN_SK` ikut R2, keputusan pemilik 2026-10-22) dan `enum KategoriPerubahanData { PRESENSI DATA_KEPEGAWAIAN }`.
- Kolom baru di `Tiket`: `jenisPermintaan JenisPermintaan? @map("jenis_permintaan")`, `kategoriPerubahanData KategoriPerubahanData? @map("kategori_perubahan_data")`, `asalTiketId String? @map("asal_tiket_id")`.
- Relasi `asal Tiket? @relation("TiketAsal", fields: [asalTiketId], references: [id], onDelete: Restrict)` dan `turunan Tiket[] @relation("TiketAsal")`.
- Indeks `@@index([asalTiketId])`.

```sql
ALTER TABLE tiket ADD CONSTRAINT tiket_jenis_sesuai_laci
  CHECK ((laci::text = 'PERMINTAAN') = (jenis_permintaan IS NOT NULL));
ALTER TABLE tiket ADD CONSTRAINT tiket_kategori_sesuai_jenis
  CHECK ((jenis_permintaan::text IS NOT DISTINCT FROM 'PERUBAHAN_DATA') = (kategori_perubahan_data IS NOT NULL));
ALTER TABLE tiket ADD CONSTRAINT tiket_status_sesuai_laci
  CHECK ((laci::text = 'KONSULTASI' AND status::text IN ('TERBUKA','SELESAI'))
      OR (laci::text = 'PERMINTAAN' AND status::text IN ('TERBUKA','DIKABULKAN','DITOLAK','DITERUSKAN','DIBATALKAN')));
ALTER TABLE tiket ADD CONSTRAINT tiket_diteruskan_hanya_perubahan_data
  CHECK (status::text <> 'DITERUSKAN' OR jenis_permintaan::text = 'PERUBAHAN_DATA');
ALTER TABLE tiket ADD CONSTRAINT tiket_asal_hanya_permintaan
  CHECK (asal_tiket_id IS NULL OR laci::text = 'PERMINTAAN');
```

**R3** (migrasi `layanan_r3_buku_nomor`):

- `enum JenisPermintaan` ditambah nilai `NOMOR_SK`.

```prisma
enum JenisSk { PENETAPAN_TIM KEPEGAWAIAN PELATIHAN_DIKLAT LAINNYA }
enum StatusNomorSk { DICATAT BATAL }

model BukuNomor {
  id              String   @id @default(uuid())
  satkerId        String   @map("satker_id")         // satker penerbit; pencatat = petugas gerbang satker ini
  nama            String   @db.VarChar(150)
  kodeKlasifikasi String   @map("kode_klasifikasi")  // "KPG"; banyak buku per satker dibedakan kode ini
  polaContoh      String?  @map("pola_contoh")       // placeholder input saja (D31)
  aktif           Boolean  @default(true)
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")
  satker UnitKerja @relation("BukuNomorSatker", fields: [satkerId], references: [id], onDelete: Restrict)
  nomor  NomorSk[]
  @@unique([satkerId, kodeKlasifikasi])
  @@map("buku_nomor")
}

/// Register. Tidak dihapus; tidak ada jalur aplikasi yang mengubah kolom identitas (D28).
model NomorSk {
  id                      String        @id @default(uuid())
  bukuNomorId             String        @map("buku_nomor_id")
  nomor                   String        @db.VarChar(100)  // hasil normalisasi tampilan (§10.3)
  nomorNormal             String        @map("nomor_normal") @db.VarChar(100)
  tanggal                 DateTime      @db.Date
  tahun                   Int
  perihal                 String        @db.VarChar(300)
  jenisSk                 JenisSk       @map("jenis_sk")
  pemohonPegawaiId        String        @map("pemohon_pegawai_id")
  dicatatOlehPegawaiId    String        @map("dicatat_oleh_pegawai_id")
  tiketId                 String?       @map("tiket_id")  // null = catat langsung
  status                  StatusNomorSk @default(DICATAT)
  alasanBatal             String?       @db.VarChar(500) @map("alasan_batal")
  dibatalkanOlehPegawaiId String?       @map("dibatalkan_oleh_pegawai_id")
  dibatalkanPada          DateTime?     @map("dibatalkan_pada")
  createdAt               DateTime      @default(now()) @map("created_at")
  buku           BukuNomor @relation(fields: [bukuNomorId], references: [id], onDelete: Restrict)
  tiket          Tiket?    @relation(fields: [tiketId], references: [id], onDelete: Restrict)
  pemohon        Pegawai   @relation("NomorSkPemohon", fields: [pemohonPegawaiId], references: [id], onDelete: Restrict)
  dicatatOleh    Pegawai   @relation("NomorSkPencatat", fields: [dicatatOlehPegawaiId], references: [id], onDelete: Restrict)
  dibatalkanOleh Pegawai?  @relation("NomorSkPembatal", fields: [dibatalkanOlehPegawaiId], references: [id], onDelete: Restrict)
  @@index([bukuNomorId, tahun, tanggal])
  @@index([pemohonPegawaiId])
  @@index([tiketId])
  @@map("nomor_sk")
}
```

Relasi balik:

- `Tiket`: `nomorSk NomorSk[]`.
- `UnitKerja`: `bukuNomor BukuNomor[] @relation("BukuNomorSatker")`.
- `Pegawai`: `nomorSkDimohon NomorSk[] @relation("NomorSkPemohon")`, `nomorSkDicatat NomorSk[] @relation("NomorSkPencatat")`, `nomorSkDibatalkan NomorSk[] @relation("NomorSkPembatal")`.

Tidak ada tabel permohonan terpisah. Usulan perihal dari pemohon ditulis di `judul` dan uraian tiket, lalu petugas menetapkan perihal final, buku, dan jenis SK saat mencatat (audit C6).

```sql
CREATE UNIQUE INDEX nomor_sk_unik_dicatat ON nomor_sk (buku_nomor_id, tahun, nomor_normal) WHERE status::text = 'DICATAT';
CREATE UNIQUE INDEX nomor_sk_satu_per_tiket ON nomor_sk (tiket_id) WHERE status::text = 'DICATAT' AND tiket_id IS NOT NULL;
ALTER TABLE nomor_sk ADD CONSTRAINT nomor_sk_batal_beralasan
  CHECK ((status::text = 'BATAL') = (alasan_batal IS NOT NULL AND dibatalkan_pada IS NOT NULL AND dibatalkan_oleh_pegawai_id IS NOT NULL));
ALTER TABLE nomor_sk ADD CONSTRAINT nomor_sk_tahun_sesuai_tanggal CHECK (tahun = EXTRACT(YEAR FROM tanggal)::int);
ALTER TABLE tiket ADD CONSTRAINT tiket_nomor_sk_bukan_turunan
  CHECK (jenis_permintaan::text IS DISTINCT FROM 'NOMOR_SK' OR asal_tiket_id IS NULL);
```

Partial unique ditulis sebagai SQL mentah, bukan `@@unique(…, where:)` Prisma, mengikuti preseden `keanggotaan_tim` (ADR 0009 butir 3; `prisma/migrations/20260902163527_tim_seragam_jabatan_penugasan/migration.sql`). Setelah migrasi diterapkan, menjalankan `prisma migrate dev` sekali lagi **tidak boleh** menghasilkan migrasi baru (pemeriksaan drift, plan R3).

**R4:** di luar dokumen ini (`layanan-lampiran-spec.md`; penyimpanan sudah diputuskan di ADR 0015).

### 7.2 Pembaca dan kapasitas

`IPembacaTiketQuery.muatPembaca(userId)` membaca ulang dari DB pada setiap pemanggilan use case:

| Field | Penurunan |
|---|---|
| `pegawaiId` | `User.pegawaiId` dengan `User{ id, isActive: true, deletedAt: null }` dan `Pegawai.deletedAt IS NULL`. Bila salah satu gagal, nilainya `null` |
| `satkerId` | `Pegawai.unitKerjaId` (atau `null`) |
| `superAdmin` | ada `UserRole{ userId, role: SUPER_ADMIN }` |
| `adminProvinsi` | `User.activeRole = ADMIN` dan `UnitKerja(satkerId){deletedAt: null}.jenisSatker = PROVINSI` |
| `kepalaSatker` | (fail-closed: OR dua sumber) ada `UnitKerja{ deletedAt: null, jenisSatker: not null, kepalaId: pegawaiId }`, **atau** `UnitKerja(satkerId).jabatanKepalaId` tidak null dan sama dengan `Pegawai.jabatanId` |
| `kepalaBagianUmum` | `UnitKerja(satkerId).jenisSatker = PROVINSI` dan `Pegawai.jabatanId` tidak null dan sama dengan `TimKerja{ kodeEksternal: "92100", deletedAt: null }.jabatanKetuaId` (konstanta baru `KODE_EKSTERNAL_BAGIAN_UMUM = "92100"`, ADR 0014) |

Bila `pegawaiId` null, semua flag pembuka akses (`adminProvinsi`) bernilai `false`.

Turunan:

- `tertutup = superAdmin OR kepalaSatker OR kepalaBagianUmum`.
- `gerbangSendiri = gerbangAntrean(muatKonteks(satkerId))`. Bila `muatKonteks` mengembalikan `null`, gerbang dianggap tertutup.
- `petugasDiSatkerId = satkerId` bila `pegawaiId ∈ gerbangSendiri.petugas`, selain itu `null`.

Seorang pegawai hanya bisa menjadi petugas di satkernya sendiri. Ini dijamin `PrismaGerbangLayananQuery`: pemangku Kasubbag Umum difilter `unitKerjaId: satkerId`, dan anggota Tim SDM berlaku hanya bila `pegawai.unitKerjaId === satkerId`, `AKTIF`, dan masa keanggotaan serta masa tim berlaku (`src/infrastructure/database/repositories/PrismaGerbangLayananQuery.ts:42-53`). Petugas yang pindah jabatan, keluar Tim SDM, pensiun, atau terhapus otomatis kehilangan akses.

Use case memakai bentuk `PembacaTiket` dari `gerbang-layanan.ts:77-85` untuk `bolehMelihatTiket`/`bolehMenjawabTiket`.

`muatKandidatPenjawab(petugasPegawaiIds)` mengembalikan `PembacaTiket[]`:

- Setiap petugas dibentuk dengan flag yang sama seperti tabel di atas.
- Ditambah setiap akun dengan `UserRole.role = ADMIN`, `User{isActive: true, deletedAt: null}`, dan pegawai belum terhapus beralamat di satker PROVINSI. Untuk kandidat ini, `adminProvinsi` dipaksa `true` karena mereka bisa beralih peran (D23). Flag `superAdmin`, `kepalaSatker`, dan `kepalaBagianUmum` tetap diturunkan.

### 7.3 Aturan akses per objek dan per daftar

**Per objek (detail dan setiap mutasi).** Sumber kebenarannya fungsi yang sudah ada dan teruji (`tests/gerbang-layanan.test.ts`):

- `bolehMelihatTiket(tiketRingkas, pembaca, gerbangSatkerTiket)` (`gerbang-layanan.ts:131-142`)
- `bolehMenjawabTiket(tiketRingkas, pembaca, gerbangSatkerTiket)` (`gerbang-layanan.ts:144-155`)

Keduanya dipanggil dengan `TiketRingkas = { pemilikPegawaiId, jalur, dikecualikanPegawaiIds }` dan `gerbangSatkerTiket = gerbangAntrean(muatKonteks(tiket.satkerId))`. Bila konteks `null`, gerbang dianggap `{ terbuka: false, alasan: "TIM_SDM_KOSONG", petugas: [] }`. Alasan ini tidak ditampilkan; yang dipakai hanya `petugas: []`.

Fungsi itu mengikuti kontrak. Pemilik selalu boleh melihat. Pembaca yang tertutup tidak pernah melihat. Pada jalur SATKER, yang melihat adalah ADMIN provinsi atau petugas gerbang satker tiket, dan yang menjawab hanya petugas. Pada jalur PROVINSI, yang melihat dan menjawab adalah ADMIN provinsi yang tidak termasuk `dikecualikanPegawaiIds ∪ petugas gerbang satker tiket saat ini`. Pemilik tidak pernah menjawab tiketnya sendiri.

**`peranSaya`:**

- `PEMILIK` bila `pegawaiId = pemilik`.
- `PENJAWAB` bila `bolehMenjawabTiket`.
- `PEMBACA` bila `bolehMelihatTiket` saja. Ini terjadi untuk ADMIN provinsi pada jalur SATKER.
- Selain itu tiket dianggap tidak ada (404).

**Per daftar (filter SQL).** Rumus setara untuk `P` (§7.2):

```
terlihat(P,t)  = t.pemilik = P.pegawaiId OR (NOT P.tertutup AND (
     (t.jalur = SATKER   AND (P.adminProvinsi OR t.satkerId = P.petugasDiSatkerId))
  OR (t.jalur = PROVINSI AND P.adminProvinsi
        AND NOT (P.pegawaiId = ANY(t.dikecualikan))
        AND t.satkerId IS DISTINCT FROM P.petugasDiSatkerId)))
dapatDijawab(P,t) = t.pemilik <> P.pegawaiId AND NOT P.tertutup AND (
     (t.jalur = SATKER   AND t.satkerId = P.petugasDiSatkerId)
  OR (t.jalur = PROVINSI AND P.adminProvinsi
        AND NOT (P.pegawaiId = ANY(t.dikecualikan))
        AND t.satkerId IS DISTINCT FROM P.petugasDiSatkerId))
```

`t.satkerId IS DISTINCT FROM P.petugasDiSatkerId` setara dengan "P bukan petugas gerbang satker tiket saat ini" (alasannya di §7.2).

`kriteriaAksesTiket(P): KriteriaAksesTiket | null` (null bila `pegawaiId` null) menghasilkan `{ pegawaiId, tertutup, adminProvinsi, petugasDiSatkerId }`. `evaluasiKriteria(k, t): { terlihat, dapatDijawab }` adalah implementasi in-memory rumus di atas. Fungsi ini dipakai untuk `peranSaya` pada baris daftar, dan diuji setara dengan fungsi per objek.

**`petakanWhereAkses(k, mode)` → `Prisma.TiketWhereInput`** (adapter):

- `mode = "SAYA"`: `{ pemilikPegawaiId: k.pegawaiId }`.
- `mode = "ANTREAN"`:
  - Bila `k.tertutup`, kembalikan `null`, artinya hasil kosong tanpa query.
  - Selain itu `{ pemilikPegawaiId: { not: k.pegawaiId }, OR: cabang }`. `cabang` disusun:
    - bila `k.adminProvinsi`: tambahkan `{ jalur: "SATKER" }`;
    - bila `k.petugasDiSatkerId !== null`: tambahkan `{ jalur: "SATKER", satkerId: k.petugasDiSatkerId }`;
    - bila `k.adminProvinsi`: tambahkan `{ jalur: "PROVINSI", NOT: { dikecualikanPegawaiIds: { has: k.pegawaiId } }, ...(k.petugasDiSatkerId !== null ? { satkerId: { not: k.petugasDiSatkerId } } : {}) }`.
  - Bila `cabang` kosong, kembalikan `null`.
  - **Jebakan NULL:** bila `petugasDiSatkerId` null, klausa `satkerId` dihilangkan. Klausa `satkerId: { not: null }` tidak boleh ditulis.

Kesetaraan `evaluasiKriteria` dengan fungsi per objek diuji di unit test. Kesetaraan `petakanWhereAkses` dan SQL pemberitahuan dengan fungsi per objek diuji di DB `menara_test` (`tests/layanan.integration.test.ts`), dan test itu berjalan di CI (`.github/workflows/ci.yml` menyiapkan Postgres `menara_test` dan menjalankan `pnpm test`).

### 7.4 Stempel aktivitas dan transaksi

| Kejadian | `menungguPetugasSejak` | `aktivitasPemilikTerakhir` | `aktivitasPetugasTerakhir` | `ditutupPada` | `status` |
|---|---|---|---|---|---|
| Pemilik membuat tiket | now | now | null | null | TERBUKA |
| Pemilik membalas (TERBUKA) | `COALESCE(lama, now)` | now | tetap | null | tetap |
| Penjawab membalas (TERBUKA) | null | tetap | now | null | tetap |
| Penjawab mengubah ke status akhir, termasuk catat nomor dari tiket TERBUKA (R3) | null | tetap | now | now | baru |
| Pemilik membatalkan permintaan (R2) | null | now | tetap | now | DIBATALKAN |
| Penjawab membuka permintaan dari konsultasi (R2, tiket baru) | now | now | now | null | TERBUKA |
| Petugas membatalkan nomor yang tertaut tiket, atau mencatat nomor pengganti pada tiket DIKABULKAN (R3) | tetap | tetap | now | tetap | tetap |

**Aturan transaksi.** Setiap tulisan pada tiket yang sudah ada (`BalasTiket`, `UbahStatusTiket`, `CatatNomorSk` mode tiket, `BatalkanNomorSk` yang tertaut tiket) berjalan dalam satu `prisma.$transaction`. Langkah pertama adalah CAS pada baris tiket:

- `BalasTiket`, `UbahStatusTiket`, dan `CatatNomorSk` pada tiket TERBUKA: `UPDATE tiket SET <stempel/status> WHERE id = $1 AND status = 'TERBUKA'`. Bila 0 baris, transaksi di-rollback dan hasilnya `TIKET_DITUTUP` (balas) atau `STATUS_SUDAH_BERUBAH` (ubah status, catat nomor).
- `CatatNomorSk` pengganti dan `BatalkanNomorSk` tertaut: `UPDATE tiket SET aktivitas_petugas_terakhir = now WHERE id = $1 AND status = 'DIKABULKAN'`. Bila 0 baris, hasilnya `STATUS_SUDAH_BERUBAH`.

Baru setelah CAS lolos, entri ditulis. Penulis yang punya `pegawaiId` juga meng-upsert `tiket_bacaan(tiketId, pegawaiIdnya) = now`, agar balasannya sendiri tidak memicu pemberitahuan untuk dirinya. Audit ditulis dalam transaksi yang sama (§13).

Dengan aturan ini, balasan yang bersamaan dengan penutupan tidak pernah tersimpan sesudah entri status akhir (audit S4).

## 8. Aturan akses

### 8.1 Matriks tiket

Arti kolom:

- **Petugas satker:** pemangku Kasubbag Umum (kab/kota) atau anggota Tim SDM yang berlaku (provinsi), pada tiket jalur SATKER di satkernya.
- **ADMIN prov (PROVINSI):** ADMIN provinsi yang tidak termasuk pengecualian, pada tiket jalur PROVINSI.
- **ADMIN prov (SATKER):** ADMIN provinsi pada tiket jalur SATKER.
- **Kepala:** Kepala BPS Provinsi, Kepala BPS Kab/Kota, dan Kabag Umum, pada tiket bukan milik sendiri.
- **SUPER_ADMIN:** pada tiket bukan milik sendiri.

| Aksi | Pemilik | Petugas satker | ADMIN prov (PROVINSI) | ADMIN prov (SATKER) | Kepala | SUPER_ADMIN | Lainnya | Irisan |
|---|---|---|---|---|---|---|---|---|
| Buat tiket (gerbang terbuka, ada penjawab) | ya | – | – | – | ya, milik sendiri | ya, milik sendiri bila punya `pegawaiId` | ya, bila punya `pegawaiId` | R1 |
| Lihat isi tiket | ya | ya | ya | ya, baca saja | **tidak** | **tidak** (akses teknis ditunda) | tidak | R1 |
| Balas (TERBUKA) | ya | ya | ya | tidak | tidak | tidak | tidak | R1 |
| Konsultasi → SELESAI | tidak | ya | ya | tidak | tidak | tidak | tidak | R1 |
| Tandai dibaca | ya | ya | ya | ya | tidak | tidak | tidak | R1 |
| Permintaan → DITOLAK; `PERUBAHAN_DATA` → DIKABULKAN/DITERUSKAN | tidak | ya | ya | tidak | tidak | tidak | tidak | R2 |
| Permintaan → DIBATALKAN | ya | tidak | tidak | tidak | tidak | tidak | tidak | R2 |
| Buka permintaan dari konsultasi | tidak | ya | ya | tidak | tidak | tidak | tidak | R2 |
| `NOMOR_SK` → DIKABULKAN (lewat catat nomor) | tidak | ya, bila juga pemegang buku | **tidak** (`NOMOR_SK` selalu jalur SATKER) | tidak | tidak | tidak | tidak | R3 |

Pegawai yang tidak berhak melihat mendapat 404 (anti-enumerasi). Pegawai yang boleh melihat tetapi tidak boleh melakukan aksi mendapat 403.

Kasus yang perlu dicatat:

- **Gerbang tertutup setelah tiket dibuat** (Tim SDM kosong, Kasubbag Umum pensiun). Pemilik tetap boleh membalas dan membatalkan. Tiket jalur SATKER tetap terbaca ADMIN provinsi (baca saja) tetapi tidak dapat dijawab siapa pun. Halaman tiket menampilkan "Petugas satuan kerja sedang kosong; balasan akan dijawab setelah petugas ditetapkan." Tiket jalur PROVINSI tidak terpengaruh.
- **Akun pemilik dinonaktifkan.** Tiket tetap di antrean dan petugas boleh menutupnya.
- **Kasubbag Umum diganti.** Kasubbag Umum baru tidak melihat tiket jalur PROVINSI lama dari satkernya, karena pengecualiannya adalah snapshot ditambah petugas saat ini.

### 8.2 Matriks buku nomor (R3)

**Pemegang buku** adalah petugas gerbang dari `BukuNomor.satkerId` yang tidak tertutup.

| Aksi | Pemegang buku | ADMIN provinsi | Pemohon | Kepala | SUPER_ADMIN | Lainnya |
|---|---|---|---|---|---|---|
| Lihat register (nomor, tanggal, tahun, perihal, jenis, nama pemohon, nama pencatat, status, alasan batal) | ya, buku satkernya | ya, semua buku, baca saja | **hanya nomornya sendiri** (nomor, tanggal, perihal, status), lewat detail tiket dan kartu "Nomor saya" | tidak | **tidak** (ditunda) | tidak |
| Catat nomor dari tiket `NOMOR_SK` | ya, bila penjawab tiket | tidak | tidak | tidak | tidak | tidak |
| Catat langsung (tanpa tiket) | ya | tidak | – | tidak | tidak | tidak |
| Batalkan nomor | ya | tidak | tidak | tidak | tidak | tidak |

### 8.3 Syarat buat tiket

Urutannya:

1. `pembaca.pegawaiId` tidak null. Bila null: `AuthorizationError` ("Akun ini tidak tertaut data pegawai"). Status kepegawaian tidak diperiksa; pegawai CUTI boleh (§3).
2. `NilaiGerbangLayanan(pembaca.satkerId)`:
   - Bila `NotFoundError` (satker tidak ada, terhapus, atau `jenisSatker` null): `ConflictError` dengan alasan `SATKER_TIDAK_TERDATA`.
   - Bila gerbang tertutup: `ConflictError` dengan alasan dari `AlasanAntreanTertutup` (`KEPALA_SUBBAGIAN_KOSONG`, `JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA`, `TIM_SDM_KOSONG`).
   - Tidak ada tiket pengganti. Store tidak dipanggil.
3. Khusus `NOMOR_SK` (R3):
   - Satker pemohon harus punya `BukuNomor{aktif: true}`. Bila tidak: `BUKU_TIDAK_TERSEDIA`.
   - `kirimKeProvinsi` dipaksa `false`.
   - Bila `pembaca.pegawaiId ∈ gerbang.petugas`: `CATAT_LANGSUNG`.
4. `ringkas = tetapkanJalurTiket({ pemilikPegawaiId, kirimKeProvinsi, gerbang })`. Fungsi ini juga otomatis memindahkan tiket petugas ke jalur PROVINSI.
5. **Ada penjawab:** `kandidat = muatKandidatPenjawab(gerbang.petugas.map(p => p.pegawaiId))`. Syaratnya `kandidat.some(k => bolehMenjawabTiket(ringkas, k, gerbang))`. Bila tidak ada: `LAYANAN_BELUM_DAPAT_MENJAWAB`.
   - Gerbang yang dipakai selalu **gerbang satker tiket**, bukan gerbang provinsi.
   - Fungsi `adaPembacaTiketProvinsi` (`gerbang-layanan.ts:158-167`) tidak dipakai, karena ia mengecualikan petugas gerbang yang diberikan, sedangkan tiket kab/kota mengecualikan Kasubbag Umum kab/kota.
6. Simpan tiket, entri pertama (`PESAN`, `isi = uraian`, pengirim pemilik), bacaan pemilik, dan audit `CREATE` dalam satu transaksi.

Tidak ada batas volume (audit C2). Penyalahgunaan oleh pegawai terautentikasi ditangani sebagai urusan kepegawaian.

## 9. Status dan transisi

### 9.1 Tabel transisi tiket (`src/core/services/tiket-transisi.ts`)

| Laci / jenis | Dari | Ke | Aktor | Catatan wajib | Syarat | Irisan |
|---|---|---|---|---|---|---|
| KONSULTASI | TERBUKA | SELESAI | PENJAWAB | tidak | – | R1 |
| PERMINTAAN `PERUBAHAN_DATA` | TERBUKA | DIKABULKAN | PENJAWAB | ya: di mana perubahan dilakukan (D27) | – | R2 |
| PERMINTAAN `PERUBAHAN_DATA` | TERBUKA | DITERUSKAN | PENJAWAB | ya: ke siapa dan bagaimana (D26) | – | R2 |
| PERMINTAAN (semua jenis) | TERBUKA | DITOLAK | PENJAWAB | ya | – | R2 |
| PERMINTAAN (semua jenis) | TERBUKA | DIBATALKAN | PEMILIK | tidak | – | R2 |
| PERMINTAAN `SALINAN_SK` | TERBUKA | DIKABULKAN | PENJAWAB | tidak | paling sedikit satu lampiran dari selain pemilik pada tiket itu, selain itu `LAMPIRAN_PETUGAS_WAJIB` (spec lampiran §8) | R2 |
| PERMINTAAN `NOMOR_SK` | TERBUKA | DIKABULKAN | PENJAWAB | tidak (entri otomatis berisi nomor) | **hanya lewat `CatatNomorSk`**; lewat `UbahStatusTiket` ditolak `GUNAKAN_CATAT_NOMOR` | R3 |

Urutan pemeriksaan di `periksaTransisiTiket({ laci, jenis, dari, ke, aktor, catatan, lewatCatatNomor })`:

1. `dari` adalah status akhir → `TIKET_DITUTUP`.
2. Baris tidak terdaftar untuk `(laci, jenis, ke)` → `TIDAK_TERDAFTAR`.
3. `ke = DIKABULKAN`, `jenis = NOMOR_SK`, dan `!lewatCatatNomor` → `GUNAKAN_CATAT_NOMOR`.
4. Aktor tidak sesuai → `AKTOR`.
5. Catatan wajib tetapi kosong setelah trim → `CATATAN_WAJIB`.
5a. Baris mensyaratkan lampiran petugas tetapi belum ada → `LAMPIRAN_PETUGAS_WAJIB`.
6. Lolos → `null`.

Aturan tambahan:

- Status akhir: `SELESAI`, `DIKABULKAN`, `DITOLAK`, `DITERUSKAN`, `DIBATALKAN`. Status akhir tidak menerima balasan (`bolehMembalasTiket(status) = status === "TERBUKA"`) dan tidak punya transisi keluar. Untuk permintaan, ini mengikuti §6. Untuk konsultasi, mengikuti default KT3.
- Pemilik tidak menandai konsultasi SELESAI (§5).
- Tidak ada parameter peran. SUPER_ADMIN tidak punya bypass.

`transisiTersedia(laci, jenis, status, aktor)` mengembalikan daftar `ke` yang lolos pemeriksaan 1–4. Untuk `NOMOR_SK`, `DIKABULKAN` tidak disertakan karena punya tombol catat nomor sendiri.

### 9.2 Status nomor (R3)

`DICATAT → BATAL` hanya boleh dilakukan pemegang buku, dengan alasan minimal 5 karakter setelah trim. `BATAL` adalah status akhir. `periksaPembatalanNomor(status, alasan)` mengembalikan:

- `STATUS_SUDAH_BERUBAH` bila status sudah `BATAL`;
- `ALASAN_WAJIB` bila alasan kurang;
- `null` bila lolos.

### 9.3 Alur

**R1, konsultasi:**

1. Pemilik membuka `/layanan/baru`, mengisi judul dan uraian, lalu memilih "Kirim ke provinsi" (opsional). Di form ada penjelasan siapa yang akan membaca.
2. Tiket masuk antrean petugas, atau antrean ADMIN provinsi untuk jalur PROVINSI.
3. Saat detail tiket dibuka, klien memanggil `POST …/dibaca`.
4. Penjawab membalas. Pemilik mendapat pemberitahuan.
5. Pemilik membalas, dan tiket kembali menunggu petugas.
6. Penjawab menandai SELESAI lewat `ConfirmDialog`.

**R2, perubahan data:**

- Pemilik dapat membuat permintaan `PERUBAHAN_DATA` langsung, dengan kategori `PRESENSI` atau `DATA_KEPEGAWAIAN`. Untuk presensi tampil teks bantuan: "Pengajuan resmi tetap di aplikasi presensi BPS; tiket ini agar tim Kepegawaian tahu dan dapat meneruskan."
- Penjawab dapat **membuka permintaan dari konsultasi** yang masih TERBUKA. Tiket baru:
  - mewarisi `pemilikPegawaiId`, `satkerId`, `jalur`, dan `dikecualikanPegawaiIds` dari tiket asal (supaya konsultasi tersembunyi tidak bocor);
  - mengisi `asalTiketId` dan `dibuatOlehPegawaiId` = penjawab;
  - memakai entri pertama dari penjawab.
- Konsultasi asal boleh ditutup sementara permintaan masih berjalan (§2). Kedua detail menampilkan tautan.
- Penjawab memutus permintaan dengan DIKABULKAN, DITERUSKAN, atau DITOLAK (catatan wajib). Pemilik dapat membatalkan selama TERBUKA.

**R3, nomor SK:**

1. Pemohon memilih Permintaan → "Nomor Surat Keputusan" (pilihan ini hanya muncul bila satkernya punya buku aktif). Ia mengisi judul berupa usulan perihal (5–150 karakter) dan uraian keperluan. Tidak ada pilihan kirim ke provinsi.
2. Petugas (pemegang buku) membuka tiket dan mengisi:
   - buku (select dari buku aktif satker tiket);
   - nomor lengkap, dengan placeholder `polaContoh`;
   - tanggal SK lewat `DateInput`;
   - jenis SK;
   - perihal final (terisi dari judul, boleh dikoreksi).
3. Setelah `ConfirmDialog`, `CatatNomorSk` mencatat nomor dan tiket menjadi DIKABULKAN. Entri otomatis berbunyi `"Nomor SK dicatat: <nomor> TAHUN <tahun>, tanggal <tanggal WITA>"`. Pemohon mendapat pemberitahuan.
4. Tiket juga dapat DITOLAK (dengan catatan) atau DIBATALKAN (oleh pemohon) seperti permintaan lain.
5. **Koreksi salah ketik:**
   - Pemegang buku membatalkan nomor dari register atau dari halaman tiket, dengan alasan wajib.
   - Bila nomor tertaut tiket, ditambahkan entri `PESAN` otomatis atas nama pembatal: `"Nomor <nomor> dibatalkan; nomor pengganti akan dicatat."`, tanpa memuat alasan. Stempel `aktivitasPetugasTerakhir = now`, sehingga pemohon mendapat pemberitahuan.
   - Nomor pengganti dicatat dari halaman tiket yang sama (`POST …/tiket/[id]/nomor-sk`). Pada tiket DIKABULKAN yang tidak punya nomor `DICATAT` aktif, langkah ini berjalan dengan CAS `status = 'DIKABULKAN'`. Pemohon tetap `tiket.pemilikPegawaiId` (audit T3).
6. **Catat langsung** (`/layanan/buku-nomor`): untuk SK yang diterbitkan tim Kepegawaian sendiri. Tanpa tiket, dan `pemohon = pencatat`.

## 10. Kontrak API (Route V2)

### 10.1 Pola semua route

Setiap route mengikuti pola `src/app/api/v1/tim-kerja/route.ts` dan `[id]/route.ts`:

```
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withErrorMapping(async () => {
    const session = await requireSession();                       // 401 bila tidak ada sesi/akun nonaktif
    const { id } = await params;
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);   // @/application/errors/ValidationError
    const hasil = unwrap(await resolveXxxUseCase().execute({ userId: session.user.id, id, ...parsed.data }));
    return created(hasil);                                        // atau ok(...) / noContent()
  });
}
```

Aturan:

- Route tidak mengimpor `NextResponse`.
- Route hanya meneruskan `session.user.id`. Peran tidak pernah diteruskan; use case membaca ulang dari DB.
- Route handler non-GET tidak di-cache. GET pemberitahuan membaca sesi, sehingga dinamis.

### 10.2 Endpoint

| Method dan path | Zod | Use case | Sukses | Irisan |
|---|---|---|---|---|
| `POST /api/v1/layanan/tiket` | `buatTiketSchema` | `BuatTiket` | 201 `{ id }` | R1 (konsultasi), R2 (+`PERUBAHAN_DATA`), R3 (+`NOMOR_SK`) |
| `POST /api/v1/layanan/tiket/[id]/balasan` | `balasTiketSchema` | `BalasTiket` | 201 `{ id }` | R1 |
| `POST /api/v1/layanan/tiket/[id]/status` | `ubahStatusTiketSchema` | `UbahStatusTiket` | 200 `{ status }` | R1 (SELESAI), R2 (lainnya) |
| `POST /api/v1/layanan/tiket/[id]/dibaca` | – | `TandaiTiketDibaca` | 204 | R1 |
| `GET /api/v1/layanan/pemberitahuan` | – | `RingkasanPemberitahuanLayanan` | 200 `{ items, total }` | R1 |
| `POST /api/v1/layanan/tiket/[id]/permintaan` | `bukaPermintaanSchema` | `BukaPermintaanDariKonsultasi` | 201 `{ id }` | R2 |
| `POST /api/v1/layanan/tiket/[id]/nomor-sk` | `catatNomorDariTiketSchema` | `CatatNomorSk` (mode tiket) | 201 `{ nomorSkId }` | R3 |
| `POST /api/v1/layanan/buku-nomor/[bukuId]/nomor` | `catatNomorLangsungSchema` | `CatatNomorSk` (mode langsung) | 201 `{ nomorSkId }` | R3 |
| `POST /api/v1/layanan/nomor-sk/[id]/batal` | `batalkanNomorSchema` | `BatalkanNomorSk` | 200 `{ status }` | R3 |

### 10.3 Zod (`src/shared/validations/layanan.validation.ts`, dipakai bersama form dan route)

```ts
const tanpaNul = (s: string) => !s.includes("\u0000");
const teks = (min: number, max: number) => z.string().trim().min(min).max(max).refine(tanpaNul, "Karakter tidak valid");
const judul = teks(5, 150);
const uraian = teks(1, 5000);
const catatan = teks(1, 2000);
const tanggalIso = z.iso.date();                                   // menolak 2025-02-31
const nomor = z.string()
  .transform((s) => s.normalize("NFKC").replace(/[​-‍⁠﻿]/g, "").trim())
  .pipe(z.string().min(1).max(100).regex(/^[\x20-\x7E]+$/, "Nomor hanya boleh berisi huruf, angka, dan tanda baca biasa"))
  .refine((s) => !/\bTAHUN\s*\d{4}\s*$/i.test(s), "Tulis nomor tanpa 'TAHUN …'; tahun diambil dari tanggal SK");
const jenisSk = z.enum(["PENETAPAN_TIM", "KEPEGAWAIAN", "PELATIHAN_DIKLAT", "LAINNYA"]);

const konsultasi = z.object({ laci: z.literal("KONSULTASI"), judul, uraian, kirimKeProvinsi: z.boolean() }).strict();
const perubahanData = z.object({ laci: z.literal("PERMINTAAN"), jenisPermintaan: z.literal("PERUBAHAN_DATA"),
  kategoriPerubahanData: z.enum(["PRESENSI", "DATA_KEPEGAWAIAN"]), judul, uraian, kirimKeProvinsi: z.boolean() }).strict();   // R2
const nomorSk = z.object({ laci: z.literal("PERMINTAAN"), jenisPermintaan: z.literal("NOMOR_SK"), judul, uraian }).strict(); // R3
export const buatTiketSchema = z.union([konsultasi, z.discriminatedUnion("jenisPermintaan", [perubahanData, nomorSk])]);
// R1 hanya `konsultasi`; R2 menambah perubahanData; R3 menambah nomorSk. SALINAN_SK ikut R2 (lampiran sudah ada dari R4).

export const balasTiketSchema = z.object({ isi: uraian }).strict();
export const ubahStatusTiketSchema = z.object({
  ke: z.enum(["SELESAI", "DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"]),   // R1: hanya "SELESAI"
  catatan: catatan.optional() }).strict();
export const bukaPermintaanSchema = z.object({ jenisPermintaan: z.literal("PERUBAHAN_DATA"),
  kategoriPerubahanData: z.enum(["PRESENSI", "DATA_KEPEGAWAIAN"]), judul, uraian }).strict();   // R2
export const catatNomorDariTiketSchema = z.object({ bukuNomorId: z.uuid(), nomor, tanggal: tanggalIso,
  perihal: teks(5, 300), jenisSk }).strict();                                                  // R3
export const catatNomorLangsungSchema = z.object({ nomor, tanggal: tanggalIso, perihal: teks(5, 300), jenisSk }).strict();  // R3, tanpa tiketId
export const batalkanNomorSchema = z.object({ alasan: teks(5, 500) }).strict();                // R3
```

Batas atas tanggal (hari ini WITA + 30) diperiksa di use case dengan jam yang diinjeksikan. `.strict()` menolak field tambahan seperti `pemilikPegawaiId`, `satkerId`, `jalur`, `status`, `pemohonPegawaiId`, dan `tiketId`.

`normalisasiNomor(nomorTampil) = nomorTampil.normalize("NFKC").replace(/[\s​-‍⁠﻿]/g, "").toUpperCase()` dipakai untuk `nomorNormal`. Contohnya, `"0722002 / 6500 / kpg"` menjadi `"0722002/6500/KPG"`. Yang dibatasi adalah himpunan karakter, bukan pola nomor (D31).

### 10.4 Alasan, error, HTTP

| Alasan (`details.alasan`) | Kelas error | HTTP |
|---|---|---|
| (Zod gagal) | `ValidationError` | 400 |
| `TIDAK_TERDAFTAR`, `CATATAN_WAJIB`, `LAMPIRAN_PETUGAS_WAJIB`, `ALASAN_WAJIB`, `TANGGAL_DI_LUAR_JENDELA` | `ValidationError` | 400 |
| (tanpa sesi / akun nonaktif) | `AuthenticationError` | 401 |
| `AKTOR`; akun tanpa pegawai; bukan pemegang buku (padahal boleh melihat) | `AuthorizationError` | 403 |
| objek tidak ada **atau** tidak boleh dilihat | `NotFoundError("Tiket tidak ditemukan")` / `("Nomor tidak ditemukan")` | 404 |
| `TIKET_DITUTUP`, `STATUS_SUDAH_BERUBAH`, `GUNAKAN_CATAT_NOMOR`, `NOMOR_SUDAH_TERCATAT`, `BUKU_TIDAK_TERSEDIA`, `CATAT_LANGSUNG`, `ASAL_BUKAN_KONSULTASI_TERBUKA`, `SATKER_TIDAK_TERDATA`, `KEPALA_SUBBAGIAN_KOSONG`, `JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA`, `TIM_SDM_KOSONG`, `LAYANAN_BELUM_DAPAT_MENJAWAB` | `ConflictError` | 409 |

Pemetaan HTTP sudah dilakukan `mapErrorToHttp` (`src/interface-adapters/http/map-error-to-http.ts`), dan `details` diteruskan ke body. Karena itu `details` modul ini selalu tepat `{ alasan }`. Store menangkap P2002 sendiri dan mengembalikan `{ ok: false, alasan }`. `withPrismaErrorMapping`/`toPrismaDomainError` tidak dipakai di jalur ini, karena keduanya mengisi `details = { prismaCode, target }` yang membocorkan nama indeks (`src/infrastructure/database/prisma/map-prisma-error.ts:21-36`).

## 11. UI

Lokasi: `src/app/(dashboard)/layanan/`. Komponen dari salinan registry design system BPS (`src/presentation/components/ui/`) dan adapter `src/presentation/lib/ds-link.tsx` (`renderNavLink`, `AppLinkButton`, `RowDetail`, `AppTablePagination`). Pola UI:

- Halaman adalah Server Component yang memuat data lewat resolver composition.
- Form adalah Client Component kecil yang memanggil `fetch` ke route, lalu `router.push`/`router.refresh`, mengikuti `src/app/(dashboard)/kenaikan-pangkat/usulan/usulan-actions.tsx`.
- Aksi status dan nomor memakai `ConfirmDialog`.
- Loading memakai `loading.tsx` dengan `PageSkeleton variant="table"`, seperti `src/app/(dashboard)/kepala/loading.tsx`.
- Isi pengguna dirender sebagai teks polos `whitespace-pre-wrap`, tanpa HTML dan tanpa markdown.
- Waktu ditampilkan dalam WITA lewat `fmtWaktuWita` (`Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", dateStyle: "medium", timeStyle: "short" })`).

| Halaman | Isi | Irisan |
|---|---|---|
| `layanan/layout.tsx` | `requirePageRole(Object.values(AppRole))`, lalu `resolveKapasitasLayananUseCase().execute({ userId })`, lalu `<ModuleNav tabs={tabLayanan(kapasitas)} label="" navItems={buildNavItemsForRole(role)} role={role} icon="layanan" />`. Tab: "Tiket Saya" `/layanan` (selalu), "Antrean" `/layanan/antrean` (bila `bolehAntrean`), "Buku Nomor" `/layanan/buku-nomor` (R3, bila `bolehBukuNomor`). `section-tab-config.ts` tidak diubah | R1 |
| `layanan/page.tsx` | `PageHeader` "Layanan Kepegawaian". `AppLinkButton` "Ajukan" bila gerbang terbuka. `FilterChips renderLink={renderNavLink}` (Terbuka / Ditutup). `DataTableCard` dengan kolom: `#xxxxxxxx`, laci/jenis, judul, `StatusBadge` bertekst, "Menunggu petugas"/"Menunggu Anda"/"Ditutup", diperbarui (WITA), `RowDetail`. `AppTablePagination` 20 per halaman. Alert bila akun tanpa pegawai ("Akun ini tidak tertaut data pegawai.") atau gerbang tertutup (alasan dalam bahasa awam, tanpa tombol ajukan). R3 menambah kartu "Nomor saya" | R1 |
| `layanan/baru/page.tsx` + `buat-tiket-form.tsx` | Gerbang tertutup menghasilkan `redirect("/layanan")`. Field: judul, uraian (dengan peringatan untuk tidak menulis NIP orang lain), checkbox "Kirim ke provinsi" beserta teks siapa pembacanya. Teks lampiran KT1. Teks cuti: "Cuti diajukan di SIPECUT; ajukan konsultasi bila butuh bantuan memakai SIPECUT." R2 menambah radio laci, jenis `PERUBAHAN_DATA`, dan kategori. R3 menambah jenis `NOMOR_SK`, yang hanya muncul bila `bukuSatkerSaya.length > 0` dan menyembunyikan checkbox provinsi | R1 |
| `layanan/antrean/page.tsx` | `bolehAntrean === false` menghasilkan `redirect("/layanan")`. Kolom tambahan: pemilik (`namaLengkap` saja, tanpa NIP), satker (`labelSingkatSatker` dari `src/shared/utils/satker.ts`), "Menunggu sejak", peran Anda (Menjawab/Membaca). Urutan D10. Teks bantuan ADMIN provinsi (D23) | R1 |
| `layanan/[id]/page.tsx` | `resolveGetTiketUseCase()`. Bila `NotFoundError`, panggil `notFound()`. `SetBreadcrumbLabel` dengan judul **setelah** otorisasi lolos. `DetailHero` (judul, `#xxxxxxxx`, status, laci). Utas `<ol>` kronologis: setiap entri menampilkan `pengirim.namaLengkap` dan waktu WITA, dan entri status dirender sebagai baris sistem. Komponen klien: `balas-form.tsx` (bila `bolehMembalas`), `aksi-status.tsx` (`ConfirmDialog` untuk setiap `transisi`, catatan wajib sesuai §9.1), `tandai-dibaca.tsx` (`useEffect` sekali, `POST …/dibaca`, fail-silent). Status akhir: "Tiket ini sudah ditutup. Ajukan tiket baru untuk urusan lanjutan." Bila gerbang kosong: teks §8.1. R2 menambah tautan asal/turunan dan `buka-permintaan.tsx`. R3 menambah `catat-nomor.tsx` (select buku, input nomor dengan placeholder `polaContoh`, `DateInput`, select jenis SK, perihal final, `ConfirmDialog`), tampilan nomor yang tercatat atau batal, dan tombol batal bagi pemegang buku | R1 |
| `layanan/buku-nomor/page.tsx` + `catat-langsung.tsx` + `batalkan-nomor.tsx` | Hanya untuk pemegang buku atau ADMIN provinsi; selain itu `redirect("/layanan")`. Register per buku dengan filter tahun dan paginasi 20 per halaman. Nomor BATAL tetap tampil dengan label dan alasan. Aksi "Catat langsung" dan "Batalkan" (alasan wajib) hanya untuk pemegang buku | R3 |

**Datepicker:** `DateInput` dari `src/presentation/components/forms/inputs.tsx` (membungkus DS `DatePicker`; sudah dipakai di `src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-drawer.tsx`). Tidak membuat komponen baru.

**Navigasi:** `NavIconKey` ditambah `"layanan"`, dan `NAV_ICONS.layanan = MessagesSquare` dari `lucide-react`. `NAV_DEFS` ditambah `{ href: "/layanan", label: "Layanan Kepegawaian", icon: "layanan", group: "kepegawaian", roles: null }`. `breadcrumb-config.ts` `SEGMENT_LABELS` ditambah `layanan`, `antrean`, `baru`, dan (R3) `buku-nomor`.

**Aksesibilitas:**

- label eksplisit;
- `aria-live="polite"` untuk hasil kirim;
- fokus dikembalikan ke entri baru setelah balasan terkirim;
- tombol ikon punya nama aksesibel;
- status tidak disampaikan hanya lewat warna;
- `prefers-reduced-motion` sudah ditangani terpusat oleh `MotionConfig` di DashboardShell (DESIGN.md §Motion);
- tabel bisa di-scroll di dalam wadahnya, form satu kolom di bawah `md`, tanpa scroll horizontal body pada lebar 390px.

## 12. Pemberitahuan

`RingkasanPemberitahuanLayanan.execute({ userId })` mengembalikan `{ items: NotifikasiItem[]; total }`. Tipe `NotifikasiItem` diimpor dari `src/core/use-cases/dashboard/NotifikasiRingkasan.ts`. Item ber-`count = 0` dibuang.

Rumus, dihitung satu kali lewat SQL mentah berparameter di `ITiketStore.hitungPemberitahuan(k)`:

- `tanggapanUntukPemilik` = jumlah tiket dengan `pemilik_pegawai_id = $me` dan `aktivitas_petugas_terakhir > COALESCE(b.terakhir_dibaca_pada, '-infinity')`.
  - Item: `{ key: "layanan-tanggapan", label: "<n> tiket Anda mendapat tanggapan", href: "/layanan" }`.
- `menungguPenjawab` = jumlah tiket yang `dapatDijawab(k)` (klausa SQL setara dengan §7.3, termasuk `IS DISTINCT FROM`), `status = 'TERBUKA'`, `menunggu_petugas_sejak IS NOT NULL`, dan `aktivitas_pemilik_terakhir > COALESCE(b.terakhir_dibaca_pada, '-infinity')`.
  - Item: `{ key: "layanan-antrean", label: "<n> tiket menunggu tanggapan Anda", href: "/layanan/antrean" }`.
- `b` = `LEFT JOIN tiket_bacaan b ON b.tiket_id = t.id AND b.pegawai_id = $me`.

Aturan:

- ADMIN provinsi pada jalur SATKER (PEMBACA) tidak mendapat pemberitahuan. Kepala dan SUPER_ADMIN tidak pernah mendapat pemberitahuan tiket orang lain.
- Label hanya berisi angka. Tidak ada judul, nama, jalur, atau nomor.
- Pemberitahuan baru terlihat begitu transaksi yang menulis stempel di-commit. Tidak pernah mendahului data.
- Pencatatan nomor dari tiket dan pembatalan nomor yang tertaut tiket memperbarui `aktivitas_petugas_terakhir`, sehingga pemohon diberi tahu. Catat langsung tidak memberi pemberitahuan.

**Lonceng** (`src/presentation/components/layout/notification-bell.tsx`):

- Hapus dua guard `role === "PEGAWAI"` (baris 25 dan 49).
- Ambil `/api/v1/notifikasi` hanya bila `role !== "PEGAWAI"`. Rute itu hanya untuk `DASHBOARD_ROLES`, dan **tidak disentuh** karena sedang diubah pekerjaan `requireScoped`.
- Ambil `/api/v1/layanan/pemberitahuan` untuk semua peran.
- Gabungkan lewat `gabungNotifikasi(a, b)` (`notification-bell-helpers.ts`). Sumber yang gagal (403 atau galat jaringan) diperlakukan kosong, dan total dijumlahkan.
- Ambil ulang setiap `usePathname()` berubah, agar angka turun setelah tiket dibaca. Karena `POST …/dibaca` bisa selesai setelah pathname berubah, `tandai-dibaca.tsx` juga memancarkan event window `EVENT_LONCENG_SEGARKAN` setelah respons sukses, dan lonceng mengambil ulang saat menerimanya.

## 13. Privasi, keamanan, audit

**Data minimization.** Halaman hanya menampilkan `Pegawai.namaLengkap` dan label satker. NIP, email, nomor HP, tanggal lahir, dan password tidak dimuat. Adapter memakai `select` eksplisit, dan tidak ada relasi ke `User`.

**Audit.** `AuditEntityName` di `src/core/services/audit-log.ts` ditambah `"tiket"` (R1) dan `"nomor_sk"` (R3). Kolom `catatan` selalu `null` untuk kedua entitas, karena `/sistem/audit` menampilkan kolom itu.

| Peristiwa | `action` | `actorId` | `before` | `after` |
|---|---|---|---|---|
| Tiket dibuat (termasuk dibuka dari konsultasi) | `CREATE` | User penulis | null | `{ laci, jenisPermintaan }` |
| Status tiket berubah (termasuk lewat catat nomor) | `STATUS` | User penulis | `{ status }` | `{ status }` |
| Nomor dicatat | `CREATE` | User pencatat | null | `{ bukuNomorId, nomor, tahun, tanggal, tiketId }` |
| Nomor dibatalkan | `STATUS` | User pembatal | `{ status: "DICATAT" }` | `{ status: "BATAL" }` |

Audit **tidak** memuat judul, isi, catatan, perihal, alasan batal, NIP, `jalur`, `dikecualikanPegawaiIds`, maupun `satkerId`. Jalur sengaja tidak dimuat, karena memberi sinyal bahwa tiket disembunyikan dari Kasubbag Umum (§5). Nama aktor boleh tampil kepada SUPER_ADMIN (D8). Balasan tidak diaudit, karena utas append-only sudah menjadi jejaknya.

Halaman `src/app/(dashboard)/sistem/audit/page.tsx` mendapat label `ENTITAS_LABEL.tiket = "Tiket Layanan"` (R1) dan `ENTITAS_LABEL.nomor_sk = "Nomor SK"` (R3).

**Log.** Repo tidak punya logger, dan `withErrorMapping` tidak mencatat apa pun. Modul ini tidak menambah `console.*` yang memuat body, judul, isi, perihal, atau NIP.

**Transaksi.** Pola store port dengan audit dalam satu `prisma.$transaction`, mengikuti `IUnitKerjaKepalaStore.tetapkanKepalaDenganAudit`. Raw SQL hanya ada di adapter dan selalu berupa tagged template berparameter (hitungan pemberitahuan).

**Red-team.**

| Ancaman | Penutup | Test |
|---|---|---|
| IDOR via UUID | `muatTiketBerizin`/`muatNomorBerizin`, 404 seragam | `layanan-idor`, `catat-nomor-sk` |
| Enumerasi | UUID di URL; tampilan `#` + 8 heks tidak berurutan; register hanya untuk pemegang buku dan ADMIN provinsi | `list-register-nomor` |
| Eskalasi: ADMIN kab/kota membaca provinsi | `adminProvinsi` mensyaratkan pegawai di satker PROVINSI, dibaca dari DB | `pembaca-tiket-query` |
| SUPER_ADMIN beralih ke peran ADMIN | `superAdmin` dari `UserRole`, sehingga tetap tertutup | `pembaca-tiket-query`, `layanan-idor` |
| Petugas lama membaca tiket tersembunyi | Snapshot ∪ petugas saat ini (`gerbang-layanan.ts:124-129`) | `gerbang-layanan` (sudah ada), `layanan.integration` |
| Permintaan dari konsultasi tersembunyi bocor | Mewarisi jalur dan snapshot | `buka-permintaan` |
| Balasan atau tutup bersamaan | CAS lebih dulu (§7.4) | `layanan.integration` |
| Nomor ganda (termasuk ZWSP, lebar penuh, huruf kecil) | NFKC, buang karakter tak terlihat, huruf besar; partial unique | `nomor-sk`, `layanan.integration` |
| Dua nomor untuk satu tiket | CAS lebih dulu, lalu partial unique `tiket_id`; yang kalah selalu `STATUS_SUDAH_BERUBAH` | `layanan.integration` |
| Salah ketik nomor | BATAL beralasan, lalu catat pengganti dari tiket dengan pemohon tetap; nomor batal tidak mengunci pemakaian sah | `batalkan-nomor-sk`, `catat-nomor-sk`, `layanan.integration` |
| Tanggal tidak valid atau tahun ke depan salah ketik | `z.iso.date()`; batas +30 hari | `layanan-validation`, `catat-nomor-sk` |
| Pemohon memalsukan perihal | Judul pemohon hanya usulan; perihal final dari petugas; tidak ada endpoint ubah perihal | `catat-nomor-sk`, `layanan-arsitektur` |
| Petugas mengubah atau menghapus nomor atau snapshot tiket | Tidak ada jalur aplikasi | `layanan-arsitektur` |
| Edit data pegawai lewat tiket | D21 | `layanan-arsitektur` |
| Mass assignment | `.strict()` | `layanan-validation` |
| XSS | Teks polos | Reviu |
| NUL di teks yang menghasilkan 500 | `refine(tanpaNul)` | `layanan-validation` |
| Kebocoran lewat `details` error | `details = { alasan }` saja | `tiket-store-mapping`, `buku-nomor-store-mapping` |
| Kebocoran lewat lonceng atau audit | Angka saja; payload audit tanpa teks bebas dan tanpa jalur | `pemberitahuan-layanan`, `buat-tiket` |
| Jebakan NULL pada filter | Klausa dihilangkan; `IS DISTINCT FROM` | `tiket-store-mapping`, `layanan.integration` |
| CSRF pada POST | Setara dengan seluruh `/api/v1` yang ada (cookie sesi NextAuth). Tidak ditangani khusus di modul ini (Lampiran A, S10) | – |

## 14. Kriteria penerimaan per irisan

**R1**

1. Konsultasi pegawai kab/kota hanya terbaca oleh pemilik, Kasubbag Umum satker itu (petugas), dan ADMIN provinsi (baca saja). Pengguna lain mendapat 404.
2. Konsultasi "kirim ke provinsi" tersembunyi dari Kasubbag Umum satker itu, walaupun akunnya ADMIN. Konsultasi itu dibaca dan dijawab ADMIN provinsi yang tidak dikecualikan. Kasubbag Umum pengganti juga tidak melihatnya.
3. Pegawai provinsi yang mengirim ke provinsi saat tidak ada akun pemilik peran ADMIN berpegawai provinsi di luar Tim SDM mendapat 409 `LAYANAN_BELUM_DAPAT_MENJAWAB`.
4. Satker tanpa petugas: `POST` tiket mendapat 409 dengan alasan gerbang. Halaman menampilkan "layanan belum dibuka" tanpa tombol ajukan. Jumlah tiket tidak bertambah. Satker dengan `jenisSatker` null mendapat 409 `SATKER_TIDAK_TERDATA`.
5. Kepala BPS Provinsi, Kepala BPS Kab/Kota, Kabag Umum, dan akun yang memiliki SUPER_ADMIN mendapat 404 untuk tiket orang lain, dan tidak melihatnya di daftar mana pun.
6. Pemilik yang menandai konsultasi SELESAI mendapat 403. Penjawab dapat. Sesudahnya, balasan siapa pun mendapat 409 `TIKET_DITUTUP`.
7. Balasan dan penutupan yang paralel tidak pernah menghasilkan entri PESAN setelah entri status akhir (`menara_test`).
8. Pegawai berstatus CUTI dapat membuat tiket.
9. Balasan penjawab menaikkan lonceng pemilik sebesar 1, dan `POST …/dibaca` mengembalikannya ke 0. Lonceng tampil untuk peran PEGAWAI. Label tidak memuat judul atau nama.
10. Audit `tiket` hanya memuat `{ laci, jenisPermintaan }` atau `{ status }`, dengan `catatan` null.
11. Tidak ada `password`, `nip`, atau `email` di `select` adapter.
12. Daftar `SAYA`/`ANTREAN` dan hitungan pemberitahuan setara dengan `bolehMelihatTiket`/`bolehMenjawabTiket` atas matriks fixture di DB, termasuk ADMIN provinsi dengan `petugasDiSatkerId = null`.
13. `git diff` tidak menyentuh `src/app/api/sync/**`, `src/core/services/pegawai-change-log.ts`, `proxy.ts`, `src/shared/lib/authz.ts`, `src/presentation/lib/ds-link.tsx`, `src/app/api/v1/notifikasi/**`, `package.json`, maupun `pnpm-lock.yaml`.
14. Tidak ada use case atau route yang menulis `pegawai`, dan tidak ada `tiket.update*` yang menyentuh kolom snapshot.

**R2**

15. Permintaan `PERUBAHAN_DATA` tanpa kategori mendapat 400. `CUTI_IZIN` dan `PERBAIKAN_PRESENSI` mendapat 400. `SALINAN_SK` mendapat 400 sebelum R2 dan diterima di R2; dikabulkan tanpa lampiran petugas mendapat 400.
16. `DITOLAK`, `DITERUSKAN`, dan `DIKABULKAN` tanpa catatan mendapat 400 `CATATAN_WAJIB`. `DITERUSKAN` pada konsultasi mendapat 400 `TIDAK_TERDAFTAR`. `DIBATALKAN` hanya boleh dilakukan pemilik; penjawab mendapat 403 `AKTOR`. Status akhir yang diubah lagi mendapat 409 `TIKET_DITUTUP`.
17. Permintaan yang dibuka dari konsultasi tersembunyi tetap tersembunyi dari petugas yang sama. Kedua detail menampilkan tautan asal dan turunan yang terlihat oleh pembaca.
18. Tiket `DITERUSKAN` tidak terbaca Kepala.

**R3**

19. Pegawai di satker tanpa buku aktif tidak melihat pilihan Nomor SK, dan API membalas 409 `BUKU_TIDAK_TERSEDIA`. Petugas yang memohon di satkernya sendiri mendapat 409 `CATAT_LANGSUNG`.
20. `UbahStatusTiket → DIKABULKAN` pada `NOMOR_SK` mendapat 409 `GUNAKAN_CATAT_NOMOR`. `CatatNomorSk` mencatat nomor ketikan petugas, tiket menjadi DIKABULKAN, dan pemohon melihat nomornya serta menerima pemberitahuan.
21. Nomor yang sama setelah normalisasi (termasuk ZWSP, digit lebar penuh, dan huruf kecil) pada buku dan tahun yang sama mendapat 409 `NOMOR_SUDAH_TERCATAT`. Setelah nomor dibatalkan, nomor yang sama dapat dicatat lagi. Dua pencatatan paralel ke satu tiket menghasilkan satu sukses dan satu `STATUS_SUDAH_BERUBAH` (`menara_test`).
22. Tanggal `2025-02-31` mendapat 400. Tanggal mundur berapa pun diterima. Tanggal lebih dari +30 hari mendapat 400 `TANGGAL_DI_LUAR_JENDELA`. `tahun` sama dengan tahun dari `tanggal`. Nomor bersufiks "TAHUN 2025" mendapat 400.
23. `BATAL` tanpa alasan mendapat 400. Nomor BATAL tetap ada di register. Pembatalan nomor yang tertaut tiket menambah entri tanpa alasan dan memberi tahu pemohon. Nomor pengganti tetap atas nama pemohon asli.
24. Pemohon hanya melihat nomornya sendiri. Register bagi yang bukan pemegang buku dan bukan ADMIN provinsi menghasilkan redirect atau 404. ADMIN provinsi yang mencatat mendapat 403.
25. Audit `nomor_sk` tidak memuat perihal maupun alasan batal.

## 15. Risiko

| Risiko | Mitigasi |
|---|---|
| Gerbang terbuka di produksi segera setelah R1 dirilis | Prasyarat data (plan §5) diperiksa operator sebelum merge R1 |
| ADMIN provinsi membaca semua tiket SATKER | Sesuai §4. Teks bantuan form menjelaskan pembacanya |
| Satu-satunya ADMIN provinsi berganti peran | D23 dan teks bantuan |
| Lampiran belum ada saat R1 di-merge | R1 dan R4 di-merge dan dirilis bersama (kontrak §11, §12) |
| Konflik dengan pekerjaan `requireScoped` yang belum di-commit | Cabang dibuat dari `main` setelah pekerjaan itu di-merge. Berkas yang disentuh modul ini bersih (plan §0) |
| Petugas lupa mencatat nomor yang diberikan di luar Menara | Prosedur tim Kepegawaian; ada fitur catat langsung |
| Bentuk `error.meta` P2002 di adapter-pg belum diketahui | Test integrasi mengunci pembedaan dua indeks (plan R3) |

## 16. Usulan entri keputusan pengubah kontrak §6 (wajib sebelum R2 dan R3)

Teks usulan untuk `docs/layanan-kepegawaian.md`. Repo tidak disentuh. R1 tidak memerlukan entri ini.

> **Tambahan keputusan 6 Oktober 2026 (mengubah §6 dan §10).**
>
> **Cuti.** Cuti tidak diajukan di Menara dan tidak menjadi jenis permintaan. Cuti dikelola SIPECUT. Konsultasi tentang cara memakai SIPECUT tetap lewat laci Konsultasi.
>
> **Jenis permintaan.** Tabel jenis pada §6 diganti:
>
> | Jenis | Arti dikabulkan |
> |---|---|
> | Salinan Surat Keputusan yang sudah terbit | Petugas melampirkan berkas salinan pada permintaan. Bukan penerbitan nomor baru. Jenis ini dibuka bersamaan dengan lampiran tiket. |
> | Nomor Surat Keputusan | Petugas mencatat nomor SK yang diberikan tim Kepegawaian ke buku nomor SK satuan kerjanya. Menara **mencatat** nomor itu. Menara tidak menghasilkan nomor secara otomatis, dan tidak menyusun, menerbitkan, atau menandatangani naskah. Tanda tangan elektronik tetap di luar Menara. |
> | Perubahan data | Petugas mencatat bahwa perubahan sudah dilakukan dan di sistem mana. Perubahan data pegawai di Menara tetap dilakukan lewat modul Pegawai, bukan lewat tiket. Untuk presensi, pengajuan resmi tetap di aplikasi presensi BPS; tiket memberi tahu tim Kepegawaian dan dapat **diteruskan**. |
>
> "Perbaikan presensi" tidak lagi menjadi jenis tersendiri. Ia menjadi kategori Perubahan data.
>
> **Diteruskan.** Permintaan Perubahan data dapat ditandai diteruskan oleh petugas yang berwenang, dengan catatan ke siapa dan bagaimana. Diteruskan adalah status akhir. Kepala tidak diberi tahu oleh Menara dan tidak membaca isi tiket.
>
> **Buku nomor SK.**
> - Setiap satuan kerja penerbit dapat memiliki satu atau lebih buku nomor SK. Buku nomor surat dinas tidak dikelola Menara dan tetap pada Kearsipan.
> - Yang mencatat dan membatalkan nomor di sebuah buku adalah petugas satuan kerja pemilik buku menurut §3.
> - Pegawai memohon nomor ke buku satuan kerjanya sendiri. Pilihan kirim ke provinsi tidak berlaku untuk permohonan nomor. Pegawai yang membutuhkan nomor dari satuan kerja lain bertanya lewat Konsultasi.
> - Seluruh pegawai boleh memohon nomor.
> - Nomor yang sama tidak dapat tercatat dua kali selama masih berlaku. Nomor tidak dihapus. Nomor yang batal atau salah ketik ditandai batal beserta alasannya, lalu nomor pengganti dicatat sebagai entri baru atas nama pemohon yang sama.
> - Tanggal nomor boleh mundur.
> - Register dibaca petugas pemilik buku dan ADMIN provinsi. Pemohon melihat nomornya sendiri.
> - Keputusan ini tidak mengubah keputusan 29 September 2026 bahwa naskah yang disusun Menara tidak bernomor.
>
> **Lampiran.** Lampiran tiket menyusul pada rilis berikutnya dalam irisan 2. Irisan 2 belum dianggap selesai sebelum lampiran tersedia.
>
> **SUPER_ADMIN.** SUPER_ADMIN tidak membaca isi tiket. Akses teknis lewat aplikasi ditunda. Akses langsung ke basis data untuk insiden mengikuti prosedur operasi dan tercatat. Nama pembuat dan petugas boleh tampil di log audit, tanpa isi.
>
> **Dihapus dari §6:** kalimat "Menara ... tidak menerbitkan nomor Surat Keputusan", diganti dengan "Menara tidak menerbitkan, menghasilkan, atau menandatangani nomor maupun naskah Surat Keputusan. Menara mencatat nomor SK yang diberikan tim Kepegawaian."
>
> **Ditambahkan ke §10 "Yang berlabel tidak diatur"** (setelah dicek terhadap pedoman tata naskah dinas, §5 spec):
> - Perubahan data, termasuk kategori presensi, dan arti diteruskan.
> - Buku nomor SK di Menara dan pembagiannya per satuan kerja penerbit.
> - Contoh pola nomor `<bulan><tanggal><urut>/<kode satuan kerja>/KPG TAHUN <tahun>`, yang hanya dipakai sebagai contoh bantuan.
> - Batas atas tanggal nomor: tiga puluh hari ke depan.
> - Jenis Surat Keputusan pada pencatatan nomor.
> - Larangan balasan setelah konsultasi selesai.

Kalimat §3 "Petugas antrean tidak mengubah daftar pegawai, formasi, skor, akun, atau pustaka" tetap berlaku.

---

## Lampiran A. Disposisi temuan audit (`kanal-konsultasi-sdm-audit.md`)

Ringkasan: 68 temuan ber-ID — **diterima 59, diterima sebagian 6** (K1, S1, S5, T9, T11, B18), **ditolak 3** (S10, B19 sebagian, C9); ditambah dua usulan tanpa ID (satu diterima, satu ditolak).

| ID | Disposisi | Alasan | Ditangani di |
|---|---|---|---|
| A1 | Diterima | Semua rujukan versi lama diganti definisi lengkap yang diturunkan dari `gerbang-layanan.ts:106-155` | §7.2–§7.4, §12; plan seluruhnya |
| A2 | Diterima | Gerbang satker tiket dipakai untuk memeriksa penjawab; `adaPembacaTiketProvinsi` tidak dipakai | §8.3 butir 5 |
| K1 | Diterima sebagian | `SALINAN_SK` disembunyikan sampai R4 (keputusan pemilik). `LAMPIRAN_BELUM_TERSEDIA` dibuang. Penundaan lampiran dicatat di §16 dan KT1 | §2, §5 KT1, §16 |
| K2 | Diterima | Tautan dua arah (asal dan turunan) disaring keterlihatannya | §9.3 R2; plan R2 `get-tiket` |
| K3 | Diterima | Status kepegawaian tidak diperiksa; CUTI boleh (keputusan pemilik) | §3, §8.3 |
| K4 | Diterima | Nama pengirim dan waktu WITA ditampilkan di setiap entri | §11 |
| K5 | Diterima | Perilaku gerbang yang tertutup di tengah jalan didefinisikan | §8.1 |
| S1 | Diterima sebagian | Payload audit tanpa jalur dan satker, `catatan` null, label audit ditambahkan. Nama aktor **boleh** tampil (keputusan pemilik) | §13, D8 |
| S2 | Diterima | NFKC, buang ZWSP, himpunan karakter ASCII, tolak sufiks TAHUN | §10.3; plan R3 `nomor-sk` |
| S3 | Diterima | CAS lebih dulu, lalu insert; dua indeks dibedakan; yang kalah selalu `STATUS_SUDAH_BERUBAH` | §7.4; plan R3 |
| S4 | Diterima | CAS di awal setiap tulisan | §7.4; plan R1 integrasi |
| S5 | Diterima sebagian | `superAdmin` dari `UserRole`; JWT tidak dipakai. Bagian akses teknis gugur karena akses teknis ditunda | D22 |
| S6 | Diterima | Baca dan jawab memakai peran aktif; pemeriksaan penjawab memakai peran yang dimiliki | D23, §7.2 |
| S7 | Diterima | `tanpaNul`; P2002 ditangkap sendiri; `details = { alasan }` | §10.3, §10.4 |
| S8 | Diterima | Kode tiket tahunan dibuang (keputusan pemilik) | D12 |
| S9 | Diterima | Test arsitektur menjaga kolom snapshot tiket | plan R1 `layanan-arsitektur` |
| S10 | Ditolak (di luar lingkup) | Postur CSRF sama dengan seluruh route `/api/v1` POST yang ada (pola `tim-kerja/route.ts`). Bila perlu diperbaiki, perbaikannya untuk seluruh repo, bukan khusus modul ini | §13 red-team |
| T1 | Diterima | `z.iso.date()` | §10.3 |
| T2 | Diterima | Tinjau `migration.sql` sebelum diterapkan; ada pemeriksaan drift | plan R1/R2/R3 langkah migrasi |
| T3 | Diterima | Koreksi lewat tiket mempertahankan pemohon; entri dan pemberitahuan pembatalan; `tiketId` dibuang dari catat langsung | §9.3 R3, §10.3 |
| T4 | Diterima | Tabel alasan → error → HTTP; `TIKET_DITUTUP` diperiksa pertama | §9.1, §10.4 |
| T5 | Diterima | Nama simbol diperbaiki (`toPrismaDomainError`/`withPrismaErrorMapping`), dan keduanya tidak dipakai | §10.4 |
| T6 | Diterima | `safeTestDatabaseUrl` disalin ke `tests/helpers/menara-test-db.ts`; test lama tidak diubah | plan R1 |
| T7 | Diterima | `NavIconKey` dan `NAV_ICONS`; `ModuleNav` dengan `tabLayanan` | §11 |
| T8 | Diterima | Guard PEGAWAI dihapus, toleransi galat, ambil ulang saat path berubah | §12 |
| T9 | Diterima sebagian | Satu helper WITA, tetapi memakai yang sudah ada (`formatAbkSnapshotDate`, `src/core/use-cases/abk/workforce-snapshot.ts:84-95`), bukan berkas baru | plan R3 `nomor-sk` |
| T10 | Diterima | `--coverage.include` eksplisit; target dinilai, bukan gate | plan verifikasi |
| T11 | Diterima sebagian | Memakai SQL mentah (preseden), ditambah pemeriksaan drift. Sintaks `where:` Prisma tidak dipakai | §7.1 R3 |
| T12 | Diterima | `requirePageRole(Object.values(AppRole))` | §11, D7 |
| F1 | Diterima | Akses teknis dan `AksesTeknisRegister` dibuang (keputusan pemilik) | §3, §8 |
| F2 | Diterima | `Tiket.deletedAt` dibuang | §7.1 |
| F3 | Diterima | R1 tidak butuh entri §6 | §2, §16 |
| F4 | Diterima | Peringatan 90 hari dibuang | D30 |
| F5 | Diterima | Bagian "Istilah dan singkatan"; label "tidak diatur" untuk buku nomor menunggu pengecekan tata naskah dinas | §1, §5, §16 |
| F6 | Diterima | Tiga temuan PR #13 yang terlewat ditambahkan | §4.1 |
| B1 | Diterima | Kalimat pemilik pindah satker | §5 KT4 |
| B2 | Diterima | Disebut eksplisit | §7.2 |
| B3 | Diterima | = K5 | §8.1 |
| B4 | Diterima | Kriteria Kasubbag Umum pengganti | §8.1, §14 #2 |
| B5 | Diterima | Kalimat akun nonaktif | §8.1 |
| B6 | Diterima | Prasyarat data diperluas | plan §5 |
| B7 | Diterima | = S5/S6 | D22, D23 |
| B8 | Diterima | Teks akun tanpa pegawai | §8.3, §11 |
| B9 | Diterima | `SATKER_TIDAK_TERDATA`, bukan 404 | D5, §8.3 |
| B10 | Diterima | = S4 | §7.4 |
| B11 | Diterima | = S7 | §10.3 |
| B12 | Diterima | `fmtWaktuWita` | §11 |
| B13 | Diterima | Sudah tercakup | §9.1 |
| B14 | Diterima | `NULLS LAST`, 20 per halaman | D10 |
| B15 | Diterima (ditunda) | Pencarian, ekspor, SLA, retensi tidak diminta kontrak | §2 di luar lingkup |
| B16 | Diterima (ditunda) | Kontrak hanya meminta audit akses teknis | – |
| B17 | Diterima | Konsultasi ke provinsi (keputusan pemilik) | KT5, §16 |
| B18 | Diterima sebagian | `docs/glossary.md` diperbarui. Usulan satu baris invariant `AGENTS.md` disiapkan, tetapi `AGENTS.md` [KOTOR] sehingga perlu koordinasi | plan R1 dokumen |
| B19 | Ditolak sebagian | `prefers-reduced-motion` sudah terpusat di `MotionConfig` DashboardShell (DESIGN.md §Motion), jadi tidak perlu kerja baru. Fokus setelah balasan diterima | §11 |
| B20 | Diterima | Sudah tercakup | D18, §14 #13 |
| B21 | Diterima | `SetBreadcrumbLabel` dipanggil setelah otorisasi | §11 |
| G1 | Diterima | Irisan vertikal R1–R4 | §2; plan §1 |
| C1 | Diterima | Akses teknis ditunda (keputusan pemilik) | §3 |
| C2 | Diterima | Batas volume dibuang | §8.3 |
| C3 | Diterima | Kode tiket dibuang; tampilan 8 heks | D12 |
| C4 | Diterima | `deletedAt` dibuang | §7.1 |
| C5 | Diterima | `cocokPolaNomor` dan peringatan 90 hari dibuang; placeholder dipertahankan | D31 |
| C6 | Diterima | `PermohonanNomorSk` dilebur ke tiket; buku dan jenis dipilih petugas | §7.1 R3, §9.3 |
| C7 | Diterima | Diganti alur T3 | §9.3 R3 |
| C8 | Diterima | Filter register cukup tahun dan paginasi | §11 |
| C9 | Ditolak (pangkas) | `JenisSk` dipertahankan karena keputusan pemilik K17. Audit sendiri menyarankan mempertahankannya | D24 |
| C10 | Diterima | `lampiranTersedia` dibuang | §9.1 |
| C11 | Diterima | = G1 | plan §1 |
| (usulan "jangan pangkas": `tiket_bacaan`, `PERUBAHAN_STATUS`, uji kesetaraan DB) | Diterima | Dipertahankan. Uji kesetaraan domain disederhanakan: `evaluasiKriteria` hanya dipertahankan karena dipakai untuk `peranSaya` di baris daftar | §7.3 |
| (usulan alternatif "satu migrasi + flag menu") | Ditolak | Bertentangan dengan prinsip pemilik "tidak ada yang untuk nanti". Tiap irisan menambah enum lewat `ALTER TYPE … ADD VALUE` (preseden `20260529030000_…/migration.sql:2`), dan CHECK memakai `::text` | §7.1 |

