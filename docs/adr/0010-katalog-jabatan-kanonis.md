# Katalog jabatan kanonis sebagai satu-satunya sumber nama jabatan

Date: 2026-08-29

## Status

Accepted

## Context

Menara dibangun untuk menggantikan dua workbook Excel: daftar pegawai dari
SIMPEG dan alokasi ABK Kepka 182. Selama pengembangan, bentuk data di dalam
aplikasi diam-diam meniru bentuk lembar Excel itu, dan cacatnya baru terlihat
pada 2026-08-28 ketika ditanyakan kenapa banyak pegawai muncul sebagai "belum
terpetakan" di halaman unit kerja padahal jabatannya tertulis jelas.

Investigasi menemukan tiga sumber nama jabatan yang tidak saling kenal:

| Sumber | Bentuk | Contoh |
|---|---|---|
| `pegawai.jabatan` | teks bebas + sufiks unit | "Statistisi Ahli Pertama BPS Kabupaten/Kota" |
| `formasi_jabatan.nama_jabatan` | teks bebas, berulang per satker | "Statistisi Ahli Pertama" × 6 satker, tanpa relasi |
| kolom "Nama Jabatan" workbook | teks bebas, dengan salah ketiknya | "Penata Laksana Barang **Trampil**" |

Akibatnya memetakan pegawai ke kursi berarti membandingkan dua teks bebas, dan
**lima** tempat berbeda menurunkan jenis/jenjang jabatan dengan aturan yang
tidak sepakat — sampai "Kepala BPS Kabupaten" diklasifikasikan `JPT` oleh
importer pegawai dan `PENGAWAS` oleh importer ABK, untuk orang yang sama.

Sufiks unit pada `pegawai.jabatan` bahkan tidak membawa informasi: ia berbunyi
"BPS Kabupaten/Kota" tanpa menyebut kabupaten mana, sementara unit sebenarnya
sudah tersimpan di `pegawai.unit_kerja_id`. Lebih jauh, untuk 38 dari 193 orang
kolom itu hanya berisi "Staf …" atau "Fungsional Umum …" — dan 35 di antaranya
ternyata punya jabatan nyata di workbook ABK.

## Decision

1. **Nama jabatan adalah referensi, bukan teks.** Ditambahkan tabel `jabatan`
   (nama kanonis unik, rumpun, jenis, jenjang, aktif) dan `jabatan_alias`
   (ejaan alternatif yang sudah dinormalkan → satu jabatan). `formasi_jabatan`
   menunjuk katalog lewat `jabatan_id` yang **wajib**; `pegawai.jabatan_id`
   opsional.

   `rumpun` adalah nama tanpa jenjang: tiga jenjang Statistisi berbagi rumpun
   "Statistisi". Ia atomik terhadap `nama`, sama seperti `jenis_jabatan` dan
   `jenjang_jabatan_id`, dan menjadikan struktur pegawai satu satker bisa
   dibaca per bidang keahlian tanpa memotong string di lapisan tampilan.
   Jabatan tanpa jenjang adalah rumpunnya sendiri — memaksanya `null` justru
   mengeluarkannya dari pengelompokan.

2. **Kolom nama di `formasi_jabatan` dihapus, tidak disisakan.**
   `nama_jabatan`, `jenis_jabatan`, dan `jenjang_jabatan_id` dibuang dari tabel
   itu dan dibaca lewat relasi. Menyisakannya sebagai denormalisasi akan
   menyediakan jalan pulang ke pencocokan teks.

3. **Satu tempat penurunan jenis dan jenjang.** Seluruh aturan pindah ke
   `src/shared/utils/jabatan.ts`; parser ABK, importer pegawai, seed, dan
   pembangun rencana impor memanggilnya. Sebelumnya ada **enam** tabel
   terpisah. Konsekuensi nyata saat penyatuannya diterapkan ke data: lima
   kepala BPS kabupaten/kota pindah dari `JPT` ke `PENGAWAS`, dan kepala
   subbagian dari `ADMINISTRATOR` ke `PENGAWAS` — klasifikasi yang selama ini
   salah karena importer memakai aturan `includes("Kepala")` yang kasar.

