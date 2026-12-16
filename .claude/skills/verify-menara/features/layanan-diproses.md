# Layanan: status Diproses

Petugas layanan satker menandai permintaan terbuka sebagai Diproses dengan tombol
Proses, tanpa catatan. Tiket tetap terbuka: masih dapat dibalas, tetap di tab
Terbuka, dan petugas masih dapat mengabulkan atau menolaknya. Pemohon hanya dapat
membatalkan sebelum Diproses ([spec surat tugas §4](../../../../docs/modules/layanan-surat-tugas-spec.md)).

## Sub-features

- `diproses-tombol` tombol Proses untuk penjawab pada permintaan TERBUKA; dialog tanpa kolom catatan.
- `diproses-badge` badge status "Diproses" di header tiket dan entri utas "menandai tiket diproses" bagi pemohon. Tidak ada label tunggu tambahan: `labelMenunggu` mengembalikan `null` untuk DIPROSES tanpa stempel karena badge sudah menyatakannya.
- `diproses-terbuka` balasan tetap diterima; tiket tampil di tab Terbuka (Tiket Saya dan Antrean).
- `diproses-tanpa-batal` pemohon tidak lagi melihat Batalkan permintaan.
- `diproses-akhir` Kabulkan/Tolak dari DIPROSES menutup tiket.

## How to get to it (user POV)

- Pegawai: `Layanan` → `Ajukan` (`/layanan/baru`), pilih kartu Permintaan Salinan SK, Kirim.
- Petugas layanan satker: `Layanan` → `Antrean`, buka tiket, tombol Proses.

## Driving it with Playwright

Preconditions:

- Pemohon `e2e/.auth/kepala.json` (Aulia, BPS Provinsi); petugas `e2e/.auth/pegawai.json` (Nadya, BPS Provinsi).
- Nadya ditetapkan sebagai petugas layanan satkernya lewat INSERT `petugas_layanan` (`00-prasyarat-petugas.db.json`).

- **Ajukan.** `getByRole("radio", { name: /Permintaan Salinan SK/ })`, `getByLabel("Judul")`, `getByLabel("Uraian")`, tombol `Kirim`.
- **Proses.** Tombol `Proses` (exact) membuka dialog; dialog tidak punya textbox; tombol `Proses` di dialog.
- **Balas.** `getByLabel("Balasan")`, tombol `Kirim balasan`.
- **Tolak.** Tombol `Tolak`, isi textbox dialog (alasan wajib), tombol `Tolak` di dialog.
- **Efek samping.** `04-diproses.db.json`: status DIPROSES, `ditutup_pada` null, utas memuat PERUBAHAN_STATUS TERBUKA→DIPROSES. `08-ditolak.db.json`: DITOLAK, `ditutup_pada` terisi.
- **Bukti.** `-g layanan-diproses` menulis `00-prasyarat-petugas.db.json` sampai `08-petugas-ditolak.png`.

## Gotchas

- Petugas ditetapkan lewat SQL, bukan UI: jalur UI butuh prasyarat UUID v4 (lihat `petugas-layanan.md`) dan sudah dijourney di sana.
- Aulia kepala satker BPS Provinsi: `tertutupBagi` (spec §3) melarang kepala satker, Kabag Umum, dan SUPER_ADMIN membaca tiket orang lain, jadi ia tidak bisa menjadi petugas (BuatTiket menolak dengan "Belum ada petugas yang dapat menjawab tiket ini"). Ia tetap boleh mengajukan tiketnya sendiri.
- Nadya berperan PEGAWAI; akses antrean mengikuti `petugas_layanan`, bukan peran.
- "Diproses" muncul sebagai badge dan di entri utas; pakai `.first()`. Teks "Diproses petugas" tidak ada di UI lagi: asersi memeriksa badge dan entri utas, dan memastikan label itu tidak muncul.
- Run ulang pada instance yang sama menabrak penetapan petugas ganda; cleanup lalu launch ulang.
