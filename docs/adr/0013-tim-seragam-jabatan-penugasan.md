# 2026-09-03 — Definisi Tim Org-wide + Katalog Jabatan Penugasan

- **Status:** Digantikan oleh `0018-kinara-penulis-tim-petugas-layanan-berdiri-sendiri.md` (modul tim dihapus, #80). Dulu: Diterima
- **Tanggal:** 2026-09-03
- **Konteks:** Spec `docs/superpowers/specs/2026-08-30-tim-seragam-jabatan-penugasan-design.md`
- **Mengamandemen:** `2026-08-24-tim-kerja-sumbu-kedua.md` keputusan #2 (PRIMARY/SECONDARY), instance-per-unit, dan #4 (`LUAR_SATKER`). Sumbu kedua (tim terpisah dari unit kerja) **tetap berlaku**.

## Konteks

Modul Tim Kerja 2026-08-24 sudah berdiri, tapi tiga premis operasional salah
rumah: (1) `TimKerja` diikat satu `unitKerjaId` sehingga admin mengulang
definisi per satker; (2) keanggotaan memaksa `PRIMARY`/`SECONDARY` dan enum
`PeranTim` (termasuk `WAKIL` yang tidak dipakai); (3) `Pegawai.jabatanPenugasan`
adalah string bebas yang mencampur nama tim, peran, dan mandat.

Sumbu kedua itu sendiri tidak diganti. Yang berubah: bentuk definisi, slot,
dan keanggotaan.

## Keputusan

1. **Definisi tim org-wide.** Satu baris `TimKerja` untuk seluruh organisasi,
   tanpa `unitKerjaId`. Cakupan `berlakuPadaJenisSatker: JenisSatker[]` (≥1)
   membatasi tampilan dan pengisian. Keanggotaan membawa `unitKerjaId` satker
   (`jenisSatker` terisi dan ∈ cakupan); pegawai harus berada di subtree
   satker itu. Lintas satker ditolak — tidak ada jalan pintas SECONDARY.

2. **Katalog `JabatanPenugasan` menggantikan enum `PeranTim`.** Slot tim adalah
   M2M `TimJabatanPenugasan` (multi-select wajib ≥1 saat create). Tidak ada
   `WAKIL`. Admin menambah item katalog tanpa migrasi. `jabatanPenugasanId`
   keanggotaan harus termasuk slot definisi itu.

3. **Semua keanggotaan setara.** Hapus `JenisKeanggotaan` (`PRIMARY`/`SECONDARY`),
   anomali `LUAR_SATKER`, dan use case/route pindah-tim. Satu pegawai boleh
   aktif di banyak definisi tim.

4. **Unique aktif `(tim, satker, pegawai)`.** Partial unique index
   `keanggotaan_tim_aktif_per_pegawai_tim_satker` pada
   `(tim_kerja_id, unit_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL`.
   Banyak Ketua/PPK di satu satker **tidak** ditolak schema (`slotUnik`
   ditunda). Unique ketua/PRIMARY lama dihapus.

5. **Fase 1 freeze kolom teks.** `Pegawai.jabatanPenugasan` tetap di schema dan
   Sync API sebagai string. Form pegawai tidak mengeditnya. Drop kolom +
   breaking Sync = fase 2, spec terpisah.

`fungsiTimId` nullable dan immutable setelah create. `keanggotaan_tim` tetap
append-only (tanpa `deletedAt`). Write: `SUPER_ADMIN`/`ADMIN`. `KEPALA` baca +
`resolveUnitScopeForSession()`; `[]` = empty state, bukan query tak terbatas.

## Konsekuensi

- Admin membuat “Tim Sosial” sekali; tiap satker dalam cakupan mengisi anggota
  sendiri. Tim UKK cakupan `[PROVINSI]` tidak tampil di kab/kota.
- Form pegawai menampilkan keanggotaan terstruktur; teks legacy hanya display
  sampai dikosongkan skrip migrasi / `--clear-mapped`.
- Konsumen Sync fase 1 tidak pecah: field string `jabatanPenugasan` masih ada.
- Hak akses berbasis ketua/PPK, impor Excel keanggotaan, rekonsiliasi KIPAPP,
  cherry-pick per-kabupaten, dan unique-slot Ketua/PPK **di luar** rilis ini.
