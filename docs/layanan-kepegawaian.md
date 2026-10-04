# Layanan Kepegawaian — Catatan Keputusan

- **Tanggal disepakati:** 2026-09-26
- **Status:** Kontrak produk disepakati. Gerbang petugas/core services dan query sudah ada; tiket/utas/lampiran/pustaka dan layar layanan belum ada pada inventory route/schema saat standardisasi. Pencabutan kutipan skor tetap berlaku.
- **Sifat dokumen:** catatan keputusan. Rencana implementasi merujuk ke sini dan tidak mengubah isinya tanpa keputusan baru.
- **Riset:** kajian bertanggal26September2026 tersimpan byte asli pada arsip standardisasi, bukan verifikasi hukum baru.
- **Bukan nasihat hukum.** Tim Kepegawaian BPS Provinsi Kalimantan Utara adalah rujukan akhir praktik kantor.

Dokumen ini berdiri sendiri. Pembaca tidak perlu membaca percakapan yang melahirkannya.

## 1. Istilah

- **Satker** = satuan kerja = unit kerja = BPS Provinsi Kalimantan Utara dan lima BPS Kabupaten/Kota. Alamat pegawai hanya satuan kerja (`Pegawai.unitKerjaId`).
- **Bagian Umum** ada di dalam BPS Provinsi. **Subbagian Umum** ada di dalam tiap BPS Kabupaten/Kota. Keduanya tim organik, bukan baris `unit_kerja`.
- **Tim Kepegawaian** adalah fungsi yang menjawab layanan. Bukan nama peran baru.
- **SK** adalah Surat Keputusan: naskah keputusan pejabat yang berwenang.
- **SIPECUT** adalah sistem resmi BPS untuk pengajuan cuti. Menara bukan tempat mengajukan cuti.
- Kata "sub-unit" tidak dipakai.

## 2. Tiga laci

Konsultasi, permintaan, dan pustaka berdiri sendiri.

Konsultasi selesai ketika petugas menandai pertanyaan sudah dijawab. Permintaan selesai ketika dikabulkan, ditolak, atau dibatalkan. Pustaka tidak punya status urusan.

Pertanyaan yang sudah dijawab tidak menjadi izin. Bila dari percakapan muncul permintaan, petugas membuka permintaan baru. Keduanya tertaut. Konsultasi boleh ditandai selesai sementara permintaan itu masih berjalan. Tautan tetap terlihat di keduanya.

Hanya urusan yang sudah menjadi tiket yang dijawab dan ditindak. Percakapan di luar Menara tidak menghasilkan tanggapan resmi. Kewajiban bentuk tiket berlabel **tidak diatur**. Tidak ada pasal yang mewajibkannya. Dasar terdekat adalah tugas administrasi SDM Bagian Umum pada Peraturan BPS Nomor 3 Tahun 2026 Pasal 8 huruf c.

Cuti tidak diajukan di Menara. Tiket konsultasi hanya menjelaskan cara memakai SIPECUT.

## 3. Siapa yang menjawab

Tiket mengikuti alamat satuan kerja pegawai.

| Pegawai beralamat di | Yang menjawab | Antrean terbuka bila |
|---|---|---|
| BPS Kabupaten/Kota | Orang yang sedang tercatat memegang jabatan Kepala Subbagian Umum pada satuan kerja itu | Jabatan itu ada pemangkunya |
| BPS Provinsi | Setiap anggota Tim SDM yang keanggotaannya sedang berlaku | Tim SDM punya paling sedikit satu anggota. Ketua tidak wajib ada |

Anggota lain pada tim Subbagian Umum tidak melihat isi tiket. Keluar dari jabatan atau dari Tim SDM menghapus akses antrean itu. Pindah jabatan memindahkan akses.

Wewenang peran Kepala yang sudah ada, termasuk dashboard dan persetujuan yang sudah berjalan, tidak bertambah karena tiket. Scope tiket Kepala Subbagian Umum adalah seluruh pegawai satuan kerjanya. Scope dashboard Kepala tetap aturan yang sudah ada, termasuk scope kosong sampai keanggotaan tim terdata.

Tim SDM adalah tim fungsi di BPS Provinsi saja. Ketuanya ditunjuk. Dasar pembentukannya **tidak diatur**, sama seperti tim fungsi lain. Kabupaten dan kota tidak punya Tim SDM. Yang membuat tim dan mengisi anggotanya adalah ADMIN provinsi. Petugas antrean tidak mengubah daftar pegawai, formasi, skor, akun, atau pustaka.

Selama syarat pada tabel belum terpenuhi, pegawai satuan kerja itu tidak dapat mengirim tiket. Halaman menjelaskan bahwa layanan belum dibuka. Tidak ada tiket pengganti. ADMIN tidak membalas untuk mengisi kursi yang kosong.

