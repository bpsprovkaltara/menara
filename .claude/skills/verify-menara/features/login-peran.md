# Login dan halaman peran

Pengguna masuk lewat form email dan sandi, lalu mendarat di halaman sesuai
peran aktifnya: ADMIN ke `/dashboard`, PEGAWAI diteruskan ke `/saya`. Akun
nonaktif ditolak dengan pesan yang sama seperti sandi salah.

## Sub-features

- `login-form` mengirim email dan sandi lewat form `/login`.
- `login-landing` mengarahkan ke halaman utama peran.
- `login-nonaktif` menolak akun nonaktif tanpa membocorkan alasannya.
- `login-identitas` menampilkan nama dan peran di sidebar.

## How to get to it (user POV)

- Buka URL mana pun tanpa sesi; aplikasi mengarahkan ke `/login`.
- Buka `/login` langsung.

## Driving it with Playwright

Preconditions:

- Instance verify sehat (`doctor`).
- Akun `admin@test.local`, `pegawai@test.local`, `nonaktif@test.local` dari seed.
- Context browser baru tanpa storage state.

- **Isi form.** Panggil `masuk(page, email, TEST_PASSWORD)` dari
  `e2e/langkah.ts`: `getByLabel("Email")`, `getByLabel("Password",
  { exact: true })`, lalu `getByRole("button", { name: "Masuk", exact: true })`.
- **Landing ADMIN.** URL berpath `/dashboard`; `getByRole("complementary",
  { name: "Navigasi utama" })` memuat teks `Uji Admin`.
- **Landing PEGAWAI.** URL berpath `/saya`; sidebar memuat `Uji Pegawai`.
- **Nonaktif.** Teks `Email atau password salah` tampil dan URL tetap
  `/login`.
- **Bukti.** `bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g login-peran`.
  Hasil: `01-admin`, `02-pegawai`, `03-nonaktif` (`.png` dan `.aria.yml`)
  serta `04-akun.db.json` (`active_role`, `is_active` ketiga akun).

## Gotchas

- Login tidak menulis kolom yang dapat diperiksa; bukti DB hanya menegaskan
  state akun yang diuji (peran aktif, nonaktif).
- Akun bootstrap `admin@menara.dev` juga ada di seed. Jangan memakainya untuk
  bukti; pakai akun `@test.local`.
- Matriks penolakan per peran sudah di `e2e/matriks-peran.spec.ts`; journey ini
  tidak mengulanginya.
