# Glosarium Domain

Istilah domain yang dipakai konsisten di kode (nama use-case, tipe, variabel) — bukan dokumentasi arsitektur (lihat `AGENTS.md`).

- **Ringkasan Statistik SDM** — agregasi statistik kepegawaian (jenis kelamin, usia, golongan, jenis jabatan, dsb.) per satker dan total Kaltara. Use-case: `RingkasanStatistikSDM`.
- **Proyeksi PAK** — perhitungan proyeksi nilai PAK bulanan satu pegawai untuk satu tahun, dua mode: asumsi predikat konstan atau capaian AK aktual. Use-case: `HitungProyeksiPAK`.
- **Usulan KP** — usulan kenaikan pangkat satu pegawai (golongan awal → tujuan, status AK/dokumen/uji kompetensi/usulan, snapshot data saat diusulkan). Use-case: `BuatUsulan`, `UbahStatusUsulan`.
- **Profil Kenaikan Pangkat** — tampilan detail KP per-pegawai: riwayat penetapan PAK, capaian AK bulanan + riwayat perubahan (audit), proyeksi PAK tahun berjalan, daftar usulan KP, dan periode KP aktif. Use-case: `ProfilKenaikanPangkat`.