Kepala BPS Provinsi, Kepala BPS Kabupaten/Kota, dan Kepala Bagian Umum tidak membaca isi tiket.

## 4. Siapa yang membaca

Pegawai hanya melihat tiketnya sendiri dan boleh memiliki beberapa tiket terbuka sekaligus. Nama petugas yang membalas terlihat olehnya.

ADMIN provinsi melihat antrean biasa dan tidak membalas di sana. ADMIN membalas hanya tiket yang dibuat dengan pilihan **kirim ke provinsi**. Pilihan itu ada pada setiap tiket baru, bukan hanya pada keluhan. Petugas satuan kerja tidak melihat tiket itu.

Sembunyi mengikuti orangnya, bukan hanya perannya.

- Anggota Tim SDM tidak melihat tiket pegawai provinsi yang disembunyikan dari tim itu, walaupun akunnya juga ADMIN.
- Kepala Subbagian Umum tidak melihat tiket satuan kerjanya yang dikirim ke provinsi, walaupun akunnya juga ADMIN.
- Tiket tersembunyi hanya terlihat oleh akun ADMIN provinsi yang bukan bagian dari petugas yang dikecualikan pada tiket itu.
- Paling sedikit satu ADMIN provinsi harus bukan anggota Tim SDM, supaya tiket tersembunyi dari provinsi punya pembaca.

Tambahan keputusan 26 September 2026, setelah reviu rencana gerbang petugas:

- **ADMIN provinsi** adalah akun berperan ADMIN yang pegawainya beralamat di BPS Provinsi. Akun ADMIN tanpa pegawai, atau yang pegawainya beralamat di BPS Kabupaten/Kota, tidak membaca antrean dan tidak menjawab tiket yang dikirim ke provinsi.
- Petugas tidak menjawab tiketnya sendiri. Tiket yang pemiliknya sedang menjadi petugas antrean satuan kerjanya otomatis dikirim ke provinsi.
- Petugas yang dikecualikan dicatat saat tiket dibuat, dan catatan itu tidak berkurang sesudahnya. Orang yang menjadi petugas satuan kerja itu kemudian juga tidak melihat tiket tersebut. Petugas yang pindah jabatan tetap tidak membaca tiket yang dulu disembunyikan darinya.

SUPER_ADMIN tidak membaca isi tiket untuk mengurus akun. Akses teknis tercatat di audit. Isi pertanyaan, NIP, dan isi berkas tidak ditulis ke log maupun ke teks pemberitahuan.

Pemberitahuan hanya di dalam Menara. Pegawai diberitahu bila tiketnya dibalas atau statusnya berubah. Petugas diberitahu bila ada tiket baru atau balasan pegawai pada antreannya. Tidak ada surel dan tidak ada batas hari. Antrean diurutkan dari tiket yang paling lama menunggu balasan petugas.

## 5. Konsultasi

Isinya boleh mencakup pertanyaan kepegawaian, keadaan pribadi, dan keluhan terhadap atasan. Pegawai boleh melampirkan berkas. Pembaca berkas sama dengan pembaca tiket. Pengaduan pelanggaran tetap di kanal BPS, bukan di Menara.

Ada utas. Balasan pegawai mengembalikan tiket ke antrean. Selesai hanya ketika petugas menandainya selesai.

Pengaduan pelanggaran yang tetap tertulis di konsultasi dijawab dengan arahan ke kanal pengaduan BPS, lalu ditandai selesai. Isinya tidak diubah menjadi permintaan dan tidak otomatis pindah ke jalur tersembunyi.

## 6. Permintaan

Dua jenis pada babak ini.

| Jenis | Arti dikabulkan |
|---|---|
| Salinan Surat Keputusan yang sudah terbit | Petugas melampirkan berkas salinan pada permintaan. Bukan penerbitan nomor baru. |
| Perbaikan presensi | Catatan keputusan di Menara: siapa, kapan, dan catatan petugas. Mesin presensi tidak berubah. Label **tidak diatur**. Riset §7 tidak mengusulkannya sebagai jenis; pemilik produk tetap memasukkannya. |

Pegawai dapat membuat permintaan langsung. Petugas juga dapat membuatnya dari konsultasi. Pegawai dapat membatalkan permintaan yang masih menunggu. Statusnya menjadi dibatalkan. Yang sudah dikabulkan atau ditolak tidak dapat dibatalkan oleh pegawai, dan tidak kembali ke menunggu karena ada balasan. Utas setelah keputusan tetap bisa dibaca. Urusan baru adalah permintaan baru.

Yang mengubah status adalah petugas yang berwenang pada tiket itu. Untuk tiket tersembunyi, yang mengubah status adalah ADMIN yang berhak melihatnya.

