# Dokumentasi Menara

Indeks seluruh dokumentasi mendalam. `AGENTS.md` di root merujuk ke sini, bukan
ke masing-masing file. Dokumen baru wajib terdaftar di halaman ini.

## Arsitektur dan data

- [architecture.md](architecture.md) — struktur sistem dan batas layer.
- [refactor/ARCHITECTURE.md](refactor/ARCHITECTURE.md) — kontrak operasional
  arsitektur: gate lint allowlist, alur baku route/page, dan pengecualian.
- [data-model.md](data-model.md) — model domain dan hubungan antarentitas.
- [database.md](database.md) — skema, relasi, dan aturan migrasi.
- [api.md](api.md) — referensi endpoint.
- [SYNC-API.md](SYNC-API.md) — kontrak sinkronisasi data pegawai.
- [glossary.md](glossary.md) — istilah domain dan nama use-case yang dipakai di kode.

## Modul

- [modules/](modules/) — perilaku per modul: profil SDM, perencanaan ABK,
  proyeksi PAK, serta mutasi dan tugas belajar.

## Operasional

- [development.md](development.md) — menyiapkan lingkungan dan alur kerja harian.
- [deployment.md](deployment.md) — prosedur rilis.
- [runbook.md](runbook.md) — penanganan insiden dan tugas operasional rutin.

## Keputusan arsitektur

- [decisions/](decisions/) — ADR bernomor. Keputusan yang mengubah batas
  arsitektur, kontrak, atau model data ditulis di sini, bukan di dokumen lain.
  Termasuk `2026-08-24-tim-kerja-sumbu-kedua.md` (tim kerja sebagai sumbu
  kedua penempatan, integrasi Kinara ditunda),
  `2026-08-29-katalog-jabatan-kanonis.md` (nama jabatan jadi referensi
  bersama; workbook turun pangkat jadi pengisian awal), dan
  `2026-09-03-tim-seragam-jabatan-penugasan.md` (definisi tim org-wide +
  katalog jabatan penugasan; mengamandemen keputusan #2/#4 ADR 2026-08-24).
