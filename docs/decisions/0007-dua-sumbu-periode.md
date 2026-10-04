# ADR: Dua Sumbu Periode, Bukan Satu Semesteran

- Tanggal: 2026-08-23
- Status: Diterima

## Konteks

Setelah migrasi `Periode Perencanaan` (`e506d8c`), halaman
`/perencanaan/rencana` bekerja dalam periode **semesteran**, sementara
Proyeksi, Peta Jabatan, dan Kebutuhan tetap **tahunan**. Muncul pertanyaan:
samakan semua ke semesteran, atau ada cara menyambungkannya?

Investigasi menemukan tiga hal:

1. **Alasan awal memilih semester tidak berlaku.** Semester dipilih untuk
   mengikuti siklus kenaikan pangkat, tetapi siklus KP di repo ini **4×
   setahun** — `prisma/seed.ts:1005` menyeed Januari, April, Juli, Oktober
   (PerBKN 4/2025), dan `PeriodeKenaikanPangkat` disimpan sebagai
   `tahun + tanggalEfektif` bebas, dicocokkan lewat ordinal bulan
   (`cariPeriodeUsulanTerdekat`, `src/shared/utils/pak.ts:281`). Semester
   justru memotong siklus itu: S1 memuat jendela Jan+Apr, S2 memuat Jul+Okt.
2. **Menyemesterkan proyeksi mustahil memberi informasi baru.** ADR
   `2026-08-03-perencanaan-abk-multi-tahun.md` sudah memutuskan
   `existing tahun X` = snapshot 31 Des, dan menyatakan eksplisit "dua langkah
   di tahun yang sama tidak mengubah satu angka pun". Kolom S1 dan S2 akan
   identik. Sumber datanya pun tahunan: Kepka 182 xlsx berbentuk blok kolom
   2025/2026/2027, dan `KebutuhanPegawai` unik pada
   `(formasiJabatanId, tahun)`. Angka kebutuhan per semester tidak ada
   wujudnya.
3. **Sebenarnya ada empat konsep periode, bukan dua** — dan tak satu pun
   sebelumnya punya entri di `docs/glossary.md`.

## Keputusan

Periode-periode ini bukan granularitas berbeda dari benda yang sama; mereka
benda yang berbeda. Pertahankan terpisah, sambungkan lewat turunan dan
tautan — **tanpa migrasi skema database**.

| Konsep | Grain | Peran |
|---|---|---|
| `KebutuhanPegawai.tahun` → Proyeksi, Peta Jabatan, RekapSelisih | Tahunan | **Sumbu ukur** — snapshot 31 Des |
| `PeriodePerencanaan` | Semester, global | **Batch kerja** — mengunci rencana sebagai baseline kronologis |
| `PeriodeKenaikanPangkat` | 4×/tahun, tanggal bebas | **Jendela setor usulan** |
| `PenilaianMutasi.periode` = `"2026-S1"` | Semester, string mentah | **Jendela penilaian** — tak pernah di-parse |

Turunan satu arah `periode → tahun` sudah benar dan sudah ada
(`CreateRencanaPenugasan.ts:94`, `tahun: periode.tahun`).

Konektor yang dibangun bersama keputusan ini:

- `SaranPromosi` menambahkan `periodeUsulanKp` per baris, dihitung dengan
  reuse `cariPeriodeUsulanTerdekat` (`src/shared/utils/pak.ts:281`) atas
  `tahunPerkiraan`/`bulanPerkiraan` yang sudah ada — bukan pencocokan baru.
- `ProyeksiOrangSel` menambahkan `periodeId` (nullable, `null` untuk baris
  rencana legacy pra-periode) supaya sel proyeksi yang berasal dari rencana
  bisa ditautkan balik ke halaman periode yang membuatnya.

## Dua larangan

**(a) Jangan menyemesterkan `KebutuhanPegawai`/Proyeksi.** Data sumbernya
(Kepka 182 xlsx) berbentuk blok kolom tahunan, dan ADR
`2026-08-03-perencanaan-abk-multi-tahun.md` sudah menetapkan aturan snapshot
31-Des yang membuat dua langkah di tahun yang sama identik hasilnya —
kolom semester akan selalu kembar, tidak pernah membawa informasi baru.

**(b) Jangan mengikat cadence `PeriodePerencanaan` ke
`PeriodeKenaikanPangkat`.** KP berjalan 4×/tahun sementara Periode
Perencanaan 2×/tahun; menyamakan cadence memotong siklus KP menjadi dua
jendela tercampur (S1 = Jan+Apr, S2 = Jul+Okt), bukan menyederhanakannya.
Lagipula hanya `JenisRencana.PROMOSI` yang punya kaitan konseptual ke KP —
`MUTASI`, `PEGAWAI_BARU`, dan `KELUAR` tidak, jadi mengikat seluruh periode
ke cadence KP salah sasaran untuk tiga dari empat jenis rencana.

ADR ini menautkan balik ke
[`2026-08-03-perencanaan-abk-multi-tahun.md`](./2026-08-03-perencanaan-abk-multi-tahun.md),
yang menetapkan semantik snapshot 31-Des tapi tidak pernah menyebut kata
"periode" sama sekali.

## Filter `tahun` yang bocor di `RencanaPenugasanFilter`

`listRencanaPenugasanSchema` (list) masih menerima query `tahun` mentah di
samping `periodeId`, walau UI sudah memasang sumbu lewat `periodeId` —
sisa dari sebelum migrasi Periode Perencanaan. Grep atas
`RencanaPenugasanFilter.tahun` di seluruh `src/` dan `tests/` (2026-08-23)
menunjukkan **nol pemakai produksi**: tidak ada UI atau composition root yang
membangun `/api/v1/rencana-penugasan?tahun=`, dan filter port `tahun` hanya
"dikonsumsi" oleh implementasinya sendiri
(`PrismaRencanaPenugasanRepository`'s `where.tahun = tahun`) — bukan
pemakai eksternal.

Satu test (`tests/rencana-penugasan-routes.test.ts`, kasus "400 — query
tidak valid") memakai `?tahun=abc` sebagai contoh query tidak valid untuk
menguji jalur validasi Zod generik — bukan pengujian perilaku filter `tahun`
itu sendiri. Field `tahun` dihapus dari schema Zod list, `RencanaPenugasanFilter`,
dan `where` di `PrismaRencanaPenugasanRepository`; fixture test tersebut
diperbarui memakai `?periodeId=not-a-uuid` (tetap menguji hal yang sama —
400 pada query tidak valid — tanpa bergantung pada field yang sudah dihapus).

`tahun` pada baris `RencanaPenugasan` sendiri (kolom domain, diturunkan dari
`periode.tahun` saat dibuat) **tidak berubah** — yang dihapus murni jalur
filter list yang membuka sumbu kedua ke tempat yang sama.
