# Peta fitur Menara

Sumber terawat untuk memverifikasi perilaku Menara dari sisi pengguna. Baca
indeks ini sebelum menyetir aplikasi, lalu pakai berkas fitur sebagai resep.
Perintah launch, doctor, drive, dan cleanup ada di [SKILL.md](../SKILL.md).

## Prasyarat dasar

- Instance dari `scripts/verify.ts launch` di checkout ini; `doctor` lulus
  kecuali `auth` sebelum drive pertama.
- DB `menara_<slug>_verify_test` berisi seed demo dan akun uji
  (`prisma/akun-uji.ts`, sandi `Test1234!`, lihat
  [docs/testing.md](../../../../docs/testing.md)).
- Data demo seed: 3 pegawai (Aulia Rahman dan Nadya Prameswari di BPS
  Provinsi, Rizki Fadilah di Malinau), 6 satker, dan 3 formasi ABK sintetis tahun 2025–2027.
- Tidak pernah menyetir instance yang tidak dimulai launch checkout ini.

## Konvensi menyetir

- Mulai setiap resep dari state seed, kecuali prasyaratnya berkata lain.
- Pegangan: role dan accessible name. Pengecualian ditulis di Gotchas fitur.
- Tunggu state (web-first assertion, `expect.poll`), bukan sleep.
- Mutasi memakai nama unik per run; cleanup men-drop DB verify.

## Bukti dan laporan skip

- Rekam aksi pengguna dan state hasilnya, bukan hanya layar akhir.
- Bukti UI: screenshot dan ARIA snapshot. Bukti mutasi: query DB baca-saja
  atas baris yang ditulis.
- Semua bukti di `test-results/verify/<feature-id>/` dengan `run.json`
  (commit, BUILD_ID, URL).
- Jalur yang tidak tercapai dilaporkan bersama perintah yang dicoba dan
  prasyarat yang tidak terpenuhi. Jangan melaporkan jalur yang dilewati
  sebagai terverifikasi lewat jalur lain.

## Kontrak berkas fitur

Tiap berkas fitur dibuka H1 dan satu paragraf perilaku yang terlihat
pengguna, lalu tepat empat H2 berurutan: `Sub-features`,
`How to get to it (user POV)`, `Driving it with Playwright`, `Gotchas`.
`Driving it with Playwright` dibuka `Preconditions:`.

## Fitur

| ID | Berkas | Journey | Peran |
|---|---|---|---|
| `login-peran` | [Login dan halaman peran](./login-peran.md) | `journeys/login-peran.spec.ts` | admin, pegawai, nonaktif |
| `pegawai` | [Daftar dan detail pegawai](./pegawai.md) | `journeys/pegawai.spec.ts` | ADMIN |
| `unit-kerja` | [Pohon unit kerja](./unit-kerja.md) | `journeys/unit-kerja.spec.ts` | ADMIN |
| `abk-kepala` | [Kondisi ABK unit](./abk-kepala.md) | `journeys/abk-kepala.spec.ts` | KEPALA |
| `abk-konflik` | [Konflik ABK dan koreksi](./abk-konflik.md) | `journeys/abk-konflik.spec.ts` | ADMIN |
| `sync-api` | [Sync API baca pegawai](./sync-api.md) | `journeys/sync-api.spec.ts` | SUPER_ADMIN + konsumen API |
| `pegawai-import` | [Impor daftar pegawai](./pegawai-import.md) | `journeys/pegawai-import.spec.ts` | ADMIN + SUPER_ADMIN |

Journey `abk-konflik` memakai instance baru dari `VERIFY_REFERENCE_ONLY=1 .claude/skills/verify-menara/scripts/verify.ts launch`: referensi dan akun uji, tanpa pegawai/ABK demo. Jangan menjalankannya pada instance default atau melonggarkan guard dataset demo.
