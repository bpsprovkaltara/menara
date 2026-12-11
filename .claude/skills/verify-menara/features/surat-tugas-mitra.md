# Surat tugas: impor mitra

Di form surat tugas, pemohon mengunggah ekspor sistem mitra (`.xls`/`.xlsx`), melihat
mitra berstatus "Diterima" (nama, posisi, SOBAT ID), mencentang yang dipakai, lalu
menambahkannya. Berkas tidak disimpan; kolom lain tidak pernah keluar dari server
([spec](../../../../docs/modules/layanan-surat-tugas-spec.md) §7).

## Sub-features

- Pratinjau `POST /api/v1/layanan/surat-tugas/mitra/pratinjau` dan panel "Impor mitra" di bawah "Tambah mitra".
- Pilih semua, batas 100 penerima, mitra ber-SOBAT ID yang sudah ada tidak ditawarkan lagi.
- Sama di `/layanan/baru` dan `/layanan/<id>/ubah`.

## How to get to it (user POV)

Layanan → Ajukan → "Permintaan surat tugas" → bagian "Yang ditugaskan" → "Impor mitra dari ekspor sistem mitra".

## Driving it with Playwright

Preconditions: akun `kepala`; journey menetapkan Nadya sebagai petugas layanan dan mengosongkan jabatan Kabag Umum, lalu memulihkannya (sama dengan `surat-tugas`).
Jalankan `-g surat-tugas-mitra`. Berkas Excel dibuat dari `tests/helpers/mitra-workbook.ts` (sintetis).

- Berkas: `getByLabel(/^Berkas Excel/)` lalu `setInputFiles`; ada input berkas lain (lampiran) di halaman.
- Daftar: `getByRole("group", { name: "Mitra diterima" })`.

## Gotchas

- Hanya data sintetis; jangan pernah memakai ekspor asli sebagai fixture.
- Prasyarat dan batasan urutan journey sama dengan `surat-tugas`.
