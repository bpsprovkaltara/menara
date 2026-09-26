---
name: Menara
description: Antarmuka operasional Menara — lembaga, padat, hangat, navy dan amber.
colors:
  canvas: "hsl(30 33% 97%)"
  raised: "hsl(0 0% 100%)"
  sunken: "hsl(30 29% 94%)"
  secondary: "hsl(30 20% 93%)"
  inverse: "hsl(210 54% 10%)"
  content-primary: "hsl(210 50% 10%)"
  content-secondary: "hsl(210 15% 45%)"
  content-tertiary: "hsl(210 15% 55%)"
  brand-primary: "hsl(211 58% 24%)"
  brand-primary-wash: "hsl(211 58% 24% / 0.1)"
  primary-foreground: "hsl(210 40% 98%)"
  brand-primary-fg: "hsl(0 0% 100%)"
  brand-accent: "hsl(38 92% 50%)"
  brand-accent-fg: "hsl(211 58% 10%)"
  border: "hsl(30 20% 88%)"
  border-strong: "hsl(210 15% 75%)"
  destructive: "hsl(0 84% 60%)"
  sidebar-foreground: "hsl(210 20% 92%)"
  sidebar-muted: "hsl(210 18% 62%)"
  sidebar-hover: "hsl(210 40% 18%)"
  chart-3: "hsl(173 58% 39%)"
  chart-4: "hsl(12 76% 61%)"
  chart-5: "hsl(197 37% 24%)"
  warm-950: "hsl(21 92% 14%)"
  warm-900: "hsl(22 78% 26%)"
  warm-800: "hsl(15 79% 34%)"
  warm-accent: "hsl(43 96% 56%)"
  warm-fg: "hsl(48 100% 96%)"
  warm-fg-muted: "hsl(48 97% 77%)"
  warm-cream: "hsl(33 100% 96%)"
typography:
  display:
    fontFamily: "Fraunces, Georgia, \"Times New Roman\", serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "\"ss01\" 1, \"onum\" 1"
  headline:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.008em"
  body:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  control:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    letterSpacing: "0.04em"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, monospace"
    fontWeight: 400
rounded:
  base: "0.5rem"
  control: "0.375rem"
  icon: "0.75rem"
  card: "1rem"
  pill: "9999px"
spacing:
  tight: "0.75rem"
  section: "1.5rem"
  cell-block: "0.75rem"
  cell-inline: "1rem"
  cell-compact: "0.5rem"
components:
  button-primary:
    backgroundColor: "{colors.brand-primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 1rem"
    height: "2.25rem"
  button-tertiary:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.content-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 1rem"
    height: "2.25rem"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.content-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.75rem"
    height: "2.25rem"
  card-surface:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.content-primary}"
    rounded: "{rounded.card}"
    padding: "1.5rem"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.sidebar-muted}"
    typography: "{typography.control}"
    rounded: "{rounded.base}"
    padding: "0.625rem 0.75rem"
  filter-chip:
    backgroundColor: "transparent"
    textColor: "{colors.content-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 0.75rem"
    height: "2rem"
  filter-chip-active:
    backgroundColor: "{colors.brand-primary-wash}"
    textColor: "{colors.brand-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 0.75rem"
    height: "2rem"
  insight-band:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.content-primary}"
    rounded: "{rounded.card}"
    padding: "1.5rem"
---

# Design System: Menara

## Overview

**Creative North Star: "Antarmuka operasional Menara"**

Sistem ini adalah antarmuka operasional Menara yang dijelaskan di docs/design.md: lembaga, padat, dan hangat. Kanvasnya off-white hangat, kartunya putih, navigasinya navy, dan aksen aktifnya amber. Ini permukaan kerja kepegawaian, bukan tata letak pemasaran.

Kepadatan mengikuti tugas. Kontrol yang satu kelompok duduk rapat, lalu jarak melebar ke konten. Halaman tidak disusun sebagai deretan kartu yang sama. Tiga arketipe — list, ringkasan, dan kanvas — tetap terpisah supaya urutan strata bisa ditebak dan tabel tidak terdorong keluar viewport.

Tiap keluarga huruf punya satu tugas. IBM Plex Sans membawa UI, tabel, prosa, dan judul halaman. IBM Plex Mono membawa angka dan identitas teknis. Fraunces hanya tampil lewat `.font-display` pada headline editorial. Kedalaman tetap tipis: border dan kontras permukaan lebih penting daripada bayangan.

