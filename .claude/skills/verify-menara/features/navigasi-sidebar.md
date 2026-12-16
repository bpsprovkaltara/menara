# Navigasi sidebar bertingkat

Sidebar Menara menampung seksi Kepegawaian sejajar (Pegawai, Unit Kerja, Status Data, Layanan Kepegawaian) dan modul proses bertingkat satu level (Perencanaan, Kenaikan Pangkat, Mutasi & Tugas Belajar) tanpa strip tab modul di atas konten. Perpindahan halaman lewat sub-navigasi maupun tautan di konten halaman utama otomatis memindahkan penanda aktif dan membuka induknya di sidebar.

## Sub-features

- Buka/tutup disclosure modul proses di desktop (`aria-expanded`), dengan `Kepegawaian` tetap sejajar (K3).
- Sinkronisasi aktif otomatis saat berpindah lewat tautan konten halaman utama (Ringkasan KP → Usulan KP; Ringkasan Perencanaan → Peta Jabatan).
- Rail diciutkan: klik ikon modul bertingkat membuka menu flyout sub-item.
- Tampilan HP (390×844): drawer sidebar menampilkan item bertingkat dan menutup setelah memilih sub-item.

## How to get to it (user POV)

Masuk sebagai `admin@test.local`, buka `/dashboard`, klik induk `Perencanaan` atau `Kenaikan Pangkat` di sidebar, lalu berpindah antar sub-halaman baik dari sidebar maupun dari tautan di konten halaman utama.

## Driving it with Playwright

Preconditions: instance verify aktif dengan seed demo dan `e2e/.auth/admin.json`.

1. Buka `/dashboard` di desktop (`1440×900`): pastikan `Pegawai`, `Unit Kerja`, `Status Data` sejajar di sidebar (bukan tombol disclosure) dan `Perencanaan` adalah tombol disclosure.
2. Klik `Kenaikan Pangkat` → klik `Ringkasan` → pastikan `Ringkasan` aktif (`aria-current="page"`) dan tidak ada strip tab modul di atas halaman.
3. Klik tautan `Siap Diusulkan` di kartu Antrean halaman utama → pastikan URL `/kenaikan-pangkat/usulan?status=SIAP_USUL` dan item aktif di sidebar berpindah ke `Usulan KP` sementara `Kenaikan Pangkat` tetap terbuka.
4. Navigasi langsung ke `/perencanaan/peta-jabatan` → pastikan `Perencanaan` terbuka otomatis dan `Peta Jabatan` berstatus `aria-current="page"`.
5. Ciutkan rail sidebar → klik ikon `Perencanaan` → pastikan menu flyout muncul berisi sub-item dan bisa diklik ke `Katalog Jabatan`.
6. Buka di viewport HP (`390×844`) → buka drawer menu → klik `Mutasi & Tugas Belajar` → klik `Profil per Pegawai` → pastikan berpindah ke `/mutasi/pegawai`.

## Gotchas

- Tombol ciutkan sidebar berada di `AppShell` di tepi rail (`aria-label="Tutup sidebar"` / `"Buka sidebar"`), dan tombol drawer HP memakai `aria-label="Buka menu"`.
- Saat rail diciutkan, induk bertingkat memakai `DropdownMenu` Radix (`role="menu"` / `role="menuitem"`).
