# Glosarium Domain

Istilah domain yang dipakai konsisten di kode (nama use-case, tipe, variabel) — bukan dokumentasi arsitektur (lihat `AGENTS.md`).

- **Ringkasan Statistik SDM** — agregasi statistik kepegawaian (jenis kelamin, usia, golongan, jenis jabatan, dsb.) per satker dan total Kaltara. Use-case: `RingkasanStatistikSDM`.
- **Formasi Jabatan** — slot jabatan yang dianggarkan pada satu satker (`formasi_jabatan`): nama, jenis (struktural/fungsional/pelaksana), dan opsional jenjang. Angka per tahunnya ada di `kebutuhan_pegawai`; pengisinya di `penugasan_jabatan`. Use-case: `Create/Update/Delete/ListFormasiJabatan`, `SetKebutuhanTahunan`.
- **Peta Jabatan** — pemetaan slot↔pengisi per satker per tahun (`PetaJabatan`): kebutuhan, existing manual/aktual, dan gap tiap formasi, plus empat bucket pengecualian (belum terpetakan, konflik satker, tugas belajar, status tidak lengkap). Adalah permukaan tunggal pengelolaan formasi sejak daftar Formasi dilebur ke `/perencanaan/peta-jabatan`, sekaligus satu-satunya tempat penetapan Kepala Satker.
- **Slot Kepala** — formasi yang ditandai sebagai jabatan kepala satker (`UnitKerja.formasiKepalaId`). Hanya pengisi slot inilah yang boleh diangkat menjadi `kepalaId`, kolom yang menentukan scope data role KEPALA. Ditandai manual, tidak pernah disimpulkan dari nama jabatan dan tidak pernah diturunkan otomatis dari penugasan — lihat ADR `2026-08-23-penetapan-kepala-satker.md`.
- **Proyeksi PAK** — perhitungan proyeksi nilai PAK bulanan satu pegawai untuk satu tahun, dua mode: asumsi predikat konstan atau capaian AK aktual. Use-case: `HitungProyeksiPAK`.
- **Usulan KP** — usulan kenaikan pangkat satu pegawai (golongan awal → tujuan, status AK/dokumen/uji kompetensi/usulan, snapshot data saat diusulkan). Use-case: `BuatUsulan`, `UbahStatusUsulan`.
- **Profil Kenaikan Pangkat** — tampilan detail KP per-pegawai: riwayat penetapan PAK, capaian AK bulanan + riwayat perubahan (audit), proyeksi PAK tahun berjalan, daftar usulan KP, dan periode KP aktif. Use-case: `ProfilKenaikanPangkat`.
- **Periode Perencanaan** — batch semesteran global (`periode_perencanaan`) untuk mengelompokkan `RencanaPenugasan`. Finalisasi mengunci rencana sebagai baseline urutan kronologis, **bukan** realisasi. Bukan sumbu ukur: angka kebutuhan/proyeksi tetap tahunan. Use-case: `EnsurePeriodePerencanaanAktifDanBerikutnya`, `FinalisasiPeriodePerencanaan`.
- **Tahun ABK** — sumbu ukur perencanaan. Satu baris `kebutuhan_pegawai` per `(formasi_jabatan, tahun)`; `existing tahun X` = snapshot 31 Des tahun X.
- **Periode KP** — jendela setor usulan kenaikan pangkat (`periode_kenaikan_pangkat`), `tahun` + `tanggalEfektif` bebas, ±4×/tahun. Bulan diturunkan saat baca (`PeriodeKenaikanPangkat.bulan`).
- **Periode Penilaian** — jendela skoring mutasi/tugas belajar, string `"YYYY-Sn"` opaque pada `PenilaianMutasi`/`PenilaianTugasBelajar`/`RekomendasiKepala`. Kebetulan bercadence sama dengan Periode Perencanaan, **tidak** terhubung.