7. **Skrip pengisian awal tetap tunduk pada transactional outbox.**
   `db:import` dan `db:backfill-katalog-jabatan` menulis `PegawaiChangeLog`
   dalam transaksi yang sama dengan mutasi pegawainya. Pengecualian "ini kan
   cuma skrip bootstrap" ditolak: skrip yang sama bisa dijalankan ulang di
   database yang sudah punya konsumen sync, dan invarian yang berlaku
   bersyarat adalah invarian yang akan dilanggar.

4. **Penempatan tidak pernah diturunkan dari teks jabatan pegawai.** Teks itu
   sering hanya berisi "Staf". Penempatan berasal dari `penugasan_jabatan`,
   yang dibuat lewat papan penempatan atau pengisian awal ABK.

5. **Ejaan baru diserap sebagai data, bukan kode.** Nama sumber yang tidak
   dikenal saat impor menjadi **blocker**, bukan baris katalog baru diam-diam;
   penyelesaiannya adalah menambah alias lewat halaman Katalog Jabatan.

6. **`pegawai.jabatan_id` nullable permanen.** Sebagian roster memang tidak
   memuat nama jabatan. Memaksanya wajib akan mendorong orang mengarang;
   sisanya diselesaikan lewat halaman Belum Ditempatkan.

## Consequences

Positif:

- Memetakan pegawai ke kursi menjadi join `jabatan_id` + `satker_id`, bukan
  skor kemiripan nama. `buildRekomendasiPenugasan` menyusut jadi tie-breaker.
- Sebab "belum terpetakan" bisa dihitung pasti dan dibedakan jadi tiga keadaan
  yang menuntut tindakan berbeda (`AlasanBelumTerpetakan`).
- Katalog tumbuh tanpa migrasi, sehingga sumber data baru dengan ejaan berbeda
  tidak menuntut perubahan kode.

Konsekuensi yang harus diterima:

- Setiap query yang membaca nama jabatan sebuah kursi wajib menyertakan relasi
  `jabatan`. Lupa menyertakannya adalah kegagalan tipe, bukan kegagalan senyap.
- Membuat formasi kini menuntut jabatan sudah ada di katalog lebih dulu.
- Impor ABK bisa berhenti karena nama yang belum beralias. Ini disengaja:
  pertumbuhan katalog harus merupakan keputusan.

## Alternatif yang ditolak

**Menyimpan `nama_jabatan` sebagai denormalisasi di `formasi_jabatan`.**
Menghindari perubahan pada 44 berkas pembaca, tapi mempertahankan dua sumber
kebenaran yang bisa melenceng — persis keadaan yang diperbaiki keputusan ini.

**Menurunkan penempatan dari teks `pegawai.jabatan` secara otomatis.** Terbukti
salah arah: 38 orang hanya bertuliskan "Staf …", dan menebaknya justru menutupi
keadaan sebenarnya. Diganti dengan menampilkan sebabnya dan menyediakan papan
penempatan.

**Menghapus `pegawai.jenis_jabatan` dan `pegawai.jenjang_jabatan_id`.** Karena
`pegawai.jabatan_id` nullable permanen, relasi tidak bisa menjadi satu-satunya
sumber tanpa meninggalkan lubang untuk 38 baris yang tidak teresolusi — dan
ke-38 itu nyaris persis seluruh kategori `PELAKSANA` di dashboard komposisi
SDM. Kedua kolom dipertahankan, dan kontrak Sync API tidak berubah.

Sebagian besar dari 38 itu PPPK, yang jalur karier dan penjenjangan
fungsionalnya memang berbeda dari PNS, sehingga wajar belum memegang jabatan
fungsional bernama. Kolom `pegawai.jenis_jabatan` tetap membuat mereka
terhitung sebagai pelaksana alih-alih hilang dari statistik.
