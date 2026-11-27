/**
 * Smoke matriks peran: tiap akun uji membuka halaman utamanya lalu ditolak
 * (di-redirect `requirePageRole`) saat membuka halaman milik peran lain.
 */
import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "../prisma/akun-uji";
import { periksaAksesibilitas } from "./aksesibilitas";
import { berkasStatus, masuk } from "./langkah";

interface Baris {
  email: string;
  utama: string;
  judul: string;
  asing: string;
  /** Tujuan redirect: `/dashboard`, lalu PEGAWAI diteruskan ke `/saya`. */
  mendarat: string;
  /** Teks yang tidak boleh tampil di halaman utama. */
  tanpa?: string;
}

const MATRIKS: Baris[] = [
  { email: "superadmin@test.local", utama: "/sistem/pengguna", judul: "Kelola Pengguna", asing: "/saya", mendarat: "/dashboard" },
  { email: "admin@test.local", utama: "/pegawai", judul: "Pegawai", asing: "/sistem/pengguna", mendarat: "/dashboard" },
  { email: "kepala@test.local", utama: "/kepala/pegawai", judul: "Pegawai Unit Saya", asing: "/sistem/pengguna", mendarat: "/dashboard", tanpa: "Belum ada data dalam lingkup Anda" },
  { email: "pegawai@test.local", utama: "/saya", judul: "Data Saya", asing: "/pegawai", mendarat: "/saya" },
  { email: "pegawai2@test.local", utama: "/saya", judul: "Data Saya", asing: "/pegawai", mendarat: "/saya" },
  { email: "tanpaunit@test.local", utama: "/saya", judul: "Akun belum ditautkan", asing: "/pegawai", mendarat: "/saya" },
];

for (const baris of MATRIKS) {
  test.describe(baris.email, () => {
    test.use({ storageState: berkasStatus(baris.email) });

    test(`membuka ${baris.utama} dan ditolak di ${baris.asing}`, async ({ page }) => {
      await page.goto(baris.utama);
      await expect(page).toHaveURL((url) => url.pathname === baris.utama);
      await expect(page.getByText(baris.judul, { exact: true }).first()).toBeVisible();
      await periksaAksesibilitas(page);

      await page.goto(baris.asing);
      await expect(page).toHaveURL((url) => url.pathname === baris.mendarat);
    });

    // Cabang di tingkat describe, bukan di dalam test: tiap test menegaskan hal yang sama setiap run.
    const tanpa = baris.tanpa;
    if (tanpa) {
      test(`${baris.utama} tidak menampilkan "${tanpa}"`, async ({ page }) => {
        await page.goto(baris.utama);
        await expect(page.getByText(baris.judul, { exact: true }).first()).toBeVisible();
        await expect(page.getByText(tanpa)).toHaveCount(0);
      });
    }
  });
}

// Daftar petugas layanan menentukan hak baca tiket: hanya admin yang boleh membukanya.
const PETUGAS = "/petugas-layanan";
for (const email of ["superadmin@test.local", "admin@test.local"]) {
  test.describe(`${email} petugas layanan`, () => {
    test.use({ storageState: berkasStatus(email) });
    test("membuka halaman dan melihat daftar kosong per satker", async ({ page }) => {
      await page.goto(PETUGAS);
      await expect(page).toHaveURL((url) => url.pathname === PETUGAS);
      await expect(page.getByRole("heading", { name: "Petugas Layanan" })).toBeVisible();
      await expect(page.getByText("Belum ada petugas layanan.").first()).toBeVisible();
      await periksaAksesibilitas(page);
    });
  });
}
for (const email of ["kepala@test.local", "pegawai@test.local"]) {
  test.describe(`${email} petugas layanan`, () => {
    test.use({ storageState: berkasStatus(email) });
    test("ditolak di halaman dan API", async ({ page }) => {
      await page.goto(PETUGAS);
      await expect(page).not.toHaveURL((url) => url.pathname === PETUGAS);
      expect((await page.request.get("/api/v1/petugas-layanan")).status()).toBe(403);
    });
  });
}

// Halaman status sinkronisasi tim dari Kinara: admin saja. Env uji tanpa Kinara, jadi "belum dikonfigurasi".
const SINKRON = "/sistem/sinkronisasi-tim";
for (const email of ["superadmin@test.local", "admin@test.local"]) {
  test.describe(`${email} sinkronisasi tim`, () => {
    test.use({ storageState: berkasStatus(email) });
    test("membuka status dan melihat sinkronisasi belum dikonfigurasi", async ({ page }) => {
      await page.goto(SINKRON);
      await expect(page).toHaveURL((url) => url.pathname === SINKRON);
      await expect(page.getByRole("heading", { name: "Sinkronisasi Tim dari Kinara" })).toBeVisible();
      await expect(page.getByText("Sinkronisasi belum dikonfigurasi.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Sinkronkan sekarang" })).toBeDisabled();
      await periksaAksesibilitas(page);
      // Tanpa konfigurasi, pemicu API menolak tanpa panggilan keluar.
      expect((await page.request.post("/api/v1/sinkronisasi-tim")).status()).toBe(409);
    });
  });
}
for (const email of ["kepala@test.local", "pegawai@test.local"]) {
  test.describe(`${email} sinkronisasi tim`, () => {
    test.use({ storageState: berkasStatus(email) });
    test("ditolak di halaman dan API", async ({ page }) => {
      await page.goto(SINKRON);
      await expect(page).not.toHaveURL((url) => url.pathname === SINKRON);
      expect((await page.request.get("/api/v1/sinkronisasi-tim")).status()).toBe(403);
      expect((await page.request.post("/api/v1/sinkronisasi-tim")).status()).toBe(403);
    });
  });
}

test("akun nonaktif tidak bisa masuk", async ({ page }) => {
  await masuk(page, "nonaktif@test.local", TEST_PASSWORD);
  await expect(page.getByText("Email atau password salah")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
