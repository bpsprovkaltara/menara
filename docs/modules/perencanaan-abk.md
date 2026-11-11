# Modul: Perencanaan ABK

Membandingkan kebutuhan dan ketersediaan per jabatan/satker, termasuk proyeksi multi-tahun. Sumber alokasi awal: `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx`, sheet satker6500–6571 dan Rekap.

## Pengisian awal

Instalasi produksi baru memakai seed referensi tanpa pegawai, formasi, atau kebutuhan ABK contoh. Pengisian operasional:

1. ADMIN/SUPER_ADMIN mengunggah daftar pegawai melalui **Pegawai → Import Excel**, meninjau preview, lalu menerapkan Gabung aman. Snapshot penuh hanya untuk SUPER_ADMIN dengan konfirmasi; lihat [Sync API](../sync-api.md) untuk tombstone.
2. Bila perlu, kelola ejaan sumber per satker di **Perencanaan → Pemetaan Nama ABK**. Pegawai tujuan harus aktif pada satker yang sama, alasan wajib, dan mutasi tercatat audit.
3. Pilih **Import ABK**, unggah `.xls`/`.xlsx` maksimal 20 MB, tinjau preview, lalu apply tanpa blocker. Perubahan pemetaan/data setelah preview memerlukan preview baru.
4. Periksa formasi, kebutuhan tahunan, dan penugasan pada Peta Jabatan. **ABK belum diimpor** berbeda dari kebutuhan nol yang sudah diimpor.

Katalog berasal dari referensi jabatan tanpa data pegawai. Jabatan workbook yang belum cocok katalog/alias menjadi blocker; selesaikan alias lewat `/perencanaan/jabatan`, bukan membuat katalog otomatis. Nama pegawai harus cocok unik pada satker sama atau memakai pemetaan eksplisit. Fuzzy tidak menulis; konflik satker tetap peringatan. Tugas Belajar tampil di luar formasi.