**Key Characteristics:**

- Kanvas hangat, kartu putih, navigasi navy, aksen amber.
- IBM Plex Sans untuk UI, IBM Plex Mono untuk angka, Fraunces hanya editorial.
- Tiga arketipe halaman tetap terpisah: list, ringkasan, kanvas.
- Elevasi tipis; hierarki dari border, permukaan, dan jarak.
- Skala rem tetap, angka kolom rata dengan tabular figures.

## Colors

Paletnya navy untuk struktur, amber untuk tanda aktif, dan hangat untuk bidang kerja. Nilai di bawah sama dengan channel HSL di `src/app/globals.css`.

### Primary

- **Navy aksi** (`hsl(211 58% 24%)`): aksi utama, cincin fokus, border merek, dan seri chart pertama. Teks di atasnya memakai `hsl(210 40% 98%)`. Token `--brand-primary-fg` terpisah dan putih penuh (`hsl(0 0% 100%)`). Chip filter aktif mengencerkan navy yang sama pada opasitas 0.1.
- **Bidang gelap** (`hsl(210 54% 10%)`): sidebar dan permukaan inverse. Teks sidebar `hsl(210 20% 92%)`. Teks sekunder sidebar `hsl(210 18% 62%)` dan harus lebih redup daripada teks utama sidebar. Hover sidebar `hsl(210 40% 18%)`.

### Secondary

- **Amber aktif** (`hsl(38 92% 50%)`): indikator item aktif, aksen merek, dan seri chart kedua. Teks pendamping aksen `hsl(211 58% 10%)`.
- **Amber hero** (`hsl(43 96% 56%)`): chip aktif dan sorotan pada permukaan hero hangat, bukan pengganti amber aktif di sidebar.

### Tertiary

- **Teal data** (`hsl(173 58% 39%)`), **koral data** (`hsl(12 76% 61%)`), dan **slate data** (`hsl(197 37% 24%)`): seri chart ketiga sampai kelima. Bukan warna merek untuk chrome.
- **Merusak** (`hsl(0 84% 60%)`): aksi destruktif, dengan teks `hsl(210 40% 98%)`.

### Neutral

- **Kanvas hangat** (`hsl(30 33% 97%)`): latar aplikasi dan track scrollbar.
- **Kartu putih** (`hsl(0 0% 100%)`): permukaan terangkat.
- **Sunken** (`hsl(30 29% 94%)`): isian halus dan hover baris.
- **Sekunder hangat** (`hsl(30 20% 93%)`): permukaan sekunder dan muted.
- **Teks utama** (`hsl(210 50% 10%)`), **teks sekunder** (`hsl(210 15% 45%)`), **teks tersier** (`hsl(210 15% 55%)`).
- **Border halus** (`hsl(30 20% 88%)`) untuk kartu dan input. **Border tegas** (`hsl(210 15% 75%)`) bila pembatas perlu lebih jelas.
- **Hero hangat**, hanya dashboard: espresso `hsl(21 92% 14%)`, russet `hsl(22 78% 26%)`, terracotta `hsl(15 79% 34%)`, teks krim `hsl(48 100% 96%)`, teks sekunder hero `hsl(48 97% 77%)`, krim donat `hsl(33 100% 96%)`.

**The Amber Mark Rule.** Amber menandai keadaan aktif dan aksen. Amber tidak menjadi warna isi kanvas, dan tidak menggantikan navy pada aksi utama.

## Typography

**Display Font:** Fraunces (Georgia, Times New Roman, serif)
**Body Font:** IBM Plex Sans (system-ui, -apple-system, sans-serif)
**Label/Mono Font:** IBM Plex Mono (ui-monospace, SFMono-Regular, monospace) untuk angka dan ID

**Character:** Tiga keluarga, tiga tugas. Sans untuk semua UI operasional. Mono supaya kolom angka tidak bergeser. Fraunces hanya bila kelas `.font-display` dipasang dengan sengaja.

Bobot sans yang dimuat: 400, 500, 600, 700. Mono: 400 dan 500. `.font-display` mengaktifkan `font-feature-settings: "ss01" 1, "onum" 1`.

### Hierarchy

