# ADR: `existing` Manual Retired — `PenugasanJabatan` Aktual Satu-Satunya Sumber Terisi

- Tanggal: 2026-08-31
- Status: Diterima, diimplementasikan

## Konteks

`KebutuhanPegawai.existing` adalah angka "terisi" yang diketik manual dari
kolom angka di workbook ABK Kepka 182 saat impor. Sejak import juga
menciptakan `PenugasanJabatan` (penugasan aktual) dari roster nama pegawai
yang cocok — sumber terpisah, dibangun dari data yang berbeda (roster nama,
bukan tally angka) — aplikasi punya dua angka "berapa terisi" untuk formasi
yang sama. `existing` tidak pernah diperbarui kecuali re-impor workbook,
sehingga makin lama makin basi dibanding penugasan aktual yang berubah
seiring mutasi/promosi/pegawai keluar-masuk.

Tiga permukaan UI (Peta Jabatan, riwayat kebutuhan formasi, Ringkasan ABK)
menampilkan keduanya berdampingan sebagai "manual vs aktual", dengan fitur
`ValidasiExisting` khusus mendeteksi selisihnya sebagai "perlu validasi" — pola
rekonsiliasi ala spreadsheet yang bertentangan dengan tujuan Menara
menggantikan workbook (lihat `docs/decisions/2026-08-29-katalog-jabatan-kanonis.md`).

## Keputusan

`KebutuhanPegawai.existing` dihapus dari skema. `PenugasanJabatan` aktual
(dihitung live lewat `classifyWorkforceSnapshot`) menjadi satu-satunya sumber
"berapa terisi" di seluruh aplikasi — Peta Jabatan, Ringkasan ABK, riwayat
kebutuhan formasi, proyeksi multi-tahun. Fitur `ValidasiExisting` dan seluruh
UI pembanding manual-vs-aktual dihapus. Parser impor ABK berhenti membaca
kolom existing/selisih dari workbook sama sekali — bukan cuma berhenti
menyimpannya.

Ini **menggantikan** keputusan #8 di
`docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` ("Kolom `existing`
manual tetap di halaman rekap/validasi").

## Konsekuensi

**Positif:** satu sumber kebenaran; admin tidak perlu mengetik ulang angka
yang sudah bisa dihitung dari penugasan nyata; fitur "perlu validasi" yang
membingungkan (dua angka mirip nama, beda arti) hilang.

**Negatif:** histori "apa yang tercatat di workbook saat impor" tidak lagi
tersimpan di DB. Kalau perlu audit terhadap workbook sumber, buka file impor
asli — bukan masalah, karena workbook cuma pengisian awal, bukan sumber
kebenaran berkelanjutan.

**Netral:** `kebutuhan` (alokasi/kebutuhan tahunan hasil analisis beban
kerja) tidak berubah — ADR ini murni soal angka *terisi*, bukan angka
*kebutuhan*.
