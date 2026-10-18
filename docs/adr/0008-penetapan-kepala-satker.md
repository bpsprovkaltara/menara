# Penetapan kepala satker lewat slot kepala di Peta Jabatan

Date: 2026-08-23

## Status

Superseded by `2026-08-30-kepala-satker-dari-katalog-jabatan.md` (2026-08-30).

Accepted (2026-08-23).

## Context

`unit_kerja.kepala_id` bukan data profil. Ia satu-satunya penentu scope data
role KEPALA: `resolveKepalaUnitScope` memungut unit yang `kepala_id`-nya sama
dengan pegawai yang login, lalu menurunkan seluruh subtree-nya. Semua halaman
dan route bertanda KEPALA membaca hasil itu.

Sampai perubahan ini, kolom tersebut ditulis lewat satu drawer di `/unit-kerja`
dengan pemilih berisi **seluruh** pegawai aktif, tanpa validasi domain apa pun,
tanpa audit log, dan tanpa hubungan dengan jabatan yang benar-benar dipegang.
Akibatnya siapa pun bisa ditetapkan sebagai kepala satker mana pun, dan tidak
ada jejak siapa yang menetapkannya.

Sementara itu jabatan kepala sebenarnya sudah terwakili di Peta Jabatan sebagai
`formasi_jabatan` beserta `penugasan_jabatan`-nya. Dua representasi ini bisa
menyimpang tanpa ada yang menyadari: pejabat lama tetap memegang akses data
satker meski jabatannya sudah diisi orang lain.

Tiga jalan dipertimbangkan.

1. **Menurunkan `kepala_id` otomatis** dari pengisi formasi kepala. Paling tidak
   ada penyimpangan — tapi import ABK **menulis** `penugasan_jabatan`
   (`import-abk-database.ts`). Artinya sebuah unggahan Excel dapat menggeser hak
   akses dashboard tanpa aksi admin dan tanpa jejak audit. Ditolak.
2. **Mengenali jabatan kepala dari nama jabatan.** Rapuh, dan sudah terbukti
   berbahaya di sini: nama "Kepala" juga dipakai `Kepala Bagian Umum` dan
   `Kepala Subbagian Umum`, yang memimpin bagian *di dalam* satker. Menjadikan
   mereka kepala satker berarti memberi scope seluruh satker. Ditolak.
3. **Menandai slot kepala secara eksplisit di data**, lalu menetapkan orangnya
   sebagai aksi manual yang divalidasi terhadap slot itu. Dipilih.

## Decision

Ditambahkan `unit_kerja.formasi_kepala_id` — FK nullable ke `formasi_jabatan`
yang menandai formasi mana pada satker itu yang merupakan jabatan kepala satker.

Penetapan kepala berjalan dua langkah, keduanya dari Peta Jabatan:

1. `TandaiSlotKepala` menandai slot. Formasi wajib milik satker yang sama.
2. `TetapkanKepalaSatker` mengisi `kepala_id`. Pegawai wajib aktif **dan** sedang
   mengisi slot kepala itu pada tanggal acuan (`penugasan_jabatan` yang efektif).
   Tanpa slot yang ditandai, penetapan ditolak.

Keduanya menulis mutasi dan `audit_log` dalam satu transaksi.

`kepala_id` dikeluarkan dari `updateUnitKerjaSchema`, dan schema itu dibuat
`.strict()` sehingga PATCH lama yang masih mengirim `kepala_id` ditolak 400 —
bukan diabaikan diam-diam. Tanpa ini seluruh validasi di atas bisa dilewati satu
panggilan PATCH biasa.

Pencabutan (`pegawaiId: null`) sengaja **tanpa syarat** penugasan: mencabut akses
tidak boleh terhalang keadaan data.

`/unit-kerja` berhenti menjadi permukaan tulis dan menjadi hub profil unit
(identitas satker, kepemimpinan, komposisi pegawai, ringkasan ABK).

## Consequences

- Kepala satker tidak dapat ditetapkan selama slot kepalanya kosong. Secara
  domain ini benar — tidak ada yang memegang jabatan itu. Kasus Plt/Pjs tetap
  terlayani karena `StatusPengisian` sudah punya `PLT`.
- `AppRole.KEPALA` tetap terpisah dari `unit_kerja.kepala_id`, seperti sebelumnya.
  Role bisa diberikan tanpa coupling; peringatan lunak di halaman akun pegawai
  tetap berlaku, hanya arahannya kini menunjuk Peta Jabatan.
- Penyimpangan antara kepala tercatat dan pengisi slot **ditampilkan sebagai
  peringatan**, di Peta Jabatan maupun di profil unit — dan sengaja tidak
  diperbaiki otomatis. Memperbaikinya diam-diam sama saja dengan menerapkan
  derivasi otomatis yang sudah ditolak di atas.
- Hapus formasi bersifat soft, sehingga `ON DELETE SET NULL` tidak pernah
  terpicu. `PrismaFormasiJabatanRepository.delete` mengosongkan penanda dalam
  transaksi yang sama.