- **Display** (600, 3rem / `text-5xl`, line-height 1): angka besar editorial pada InsightBand, hero dashboard, dan stat yang memang memakai `.font-display`. Bukan judul halaman.
- **Headline** (600, 1.5rem, line-height 1.3, tracking -0.008em): judul halaman lewat utilitas `h2` pada PageHeader, IBM Plex Sans.
- **Body** (400, 1rem, line-height 1.55): prosa dan teks aplikasi.
- **Control** (500, 0.875rem, line-height 1.5): tombol, input, dan chip ukuran default/sm (`text-body-sm`).
- **Label** (600, 0.6875rem, tracking 0.04em, huruf besar): kepala tabel `.table-polished`.

**The Fraunces Rule.** Fraunces hanya lewat `.font-display` untuk headline editorial. PageHeader dan judul operasional lain tetap IBM Plex Sans.

**The Fixed Rem Rule.** Skala huruf tetap dalam rem, bukan `clamp()` dan bukan skala berbasis viewport.

## Layout

Shell-nya sidebar navy, header yang menempel, dan main kanvas hangat (`.menara-main-scroll`). Dari lebar 48rem ke atas sidebar tetap tampil; di bawahnya sidebar menjadi drawer.

Halaman dashboard memakai salah satu dari tiga anatomi, dan ketiganya tidak dilebur:

- **List:** PageHeader, chip filter bila ada, bar filter, lalu satu DataTableCard. Tidak ada blok KPI terpisah.
- **Ringkasan:** PageHeader, chip filter, InsightBand, lalu tabel. InsightBand hanya di arketipe ini.
- **Kanvas:** PageHeader, filter, lalu SectionCard yang berisi visual (matriks, peta, permukaan sejenis).

Ritme vertikal: kelompok kontrol `0.75rem` (`space-y-3`), lalu `1.5rem` (`space-y-6`) menuju konten. Jarak itu mengelompokkan, bukan sisa.

Tabel menggulung horizontal di dalam wadahnya. Tidak ada penskalaan font mengikuti viewport.

**The Archetype Rule.** List, ringkasan, dan kanvas tetap tiga anatomi. Jangan menjadikan grid kartu pemasaran sebagai kerangka default, dan jangan memasang InsightBand di halaman list.

## Elevation & Depth

Kedalaman utamanya tonal: kanvas hangat, kartu putih, sunken untuk isian dan hover. Bayangan ada, tetapi tipis dan netral (navy sangat transparan), bukan berwarna dan bukan kaca dekoratif.

### Shadow Vocabulary

- **Kartu diam** (`box-shadow: 0 1px 2px 0 rgba(8, 28, 52, 0.06)`): `shadow-elevation-1` pada kartu konten.
- **Tombol utama diam** (`box-shadow: 0 2px 4px 0 rgba(8, 28, 52, 0.06), 0 1px 2px 0 rgba(8, 28, 52, 0.04)`): `shadow-elevation-2`.
- **Tombol utama hover** (`box-shadow: 0 8px 16px -2px rgba(8, 28, 52, 0.08), 0 2px 4px 0 rgba(8, 28, 52, 0.04)`): `shadow-elevation-3`, plus geser 1px ke atas.
- **Overlay** (`box-shadow: 0 16px 32px -4px rgba(8, 28, 52, 0.12), 0 4px 8px -2px rgba(8, 28, 52, 0.06)`): tingkat di atas kartu, untuk menu dan lapisan mengambang.

**The Thin Elevation Rule.** Kartu diam tinggal di elevation-1. Naikkan bayangan untuk overlay atau untuk hover tombol utama, bukan untuk menghias permukaan.

## Shapes

Sudut kontrol mengikuti `rounded-md` (0.375rem). `--radius` aplikasi ditimpa menjadi 0.5rem; itu juga panjang `rounded-lg` pada tombol ukuran besar. Kartu konten `rounded-2xl` (1rem) dengan border halus. Chip ikon `rounded-xl` (0.75rem). Badge dan avatar `rounded-full`. Tab bagian berbentuk kotak, satu bahasa dengan tab design system, bukan pill. Chip filter mengikuti tombol `rounded-md`; pill penuh hanya untuk varian hero satker.

## Components

### Buttons

- **Shape:** sudut kontrol (0.375rem). Ukuran besar memakai 0.5rem.
- **Primary:** isi navy `hsl(211 58% 24%)`, teks `hsl(210 40% 98%)`, tinggi default 2.25rem, padding horizontal 1rem, bayangan elevation-2.
- **Hover / Focus:** hover menggelapkan ke opasitas 0.9, mengangkat 1px, dan memakai elevation-3. Tekan kembali ke elevation-1. Fokus `focus-visible` berupa cincin 2px warna navy dengan offset 2px.
- **Tertiary:** kartu putih, teks utama, border halus. Hover pindah ke sunken dan border tegas.
- **Tinggi lain:** sm 2rem (dipakai FilterChips), lg 2.75rem. Tinggi 1.5rem tidak dipakai untuk kontrol interaktif.