Runtime, seed, dan test tidak lagi membaca JSON ABK asli. Instalasi lama menjaga data dan arsip sumber melalui [peralihan privat](../operations.md#peralihan-privat-sumber-abk), bukan seed ulang. Fixture sintetis di `tests/fixtures/` membuktikan parser dan matcher tanpa berkas private.

## Cakupan

Formasi per satker, kebutuhan tahunan/detail jenjang, dan penugasan pengisi. Dua selisih: selisihRiil = kebutuhan − pegawaiTersedia (satker), selisihAktual = kebutuhan − terpetakanFormasi (audit kursi), dapat difilter satker/jabatan/jenjang/tahun.

## Model dan aturan

Model: formasi_jabatan, kebutuhan_pegawai, kebutuhan_pegawai_detail, penugasan_jabatan; referensi unit_kerja/jabatan/jenjang_jabatan/pegawai. Katalog jabatan kanonis menyediakan nama/jenis/jenjang kursi. Source wide2025/2026/2027 disimpan long format per (formasi,tahun).

existingAktual/selisihAktual dihitung dari penugasan valid, tidak disimpan; existing manual sudah dicabut. pegawaiTersedia adalah snapshot PNS/CPNS/PPPK aktif pada satker otoritatif; PNS_TB dikecualikan/dilaporkan terpisah. Pegawai belum terpetakan/konflik tetap dihitung pada satker, tidak mengisi kursi. Pemilihan tahun kebutuhan tidak membuat snapshot SDM historis/futuristik; response mengekspos tanggalAcuan. Kolom nama Definitif/Penugasan workbook diterjemahkan ke status_pengisian.

Observasi konflik disimpan pada `abk_conflict_observation` bersama formasi, kebutuhan/detail dan penugasan dalam satu transaksi apply. Kunci pegawai × satker sumber × jabatan sumber mencegah duplikasi saat impor ulang; unggahan parsial tidak menghapus observasi sumber lain. Asalnya memuat workbook, regulasi, baris sumber, satker sumber dan unit pegawai saat diamati. Rekap, Peta Jabatan dan proyeksi membaca observasi database, bukan daftar NIP statis.

Observasi adalah riwayat, bukan label permanen. Peringatan hilang ketika satker pegawai sudah sama dengan sumber atau terdapat tepat satu penugasan efektif yang sah di satkernya. Angka terisi tetap berasal dari penugasan aktual; menyamakan satker saja tidak mengisi kursi. Trigger migrasi `20261110010000_abk_conflict` mencatat perubahan keadaan pada `abk_conflict_transition` bersama mutasi pegawai/penugasan/formasi, termasuk pembukaan kembali bila koreksi dibatalkan. Pembaca tetap menghitung keadaan terkini dari satker dan penugasan efektif karena tanggal efektif dapat berlalu tanpa penulisan. Tidak ada penghapusan bukti asal ketika peringatan selesai.

Use case aktual mencakup CRUD formasi, SetKebutuhanTahunan, RekapSelisih, PetaJabatan, ProyeksiAbk, dan alur RencanaPenugasan. RekomendasiPenugasan memilih kandidat aktif belum terisi pada satker sama; kemiripan membantu saran, keputusan admin tetap eksplisit. Impor workbook ABK membentuk pengisian awal dari sumber, sedangkan saran rekomendasi tidak auto-apply.

## API dan antarmuka

- `GET/POST /api/v1/formasi-jabatan`, `GET/PATCH/DELETE /api/v1/formasi-jabatan/:id`.
- `GET/POST /api/v1/kebutuhan-pegawai`.
- `GET /api/v1/dashboard/rekap-abk`.
- `/(dashboard)/perencanaan` — ringkasan se-provinsi: satu `InsightBand` hero
  (persen pemenuhan, kalimat takeaway `ringkasHeadlineAbk` dengan arah + satker
  gap terbesar, satu deret chip yang menyambung komposisi statis
  non-nol dengan chip kebocoran non-nol yang bisa diklik —
  `KebocoranChips`, tautan ke `peta-jabatan?status=…&tahun=…` — lewat slot
  `chipsExtra`), lalu satu kartu tabel flat tanpa judul (`TabelKonsolidasiSatker`):
  satu baris per satker dengan agregat kebutuhan/tersedia/terpetakan/selisih
  dan tautan drill ke Peta Jabatan. Tidak ada lagi expand per-jabatan atau
  badge "N perlu validasi" di halaman ini — breakdown per jabatan cuma ada di
  Peta Jabatan. Matriks multi-tahun per satker × tahun ada di
  `/perencanaan/proyeksi`, bukan di sini.
- `/(dashboard)/perencanaan/peta-jabatan` — **permukaan tunggal formasi**: peta
  slot↔pengisi per satker per tahun plus aksi CRUD formasi (tambah/ubah/hapus,
  set kebutuhan) langsung dari barisnya. Daftar `/perencanaan/formasi` lama
  dilebur ke sini (redirect permanen); `/perencanaan/formasi/:id` tetap hidup
  sebagai halaman detail multi-tahun. Tampilan default satu satker; pencarian
  tanpa `satkerId` eksplisit menjangkau seluruh satker (`lintasSatker`).
- `/(dashboard)/perencanaan/proyeksi` — dashboard proyeksi multi-tahun
  (read-only), kebutuhan-vs-proyeksi per satker, overlay seluruh rencana
  (termasuk yang masih draft).
- `/(dashboard)/perencanaan/rencana` — redirect ke periode perencanaan aktif.
  `/perencanaan/rencana/:periodeId` adalah halaman kerja sesungguhnya:
  pegawai-sentris (cari pegawai, tombol "Buat Rencana" per baris dengan
  pegawai terkunci), rencana pengadaan (slot pegawai baru, tanpa pegawai) di
  bagian terpisah, dan aksi **Finalisasi** di level periode. Periode
  semesteran, global untuk seluruh instansi, dibuat otomatis (lazy, tanpa
  cron) lewat `EnsurePeriodePerencanaanAktifDanBerikutnya` — sistem selalu
  menjaga periode aktif + satu periode berikutnya tetap ada. Periode
  berikutnya baru terbuka untuk rencana baru setelah periode aktif
  difinalisasi. **Finalisasi bukan realisasi**: finalisasi hanya mengunci
  rencana periode itu (tidak bisa diedit/dihapus lagi) sebagai baseline
  urutan kronologis untuk periode berikutnya; data pegawai nyata
  (`PenugasanJabatan`) tidak tersentuh. Realisasi (`RealisasiRencanaPenugasan`)
  tetap aksi terpisah, per-baris, tersedia kapan saja terlepas dari status
  finalisasi periode.


## Periode

Repo ini punya empat konsep periode berbeda, bukan satu sumbu dengan
granularitas berbeda. Jangan menyimpulkan semester sebagai sumbu ukur — angka
kebutuhan/proyeksi tetap tahunan (lihat ADR
[ADR 0007](../adr/0007-dua-sumbu-periode.md)):

| Konsep | Grain | Peran |
|---|---|---|
| `KebutuhanPegawai.tahun` → Proyeksi, Peta Jabatan, RekapSelisih | Tahunan | **Sumbu ukur** — snapshot 31 Des |
| `PeriodePerencanaan` | Semester, global | **Batch kerja** — mengunci rencana sebagai baseline kronologis |
| `PeriodeKenaikanPangkat` | 4×/tahun, tanggal bebas | **Jendela setor usulan** |
| `PenilaianMutasi.periode` = `"2026-S1"` | Semester, string mentah | **Jendela penilaian** — tak pernah di-parse |

## Hubungan modul

Sheet Rencana Alokasi/Akhir/final menunjukkan mutasi dapat menutup gap ABK; daftar gap membantu analisis mutasi/tugas belajar, bukan memutuskan SK. [Mutasi/TB](mutasi-tugas-belajar.md), [database](../database.md), [ADR katalog](../adr/0010-katalog-jabatan-kanonis.md), [retire existing](../adr/0012-retire-existing-manual.md), [dua sumbu periode](../adr/0007-dua-sumbu-periode.md).
