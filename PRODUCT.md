# Menara

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Admin, operator, dan Kepala BPS Provinsi Kalimantan Utara. Admin/operator
mengelola data pegawai sehari-hari; Kepala memakai dashboard dan workflow
pimpinan untuk pengambilan keputusan. Role aktif: `SUPER_ADMIN`, `ADMIN`,
`KEPALA`, `PEGAWAI` (area employee-facing `/saya`).

## Product Purpose

Menara adalah sistem informasi kepegawaian BPS Provinsi Kalimantan Utara:
data pegawai, ABK/formasi, kenaikan pangkat dan PAK, mutasi, tugas belajar,
dokumen kepegawaian, dan dashboard pimpinan. Menggantikan ringkasan
spreadsheet dengan satu sumber informasi yang cepat dibaca, konsisten, dan
dapat dipercaya untuk operasional serta pengambilan keputusan. Sukses berarti
data pegawai satu sumber kebenaran dan pimpinan mengambil keputusan dari
layar, bukan dari file tersebar.

## Positioning

Satu sumber kebenaran data kepegawaian instansi dengan sinkronisasi
terkontrak (sync API keyset + outbox) dan pembatasan scope kepemimpinan per
unit — tetangga spreadsheet ataupun SaaS generik tidak memegang kontrak data
instansi ini.

## Operating Context

- Perangkat utama: desktop kantor (monitor ~1366–1920). Tablet dan HP mungkin
  dipakai — terutama Kepala mengecek dashboard di luar meja kerja — jadi
  layout wajib tetap usable di viewport sempit, tapi desktop adalah target
  optimasi utama.
- Baseline responsif produkt: sidebar jadi drawer di bawah `md`, tabel scroll
  horizontal di dalam wadahnya, tidak ada scroll horizontal body di 390px.
- Data pegawai yang dipakai selama development adalah data pegawai asli —
  PII pegawai nyata ada di lingkungan dev; perlakuan masking dan minimisasi
  data berlaku juga di development.

## Capabilities and Constraints

- Fitur terpasang: data pegawai, ABK/formasi, kenaikan pangkat + PAK, mutasi,
  tugas belajar, dokumen kepegawaian, dashboard pimpinan, impor workbook
  (`.xls`/`.xlsx` ≤ 20 MB, preview sebelum apply), sync API konsumen dengan
  transactional outbox + tombstone.
- Otorisasi ketat per role + object-level scope KEPALA (subtree unit; scope
  kosong `[]` adalah state sah yang harus ditampilkan eksplisit, bukan query
  tak terbatas).
- PII: alamat, tanggal lahir, agama tidak diekspos; `nomorHp` terbatas;
  masking NIP/PII wajib di report dan preview.
- `@tanstack/react-query` ada di manifest tapi belum dipakai — adopsi butuh
  keputusan eksplisit.

## Brand Commitments

Karakter antarmuka: tepercaya, tertib, hangat. Identitas visual dashboard
menggunakan espresso `#451A03`, russet `#78350F`, terracotta `#9A3412`,
amber `#FBBF24`, cream `#FFFBEB`, serta navy primer. Antarmuka tidak
mengikuti pola SaaS dekoratif yang mengutamakan efek, ornamen, atau metrik
tanpa konteks.

IBM Plex Sans untuk kontrol, teks UI, dan judul halaman operasional.
Fraunces sebagai headline editorial opt-in (login hero, angka besar pada
InsightBand). IBM Plex Mono atau angka tabular untuk data numerik.

## Evidence on Hand

- Data pegawai asli terpakai di development (lihat Operating Context).
- Sistem visual berjalan terdokumentasi di `DESIGN.md` (token, tipografi,
  arketipe halaman, komponen bersama) — tiap klaim dapat diverifikasi ke
  `src/app/globals.css` dan `src/components/`.
- Kontrak sync API terdokumentasi di `docs/SYNC-API.md`.
- Belum ada feedback pengguna production yang tercatat — jangan mengarang
  testimoni, kutipan, atau angka adopsi.

## Product Principles

1. Satu sumber kebenaran yang dipercaya — data pegawai tidak bercabang;
   mutasi dan changelog atomik.
2. Cepat dipindai untuk keputusan pimpinan — angka berkonteks, tabel mulai
   terlihat tanpa scroll vertikal di 1440×900.
3. Tertib dan konsisten untuk operator harian — pola halaman dan komponen
   dapat ditebak lintas modul.
4. Keamanan data pegawai di atas kemudahan — scope, masking, dan minimisasi
   PII tidak dilemahkan demi kenyamanan.

## Accessibility & Inclusion

WCAG 2.2 Level AA baseline: kontras, target sentuh minimum 44 piksel,
penggunaan keyboard, nama aksesibel, dukungan `prefers-reduced-motion`.
Status tidak disampaikan lewat warna saja.
