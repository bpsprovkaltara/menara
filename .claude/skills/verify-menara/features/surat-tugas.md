# Surat tugas: pemohon

Pegawai mengajukan permintaan surat tugas berisi kegiatan, lokasi, tanggal, kalimat
Untuk, rujukan opsional, serta pegawai dan mitra yang ditugaskan; dapat menyuntingnya
selagi Terbuka. Admin mengisi kota penetapan per satker
([spec](../../../../docs/modules/layanan-surat-tugas-spec.md) §5–§6).

## Sub-features

- Kota penetapan di lembar "Wilayah & Jabatan Kepala".
- Form di `/layanan/baru`: Untuk terisi otomatis, pencarian pegawai semua satker, mitra manual, urutan, lampiran.
- Detail tiket: pemohon tidak melihat NIP pegawai; petugas melihat.
- Sunting di `/layanan/<id>/ubah`; terkunci setelah Proses.

## How to get to it (user POV)

Layanan → Ajukan → "Permintaan surat tugas". Untuk menyunting: buka tiket → "Ubah data".

## Driving it with Playwright

Preconditions: instance default (seed demo); journey menambah sendiri penetapan petugas lewat SQL.

Jalankan `-g surat-tugas`. Bukti `01`–`10` mencakup form, galat rujukan, tampilan ponsel,
detail pemohon dan petugas, hasil sunting, serta `PATCH` 409 setelah diproses.

## Gotchas

- Pemilih tanggal dibuka lewat grup bernama ("Tanggal mulai"), lalu tombol angka di kalender.
- `DIKABULKAN` belum tersedia untuk jenis ini; unggah naskah final menyusul (#99).
- Nama berkas lampiran tampil di tiga tempat (nama, tautan "Lihat", tautan "Unduh"); cocokkan dengan `exact: true`.
- Prasyarat dipulihkan journey ini sendiri: baris `petugas_layanan` Nadya dihapus sebelum dan sesudah, dan jabatan Kabag Umum satker dikosongkan lalu dikembalikan. Kabag Umum tidak boleh menjawab tiket, sedangkan `jabatan-kabag-umum` menunjuk "Statistisi Ahli Muda" tanpa memulihkannya dan `pegawai-import` kemudian memberi Nadya jabatan itu. Tanpa pemulihan ini submit mendapat 409 `LAYANAN_BELUM_DAPAT_MENJAWAB` bila dijalankan sesudah keduanya (urutan abjad).
- Journey ini tidak dapat diulang pada instance yang sama dengan journey lain yang menuntut keadaan awal (mis. `petugas-layanan`); gunakan `cleanup` lalu `launch` baru untuk satu lintasan penuh.