Di luar babak ini: mutasi, tugas belajar, kenaikan pangkat, dan cuti. Usul resmi ke BKN tetap di SIASN. Menara tidak menulis ke SIPECUT dan tidak menerbitkan nomor Surat Keputusan.

## 7. Pustaka

Semua pengguna yang sudah masuk boleh membaca entri yang terbit, termasuk ketika antrean tiket satuan kerjanya masih tertutup. Hanya ADMIN provinsi yang menambah, mengubah status, atau menarik entri. Status berlaku satu untuk seluruh Kalimantan Utara: berlaku, diubah, mencabut, dicabut, atau tidak dapat diverifikasi. Setiap entri menyimpan tautan ke salinan resmi. Entri terbit setelah manusia mengisi status dan tautan itu.

Isi awal adalah peraturan yang naskah atau metadatanya dibuka pada riset 26 September 2026. Lencana JDIH tidak disalin mentah. JDIH BPS masih menampilkan salinan peraturan disiplin yang secara nasional sudah dicabut.

## 8. Keputusan yang menyentuh modul yang sudah ada

Alamat pegawai tetap satuan kerja. Bagian Umum dan Subbagian Umum tetap tim organik. Dua Bidang pada Peraturan BPS Nomor 3 Tahun 2026 (Bidang Produksi Statistik, serta Bidang Pengolahan, Diseminasi, dan Evaluasi Statistik) menyusul dengan bentuk yang sama: tim organik yang ketuanya wajib Kepala Bidang, setelah kode SIMPEG-nya ada. Sebelum itu tidak ada baris kosong. Keputusan 24 September 2026 yang menolak alamat kedua tetap berlaku.

Tim fungsi yang sudah ada tetap dipakai. Kutipan Pasal 15 Peraturan BPS Nomor 5 Tahun 2023 tidak lagi menjadi dasar yang berlaku, karena peraturan itu dicabut Peraturan BPS Nomor 3 Tahun 2026. Dasar tim fungsi ditulis **tidak diatur**. Kajian 22 September 2026 butir 16 dan 18 tetap sebagai catatan sejarah. Butir itu tidak dipakai sebagai hukum yang masih hidup.

Angka skor mutasi dan tugas belajar tetap di `parameter_poin`. Kutipan Peraturan BPS Nomor 4 Tahun 2022 dicabut dari dokumen modul, komentar `src/shared/utils/skoring.ts`, penjelasan istilah di `src/presentation/components/ui/term-abbr.tsx`, dan deskripsi halaman `/mutasi`. Status skor **tidak diatur** sampai naskah penempatan dibaca dan tabelnya cocok. Modul tidak disembunyikan.

## 9. Urutan bangun

Tiga irisan. Masing-masing punya rencana implementasi sendiri. Irisan yang belakangan tidak dimulai sebelum irisan sebelumnya dipakai.

1. **Gerbang petugas.** Tim SDM sebagai tim fungsi di BPS Provinsi. Aturan murni: siapa yang menjawab, kapan antrean terbuka, siapa yang melihat tiket tersembunyi. Belum ada layar layanan.
2. **Konsultasi dan permintaan.** Utas, status, lampiran, tautan antarlaci, pemberitahuan di dalam Menara, halaman pegawai dan antrean petugas.
3. **Pustaka.** Entri berstatus dan bertautan resmi, diisi ADMIN provinsi, dibaca semua yang sudah masuk.

## 10. Yang berlabel tidak diatur

- Kewajiban setiap urusan kepegawaian lewat tiket.
- Pilihan kirim ke provinsi.
- Perbaikan presensi.
- Tim fungsi, termasuk Tim SDM.
- Angka skor mutasi dan tugas belajar.


## Batas pembuatan konsep SK

Riset29September2026 menemukan opsi Menara menyusun konsep naskah, dengan nomor, tanda tangan elektronik, dan registrasi di luar Menara. Ini masih opsi, belum keputusan fitur atau implementasi; SK KP berada di SIASN. Data identitas Menara belum mencakup seluruh gaji/masa kerja/nomor SK sebelumnya/nama pangkat yang diperlukan konsep. Pemilik produk bersama Kepegawaian/Bagian Umum harus menentukan jenis naskah dan kewenangan sebelum implementasi. Kajian peraturan, halaman sumber, alternatif, dan pertanyaan terbuka tersimpan pada arsip asli; jangan memperlakukan temuan bertanggal itu sebagai hukum terkini.

## Rujukan aktif

[Fondasi](fondasi-kepegawaian.md), [database](database.md), [API](api.md), [glosarium](glossary.md), [arsip kajian](../../../00-notes/arsip/menara/2026-10-04-standardisasi/docs/superpowers/specs/).
