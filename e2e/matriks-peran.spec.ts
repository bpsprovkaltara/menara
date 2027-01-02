/**
 * Smoke matriks peran: tiap akun uji membuka halaman utamanya lalu ditolak
 * (di-redirect `requirePageRole`) saat membuka halaman milik peran lain.
 */
import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "../prisma/akun-uji";
import { periksaAksesibilitas } from "./aksesibilitas";
import { berkasStatus, masuk } from "./langkah";
import { CATATAN_DUA, CATATAN_SATU, PEGAWAI_UJI } from "./data-riwayat-tim";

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
const PETUGAS = "/layanan/petugas";
for (const email of ["superadmin@test.local", "admin@test.local"]) {
  test.describe(`${email} petugas layanan`, () => {
    test.use({ storageState: berkasStatus(email) });

    test("membuka halaman dan melihat daftar kosong per satker", async ({ page }) => {
      await page.goto(PETUGAS);
      await expect(page).toHaveURL((url) => url.pathname === PETUGAS);
      await expect(page.getByRole("heading", { name: "Petugas Layanan" })).toBeVisible();
      await expect(page.getByText("Belum ada petugas", { exact: true }).first()).toBeVisible();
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

// Panel riwayat tim: admin melihat semua, pegawai hanya miliknya, KEPALA tidak punya halaman profil.
const PROFIL_SATU = `/pegawai/${PEGAWAI_UJI.statistisiMuda}`;
for (const email of ["superadmin@test.local", "admin@test.local"]) {
  test.describe(`${email} riwayat tim`, () => {
    test.use({ storageState: berkasStatus(email) });

    test("profil menampilkan riwayat, catatan, status dan asal sebagai teks, tanpa baris dihapus", async ({ page }) => {
      await page.goto(PROFIL_SATU);
      const panel = page.getByTestId("riwayat-tim");
      await expect(panel.getByText("Tim Sintetis Satu")).toBeVisible();
      await expect(panel.getByText("Ketua", { exact: true })).toBeVisible();
      await expect(panel.getByText("01 Jan 2026 – 31 Des 2026")).toBeVisible();
      await expect(panel.getByText("SESUAI")).toBeVisible();
      await expect(panel.getByText("KIPAPP")).toBeVisible();
      await expect(panel.getByText(CATATAN_SATU)).toBeVisible();
      await expect(panel.getByText(/Sinkron terakhir: (?!belum pernah)/)).toBeVisible();
      await expect(panel.getByText("Tim Dihapus Sumber")).toHaveCount(0);
      await periksaAksesibilitas(page);
    });
  });
}
const SAYA_RIWAYAT: Array<[string, string, string, string]> = [
  ["pegawai@test.local", "Tim Sintetis Satu", CATATAN_SATU, CATATAN_DUA],
  ["pegawai2@test.local", "Tim Sintetis Dua", CATATAN_DUA, CATATAN_SATU],
];
for (const [email, tim, miliknya, bukan] of SAYA_RIWAYAT) {
  test.describe(`${email} riwayat tim`, () => {
    test.use({ storageState: berkasStatus(email) });

    test("halaman saya menampilkan riwayat dan catatan sendiri saja", async ({ page }) => {
      await page.goto("/saya");
      const panel = page.getByTestId("riwayat-tim");
      await expect(panel.getByText(tim)).toBeVisible();
      await expect(panel.getByText(miliknya)).toBeVisible();
      await expect(page.getByText(bukan)).toHaveCount(0);
      await periksaAksesibilitas(page);
    });
  });
}

test.describe("kepala@test.local riwayat tim", () => {
  test.use({ storageState: berkasStatus("kepala@test.local") });

  test("profil pegawai tidak terbuka dan catatan tidak sampai ke klien", async ({ page }) => {
    await page.goto(PROFIL_SATU);
    await expect(page).toHaveURL((url) => url.pathname === "/dashboard");
    await expect(page.getByText(CATATAN_SATU)).toHaveCount(0);
  });

  test("daftar menautkan ke detail unit sendiri; id tak dikenal 404", async ({ page }) => {
    await page.goto("/kepala/pegawai");
    await page.getByRole("link", { name: "Nadya Prameswari" }).first().click();
    await expect(page).toHaveURL((url) => url.pathname.startsWith("/kepala/pegawai/"));
    const panel = page.getByTestId("riwayat-tim");
    await expect(panel.getByText("Tim Sintetis Satu")).toBeVisible();
    await expect(panel.getByText(CATATAN_SATU)).toBeVisible();
    await periksaAksesibilitas(page);

    // Streaming (loading.tsx) membuat status 200; yang dijamin adalah tampilan 404 tanpa panel.
    await page.goto("/kepala/pegawai/00000000-0000-0000-0000-00000000dead");
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await expect(page.getByTestId("riwayat-tim")).toHaveCount(0);
  });
});

test.describe("peran lain tidak membuka /kepala/pegawai/[id]", () => {
  for (const email of ["admin@test.local", "pegawai@test.local"]) {
    test.describe(email, () => {
      test.use({ storageState: berkasStatus(email) });

      test("dialihkan", async ({ page }) => {
        await page.goto(`/kepala/pegawai/${PEGAWAI_UJI.statistisiMuda}`);
        await expect(page).not.toHaveURL((url) => url.pathname.startsWith("/kepala/"));
      });
    });
  }
});

test("tamu melihat halaman depan lalu menuju login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rencanakan orangnya sebelum kursinya kosong." })).toBeVisible();
  // Tombol hero muncul paling akhir; tunggu gerak masuknya selesai sebelum axe.
  await expect(page.getByRole("link", { name: "Masuk ke Menara" }).first().locator("..")).toHaveCSS("opacity", "1");
  await periksaAksesibilitas(page);
  await page.getByRole("link", { name: "Masuk ke Menara" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Masuk ke Menara" })).toBeVisible();
  await periksaAksesibilitas(page);
});

test("akun nonaktif tidak bisa masuk", async ({ page }) => {
  await masuk(page, "nonaktif@test.local", TEST_PASSWORD);
  await expect(page.getByText("Email atau password salah")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test.describe("sidebar bertingkat mengikuti peran dan sinkronisasi tautan konten", () => {
  test.use({ storageState: berkasStatus("admin@test.local") });

  test("ADMIN: Kepegawaian sejajar, proses bertingkat, tautan Ringkasan KP memindahkan item aktif", async ({ page }) => {
    await page.goto("/kenaikan-pangkat");
    const sidebar = page.locator("aside").first();

    // K3: Kepegawaian tetap sejajar.
    await expect(sidebar.getByRole("link", { name: "Pegawai", exact: true })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Unit Kerja", exact: true })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Status Data", exact: true })).toBeVisible();

    // Kenaikan Pangkat otomatis terbuka dan Ringkasan aktif.
    await expect(sidebar.getByRole("button", { name: "Kenaikan Pangkat" })).toHaveAttribute("aria-expanded", "true");
    await expect(sidebar.getByRole("link", { name: "Ringkasan", exact: true })).toHaveAttribute("aria-current", "page");

    // Klik tautan di konten halaman utama -> item aktif di sidebar ikut berpindah ke Usulan KP.
    await page.locator('main a[href="/kenaikan-pangkat/usulan?status=SIAP_USUL"]').click();
    await expect(page).toHaveURL(/\/kenaikan-pangkat\/usulan\?status=SIAP_USUL$/);
    await expect(sidebar.getByRole("link", { name: "Usulan KP", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("sidebar diciutkan: ikon modul membuka menu sub-halaman", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Tutup sidebar" }).click();
    await page.locator("aside").first().getByRole("button", { name: "Perencanaan" }).click();
    await page.getByRole("menu").getByRole("menuitem", { name: "Formasi & Penempatan" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/perencanaan/peta-jabatan");
  });

  test("ponsel: modul di laci navigasi terbuka dan sub-halamannya menutup laci", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Buka menu" }).click();
    const laci = page.getByRole("dialog", { name: "Navigasi" });
    await laci.getByRole("button", { name: "Mutasi & Tugas Belajar" }).click();
    await laci.getByRole("link", { name: "Profil per Pegawai" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/mutasi/pegawai");
    await expect(laci).toBeHidden();
  });
});

test.describe("KEPALA: anak Perencanaan terfilter sesuai peran", () => {
  test.use({ storageState: berkasStatus("kepala@test.local") });

  test("KEPALA hanya melihat sub-halaman Perencanaan yang diizinkan", async ({ page }) => {
    await page.goto("/perencanaan/proyeksi");
    const sidebar = page.locator("aside").first();
    await expect(sidebar.getByRole("button", { name: "Perencanaan" })).toHaveAttribute("aria-expanded", "true");
    // Proyeksi adalah tab di bawah menu Rencana & Proyeksi.
    await expect(sidebar.getByRole("link", { name: "Rencana & Proyeksi", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Kondisi Formasi", exact: true })).toHaveAttribute("href", "/kepala/abk");
    await expect(sidebar.getByRole("link", { name: "Formasi & Penempatan", exact: true })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Referensi ABK", exact: true })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Kondisi ABK", exact: true })).toHaveCount(0);
  });
});
