/**
 * Fitur `login-peran`: login lewat form, mendarat di halaman sesuai peran,
 * akun nonaktif ditolak. Tanpa storageState: form login itu sendiri yang diuji.
 */
import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "../../../../prisma/akun-uji";
import { masuk } from "../../../../e2e/langkah";
import { Bukti } from "./bukti";

test("login-peran: admin ke /dashboard, pegawai ke /saya, nonaktif ditolak", async ({ browser }) => {
  const bukti = new Bukti("login-peran");
  const kasus = [
    { email: "admin@test.local", mendarat: "/dashboard", nama: "Uji Admin" },
    { email: "pegawai@test.local", mendarat: "/saya", nama: "Uji Pegawai" },
  ];
  for (const [i, { email, mendarat, nama }] of kasus.entries()) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await masuk(page, email, TEST_PASSWORD);
    await expect(page).toHaveURL((url) => url.pathname === mendarat);
    await expect(page.getByRole("complementary", { name: "Navigasi utama" }).getByText(nama, { exact: true })).toBeVisible();
    await bukti.layar(page, `0${i + 1}-${email.split("@")[0]}`);
    await context.close();
  }

  const context = await browser.newContext();
  const page = await context.newPage();
  await masuk(page, "nonaktif@test.local", TEST_PASSWORD);
  await expect(page.getByText("Email atau password salah")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await bukti.layar(page, "03-nonaktif", page.locator("body"));
  await context.close();

  await bukti.db(
    "04-akun",
    "SELECT email, active_role, is_active FROM users WHERE email = ANY($1) ORDER BY email",
    [["admin@test.local", "pegawai@test.local", "nonaktif@test.local"]],
  );
});
