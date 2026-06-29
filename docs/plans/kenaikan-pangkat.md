# Modul Kenaikan Pangkat (eks "PAK") — Blueprint & Roadmap

Branch: `feat/kenaikan-pangkat`. Modul UI di-rename dari **PAK** → **Kenaikan Pangkat**
(label nav + judul halaman landing). Istilah **PAK** tetap dipakai untuk
*dokumen* Penetapan Angka Kredit (baseline) — bukan diganti.

Dasar regulasi: PermenPANRB No. 1/2023 (Jabatan Fungsional; konversi predikat→AK:
Sangat Baik 150%, Baik 100%, Cukup/Butuh Perbaikan 75%, Kurang 50%, Sangat Kurang 25%),
PerBKN No. 3/2023 (Angka Kredit & KP JF), PerBKN No. 4/2025 (periodisasi KP lebih sering).

## Yang SUDAH ada (jangan bangun ulang)

| Komponen | Lokasi | Cakupan |
|---|---|---|
| Mesin proyeksi (pure) | `src/shared/utils/pak.ts` | `AK/tahun = koef × pengali`, `/12` per bulan, `PAK bulan-n`, cari `bulanKenaikanPangkat` saat capai batas atas |
| Use-case proyeksi | `core/use-cases/pak/HitungProyeksiPAK.ts`, `DaftarKenaikanPangkat.ts` | Proyeksi per pegawai + daftar tahunan |
| Baseline PAK | model `PenetapanPak` | `nilai_pak_lama + nilai_ak_integrasi`, tanggal, golongan |
| Batas AK golongan (target) | model `AkFungsional` | `batasBawah`/`batasAtas` per `kategori+jenjang+golongan` |
| Predikat SKP + pengali | model `PredikatSkp`, `SkpTahunan` | **per TAHUN** (satu predikat/pegawai/tahun) |
| Koefisien tahunan | model `JenjangJabatan.koefisien_tahunan` | per jenjang |
| UI | `app/(dashboard)/pak/` (+`/pegawai`, `/pegawai/[id]`), `/saya` | Landing proyeksi, per-pegawai, detail + form PenetapanPak/SKP |
| API | `/api/v1/penetapan-pak`, `/api/v1/pegawai/[id]/proyeksi-pak`, `/api/v1/dashboard/kenaikan-pangkat` | |

Status: proyeksi **tahunan, satu-skenario** (pengali tunggal dari `SkpTahunan`).

## Gap vs blueprint (yang perlu dibangun)

1. **Granularitas bulanan** — blueprint mau predikat/AK **per bulan**; sekarang hanya `SkpTahunan`. → tabel `ak_bulanan`.
2. **Prioritas sumber AK** — Manual > SKP bulanan > Proyeksi > 0. → kolom `sumber_ak` + `ak_final` di `ak_bulanan`.
3. **Skenario proyeksi** — multi what-if (Baik semua / Sangat Baik / campuran / manual / aktual+proyeksi). → `skenario_proyeksi` + `detail_skenario_proyeksi` + `hasil_proyeksi`.
4. **Workflow usulan KP** — status AK vs administratif vs final (Belum Layak → Layak Proyeksi → Memenuhi AK → Siap Verifikasi → Siap Usul → Sudah Diusulkan); dokumen, uji kompetensi. → `usulan_kenaikan_pangkat`.
5. **Master periode KP** (konfigurable, jangan hard-code) — cari periode usulan terdekat ≥ bulan memenuhi AK. → `periode_kenaikan_pangkat`.
6. **Dashboard diperkaya** — "Layak 3/6 bulan ke depan", perlu dokumen, perlu uji kompetensi, siap usul, kode warna status.

Prinsip blueprint yang dipertahankan: jangan hard-code aturan (semua jadi master),
pisahkan AK aktual vs proyeksi, AK bulanan = monitoring/proyeksi (bukan penetapan final),
"Memenuhi AK" ≠ "Siap Usul", audit trail tiap perubahan AK.

## Roadmap bertahap (kerjakan per fase, bukan sekaligus)

- **F0 — Rename + scaffolding** ✅ label nav + judul landing → "Kenaikan Pangkat". Doc ini.
- **F1 — AK bulanan**: model `ak_bulanan` (tahun, bulan, predikat/manual, `ak_final`, `sumber_ak`, audit), use-case hitung kumulatif bulanan dgn prioritas sumber, perluas `shared/utils/pak.ts` untuk daftar AK per bulan (bukan pengali tunggal). UI input capaian bulanan di detail pegawai.
- **F2 — Skenario proyeksi**: model skenario + detail + hasil; use-case proyeksi multi-skenario (Baik/SangatBaik/campuran/manual/aktual+proyeksi); halaman Simulasi.
- **F3 — Periode KP + rekomendasi**: master `periode_kenaikan_pangkat`; cari periode usulan terdekat; tampil di detail + dashboard.
- **F4 — Workflow usulan**: model `usulan_kenaikan_pangkat`, status AK/administratif/final, kode warna; validasi "siap usul".
- **F5 — Dashboard DSS**: kartu layak 3/6 bulan, perlu dokumen, perlu uji kompetensi, siap usul.

Tiap fase: ikuti pola V2 route (`withErrorMapping`/`unwrap`/`requireWrite`), composition root
di `application/composition/pak.ts`, use-case kembalikan `Result<T, DomainError>`,
master via tabel (lihat ADR 0002 reference-data-as-tables). Verifikasi tiap fase:
`pnpm type-check && pnpm lint && pnpm test`.

## Keputusan terbuka (perlu konfirmasi sebelum F1)

1. **Route slug** `/pak` tetap, atau rename ke `/kenaikan-pangkat`? (label sudah diganti; slug internal — rename = churn href + bookmark lama).
2. **`SkpTahunan` → `ak_bulanan`**: migrasi/koeksis? Apakah SKP tahunan tetap dipertahankan sebagai sumber default bila belum ada data bulanan.
3. **Skema penamaan model**: pakai bahasa Indonesia (`ak_bulanan`, `skenario_proyeksi`) sesuai blueprint, atau samakan gaya existing (`PenetapanPak`).
