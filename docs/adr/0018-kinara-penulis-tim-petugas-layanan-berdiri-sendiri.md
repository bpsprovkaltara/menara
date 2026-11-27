# ADR: Kinara Penulis Tim Kerja, Menara Pembaca, Petugas Layanan Berdiri Sendiri

- Tanggal: 2026-11-27
- Status: Diterima; daftar petugas layanan (#76), gerbang layanan dari daftar itu (#77), dan penghapusan modul tim (#80, migrasi `hapus_modul_tim`) sudah diterapkan.

## Konteks

Keanggotaan tim kerja dicatat di dua aplikasi: modul tim yang diisi tangan di
Menara, dan impor KIPAPP di Kinara. Kinara sudah diputuskan menjadi satu-satunya
penulis tim kerja (bpsprovkaltara/kinara-app#49). Layanan tiket Menara masih
menurunkan petugas dari data tim (anggota Tim SDM di provinsi, pemangku ketua
Subbagian Umum di kab/kota), sehingga modul tim belum bisa dihapus.

## Keputusan

1. **Kinara menulis, Menara membaca.** Menara tidak lagi menjadi penulis tim
   kerja. Bagian ADR 0009 dan 0013 yang menjadikan Menara penulis tim, serta
   rencana ADR 0014 mengimpor SIMPEG ke tim organik, digantikan oleh keputusan
   ini. Menara menyimpan salinan baca keanggotaan dari Sync API Kinara (tiket
   terpisah).
2. **Petugas layanan berdiri sendiri.** Tabel `petugas_layanan`: satker, pegawai,
   `tanggal_mulai`, `tanggal_selesai` (boleh kosong), penetap, dan waktu
   penetapan. Satu aturan untuk provinsi dan kabupaten/kota. Satker adalah unit
   ber-`jenisSatker`; Bagian/Subbagian bukan satker.
3. **Masa berlaku `[mulai, selesai)`.** Tanggal selesai eksklusif: petugas
   kehilangan peran pada tanggal itu. Tanggal selesai harus setelah tanggal
   mulai. Dua masa untuk pegawai dan satker yang sama tidak boleh bertumpuk;
   masa yang bersambung tepat di tanggal selesai diizinkan.
4. **Penetapan dikunci pada data pegawai.** Pegawai harus aktif dan bertugas
   (`Pegawai.unitKerjaId`) di satker itu. Pengakhiran tidak menghapus baris.
5. **Hanya ADMIN dan SUPER_ADMIN** (`requireWrite`, `requirePageRole(WRITE_ROLES)`)
   yang membaca atau menulis daftar ini, untuk satker mana pun. KEPALA dan
   PEGAWAI ditolak di halaman dan API, supaya tak seorang pun memberi diri
   sendiri hak baca tiket.
6. **Audit.** Tiap penetapan (`CREATE`) dan pengakhiran (`UPDATE`) menulis
   `audit_log` entitas `petugas_layanan` dalam transaksi yang sama dengan
   mutasinya. Pemeriksaan masa bertumpuk berada di transaksi itu, di bawah
   advisory lock per pasangan satker dan pegawai.
7. **Daftar mulai kosong.** Tidak ada migrasi dari anggota Tim SDM lama. Selama
   tiket belum beralih ke daftar ini, perilaku gerbang tidak berubah; saat
   beralih, gerbang tertutup (`PETUGAS_KOSONG`) sampai admin mengisi daftar.
   Pengisian awal masuk catatan operasi.

## Konsekuensi

- Tiket berikutnya mengganti sumber petugas gerbang layanan dari tim ke tabel
  ini dan menambah kolom jabatan Kepala Bagian Umum pada `unit_kerja`.
- Menghapus modul tim tinggal soal migrasi dan pembersihan kode, tanpa
  ketergantungan layanan tiket.
- Sync API pegawai tidak berubah.
