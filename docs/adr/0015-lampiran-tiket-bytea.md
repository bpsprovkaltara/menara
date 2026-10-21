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
