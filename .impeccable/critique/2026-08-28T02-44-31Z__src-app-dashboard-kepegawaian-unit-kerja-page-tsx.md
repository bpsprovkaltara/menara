---
target: unit-kerja (bagan pohon organisasi)
total_score: 26
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
p2_count: 2
timestamp: 2026-08-28T02-44-31Z
slug: src-app-dashboard-kepegawaian-unit-kerja-page-tsx
---
# Critique — Unit Kerja (Bagan Pohon Organisasi)

Target: `src/app/(dashboard)/(kepegawaian)/unit-kerja/page.tsx` + `pohon-unit-kerja-view.tsx`

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Seleksi di daftar & panel tidak menggema ke bagan (dan sebaliknya) |
| 2 | Match System / Real World | 3 | Domain kuat, tapi "Slot: …" dan "Node terpilih" bocor jargon |
| 3 | User Control and Freedom | 3 | roam + expandAndCollapse + details OK; tak ada collapse-all / switcher tahun |
| 4 | Consistency and Standards | 2 | Baris StatCard langgar arketipe Kanvas; font-display di header operasional; cabang `<dl>` tak selaras |
| 5 | Error Prevention | 3 | Non-destruktif; param `?tahun=` mati jadi silent trap |
| 6 | Recognition Rather Than Recall | 2 | 5 warna node tanpa legenda — encoding tak pernah dijelaskan |
| 7 | Flexibility and Efficiency | 3 | Deep-link + global search kuat; tak ada cari/filter on-page |
| 8 | Aesthetic and Minimalist Design | 2 | Pohon dirender 2x; 3 angka dinyatakan 4x — redundansi |
| 9 | Error Recovery | 3 | Drift / "Belum ditetapkan" / LUAR_FORMASI bagus; ikon drift title-only |
| 10 | Help and Documentation | 2 | Tak ada legenda, tak ada definisi "slot", "Node terpilih" bahasa dev |
| **Total** | | **26/40** | **Acceptable** |

## Design Specificity Verdict

**LLM:** Menara-authored di chrome (kartu, badge, tautan) dan copy (drift, pita, luar formasi, tautan Peta Jabatan) — bagian yang tak bisa dibawa SaaS lain. Tapi identitas berhenti di tepi bagan: ECharts `orthogonal/orient:LR` stok, lima titik warna misterius tanpa legenda, jadi pusat layar yang paling harusnya "Menara" justru membaca seperti plugin org-chart generik.

**Deterministic scan:** `detect.mjs` exit 0, `[]` — nol temuan mekanis. Artinya masalah di halaman ini bersifat heuristik/semantik (legenda, arketipe, redundansi, jargon), bukan pelanggaran a11y yang bisa ditangkap linter struktural. Browser tak dijalankan (dev server mati, halaman auth-gated) — jadi tidak ada overlay visual; temuan murni dari pembacaan sumber.

## Overall Impression

Halaman ini punya domain-model yang kuat dan aksesibilitas yang dipikirkan sungguhan, tapi "terlalu banyak" — pohon yang sama dua kali, tiga angka empat kali, lima warna tanpa kunci. Kesempatan terbesar: memilih satu representasi utama dan menjadikan bagan benar-benar terbaca, bukan dekorasi.

## What's Working

- **Panel detail yang domain-authored** — cabang SATKER/PITA/FORMASI/PEGAWAI/LUAR_FORMASI, semantik drift, tautan "Kelola penetapan kepala di Peta Jabatan" adalah muatan institusi, bukan pola SaaS.
- **Aksesibilitas yang nyata** — `animation:false` saat reduced-motion, `aria-label` data-rich pada chart, `sr-only` non-warna, kontrak anchor `/unit-kerja#unit-<id>` tersambung global search.
- **Progressive disclosure** — `initialTreeDepth:1`, expand/collapse, `<details>` non-satker collapse default, panel detail sticky.

## Priority Issues

