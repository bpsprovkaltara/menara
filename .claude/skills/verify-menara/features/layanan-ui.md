# Layanan: tangkapan layar UI tiket

Journey visual untuk review desain Layanan: pemilik mengajukan tiket, petugas
menjawab dari antrean, menolak satu permintaan, lalu mengabulkan Permintaan SK
dengan lampiran. Bukti berupa tangkapan layar, bukan asersi perilaku baru;
perilaku status ada di `layanan-diproses.md` dan `surat-tugas.md`.

## Sub-features

- `ui-daftar` daftar Tiket Saya (kosong, terbuka, ditutup) dan antrean petugas.
- `ui-baru` form Ajukan: kartu jenis (Konsultasi, Perubahan Data, Permintaan SK), area lampiran.
- `ui-detail` detail tiket untuk pemilik dan petugas: utas, badge status, konfirmasi Tolak.
- `ui-lampiran` seret-dan-lepas, tambah, hapus lampiran; DOCX selalu diunduh, PDF boleh inline.
- `ui-hp` daftar dan detail pada viewport ponsel.

## How to get to it (user POV)

- Pemilik: `Layanan` → `Ajukan` (`/layanan/baru`), pilih kartu, isi Judul dan Uraian, Kirim.
- Petugas: `Layanan` → `Antrean`, buka tiket, balas atau Tolak/Kabulkan.

## Driving it with Playwright

Preconditions:

- Pemilik `e2e/.auth/pegawai.json`, petugas `e2e/.auth/pegawai2.json` (Rizki, dipindah ke satker pemilik lalu ditetapkan petugas lewat SQL pada langkah `00-*`).
- Petugas berlaku harus pegawai satker itu sendiri; jika pemilik pernah dijadikan petugas oleh journey `layanan-diproses`, akhiri penugasannya dulu (langkah `00-prasyarat-akhiri-petugas-pemilik`).

- **Ajukan.** `getByRole("radio", { name: … })`, `getByLabel("Judul")`, `getByLabel("Uraian")`, tombol `Kirim`; tunggu `/layanan/<uuid>`.
- **Layar.** Helper `layar()` mengambil dua gambar per langkah: setinggi fold (1440×900) dan setinggi isi `<main>`, karena shell menggulir di dalam `<main>`.
- **Permintaan SK.** Kartu `Permintaan SK`; lampiran lewat seret-dan-lepas dua berkas (satu tipe terlarang ditolak), pilihan kedua menambah.
- **Kabulkan.** Tanpa lampiran petugas ditolak (`18-kabulkan-tanpa-lampiran`); setelah melampirkan SK, lolos (`19-sk-dikabulkan`).
- **Bukti.** `-g layanan-ui` menulis `00-*` sampai `19-sk-dikabulkan`, fold dan penuh.

## Gotchas

- Jangan pakai `networkidle`: lonceng notifikasi terus mem-polling. Tunggu `main h1` lalu jeda singkat untuk animasi `fadeUp`.
- Fixture memindahkan Rizki antar-satker; journey memulihkannya (`pulihkan`) agar journey berikutnya tidak terpengaruh.
- Petugas yang mengajukan tiket sendiri otomatis mengirimnya ke provinsi, jadi pemilik tidak boleh sekaligus petugas satkernya.
