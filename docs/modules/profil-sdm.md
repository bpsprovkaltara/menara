# Modul: Profil SDM dan dashboard

Profil pegawai menjadi dasar ABK, PAK dan analisis mutasi/TB. Sumber awal Profile SDM Kaltara.xlsx (all kaltara, sheet satker, Rangkuman1/2) dan Daftar Pegawai*.xls; roster SIMPEG adalah sumber resmi, workbook analisis tidak otomatis otoritatif.

## Cakupan

Daftar pegawai dengan pencarian/filter satker,status,jenis/jenjang jabatan,status kepegawaian,jenis kelamin. Detail menampilkan identitas,jabatan,golongan,pendidikan,masa kerja,riwayat dan dokumen. Dashboard agregasi menggantikan ringkasan workbook. Model pegawai/unit_kerja/riwayat_jabatan/golongan/jabatan/jenjang_jabatan; profil_pengembangan menyediakan input analisis.

## Aturan bisnis

CreatePegawai/UpdatePegawai memakai Zod schema bersama boundary. Validasi aktif nip panjang1–30; target NIP18digit di dokumen lama belum ditegakkan universal. Masa kerja dari tmtCpns dan usia dari tanggalLahir dihitung, tidak disimpan. Agregasi dashboard dari query statistik SDM; kategori satker,jenis kelamin,umur,pendidikan,masa kerja,status kepegawaian. Kolom supervisor tidak ada di roster awal; atasan diatur dari aplikasi. Jabatan resmi dan formasi tidak selalu sama.

## API dan layar

GET/POST /api/v1/pegawai, GET/PATCH/DELETE /api/v1/pegawai/:id, GET /api/v1/dashboard/statistik-sdm. Izin method mengikuti [API](../api.md), CRUD HR tidak otomatis tersedia KEPALA/PEGAWAI. Layar /pegawai,/pegawai/:id,/dashboard; route group (dashboard) bukan segmen URL. Akun employee-facing di /saya dan informasi sensitif disaring sebelum client.

## Status data, sinkronisasi, dan akun

- Menu admin **Status Data Kepegawaian** (`/pegawai/status-data`) menunjukkan kesiapan Master, ABK, PAK, Mutasi/TB, dan Akun. URL lama `/pegawai/kesehatan-data` dialihkan permanen agar bookmark lama tetap bekerja.
- Import Excel memakai dua tahap: preview lalu apply. Mode baku **Gabung aman** tidak menonaktifkan pegawai yang tidak ada dalam file; **Snapshot penuh** harus dipilih dan dikonfirmasi secara eksplisit.
- Template dapat diunduh dari dialog import. Sheet `Petunjuk` menjelaskan kolom wajib dan format tanggal; data contoh bersifat fiktif.
- Blank pada kolom opsional tidak menghapus data lama. Email, nomor HP, atasan, alamat, foto, dan tautan akun tetap dikelola dari aplikasi.
- Akun login dibuat per pegawai dari bagian **Akses Akun** pada halaman detail. Default role adalah `PEGAWAI`; admin dapat mengatur role serta mengaktifkan atau menonaktifkan akun. Semua perubahan akun dicatat dalam audit log.

Kontrak preview/digest/serializable dan SAFE_MERGE/FULL_SNAPSHOT di [API](../api.md). Mutasi pegawai dan outbox satu transaksi. Keputusan fondasi membatasi kepemilikan data roster di masa berikutnya; jangan menganggap seluruh arah itu sudah diterapkan: [fondasi](../fondasi-kepegawaian.md).

## Rujukan

[Database](../database.md), [glosarium](../glossary.md), [PAK](proyeksi-pak.md), [ABK](perencanaan-abk.md).