1. **[P1] Baris StatCard melanggar arketipe Kanvas.** `page.tsx` merender 4 `StatCard`; DESIGN.md menetapkan StatCard hanya untuk arketipe Ringkasan, Kanvas menaruh angka di `SectionCard.headerExtra` — dan `PageHeader.description` sudah menyebut angka yang sama. → Hapus grid; lipat angka ke strip `headerExtra` Bagan, atau biarkan `PageHeader` saja yang membawa ringkasan. *(layout / distill)*

2. **[P1] Encoding warna bagan tanpa legenda.** `--chart-1..5` dipetakan ke SATKER/PITA/FORMASI/PEGAWAI/LUAR_FORMASI tapi tak ada kunci — informasi utama bagan tak terbaca. → Tambah baris legenda (chip + label per kind) di header kartu Bagan, atau ikat warna ke daftar `<details>` agar dua view berbagi kosakata. *(clarify / colorize)*

3. **[P1] Pohon dirender dua kali.** Bagan (chart 560px) + "Daftar unit kerja" (pohon `<details>` penuh) bertumpuk; bagi pengguna mouse keduanya duplikat 100% dan memaksa rekonsiliasi dua view. → Jadikan daftar fallback sejati: collapse default dengan disclosure "Versi daftar (aksesibel)", atau daftar jadi utama dan bagan jadi toggle "Lihat bagan". *(distill)*

4. **[P2] `font-display` di header operasional.** `titleClassName="font-display"` pada "Unit Kerja" melanggar aturan Fraunces (headline editorial saja; header operasional IBM Plex Sans). → Hapus kelas. *(layout)*

5. **[P2] Bagan bermusuhan di 390px, fallback mobile terkubur.** `min-w-[640px]` dalam `overflow-x-auto`, tree LR 560px, dan daftar aksesibel ada di bawahnya. → Sembunyikan/collapse bagan di bawah `lg`, atau render daftar lebih dulu di viewport sempit. *(adapt)*

## Persona Red Flags

**Alex (operator HR power-user):** membaca 3 angka yang sama 4x (header, StatCard, aria-label chart, deskripsi daftar); tak bisa mengurai warna (tanpa legenda); StatCard "Luar Formasi" jalan buntu — hitungan beraksen warning tanpa klik-untuk-lihat siapa.

**Sam (keyboard/SR):** chart `role="img"` non-fokus — satu-satunya jalurnya daftar, tapi `PilihBaris` pakai `aria-current` pada `<button>` (seharusnya `aria-pressed`) dan `<summary>` tak punya `aria-current`, jadi Sam tak tahu satker mana terpilih; penjelasan drift hanya di `title` (hover-only) + `sr-only` — pengguna keyboard awas hanya melihat segitiga amber tanpa makna; target sentuh `px-2 py-1` (~28px) di bawah 44px.

## Minor Observations

- `"Node terpilih"` dan `"Slot: …"` bocor jargon; "Slot" hardcoded English, bukan pasangan `dt/dd`.
- Lima cabang `<dl>` tak selaras: `dd` PEGAWAI `text-right`, FORMASI/SATKER kiri; blok "Kepala satker" meninggalkan `dl`.
- `tahunTersedia` dikembalikan use case tapi tak pernah dirender; `?tahun=` param tersembunyi tanpa UI.
- Deep-link scroll (`scroll-mt-24`) tapi tak menyeleksi/menyorot baris (`:target` styling absen).
- Tak ada loading state chart — flash saat `getComputedStyle` di `useEffect`, tanpa `PageSkeleton`.
- Tooltip `triggerOn:"mousemove"` — hilang di tablet (tak ada setara sentuh).
- Empty state `illustration="search"` di halaman tanpa pencarian — metafora kaca pembesar untuk "belum ada data".

## Questions to Consider

1. Kalau lima warna itu load-bearing, kenapa tak ada legenda — apakah bagan memang dekorasi dan daftar `<details>` produk sebenarnya?
2. Halaman ini membawa 4 KPI yang dimiliki arketipe Ringkasan — apakah salah-filing sebagai Kanvas, dan lebih kuat sebagai Ringkasan (InsightBand + tree sebagai SectionCard)?
3. Kenapa terima chart min-640px horizontal-scroll di baseline 390px saat daftar sudah membawa cerita aksesibel & mobile?
