# Naskah surat tugas oleh petugas

Petugas layanan memproses permintaan surat tugas di `/layanan/<id>`: menyunting
naskah (nomor, tanggal surat, penandatangan), mengunci sebagai "Siap
ditandatangani", mengunduh DOCX, dan membuka kunci. Pemohon tidak dapat
mengunduh DOCX.

## Sub-features

- `naskah-panel` menampilkan panel "Naskah surat tugas" hanya untuk petugas penjawab selagi `DIPROSES`.
- `naskah-sunting` membuka `/layanan/<id>/ubah` dengan isian naskah petugas.
- `naskah-kunci` mengunci dan membuka kunci; kunci ditolak tanpa nomor, tanggal surat, atau kota penetapan.
- `naskah-docx` mengunduh `surat-tugas-<8 karakter id>.docx`.

## How to get to it (user POV)

- Akun petugas layanan membuka tiket dari antrean `/layanan/antrean`, menekan `Proses`, lalu memakai panel naskah.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/pegawai.json` (petugas) dan `e2e/.auth/kepala.json` (pemohon).
- Journey menyiapkan fixture (petugas layanan, kota penetapan kosong) dan memulihkannya di akhir.

- **Proses.** Tombol `Proses`, konfirmasi di dialog.
- **Sunting.** Tautan `Sunting naskah`; kolom `Nomor surat`; grup `Tanggal surat` membuka kalender.
- **Kunci.** Tombol `Siapkan untuk tanda tangan`; galat tampil di banner panel.
- **Unduh.** Tautan `Unduh DOCX`; `page.waitForEvent("download")`.

## Gotchas

- Pemohon diajukan lewat `POST /api/v1/layanan/tiket` (endpoint form), bukan dengan mengisi form.
- Nama tombol `Proses` muncul juga di dialog konfirmasi; tekan tombol di dialog.
- Tanda tangan, PDF, dan perbandingan tata letak dengan contoh di Word tidak dicakup (pemilik produk).
