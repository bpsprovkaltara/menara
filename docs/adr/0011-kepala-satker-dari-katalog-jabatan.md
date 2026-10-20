# Kepala satker diturunkan dari flag jabatan di katalog

Date: 2026-08-30

## Status

Digantikan oleh 0014 (2026-09-22). Menggantikan `2026-08-23-penetapan-kepala-satker.md`.

ADR 0014 (`0014-kepala-unit-dari-jabatan-resmi.md`) memindahkan anchor
penetapan kepala dari kursi formasi (`Jabatan.kepalaSatker`, diturunkan per
satker lewat `FormasiJabatan`) ke jabatan resmi pegawai
(`Jabatan.pimpinanUnit` + `unit_kerja.jabatan_kepala_id`), dan memperluas
cakupannya dari satker saja menjadi seluruh 12 unit dalam pohon Pasal 8
(termasuk Bagian/Subbagian). `TetapkanKepalaSatker` berganti nama menjadi
`TetapkanKepalaUnit`; flag `jabatan.kepala_satker` dicabut. Keputusan di
bawah ini tidak lagi berlaku — baca ADR 0014.

## Context

`unit_kerja.kepala_id` adalah satu-satunya penentu scope data role KEPALA
(`resolveKepalaUnitScope`). ADR 2026-08-23 menetapkan penetapannya lewat dua
langkah manual per satker: `TandaiSlotKepala` menulis
`unit_kerja.formasi_kepala_id`, lalu `TetapkanKepalaSatker` menulis
`kepala_id` setelah memvalidasi pegawai terhadap slot itu.

ADR itu menolak derivasi otomatis dengan alasan impor ABK menulis
`penugasan_jabatan` sehingga derivasi membuat unggahan Excel bisa menggeser
akses tanpa jejak. Dua premisnya bergeser: (1) impor ABK adalah alat
pengisian awal, bukan alur permanen — Menara menggantikan workbook; (2)
sejak katalog jabatan kanonis (ADR 2026-08-29), menandai jabatan di katalog
berbeda dengan mencocokkan awalan string bebas.

Untuk struktur BPS, kursi kepala satker deterministik: pengisi "Kepala BPS
Provinsi" pada satker provinsi, "Kepala BPS Kabupaten Kota" pada tiap satker
kabupaten/kota. Menandainya per satker adalah pekerjaan berulang untuk
jawaban yang sudah pasti di tingkat katalog.

## Decision

Ditambahkan `jabatan.kepala_satker` (boolean, default false), `true` untuk
dua jabatan kepala BPS. Diisi turunan `deriveKepalaSatker` saat jabatan
dibuat/di-seed; dapat dikoreksi lewat input `BuatJabatan` (tidak diekspos
UI).

Kursi kepala satker X diturunkan: `FormasiJabatan` di X dengan
`deletedAt = null` dan `jabatan.kepalaSatker = true`. Tidak disimpan.

`unit_kerja.formasi_kepala_id`, use case `TandaiSlotKepala`, route
`PUT /api/v1/unit-kerja/[id]/slot-kepala`, dan pemilih slot di panel Peta
Jabatan dihapus.

`TetapkanKepalaSatker` dipertahankan utuh — aksi admin manual, tercatat
audit log, satu-satunya penulis `kepala_id`. Hanya anchor validasinya
berpindah ke kursi turunan. Pencabutan (`pegawaiId: null`) tetap tanpa
syarat.

## Consequences

- Menandai jabatan kepala jadi pekerjaan satu kali di katalog, bukan per
  satker.
- Satker tanpa `FormasiJabatan` "Kepala BPS ..." tidak dapat menetapkan
  kepala — maknanya bergeser dari "admin lupa menandai" jadi sinyal
  kelengkapan data formasi.
- Menghapus formasi kepala sebuah satker yang punya `kepala_id`: `kepala_id`
  tetap (akses tidak dicabut senyap), kursi turunan jadi `null`, peringatan
  drift muncul, penetapan ulang ditolak sampai formasi kepala ada lagi.
- `AppRole.KEPALA` tetap terpisah dari `unit_kerja.kepala_id`.
- Penyimpangan kepala tercatat vs pengisi kursi tetap ditampilkan sebagai
  peringatan, tidak diperbaiki otomatis.