### Chips

- **Style:** FilterChips adalah tautan ukuran sm. Nonaktif: transparan, border halus, teks utama. Aktif: varian nav, isi navy pada opasitas 0.1, teks navy, cincin 1px navy pada opasitas 0.15, `aria-current="page"`.
- **State:** hover chip aktif menaikkan opasitas isi ke 0.15. Hover chip nonaktif memakai sunken.

### Cards / Containers

- **Corner Style:** 1rem.
- **Background:** putih di atas kanvas hangat.
- **Shadow Strategy:** elevation-1 saat diam.
- **Border:** `hsl(30 20% 88%)`.
- **Internal Padding:** 1.5rem pada header dan isi kartu. InsightBand sama, dengan bilah amber 4px di tepi kiri. Jangan menaruh kartu di dalam kartu.

### Inputs / Fields

- **Style:** tinggi 2.25rem, sudut kontrol, border `hsl(30 20% 88%)`, latar transparan, padding 0.25rem 0.75rem, teks kontrol. Placeholder memakai teks tersier. `select` mematikan appearance asli dan memakai chevron di kanan.
- **Focus:** cincin 2px navy, offset 2px.
- **Error / Disabled:** tidak valid memakai border destruktif. Kontrol nonaktif: kursor not-allowed. Tombol dan select aktif memakai kursor pointer.

### Navigation

Sidebar setinggi layar, isi `hsl(210 54% 10%)`, teks `hsl(210 20% 92%)`, border `hsl(210 40% 18%)`. Item: sudut 0.5rem, padding 0.625rem 0.75rem, teks senyap `hsl(210 18% 62%)`. Hover: putih pada opasitas 0.06 dan teks sidebar utama. Aktif: putih pada opasitas 0.1, teks putih, plus bilah amber 3px di kiri. Fokus di dalam sidebar memakai cincin amber, bukan navy terang. Dari 48rem sidebar tetap; di bawahnya drawer.

### InsightBand

Pembuka modul pada arketipe ringkasan saja. Kartu putih, sudut 1rem, elevation-1, bilah kiri amber. Kicker kecil uppercase, angka `text-5xl` Fraunces, kalimat takeaway sans. Bukan gradient gelap hero dashboard.

### Tabel

`.table-polished`: kepala sunken, label 0.6875rem, bobot 600, tracking 0.04em, huruf besar, warna tersier, tinggi baris 2.75rem. Sel body padding 0.75rem 1rem dengan tabular figures. Hover baris `hsl(30 29% 94% / 0.55)` dalam 150ms. Varian rapat mengurangi padding vertikal sel menjadi 0.5rem. Baris kosong tidak berubah saat hover.

## Do's and Don'ts

### Do:

- **Do** pertahankan kanvas `hsl(30 33% 97%)`, kartu putih, border `hsl(30 20% 88%)`, dan elevation-1 pada kartu diam.
- **Do** pakai IBM Plex Sans untuk judul halaman dan IBM Plex Mono atau tabular figures untuk angka.
- **Do** simpan Fraunces pada `.font-display` saja.
- **Do** tandai item navigasi aktif dengan bilah amber di atas navy, bukan dengan bidang amber penuh.
- **Do** pilih satu arketipe — list, ringkasan, atau kanvas — dan ikuti urutan stratanya.
- **Do** kelompokkan kontrol pada 0.75rem dan beri 1.5rem sebelum konten.
- **Do** jaga `--sidebar-muted` lebih redup daripada teks sidebar utama.

### Don't:

- **Don't** susun halaman sebagai grid kartu yang identik.
- **Don't** menaruh kartu di dalam kartu.
- **Don't** memakai gradient dekoratif, blob, atau ilustrasi abstrak pada permukaan operasional.
- **Don't** memasang hero besar atau InsightBand pada halaman list.
- **Don't** memakai Fraunces untuk PageHeader atau judul operasional.
- **Don't** menyampaikan status hanya lewat warna.
- **Don't** mengulang eyebrow huruf besar ber-tracking di atas setiap bagian.
