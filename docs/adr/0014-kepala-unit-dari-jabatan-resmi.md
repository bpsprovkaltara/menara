# Kepala unit dari jabatan resmi; Bagian/Subbagian Umum sebagai tim organik

Date: 2026-09-22 · Direvisi: 2026-09-24

## Status

Accepted. Menggantikan `0012-kepala-satker-dari-katalog-jabatan.md`. Bagian tim organik (Bagian/Subbagian Umum sebagai `TimKerja`) digantikan ADR 0018: modul tim dihapus (#80). Kepala unit dari jabatan resmi tetap berlaku.

Revisi 2026-09-24 mengganti cara Bagian/Subbagian Umum dimodelkan (lihat
"Koreksi 2026-09-24"). Bagian tentang jabatan resmi sebagai pegangan kepala
tidak berubah.

## Context

ADR 0012 menurunkan kursi kepala satker dari `FormasiJabatan`: pengisi kursi
formasi "Kepala BPS Provinsi"/"Kepala BPS Kabupaten Kota" di satker itu,
ditandai lewat flag `jabatan.kepala_satker` pada dua jabatan. Penetapan
(`TetapkanKepalaSatker`) memvalidasi calon terhadap kursi turunan itu, bukan
langsung terhadap jabatan resminya.

Dua batasan flag itu terlihat begitu cakupan Menara meluas dari enam satker ke
seluruh struktur Peraturan BPS 5/2023: (1) `jabatan.kepala_satker` adalah
properti jabatan yang tidak menyebut unit sama sekali — ia hanya bisa berarti
"kepala satker", sehingga tidak dapat menyatakan "Kepala Bagian Umum" atau
"Kepala Subbagian Umum"; (2) derivasi lewat kursi formasi berarti kepala
bergantung pada keberadaan baris `FormasiJabatan`.

Peraturan BPS 5/2023 memberi pegangan yang lebih langsung: Pasal 5 dan 11
menempatkan Bagian Umum (di BPS Provinsi) dan Subbagian Umum (di tiap BPS
Kabupaten/Kota) sebagai unsur struktural di dalam satker, Pasal 8 menempatkan
BPS Kabupaten/Kota sebagai instansi vertikal di bawah BPS Provinsi, dan Pasal
24–25 menetapkan bahwa keempat jabatan kepala diangkat dengan SK Kepala BPS
berdasarkan jabatan resminya. Jabatan resmi pegawai (`pegawai.jabatan_id`),
bukan kursi formasi yang ditempatinya, adalah pegangan yang sesuai regulasi
ini.

## Koreksi 2026-09-24

Rancangan awal ADR ini memodelkan Bagian/Subbagian Umum sebagai **baris
`unit_kerja`** dan menautkan pegawai ke sana lewat kolom kedua
`pegawai.bagian_id`. Pemilik produk menolak bentuk itu: seorang pegawai selalu
tercatat di satkernya, dan hierarki Bagian/Subbagian sudah terwakili oleh
jabatan kepalanya — Kepala Bagian Umum berada di bawah Kepala BPS Provinsi,
Kepala Subbagian Umum di bawah Kepala BPS Kabupaten/Kota. Bagian/Subbagian
Umum "lebih dekat dengan konsep tim", meski bukan tim teknis: tim teknis
dibentuk dari pegawai berjabatan staf/fungsional dengan ketua yang ditunjuk
bebas, sedangkan Bagian/Subbagian Umum berkepala struktural dan keberadaannya
ditetapkan peraturan.

Kode SIMPEG menguatkan bentuk tim. `Kode.Org` bukan identitas satker melainkan
identitas jenis unit — `92800` dipakai kelima BPS Kabupaten/Kota dan `92810`
dipakai kelima Subbagian Umum; yang memilih satker adalah `Wilayah`. Satu kode
untuk lima satker adalah tanda definisi, bukan instansi — persis pemisahan
`TimKerja` (definisi, `kode_eksternal`) dari `KeanggotaanTim.unit_kerja_id`
(instansi) yang sudah ada di skema.

## Decision

**Enam unit dalam satu pohon.** `unit_kerja` hanya memuat satker: BPS Provinsi
dan lima BPS Kabupaten/Kota, dengan BPS Kabupaten/Kota sebagai anak BPS
Provinsi mengikuti Pasal 8.

**Satu sumbu penempatan pegawai.** `pegawai.unit_kerja_id` selalu menunjuk
satker, dan itulah satu-satunya alamat organisasi pegawai. Tidak ada kolom
kedua. Scope pegawai atas satu unit karena itu satu kondisi:
`unit_kerja_id ∈ subtree yang dipimpin`. Karena pohon mengikuti Pasal 8, scope
Kepala BPS Provinsi adalah seluruh Kaltara.

**Bagian/Subbagian Umum adalah tim organik.** Dua baris `TimKerja` di bawah
`FungsiTim` berkode `UMUM`: "Bagian Umum" (`kode_eksternal` 92100, berlaku
pada `PROVINSI`) dan "Subbagian Umum" (`kode_eksternal` 92810, berlaku pada
`KABUPATEN`/`KOTA`). Keanggotaan dicatat sebagai baris `KeanggotaanTim`
berwaktu (`tgl_mulai`/`tgl_selesai`) yang menautkan pegawai, tim, dan satker
tempat tim itu dimaterialisasi — sehingga "siapa anggota Subbagian Umum
Nunukan pada Maret lalu" dapat dijawab, hal yang tidak dapat dijawab kolom.

**Ketua tim organik wajib pemangku jabatan struktural.** Kolom baru
`tim_kerja.jabatan_ketua_id` menunjuk satu baris `Jabatan`; terisi hanya untuk
tim organik. Menambahkan keanggotaan berperan `KETUA` pada tim ber-`jabatan_
ketua_id` mensyaratkan pegawai aktif, tercatat di satker tempat tim itu
dimaterialisasi, berjabatan resmi sama dengan `jabatan_ketua_id`, dan belum
ada ketua aktif lain pada pasangan (tim, satker) itu. Tim teknis
(`jabatan_ketua_id` kosong) tidak terpengaruh — ketuanya tetap ditunjuk bebas.
Inilah pembeda formal antara tim organik dan tim teknis.

**Invarian "unit = satker" ditegakkan, bukan sekadar dinyatakan.** Boundary
create mewajibkan seluruh metadata satker dan struktur Pasal 8; boundary update
menolak pengosongan `wilayah` dan `jabatan_kepala_id`. Kelengkapan diperiksa
pada keadaan sesudah perubahan, sehingga baris yang belum terisi tetap dapat
diisi lewat layar.

**Keunikan ketua tim organik dijaga advisory lock.** Syarat "belum ada ketua
aktif lain" diperiksa ulang di dalam transaksi setelah mengambil
`pg_advisory_xact_lock` berkunci per (tim, satker) — pemeriksaan di luar
transaksi saja akan lolos pada dua permintaan bersamaan.

**Jabatan resmi per unit menggantikan flag global.** `unit_kerja.jabatan_
kepala_id` menunjuk satu baris `Jabatan` — jabatan resmi yang harus dipegang
kepala unit itu. `Jabatan.pimpinan_unit` (menggantikan `jabatan.kepala_satker`
yang dicabut) menandai empat jabatan kepala: Kepala BPS Provinsi, Kepala BPS
Kabupaten Kota, Kepala Bagian Umum, Kepala Subbagian Umum. Dua yang pertama
dipakai `unit_kerja.jabatan_kepala_id`, dua yang terakhir dipakai
`tim_kerja.jabatan_ketua_id`.

**Syarat kelayakan tunggal.** `nilaiKelayakanKepala`
(`src/core/services/kelayakan-kepala.ts`) adalah satu-satunya aturan "siapa
layak jadi kepala unit ini", dipakai bersama oleh penetapan dan pembacaan
drift supaya kedua jalur tidak bisa berbeda syarat: pegawai harus berstatus
aktif, `unit_kerja_id`-nya sama dengan unit target, dan jabatan resminya sama
persis dengan `unit_kerja.jabatan_kepala_id`. Syarat jabatan **definitif**
(bukan penugasan/Plt) belum ditegakkan di sini — menyusul Bagian 3.

**`TetapkanKepalaUnit` menggantikan `TetapkanKepalaSatker`.** Satu-satunya
penulis `unit_kerja.kepala_id`, aksi admin manual tercatat audit log.
Pencabutan (`pegawaiId: null`) tetap tanpa syarat.

**Drift dihitung saat dibaca, bukan disimpan.** Kepala tercatat yang tidak
lagi memenuhi `nilaiKelayakanKepala` tidak dicabut otomatis; halaman Unit
Kerja dan Peta Jabatan menampilkan peringatan drift yang dihitung ulang setiap
request. Panel Peta Jabatan menjadi hanya-baca — pengelolaan kepala unit
pindah seluruhnya ke halaman detail Unit Kerja.

**Rekomendasi mutasi/tugas belajar berlaku bila semua kepala di jalur
memberi.** Jalur seorang pegawai naik dari satkernya ke akar pohon, sehingga
setelah Pasal 8 berlaku pegawai BPS Kabupaten melewati Kepala BPS Kabupaten
itu lalu Kepala BPS Provinsi. Rekomendasi hanya dianggap diberikan bila
**setiap** unit berkepala di jalur itu sudah memberi; unit yang belum punya
kepala tercatat dilewati, tidak diperlakukan sebagai penolakan. Ketua tim
organik belum masuk jalur — lihat Consequences.

## Consequences

- **Kepala Bagian/Subbagian Umum mendapat scope kosong** sampai impor mengisi
  keanggotaan tim. Mereka tetap berperan `KEPALA` dan dapat membuka menunya,
  tetapi setiap permukaan menampilkan `scope-empty-state` dengan keterangan
  bahwa anggota Bagian/Subbagian belum terdata. Memperluas
  `resolveUnitScopeForSession` dengan dimensi keanggotaan tim adalah pekerjaan
  bagian berikutnya; menaikkan scope mereka ke satker akan melebarkan izin
  tanpa dasar.
- Karena seluruh baris `unit_kerja` kini satker, tidak ada lagi kebutuhan
  menurunkan satker dari sebuah unit. Helper `naikkanKeSatker`,
  `satkerDariUnitIds`, dan pemuat grafnya dihapus; ambiguitas antara
  "daftar id satker" dan "daftar id scope" ikut hilang.
- Satu unit tanpa `jabatan_kepala_id` tidak dapat menetapkan kepala — beda
  arti dari ADR 0012, yang membaca satker tanpa formasi kepala sebagai "data
  formasi belum lengkap"; di sini artinya "syarat kepala unit ini belum
  ditentukan" secara eksplisit.
- Syarat jabatan **definitif** ditegakkan mulai Bagian 3, bukan rilis ini.
- Impor yang memetakan `(Kode.Org, Wilayah)` datang di Bagian 4: satker dicari
  lewat `Wilayah`, tim organik lewat `tim_kerja.kode_eksternal` = `Kode.Org`
  (kode satker 92000/92800 berarti "tanpa tim"). Impor itu membuka dan menutup
  baris `KeanggotaanTim`, bukan menulis satu kolom.
- Persetujuan usulan kenaikan pangkat kembali hanya melibatkan kepala satker
  selama scope Ketua Bagian/Subbagian masih kosong; skenario dua pemutus yang
  saling menimpa baru muncul setelah scope tim dibuka.
- Menjalankan seed pohon Pasal 8 langsung memperluas scope akun Kepala BPS
  Provinsi yang sudah ada dari "hanya satkernya" menjadi "seluruh Kaltara" —
  perubahan akses yang perlu diketahui pemilik produk sebelum diterapkan ke
  data produksi.
- Tim organik dan tim teknis dibedakan oleh satu kolom. UI pengelolaan tim
  harus menampilkan syarat jabatan ketua untuk tim organik, agar tidak ada
  yang mencoba menunjuk ketua bebas lalu bingung ditolak.
- `AppRole.KEPALA` tetap terpisah dari `unit_kerja.kepala_id`, sama seperti
  ADR 0012.
