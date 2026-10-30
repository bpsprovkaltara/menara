/** Setup project: login UI sekali per akun uji aktif, simpan storageState. */
import { expect, test as setup } from "@playwright/test";
import { AKUN_UJI, TEST_PASSWORD } from "../prisma/akun-uji";
import { berkasStatus, masuk } from "./langkah";

for (const akun of AKUN_UJI.filter((a) => a.aktif)) {
  setup(`login ${akun.email}`, async ({ page }) => {
    await masuk(page, akun.email, TEST_PASSWORD);
    await expect(page).not.toHaveURL(/\/login/);
    await page.context().storageState({ path: berkasStatus(akun.email) });
  });
}
