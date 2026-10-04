# Modul: Mutasi dan tugas belajar

Skor membantu analisis dan urutan pertimbangan pimpinan, tidak menggantikan izin/SK. Sumber worksheet Database Pegawai BPS Se-Kaltara Revisi.xlsx (Mutasi,Tugas Belajar,Database,Keterangan Mutasi/TBIB). Tabel poin adalah parameter_poin dan berstatus **tidak diatur**; Peraturan BPS4/2022 bukan bukti tabel skor ini. [Keputusan layanan](../layanan-kepegawaian.md) menjaga batas tersebut.

## Cakupan dan model

Skor mutasi dari masa kerja dan keluarga; tugas belajar dari pengalaman/pengembangan. penilaian_mutasi/penilaian_tugas_belajar menyimpan total/hasil per pegawai/periode; profil_pengembangan dan parameter_poin menyimpan input/aturan. Rincian dihitung, bukan disimpan; masa kerja Kaltara yang diharapkan produk belum memiliki anchor baru terpisah dalam keputusan fondasi.

## Parameter skor

Nilai di bawah mencatat baseline worksheet/seed, bukan konstanta kode atau pengesahan hukum. Baca parameter_poin aktual sebelum menyimpulkan nilai aktif.

| Mutasi | Nilai → poin |
|---|---|
| Masa kerja Kaltara |0–23bulan→0;24–95→5;96–500→10|
| Pasangan |Bersama→0;Lajang→5;Terpisah→10|
| Orang tua/keluarga |Bersama→0;Lajang→5;Terpisah→10|

| Tugas belajar | Nilai → poin |
|---|---|
| Pengalaman ketua tim |Ya→5;Tidak→0|
| Pengelola anggaran |Ya→5;Tidak→0|
| Agen perubahan |CC→10;CA→5;Tidak→0|
| Seleksi internal IST |Lulus→10;Nominasi→5;Tidak→0|

Bobot/rentang dapat berubah melalui tabel, tidak hardcode. PenilaianMutasi.periode merupakan string mentah seperti2026-S1, bukan periode perencanaan.

## Alur, API dan UI

Use case HitungSkorMutasi/HitungSkorTugasBelajar menggabungkan profil,masa kerja,parameter dan menyimpan total. Modul ranking membantu prioritas; bukan persetujuan otomatis. GET/POST /api/v1/penilaian-mutasi dan /api/v1/penilaian-tugas-belajar, route bulk-rescore dan /api/v1/ranking sesuai [API](../api.md). UI /mutasi termasuk tugas belajar. Role/scope harus diperiksa saat memilih pegawai; data keluarga sensitif tidak dilog.

## Hubungan modul

Gap dari [ABK](perencanaan-abk.md) membantu menentukan kebutuhan mutasi. Penempatan nyata adalah aksi manusia tercatat, bukan hasil otomatis ranking. Permintaan layanan fase awal tidak mencakup pengajuan mutasi/tugas belajar/KP/cuti. [Profil SDM](profil-sdm.md), [database](../database.md), [fondasi](../fondasi-kepegawaian.md).
