# ADR: Lampiran Tiket Layanan Disimpan sebagai `bytea` di PostgreSQL

- Tanggal: 2026-10-13
- Status: Diterima, diimplementasikan di R4 (migrasi `20261021090000_layanan_r4_lampiran`)

## Konteks

Kontrak layanan kepegawaian (`docs/layanan-kepegawaian.md` §5, §11) mengizinkan
pegawai melampirkan berkas pada tiket, dan petugas melampirkan salinan SK.
Lampiran semula ditunda ke rilis terakhir (KT1, KT2). Pemilik produk memajukannya
karena banyak konsultasi disertai berkas, sehingga penyimpanan harus diputuskan
sebelum gerbang layanan dibuka.

Repo belum punya penyimpanan berkas: `DokumenKepegawaian` hanya menyimpan string
`fileUrl`, tidak ada kode unggah di `src/infrastructure/`, dan kontainer app di
`docker-compose.yml` tidak punya volume (satu-satunya volume milik Postgres).

## Keputusan

Lampiran disimpan sebagai `bytea` di PostgreSQL dalam tabel terpisah dari
metadata tiket, dengan batas 5 MB per berkas, paling banyak 3 berkas per pesan,
dan tipe PDF/JPEG/PNG (divalidasi allowlist MIME dan magic bytes). Unduhan hanya
lewat jalur berizin yang memakai pembaca tiket yang sama. Berkas tidak dihapus
setelah terkirim.

Alternatif yang ditolak:

- **Object storage (S3/MinIO):** pemisahan lebih bersih, tetapi menambah layanan,
  secret, dan prosedur backup yang harus dioperasikan tim kecil.
- **Volume container:** paling sederhana, tetapi berkas terpisah dari backup
  database dan hilang bila volume tidak diatur benar saat redeploy.

## Konsekuensi

**Positif:** tanpa infrastruktur baru; berkas ikut backup dan transaksi Postgres,
sehingga tiket, pesan, dan lampiran atomik.

**Negatif:** database membesar dan unduhan memakai memori app; batas 5 MB
menahan keduanya. Query metadata tiket tidak boleh memuat kolom `bytea`.

**Jalur keluar:** bila volume atau ukuran berkas tumbuh, pindah ke object storage
dengan memigrasikan isi tabel lampiran; kontrak produk tidak berubah.

## Amandemen 2026-12-10: DOCX diizinkan

Pemilik memutuskan mengizinkan DOCX sebagai lampiran, karena permintaan SK baru dan
surat tugas memerlukan dokumen yang masih dapat disunting. Penyimpanan, batas ukuran
(5 MB), jumlah (3 per pesan), dan tidak adanya penghapusan tidak berubah.

- **Tipe diizinkan:** PDF, JPEG, PNG, dan DOCX
  (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`).
- **Pemeriksaan DOCX** (`src/infrastructure/layanan/docx.ts`, server saja): tanda ZIP
  saja tidak cukup. Central directory dibaca dari EOCD; berkas harus memuat
  `[Content_Types].xml` dan `word/document.xml`, dan tipe bagian utama harus
  `...wordprocessingml.document.main+xml`. Ditolak: `.docm`/`.dotx` dan tipe berisi
  `macroEnabled`, `vbaProject.bin`/`vbaData`, bagian `activeX/`, `embeddings/`, dan
  `customUI`, ZIP64, entri terenkripsi atau ganda, jalur `..`/mutlak, metode kompresi
  selain simpan/deflate, data setelah EOCD, dan xlsx/pptx/ZIP biasa. Hanya
  `[Content_Types].xml` yang dikembangkan (maks. 1 MB), sehingga bom dekompresi tidak
  terjadi. Tanpa pemeriksa, `validasiLampiran` menolak DOCX (gagal tertutup).
- **Skema:** `tiket_lampiran.mime_type` dilebarkan dari `VARCHAR(40)` ke `VARCHAR(100)`
  (tipe DOCX 71 karakter) dan CHECK `tiket_lampiran_mime_type` memuat empat nilai.
  Hanya menambah; baris lama tidak diubah (migrasi `20261210090100_layanan_lampiran_docx`).
- **Penyajian:** DOCX selalu `Content-Disposition: attachment`. `?disposisi=inline`
  hanya berlaku untuk PDF/JPEG/PNG (nilai lain jatuh ke attachment, tanpa galat baru);
  gambar inline diberi `Content-Security-Policy: sandbox`. Pratinjau dibuka di tab baru,
  tidak di iframe. Otorisasi dan 404 seragam tidak berubah.
- **Batas yang tetap:** berkas final surat tugas yang ditandatangani hanya PDF (dimiliki
  #98); aturan itu tidak melonggar karena DOCX kini boleh sebagai lampiran umum.
