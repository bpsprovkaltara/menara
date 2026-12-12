# API Menara

## Summary

Development http://localhost:3002; start/image port3001; production tercatat https://menara.kaltarastats.id. Resource domain di /api/v1, sync konsumen di /api/sync/v1. Tidak ada jaminan semua endpoint memiliki auth/shape identik; source route dan contract test adalah sumber kebenaran.

Response adapter sukses200 `{"success":true,"data":[],"total":42}`, created201 `{"success":true,"data":{...}}`, delete204 tanpa body. Error terketik memakai error/code dan details validasi bila ada. Error400 validasi,401 sesi/key tak sah,403 izin/scope,404 tidak ditemukan,409 konflik,500 tak dikenal; jangan mengembalikan stack/SQL/PII.

Contoh list tanpa data:
```json
{"success":true,"data":[],"total":0}
```
Data domain contoh memakai identifier/nama sintetis; serialisasi entity toJSON dan metadata lewat argumen kedua ok.

## Authentication

/api/v1 memakai cookie session NextAuth, refresh akun aktif/activeRole DB. requireWrite = SUPER_ADMIN/ADMIN; requireRole daftar eksplisit. KEPALA mendapat permukaan pimpinan yang berizin, PEGAWAI area /saya; keduanya bukan izin CRUD HR implisit. GET /api/v1/pegawai hanya SUPER_ADMIN/ADMIN.

Sync memakai Authorization: Bearer key client aktif dengan scope pegawai:read. Internal lookup memilih Bearer bila header Authorization ada; tanpa itu mendukung X-Internal-Api-Key legacy. Key mentah tidak dilog/disimpan; ApiClient menggunakan hash. Proxy coarse gate tidak mengganti route/object authorization. Actor dan scope sumber daya harus diperiksa bersama.

## Health and observability

GET /api/health publik, dynamic, query SELECT1. DB sehat200 `{"status":"ok","version":"0.1.0"}` (versi dibaca dari `package.json`); DB gagal503 `{"status":"degraded"}`. Endpoint infra ini di luar envelope domain. Docker/Compose health menggunakan r.ok; tidak ada /livez,/readyz,/metrics yang terdefinisi di repo. Audit/notifikasi domain tercantum di inventory; dashboard/alert operator di [operations](operations.md).

## Pegawai dan sinkronisasi roster

GET /api/v1/pegawai memakai search, unitKerjaId, atasanId, status, jenisJabatan, jenjangJabatanId, statusKepegawaian, jenisKelamin, role, page>=1, limit1–100 (default20). POST wajib unitKerjaId, nip (1–30 karakter sesuai schema aktif), namaLengkap, email, jabatan, jenisJabatan, golongan, tanggalMasuk; kinaraUserId opsional/nullable. Jangan mengklaim NIP18digit sebagai validasi aktif.

POST `/api/v1/pegawai/sync/preview` dan `/api/v1/pegawai/sync/apply` memakai multipart field `file` berformat .xls/.xlsx maksimal 20 MB; mode SAFE_MERGE (default, ADMIN/SUPER_ADMIN) atau FULL_SNAPSHOT (SUPER_ADMIN saja). Preview memberi planDigest, counts, warnings, canApply. Apply membangun ulang plan dalam transaksi serializable dan menolak digest stale dengan 409; FULL_SNAPSHOT yang menonaktifkan pegawai memerlukan confirmFullSnapshot=true.

SAFE_MERGE tidak menonaktifkan pegawai yang tak ada di workbook. Sel opsional kosong tidak menghapus nilai lokal; email, nomorHp, atasan, foto, alamat, account linkage dilindungi. PENSIUN/PINDAH/CUTI dipertahankan; NON_AKTIF yang belum soft-deleted dapat direaktivasi. FULL_SNAPSHOT melakukan soft delete AKTIF/CUTI yang hilang, mengubah status NON_AKTIF, menonaktifkan akun aktif, dan menghasilkan tombstone DELETE dalam satu transaksi bersama audit. NIP soft-deleted ditolak, bukan dipulihkan. Endpoint apply langsung tanpa preview telah dihapus. Template GET /pegawai/template-sinkronisasi.xlsx terautentikasi, sheet Pegawai/Petunjuk dengan contoh fiktif.

