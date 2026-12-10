# Layanan Kepegawaian — Catatan Keputusan
> **Catatan 2026-11-27 (#77, #80):** modul tim kerja Menara sudah dihapus (ADR 0018). Petugas layanan sekarang daftar `petugas_layanan` yang ditetapkan ADMIN per satker, bukan anggota Tim SDM atau pemangku ketua tim organik. Penyebutan Tim SDM, tim organik, dan keanggotaan tim di bawah adalah catatan keputusan lama dan tidak lagi menggambarkan sistem yang berjalan.

- **Tanggal disepakati:** 2026-09-26
- **Status:** Kontrak produk disepakati; diperbarui 2026-10-13 (§11) dan 2026-10-18 (§12). Gerbang petugas/core services dan query sudah ada; tiket/utas/lampiran/pustaka dan layar layanan belum ada pada inventory route/schema saat standardisasi. Sejak itu tiket/utas (R1) dan lampiran (R4, ADR 0015) diimplementasikan di branch `feature/layanan-r1`; pustaka belum. Pencabutan kutipan skor tetap berlaku.
- **Sifat dokumen:** catatan keputusan. Rencana implementasi merujuk ke sini dan tidak mengubah isinya tanpa keputusan baru.
- **Riset:** kajian bertanggal26September2026 tersimpan byte asli pada arsip standardisasi, bukan verifikasi hukum baru.
- **Bukan nasihat hukum.** Tim Kepegawaian BPS Provinsi Kalimantan Utara adalah rujukan akhir praktik kantor.

Dokumen ini berdiri sendiri. Pembaca tidak perlu membaca percakapan yang melahirkannya.

## 1. Istilah

- **Satker** = satuan kerja = unit kerja = BPS Provinsi Kalimantan Utara dan lima BPS Kabupaten/Kota. Alamat pegawai hanya satuan kerja (`Pegawai.unitKerjaId`).
- **Bagian Umum** ada di dalam BPS Provinsi. **Subbagian Umum** ada di dalam tiap BPS Kabupaten/Kota. Keduanya bukan baris `unit_kerja`.
- **Tim Kepegawaian** adalah fungsi yang menjawab layanan. Bukan nama peran baru.
- **SK** adalah Surat Keputusan: naskah keputusan pejabat yang berwenang.
- **SIPECUT** adalah sistem resmi BPS untuk pengajuan cuti. Menara bukan tempat mengajukan cuti.
- Kata "sub-unit" tidak dipakai.

## 2. Tiga laci

Konsultasi, permintaan, dan pustaka berdiri sendiri.

Konsultasi selesai ketika petugas menandai pertanyaan sudah dijawab. Permintaan selesai ketika dikabulkan, ditolak, atau dibatalkan; khusus Perubahan data, juga ketika diteruskan (§6, §11). Pustaka tidak punya status urusan.

Pertanyaan yang sudah dijawab tidak menjadi izin. Bila dari percakapan muncul permintaan, petugas membuka permintaan baru. Keduanya tertaut. Konsultasi boleh ditandai selesai sementara permintaan itu masih berjalan. Tautan tetap terlihat di keduanya.

Hanya urusan yang sudah menjadi tiket yang dijawab dan ditindak. Percakapan di luar Menara tidak menghasilkan tanggapan resmi. Kewajiban bentuk tiket berlabel **tidak diatur**. Tidak ada pasal yang mewajibkannya. Dasar terdekat adalah tugas administrasi SDM Bagian Umum pada Peraturan BPS Nomor 3 Tahun 2026 Pasal 8 huruf c.

Cuti tidak diajukan di Menara. Tiket konsultasi hanya menjelaskan cara memakai SIPECUT.

Menara adalah satu-satunya kanal layanan kepegawaian yang beridentitas. Kategori kepegawaian di Suaraku ditutup (§12).

## 3. Siapa yang menjawab

Tiket mengikuti alamat satuan kerja pegawai.

| Pegawai beralamat di | Yang menjawab | Antrean terbuka bila |
|---|---|---|
| Satuan kerja mana pun | Setiap petugas layanan yang penetapannya sedang berlaku pada satuan kerja itu (ditetapkan ADMIN) | Ada paling sedikit satu petugas berlaku |

Pegawai lain pada satuan kerja itu tidak melihat isi tiket. Berakhirnya penetapan menghapus akses antrean itu.

Wewenang peran Kepala yang sudah ada, termasuk dashboard dan persetujuan yang sudah berjalan, tidak bertambah karena tiket. Scope tiket Kepala Subbagian Umum adalah seluruh pegawai satuan kerjanya. Scope dashboard Kepala tetap aturan yang sudah ada, termasuk scope kosong yang sah.

Yang menetapkan petugas layanan adalah ADMIN. Petugas antrean tidak mengubah daftar pegawai, formasi, skor, akun, atau pustaka.

Selama syarat pada tabel belum terpenuhi, pegawai satuan kerja itu tidak dapat mengirim tiket. Halaman menjelaskan bahwa layanan belum dibuka. Tidak ada tiket pengganti. ADMIN tidak membalas untuk mengisi kursi yang kosong.

Kepala BPS Provinsi, Kepala BPS Kabupaten/Kota, dan Kepala Bagian Umum tidak membaca isi tiket.

## 4. Siapa yang membaca

Pegawai hanya melihat tiketnya sendiri dan boleh memiliki beberapa tiket terbuka sekaligus. Nama petugas yang membalas terlihat olehnya.

ADMIN provinsi melihat antrean biasa dan tidak membalas di sana. ADMIN membalas hanya tiket yang dibuat dengan pilihan **kirim ke provinsi**. Pilihan itu ada pada setiap tiket baru, bukan hanya pada keluhan. Petugas satuan kerja tidak melihat tiket itu.

Sembunyi mengikuti orangnya, bukan hanya perannya.

- Petugas layanan provinsi tidak melihat tiket pegawai provinsi yang disembunyikan dari petugas, walaupun akunnya juga ADMIN.
- Kepala Subbagian Umum tidak melihat tiket satuan kerjanya yang dikirim ke provinsi, walaupun akunnya juga ADMIN.
- Tiket tersembunyi hanya terlihat oleh akun ADMIN provinsi yang bukan bagian dari petugas yang dikecualikan pada tiket itu.
- Paling sedikit satu ADMIN provinsi harus bukan petugas layanan provinsi, supaya tiket tersembunyi dari provinsi punya pembaca.

Tambahan keputusan 26 September 2026, setelah reviu rencana gerbang petugas:

- **ADMIN provinsi** adalah akun berperan ADMIN yang pegawainya beralamat di BPS Provinsi. Akun ADMIN tanpa pegawai, atau yang pegawainya beralamat di BPS Kabupaten/Kota, tidak membaca antrean dan tidak menjawab tiket yang dikirim ke provinsi.
- Petugas tidak menjawab tiketnya sendiri. Tiket yang pemiliknya sedang menjadi petugas antrean satuan kerjanya otomatis dikirim ke provinsi.
- Petugas yang dikecualikan dicatat saat tiket dibuat, dan catatan itu tidak berkurang sesudahnya. Orang yang menjadi petugas satuan kerja itu kemudian juga tidak melihat tiket tersebut. Petugas yang pindah jabatan tetap tidak membaca tiket yang dulu disembunyikan darinya.

SUPER_ADMIN tidak membaca isi tiket. Tidak ada akses teknis lewat aplikasi; akses langsung ke basis data untuk insiden mengikuti prosedur operasi dan tercatat (§11). Isi pertanyaan, NIP, dan isi berkas tidak ditulis ke log maupun ke teks pemberitahuan.

Pemberitahuan hanya di dalam Menara. Pegawai diberitahu bila tiketnya dibalas atau statusnya berubah. Petugas diberitahu bila ada tiket baru atau balasan pegawai pada antreannya. Tidak ada surel dan tidak ada batas hari. Antrean diurutkan dari tiket yang paling lama menunggu balasan petugas.

## 5. Konsultasi

Isinya boleh mencakup pertanyaan kepegawaian, keadaan pribadi, dan keluhan terhadap atasan. Pegawai boleh melampirkan berkas. Pembaca berkas sama dengan pembaca tiket. Pengaduan pelanggaran tetap di kanal BPS, bukan di Menara.

Ada utas. Balasan pegawai mengembalikan tiket ke antrean. Selesai hanya ketika petugas menandainya selesai. Setelah selesai, utas hanya dapat dibaca; urusan baru berarti tiket baru.

Konsultasi juga menampung pertanyaan tentang cuti, mutasi, tugas belajar, dan kenaikan pangkat. Konsultasi tidak mengajukan urusan itu.

Pengaduan pelanggaran yang tetap tertulis di konsultasi dijawab dengan arahan ke kanal pengaduan BPS, lalu ditandai selesai. Isinya tidak diubah menjadi permintaan dan tidak otomatis pindah ke jalur tersembunyi.

## 6. Permintaan

Tiga jenis pada babak ini, ditambah Permintaan SK (2026-12-10).

| Jenis | Arti dikabulkan |
|---|---|
| Salinan Surat Keputusan yang sudah terbit | Petugas melampirkan berkas salinan pada permintaan. Bukan penerbitan nomor baru. Dibuka bersama laci Permintaan, setelah lampiran tiket tersedia. Dikabulkan mensyaratkan paling sedikit satu lampiran dari petugas. |
| Permintaan SK (penerbitan SK baru) | Pegawai meminta SDM menerbitkan SK baru; petugas melampirkan SK yang diterbitkan. Berbeda dari salinan: SK-nya belum ada. Aturan sama dengan salinan: dikabulkan mensyaratkan paling sedikit satu lampiran dari petugas; tanpa kolom tambahan (judul dan uraian). Tidak dibuka dari konsultasi. |
| Nomor Surat Keputusan | Petugas mencatat nomor SK yang diberikan tim Kepegawaian ke buku nomor SK satuan kerja pemilik buku. Menara mencatat; Menara tidak menghasilkan atau mengalokasikan nomor. |
| Perubahan data | Petugas mencatat bahwa perubahan sudah dilakukan dan di sistem mana, atau meneruskannya (§11). Perbaikan presensi menjadi kategori jenis ini. Mesin presensi dan data pegawai tidak berubah lewat tiket. Label **tidak diatur**. |

Pegawai dapat membuat permintaan langsung. Petugas juga dapat membuatnya dari konsultasi. Pegawai dapat membatalkan permintaan yang masih menunggu. Statusnya menjadi dibatalkan. Yang sudah dikabulkan atau ditolak tidak dapat dibatalkan oleh pegawai, dan tidak kembali ke menunggu karena ada balasan. Utas setelah keputusan tetap bisa dibaca. Urusan baru adalah permintaan baru.

Yang mengubah status adalah petugas yang berwenang pada tiket itu. Untuk tiket tersembunyi, yang mengubah status adalah ADMIN yang berhak melihatnya.

Di luar babak ini sebagai permintaan: mutasi, tugas belajar, kenaikan pangkat, dan cuti; keempatnya hanya lewat Konsultasi. Usul resmi ke BKN tetap di SIASN. Menara tidak menulis ke SIPECUT. Menara tidak menerbitkan, menghasilkan, atau menandatangani nomor maupun naskah Surat Keputusan; Menara mencatat nomor SK yang diberikan tim Kepegawaian.

## 7. Pustaka

Semua pengguna yang sudah masuk boleh membaca entri yang terbit, termasuk ketika antrean tiket satuan kerjanya masih tertutup. Hanya ADMIN provinsi yang menambah, mengubah status, atau menarik entri. Status berlaku satu untuk seluruh Kalimantan Utara: berlaku, diubah, mencabut, dicabut, atau tidak dapat diverifikasi. Setiap entri menyimpan tautan ke salinan resmi. Entri terbit setelah manusia mengisi status dan tautan itu.

Isi awal adalah peraturan yang naskah atau metadatanya dibuka pada riset 26 September 2026. Lencana JDIH tidak disalin mentah. JDIH BPS masih menampilkan salinan peraturan disiplin yang secara nasional sudah dicabut.

## 8. Keputusan yang menyentuh modul yang sudah ada

Alamat pegawai tetap satuan kerja. Dua Bidang pada Peraturan BPS Nomor 3 Tahun 2026 (Bidang Produksi Statistik, serta Bidang Pengolahan, Diseminasi, dan Evaluasi Statistik) menyusul dengan bentuk yang sama: tim organik yang ketuanya wajib Kepala Bidang, setelah kode SIMPEG-nya ada. Sebelum itu tidak ada baris kosong. Keputusan 24 September 2026 yang menolak alamat kedua tetap berlaku.

Tim fungsi yang sudah ada tetap dipakai. Kutipan Pasal 15 Peraturan BPS Nomor 5 Tahun 2023 tidak lagi menjadi dasar yang berlaku, karena peraturan itu dicabut Peraturan BPS Nomor 3 Tahun 2026. Dasar tim fungsi ditulis **tidak diatur**. Kajian 22 September 2026 butir 16 dan 18 tetap sebagai catatan sejarah. Butir itu tidak dipakai sebagai hukum yang masih hidup.

Angka skor mutasi dan tugas belajar tetap di `parameter_poin`. Kutipan Peraturan BPS Nomor 4 Tahun 2022 dicabut dari dokumen modul, komentar `src/shared/utils/skoring.ts`, penjelasan istilah di `src/presentation/components/app/term-abbr.tsx`, dan deskripsi halaman `/mutasi`. Status skor **tidak diatur** sampai naskah penempatan dibaca dan tabelnya cocok. Modul tidak disembunyikan.

## 9. Urutan bangun

Tiga irisan. Masing-masing punya rencana implementasi sendiri. Irisan yang belakangan tidak dimulai sebelum irisan sebelumnya dipakai.

1. **Gerbang petugas.** Daftar petugas layanan per satker. Aturan murni: siapa yang menjawab, kapan antrean terbuka, siapa yang melihat tiket tersembunyi. Belum ada layar layanan.
2. **Konsultasi dan permintaan.** Utas, status, lampiran, tautan antarlaci, pemberitahuan di dalam Menara, halaman pegawai dan antrean petugas.
3. **Pustaka.** Entri berstatus dan bertautan resmi, diisi ADMIN provinsi, dibaca semua yang sudah masuk.

## 10. Yang berlabel tidak diatur

- Kewajiban setiap urusan kepegawaian lewat tiket.
- Pilihan kirim ke provinsi.
- Perbaikan presensi.
- Angka skor mutasi dan tugas belajar.
- Perubahan data, termasuk kategori presensi, dan arti diteruskan beserta catatannya.
- Buku nomor SK di Menara dan pembagiannya per satuan kerja penerbit.
- Contoh pola nomor `<bulan><tanggal><urut>/<kode satuan kerja>/KPG TAHUN <tahun>`, hanya contoh bantuan.
- Batas atas tanggal nomor: tiga puluh hari ke depan.
- Jenis Surat Keputusan pada pencatatan nomor.
- Larangan balasan setelah konsultasi selesai.
- Batas lampiran: tipe berkas, ukuran, jumlah, dan larangan menghapus.
- Menara sebagai satu-satunya kanal layanan kepegawaian dan penutupan kategori kepegawaian di Suaraku.

## 11. Tambahan keputusan 13 Oktober 2026

Menyatukan keputusan 6 dan 8 Oktober 2026 dan jawaban pemilik produk 13 Oktober. Mengubah §2, §4, §5, §6, dan §10.

**Cuti.** Tidak diajukan di Menara dan tidak menjadi jenis permintaan. Cuti dikelola SIPECUT. Pertanyaan cara memakai SIPECUT lewat Konsultasi.

**Perubahan data.** Perbaikan presensi dilebur menjadi kategori jenis ini. Pengajuan resmi presensi tetap di aplikasi presensi BPS; tiket memberi tahu tim Kepegawaian agar dapat meneruskan.

**Diteruskan.** Status akhir, hanya untuk Perubahan data. Petugas yang berwenang wajib mengisi catatan teks bebas tentang ke siapa dan bagaimana tiket diteruskan. Menara tidak mengirim apa pun, tidak memberi tahu Kepala, dan Kepala tidak membaca isi tiket. Pegawai tidak dapat membatalkan, dan tiket tidak kembali ke menunggu.

**Buku nomor SK.**
- Setiap satuan kerja penerbit dapat memiliki satu atau lebih buku nomor SK. Buku nomor surat dinas tidak dikelola Menara dan tetap pada Kearsipan.
- Petugas mengisi nomor lengkap secara manual. Petugas satuan kerja pemilik buku (§3) mencatat dan membatalkan nomor.
- Pegawai memohon nomor ke buku satuan kerjanya sendiri. Pilihan kirim ke provinsi tidak berlaku untuk permohonan nomor. Kebutuhan nomor dari satuan kerja lain ditanyakan lewat Konsultasi.
- Selama satuan kerja pemohon belum memiliki buku, jenis Nomor Surat Keputusan tidak ditawarkan kepadanya dan halaman menjelaskan alasannya.
- ADMIN provinsi dapat membuat buku untuk satuan kerja mana pun. Buku satuan kerja kabupaten dan kota dibuka lewat keputusan terpisah; sampai itu, hanya buku BPS Provinsi.
- Nomor yang sama tidak tercatat dua kali selama berlaku. Nomor tidak dihapus: nomor batal atau salah ketik ditandai batal beserta alasan, lalu nomor pengganti dicatat sebagai entri baru atas pemohon yang sama.
- Tanggal nomor boleh mundur. Register dibaca petugas pemilik buku dan ADMIN provinsi; pemohon melihat nomornya sendiri.
- Tidak mengubah keputusan 29 September 2026 bahwa naskah yang disusun Menara tidak bernomor.

**Lampiran.** Lampiran tiket dimajukan dan dirilis sebelum gerbang layanan dibuka di produksi; Salinan SK dibuka sesudahnya, bersama laci Permintaan. Pembaca berkas sama dengan pembaca tiket. Tipe: PDF, JPEG, PNG, dan DOCX tanpa makro (amandemen [ADR 0015](adr/0015-lampiran-tiket-bytea.md), 2026-12-10); DOCX selalu diunduh, PDF dan gambar boleh dilihat di tab baru; 5 MB per berkas; paling banyak 3 berkas per pesan; berkas tidak dapat dihapus setelah terkirim. Nama dan isi berkas tidak ditulis ke log maupun pemberitahuan.

**SUPER_ADMIN.** Tidak membaca isi tiket. Nama pembuat dan petugas boleh tampil di log audit, tanpa isi.

## 12. Tambahan keputusan 18 Oktober 2026

Hubungan dengan Suaraku, aplikasi tiket layanan BPS Provinsi yang sudah dipakai di produksi. Mengubah §2 dan §10.

**Satu kanal.** Urusan kepegawaian yang beridentitas (konsultasi, permintaan, pustaka) hanya lewat Menara. Tidak ada integrasi tiket antara Menara dan Suaraku.

**Penutupan di Suaraku.** Kategori tiket Cuti & Kepegawaian di Suaraku dinonaktifkan pada hari layanan Menara dibuka di produksi, setelah rilisnya terverifikasi. Wizard Suaraku menampilkan petunjuk ke Menara. Tiket kepegawaian yang sudah ada di Suaraku diselesaikan di Suaraku dan tidak dipindahkan.

**Rilis.** Karena kanal lama ditutup pada hari yang sama, laci Konsultasi dan lampiran tiket dibuka bersama (§11).

**Yang tetap di Suaraku.** Kritik dan saran anonim, termasuk kategori SDM, serta Forum Aspirasi. Menara tidak menerima masukan anonim.

**Basis pengetahuan.** Artikel kepegawaian di Suaraku ikut tersembunyi bersama kategorinya. Isinya dipindahkan manual ke Pustaka saat laci itu dibangun.

## 13. Decisions of 4 December 2026: Surat Tugas

Product owner decisions from the 4 December 2026 design interview. They change §6, §11 (the buku nomor SK item about naskah without a number) and the section "Batas pembuatan konsep SK", but only for surat tugas. Spec: [layanan-surat-tugas-spec](modules/layanan-surat-tugas-spec.md).

**New jenis: Surat Tugas.** It covers any surat tugas signed by a satker head, for pegawai and for mitra. A surat tugas that needs an SPD or a travel budget stays in Selindo. This replaces the 30 September 2026 limit to kepegawaian matters. Granted means the petugas uploaded the signed letter.

**Menara drafts the letter.** Menara builds the surat tugas as a DOCX from a fixed template. The petugas types the nomor from the buku surat dinas kept by Kearsipan. The number is stored on the ticket only; Menara does not allocate or count numbers. Signing (TTE in SRIKANDI, or a wet signature) and the PDF conversion happen outside Menara. For Surat Keputusan, §6 still holds: Menara does not produce SK naskah.

**New status: Diproses.** It applies to every Permintaan. The petugas sets it when work starts. The pegawai can cancel and edit only before that, which keeps the §6 rule "cancel only while waiting". A ticket in Diproses is still open: replies are allowed.

**Who sees what.** The requester sees the stage and the final signed letter, not drafts. Only the petugas downloads the DOCX. The people named in the letter get no access and no notification.

**Mitra data.** An uploaded mitra export is read and discarded. Only name, position, and SOBAT ID are kept, for rows with selection status "Diterima".


## Batas pembuatan konsep SK

Riset29September2026 menemukan opsi Menara menyusun konsep naskah, dengan nomor, tanda tangan elektronik, dan registrasi di luar Menara. Ini masih opsi, belum keputusan fitur atau implementasi; SK KP berada di SIASN. Data identitas Menara belum mencakup seluruh gaji/masa kerja/nomor SK sebelumnya/nama pangkat yang diperlukan konsep. Pemilik produk bersama Kepegawaian/Bagian Umum harus menentukan jenis naskah dan kewenangan sebelum implementasi. Kajian peraturan, halaman sumber, alternatif, dan pertanyaan terbuka tidak ikut repositori — artefak sesi tidak di-commit. Jangan memperlakukan temuan bertanggal itu sebagai hukum terkini.

For surat tugas, §13 replaces this section. For Surat Keputusan it still applies.

## Rujukan aktif

[Fondasi](fondasi-kepegawaian.md), [database](database.md), [API](api.md), [glosarium](glossary.md), [spec surat tugas](modules/layanan-surat-tugas-spec.md).