API roster dan CRUD ini masih aktif; keputusan menjadikan impor bulanan satu-satunya jalur ada di [fondasi](fondasi-kepegawaian.md) dan tidak boleh diklaim sudah selesai.

## Sinkronisasi tim Kinara dan petugas layanan

Menara tidak menulis tim; salinan baca keanggotaan tim hanya ditulis layanan sinkronisasi dari Sync API Kinara (Bearer `KINARA_SYNC_API_KEY`, cakupan `tim:read`; env kosong = fitur mati tanpa panggilan keluar).

- `GET /api/v1/sinkronisasi-tim` (`requireWrite`): status (dikonfigurasi, cursor, waktu/pesan sukses dan gagal, ringkasan, jumlah baris, belum cocok).
- `POST /api/v1/sinkronisasi-tim` (`requireWrite`): sinkronkan sekarang. Tanpa cursor = snapshot awal, selain itu changes dari cursor tersimpan. `?mode=snapshot` = muat ulang penuh (pemulihan). Kegagalan hulu dikembalikan sebagai hasil `status: "GAGAL"` (bukan galat permintaan); belum dikonfigurasi 409. Bukan jalan tulis ke salinan baca dari klien: aksi memicu layanan, tidak membawa data tim.
- `POST /api/cron/sinkronisasi-tim`: pemicu terjadwal, di luar `proxy.ts` dan sesi login; satu-satunya kredensial `Authorization: Bearer $CRON_SECRET` (tanpa/salah/kosong: 401). Memakai pintu masuk yang sama dengan tombol. 200 `DILEWATI` (`BELUM_DIKONFIGURASI` atau `SEDANG_BERJALAN`) atau hasil sinkronisasi. Jadwal ada di [operations](operations.md#sinkronisasi-tim-kinara).
- `GET, POST /api/v1/petugas-layanan` dan `PATCH /api/v1/petugas-layanan/:id` (`requireWrite`): daftar, tetapkan, dan akhiri petugas layanan satker.
- `PUT /api/v1/unit-kerja/:id/jabatan-kabag-umum` (`requireWrite`): jabatan Kepala Bagian Umum satker provinsi.

Payload, kunci API, dan cursor mentah tidak dicatat di log atau pesan galat. Riwayat tim tidak punya endpoint sendiri; dibaca server-side oleh halaman profil pegawai dan `/saya`.

## Impor ABK dan PAK

POST /api/v1/import/{abk,pak}/preview dan /apply, hanya SUPER_ADMIN/ADMIN, runtime Node. Multipart file .xls/.xlsx maksimal20MB. Preview sebelum apply; apply membangun ulang plan, blocker menggagalkan mutasi. ABK mencocokkan nama normalized secara unik pada satker atau override yang direview; fuzzy tidak menulis. Nama katalog asing, unmatched/konflik satker menjadi blocker. Formasi/kebutuhan/detail/pengisian diterapkan atomik.

PAK memvalidasi anchor, referensi jabatan/golongan/AK, rejected rows, konflik/canonical drift. SHA-256 identitas batch; batch APPLIED sama mengembalikan alreadyApplied. Update referensi, PenetapanPak, audit dan batch satu transaksi. Semua preview/report masking NIP/PII.

## Sync dan lookup internal

GET /api/sync/v1/pegawai/snapshot keyset, snapshotCursor halaman pertama tetap sama sampai semua halaman selesai. GET changes?since=cursor memakai cursor desimal monotonik, cursor di depan high-water mark400. Snapshot state bukan diff: upsert idempoten → commit lokal → simpan nextCursor. Tombstone DELETE/deleted:true dinonaktifkan, tidak hard delete.

GET /api/internal/pegawai?nip=… atau ?ids=id1,id2,… lookup minimized; tanpa parameter400. Payload sama dengan sync, mengecualikan alamat, tanggal lahir, agama, role, kinaraUserId; nomorHp terbatas. Kontrak lengkap field/cursor di [sync-api](sync-api.md).

## Layanan kepegawaian

Route `/api/v1/layanan/*` hanya memeriksa sesi (`requireSession`) dan meneruskan `session.user.id`; peran, gerbang, dan akses objek dibaca ulang dari DB oleh use case. Tiket yang tidak ada dan yang tidak boleh dilihat sama-sama 404. Tidak ada GET daftar atau detail tiket: halaman memanggil resolver composition. Schema di `src/shared/validations/layanan.validation.ts`, semuanya `.strict()`.

| Endpoint | Body | Sukses |
|---|---|---|
| `POST /api/v1/layanan/tiket` | `multipart/form-data`. `buatTiketSchema`: `laci: "KONSULTASI"`, atau `laci: "PERMINTAAN"` dengan `jenisPermintaan` `PERUBAHAN_DATA` (+ `kategoriPerubahanData` `PRESENSI`/`DATA_KEPEGAWAIAN`) atau `SALINAN_SK` / `PERMINTAAN_SK` (permintaan penerbitan SK baru; tanpa kategori) atau `SURAT_TUGAS` (lihat bawah); `judul` 5–150 (tidak dipakai untuk `SURAT_TUGAS`), `uraian` 0–5000, `kirimKeProvinsi` `"true"`/`"false"`; `lampiran` berulang (≤ 3) | 201 `{ id }` |
| `POST /api/v1/layanan/surat-tugas/mitra/pratinjau` | `multipart/form-data`, satu bidang `file` (`.xls`/`.xlsx`, ≤ 20 MB, batas yang sama dengan impor ABK dan PAK). Membaca ekspor sistem mitra dan **tidak menyimpan apa pun**; nama berkas dan isi sel tidak dicatat. Mengambil baris `Status Seleksi` = "Diterima" bernama, tanpa SOBAT ID ganda (yang pertama dipakai), paling banyak 500, yang lolos aturan mitra `suratTugasSchema` (posisi wajib, SOBAT ID hanya angka) | 200 `{ success, data: { rows: [{ nama, posisi, sobatId }], dilewati } }` (`sobatId` bisa `null`; `dilewati` = baris isian yang tidak ikut, baris kosong total tidak dihitung); 400 `HEADER_MITRA_TIDAK_DIKENALI` (kolom `Nama Lengkap`, `Posisi`, `SOBAT ID`, `Status Seleksi` tidak lengkap, dicari tanpa membedakan huruf dan spasi tepi), `BERKAS_TIDAK_DAPAT_DIBACA` (arsip Excel rusak), atau galat berkas biasa (ekstensi, kosong, > 20 MB); 401 tanpa sesi; 403 akun tanpa pegawai, seperti membuat permintaan |
| `PATCH /api/v1/layanan/tiket/:id/surat-tugas` | JSON. `suratTugasSchema` (lihat bawah). Hanya pemilik tiket `SURAT_TUGAS` selagi `TERBUKA` | 200 `{ id }`; 403 bukan pemilik; 404 tidak terlihat atau bukan surat tugas; 409 `SURAT_TUGAS_TERKUNCI` |
| `PATCH /api/v1/layanan/tiket/:id/surat-tugas/petugas` | JSON. `suratTugasPetugasSchema` = `suratTugasSchema` ditambah `menimbang` 1–2000, `mengingat` (≤ 20 butir, tiap butir 1–500), `nomor` ≤ 100, `tanggalSurat` (`YYYY-MM-DD` atau kosong), `penandatanganPegawaiId` (kosong = kepala satker tiket), `penandatanganSebutan` (`Plh.`/`Plt.`, hanya bersama penandatangan). Hanya petugas penjawab, selagi `DIPROSES` dan belum dikunci | 200 `{ id }`; 400 `PENANDATANGAN_TIDAK_AKTIF`, `PENANDATANGAN_SEBUTAN_WAJIB`, `PEGAWAI_TIDAK_AKTIF`; 403 bukan penjawab; 404 tidak terlihat; 409 `BUKAN_DIPROSES`, `SURAT_TUGAS_TERKUNCI` |
| `POST /api/v1/layanan/tiket/:id/surat-tugas/kunci` | Tanpa badan. Siapkan untuk tanda tangan: butuh nomor, tanggal surat, penandatangan, dan `unit_kerja.kota_penetapan` satker. Dalam satu transaksi membaca ulang data pegawai, membekukan nama penandatangan, mengisi `siap_ttd_pada`, dan menambah entri PESAN berisi nomor. Audit tanpa isi | 200 `{ id }`; 400 `NOMOR_WAJIB`, `TANGGAL_SURAT_WAJIB`, `KOTA_PENETAPAN_KOSONG`, `PENANDATANGAN_KOSONG`, `PENANDATANGAN_TIDAK_AKTIF`, `PENANDATANGAN_SEBUTAN_WAJIB`, `PEGAWAI_TIDAK_AKTIF`; 403; 404; 409 `BUKAN_DIPROSES`, `SURAT_TUGAS_TERKUNCI` |
| `DELETE /api/v1/layanan/tiket/:id/surat-tugas/kunci` | Tanpa badan. Buka kunci: mengosongkan `siap_ttd_pada` dan nama beku, menambah entri PESAN tetap. Audit tanpa isi | 200 `{ id }`; 403; 404; 409 `BUKAN_DIPROSES`, `SURAT_TUGAS_TIDAK_TERKUNCI` |
| `GET /api/v1/layanan/tiket/:id/surat-tugas/docx` | DOCX dibuat saat diminta dari templat, tidak disimpan, tanpa konversi PDF. Hanya petugas penjawab selagi `DIPROSES` (terkunci atau belum; sebelum dikunci nomor dan tanggal dicetak titik-titik). Nama berkas `surat-tugas-{8 karakter pertama id}.docx`, `Cache-Control: private, no-store` | 200 berkas; 404 seragam "Tiket tidak ditemukan" untuk pemilik, pembaca lain, dan tiket yang tidak terlihat; 409 `BUKAN_DIPROSES` |
| `POST /api/v1/layanan/tiket/:id/surat-tugas/final` | `multipart/form-data` dengan tepat satu berkas PDF (≤ 5 MB, tipe dari magic bytes) pada bidang `lampiran`; bidang lain ditolak. Unggah naskah final: hanya petugas penjawab, selagi `DIPROSES` **dan** terkunci. Satu transaksi: entri PESAN berlampiran, status `DIKABULKAN`, entri PERUBAHAN_STATUS. Satu-satunya jalan ke `DIKABULKAN` untuk `SURAT_TUGAS`; `POST …/status` menolaknya (400 `TIDAK_TERDAFTAR`). Pemohon mengunduh lewat route lampiran. Audit tanpa nama atau isi berkas | 201 `{ id }`; 400 (bukan satu PDF, berkas tidak sah); 403; 404; 409 `BUKAN_DIPROSES`, `BELUM_DIKUNCI`, `STATUS_SUDAH_BERUBAH` |
| `POST /api/v1/layanan/tiket/:id/balasan` | `multipart/form-data`. `balasTiketSchema`: `isi` 0–5000; `lampiran` berulang (≤ 3) | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/status` | `ubahStatusTiketSchema`: `ke` `DIPROSES`/`SELESAI`/`DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`, `catatan` 1–2000 (wajib menurut tabel transisi spec §9.1; `DIPROSES` tanpa catatan, lihat spec surat tugas §4) | 200 `{ status }` |
| `POST /api/v1/layanan/tiket/:id/permintaan` | JSON. `bukaPermintaanSchema`: `jenisPermintaan: "PERUBAHAN_DATA"`, `kategoriPerubahanData`, `judul` 5–150, `uraian` 1–5000. Hanya penjawab konsultasi TERBUKA | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/dibaca` | – | 204 |
| `GET /api/v1/layanan/tiket/:id/lampiran/:lampiranId` | Query opsional `disposisi=inline` | 200 biner, `Content-Disposition: attachment` (inline hanya bila diminta dan tipenya PDF/JPEG/PNG; DOCX selalu attachment), `nosniff`, `Cache-Control: private, no-store`; gambar inline memakai CSP `sandbox` |
| `GET /api/v1/layanan/pemberitahuan` | – | 200 `{ items, total }`, label hanya angka |

Lampiran (R4, [spec](modules/layanan-lampiran-spec.md), [ADR 0015](adr/0015-lampiran-tiket-bytea.md)): PDF/JPEG/PNG/DOCX dari magic bytes (DOCX juga diperiksa strukturnya, tanpa makro: ADR 0015 amandemen 2026-12-10), 1 B–5 MB per berkas, badan permintaan maks. 16 MB. Pesan sah bila berisi teks atau paling sedikit satu lampiran. Pembaca lampiran sama dengan pembaca tiket; `lampiranId` milik tiket lain juga 404.

Surat tugas ([spec](modules/layanan-surat-tugas-spec.md) §5–§6): `POST /api/v1/layanan/tiket` juga menerima `jenisPermintaan: "SURAT_TUGAS"` tanpa `judul` (dibuat dari kegiatan), `uraian` opsional, dan bidang `suratTugas` berisi JSON `suratTugasSchema`: `kegiatan`/`lokasi` 1–300, `tanggalMulai`/`tanggalSelesai` `YYYY-MM-DD` (selesai ≥ mulai), `untuk` 1–2000, rujukan (`rujukanPengirim`, `rujukanNomor`, `rujukanTanggal`) ketiganya atau tidak sama sekali, `penerima` 1–100 berurutan: `{ jenis: "PEGAWAI", pegawaiId }` atau `{ jenis: "MITRA", nama, posisi, sobatId? }`, tanpa pegawai atau SOBAT ID ganda. Data pegawai diambil server; pegawai harus `AKTIF` (400 `PEGAWAI_TIDAK_AKTIF`). `SURAT_TUGAS` tidak dapat `DIKABULKAN` lewat route status. Tanpa `uraian` dan lampiran, pesan pembuka diisi teks tetap "Permintaan surat tugas diajukan.". Pemilik tiket tidak menerima NIP pegawai yang ditugaskan; pembaca lain menerimanya. Suntingan hanya JSON: berkas undangan susulan dikirim lewat balasan thread.

`PATCH /api/v1/unit-kerja/:id` menerima `kotaPenetapan` (≤ 100; kosong atau `null` mengosongkan).

Bila error punya alasan, `details` tepat `{ alasan }`: 400 `HEADER_MITRA_TIDAK_DIKENALI`, `BERKAS_TIDAK_DAPAT_DIBACA` (pratinjau mitra), `TIDAK_TERDAFTAR`, `CATATAN_WAJIB`, `LAMPIRAN_PETUGAS_WAJIB` (SALINAN_SK atau PERMINTAAN_SK dikabulkan sebelum petugas melampirkan berkas), `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BESAR`, `LAMPIRAN_TIPE_TIDAK_DIIZINKAN`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_KOSONG`; 403 `AKTOR` (akun tanpa pegawai juga 403, tanpa alasan); 409 `TIKET_DITUTUP`, `STATUS_SUDAH_BERUBAH`, `ASAL_BUKAN_KONSULTASI_TERBUKA`, alasan gerbang tertutup (`SATKER_TIDAK_TERDATA`, `PETUGAS_KOSONG`), `LAYANAN_BELUM_DAPAT_MENJAWAB`. Daftar lengkap per irisan di spec `modules/layanan-konsultasi-spec.md` §10.4; keputusan di [ADR 0016](adr/0016-layanan-tiket.md).

## Inventaris endpoint

Tabel mencatat method export pada route source. Kolom guard adalah fungsi yang digunakan pada file itu; izin tiap method, schema request dan serialisasi tepat dibaca pada route serta test, terutama bila GET/write berbeda. Segmen :id berarti parameter App Router. Endpoint auth NextAuth dikelola export handler.

| Method | Path | Guard pada file |
|---|---|---|
| GET | `/api/health` | lihat source route |
| GET | `/api/internal/pegawai/:id` | lihat source route |
| GET | `/api/internal/pegawai` | `requireApiClient`, `validateInternalApiKey` |
| POST | `/api/cron/sinkronisasi-tim` | `Bearer CRON_SECRET` (bukan sesi) |
| GET | `/api/sync/v1/pegawai/changes` | `requireApiClient` |
| GET | `/api/sync/v1/pegawai/snapshot` | `requireApiClient` |
| DELETE | `/api/v1/ak-bulanan/:id` | `requireWrite` |
| GET, POST | `/api/v1/ak-bulanan` | `requireHrRead`, `requireWrite` |
| POST | `/api/v1/api-clients/:id/rotate` | `requireRole` |
| DELETE | `/api/v1/api-clients/:id` | `requireRole` |
| GET, POST | `/api/v1/api-clients` | `requireRole` |
| GET | `/api/v1/audit` | `requireRole`, `requireHrRead`, `requireRole` |
| GET | `/api/v1/dashboard/kenaikan-pangkat/ringkasan` | `requireDashboardRead` |
| GET | `/api/v1/dashboard/kenaikan-pangkat` | `requireDashboardRead` |
| GET | `/api/v1/dashboard/rekap-abk` | `requireRole` |
| GET | `/api/v1/dashboard/statistik-sdm` | `requireScoped` |
| GET, PATCH, DELETE | `/api/v1/dokumen-kepegawaian/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/dokumen-kepegawaian` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/formasi-jabatan/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/formasi-jabatan` | `requireRole`, `requireWrite` |
| POST | `/api/v1/import/abk/apply` | `requireWrite` |
| POST | `/api/v1/import/abk/preview` | `requireRole` |
| POST | `/api/v1/import/pak/apply` | `requireWrite` |
| POST | `/api/v1/import/pak/preview` | `requireRole` |
| DELETE | `/api/v1/jabatan/:id/alias/:aliasId` | `requireWrite` |
| POST | `/api/v1/jabatan/:id/alias` | `requireWrite` |
| PUT | `/api/v1/jabatan/:id/pengganti` | `requireWrite` |
| PATCH | `/api/v1/jabatan/:id` | `requireWrite` |
| GET, POST | `/api/v1/jabatan` | `requireDashboardRead`, `requireWrite` |
| PATCH, DELETE | `/api/v1/jabatan-penugasan/:id` | `requireWrite` |
| GET, POST | `/api/v1/jabatan-penugasan` | `requireDashboardRead`, `requireWrite` |
| GET, POST | `/api/v1/kebutuhan-pegawai` | `requireRole`, `requireWrite` |
| GET | `/api/v1/layanan/pemberitahuan` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/balasan` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/dibaca` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/permintaan` | `requireSession` |
| GET | `/api/v1/layanan/tiket/:id/lampiran/:lampiranId` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/status` | `requireSession` |
| POST | `/api/v1/layanan/tiket` | `requireSession` |
| POST | `/api/v1/layanan/surat-tugas/mitra/pratinjau` | `requireSession` |
| PATCH | `/api/v1/layanan/tiket/:id/surat-tugas` | `requireSession` |
| PATCH | `/api/v1/layanan/tiket/:id/surat-tugas/petugas` | `requireSession` |
| POST, DELETE | `/api/v1/layanan/tiket/:id/surat-tugas/kunci` | `requireSession` |
| GET | `/api/v1/layanan/tiket/:id/surat-tugas/docx` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/surat-tugas/final` | `requireSession` |
| GET | `/api/v1/notifikasi` | `requireScoped` |
| GET | `/api/v1/pegawai/:id/proyeksi-pak` | `requireSession` |
| GET, PATCH, DELETE | `/api/v1/pegawai/:id` | `requireRole`, `requireWrite` |
| GET, POST | `/api/v1/pegawai` | `requireRole`, `requireWrite` |
| POST | `/api/v1/pegawai/sync/apply` | `requireWrite` |
| POST | `/api/v1/pegawai/sync/preview` | `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/penetapan-pak/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/penetapan-pak` | `requireRole`, `requireWrite` |
| DELETE | `/api/v1/penilaian-mutasi/:id` | `requireWrite` |
| POST | `/api/v1/penilaian-mutasi/rescore-batch` | `requireWrite` |
| GET, POST | `/api/v1/penilaian-mutasi` | `requireRole`, `requireWrite` |
| DELETE | `/api/v1/penilaian-tugas-belajar/:id` | `requireWrite` |
| POST | `/api/v1/penilaian-tugas-belajar/rescore-batch` | `requireWrite` |
| GET, POST | `/api/v1/penilaian-tugas-belajar` | `requireRole`, `requireWrite` |
| PATCH | `/api/v1/petugas-layanan/:id` | `requireWrite` |
| GET, POST | `/api/v1/petugas-layanan` | `requireWrite` |
| PATCH, DELETE | `/api/v1/penugasan-jabatan/:id` | `requireWrite` |
| POST | `/api/v1/penugasan-jabatan/batch` | `requireWrite` |
| GET, POST | `/api/v1/penugasan-jabatan` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/periode-kenaikan-pangkat/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/periode-kenaikan-pangkat` | `requireHrRead`, `requireWrite` |
| POST | `/api/v1/periode-perencanaan/:id/finalisasi` | `requireWrite` |
| GET | `/api/v1/periode-perencanaan/:id` | `requireRole` |
| GET, POST | `/api/v1/profil-pengembangan` | `requireHrRead`, `requireWrite` |
| GET | `/api/v1/ranking` | `requireRole` |
| DELETE | `/api/v1/rekomendasi/:id` | `requireScoped` |
| GET, POST | `/api/v1/rekomendasi` | `requireScoped`, `requireScoped` |
| POST | `/api/v1/rencana-penugasan/:id/realisasi` | `requireWrite` |
| PATCH, DELETE | `/api/v1/rencana-penugasan/:id` | `requireWrite` |
| GET, POST | `/api/v1/rencana-penugasan` | `requireScoped`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/riwayat-jabatan/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/riwayat-jabatan` | `requireHrRead`, `requireWrite` |
| GET | `/api/v1/saran-promosi` | `requireScoped` |
| GET, POST | `/api/v1/sinkronisasi-tim` | `requireWrite` |
| GET, DELETE | `/api/v1/skenario-proyeksi/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/skenario-proyeksi` | `requireHrRead`, `requireWrite` |
| PUT | `/api/v1/unit-kerja/:id/kepala` | `requireWrite` |
| PUT | `/api/v1/unit-kerja/:id/jabatan-kabag-umum` | `requireWrite`; hanya satker provinsi, `jabatanId` null mengosongkan, tercatat di audit log |
| GET, PATCH, DELETE | `/api/v1/unit-kerja/:id` | `requireHrRead`, `requireWrite`, `requireRole` |
| GET, POST | `/api/v1/unit-kerja` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/usulan-kenaikan-pangkat/:id` | `requireHrRead`, `requireScoped`, `requireWrite` |
| GET, POST | `/api/v1/usulan-kenaikan-pangkat` | `requireHrRead`, `requireWrite` |

## References

[Database](database.md), [arsitektur](architecture.md), [development](development.md), [operations](operations.md), [glosarium](glossary.md). Source: `src/app/api/`, `src/shared/validations/`, `src/shared/lib/authz.ts`, `src/interface-adapters/http/`; test `tests/pegawai-routes.test.ts`, `tests/pegawai-sync-routes.test.ts`, `tests/pegawai-sync-contract.test.ts`, `tests/internal-pegawai-route.test.ts`, dan test domain terkait.
