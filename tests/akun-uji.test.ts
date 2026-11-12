import { describe, expect, it } from "bun:test";
import { AKUN_UJI, TEST_PASSWORD, akunWorker, alasanTolakSeedUji } from "../prisma/akun-uji";

describe("guard seed akun uji", () => {
  it.each([
    "postgresql://u@localhost:5432/menara",
    "postgresql://u@localhost:5432/menara_dev",
    "postgresql://u@localhost:5432/menara_fitur_dev",
    "postgresql://u@localhost:5432/menara_main_test?schema=public",
  ])("mengizinkan %s", (url) => {
    expect(alasanTolakSeedUji({ NODE_ENV: "development", DATABASE_URL: url })).toBeNull();
  });

  it("menolak NODE_ENV=production walau nama DB sah", () => {
    expect(alasanTolakSeedUji({ NODE_ENV: "production", DATABASE_URL: "postgresql://u@localhost:5432/menara" })).toBe(
      "NODE_ENV=production",
    );
  });

  it.each(["menara_prod", "menara_production", "kinara", "menara_test_backup", "Menara_dev"])(
    "menolak nama DB %s",
    (nama) => {
      expect(alasanTolakSeedUji({ DATABASE_URL: `postgresql://u@localhost:5432/${nama}` })).toContain(nama);
    },
  );

  it.each([
    "postgresql://menara:x@db:5432/menara",
    "postgresql://u@menara-db.internal:5432/menara_dev",
    "postgresql://u@localhost:5432/menara?host=produksi.example.com",
  ])("menolak host non-lokal walau nama DB sah: %s", (url) => {
    expect(alasanTolakSeedUji({ DATABASE_URL: url })).toContain("bukan localhost");
  });

  it("menolak DATABASE_URL kosong atau rusak", () => {
    expect(alasanTolakSeedUji({})).toBe("DATABASE_URL kosong");
    expect(alasanTolakSeedUji({ DATABASE_URL: "bukan url" })).toBe("DATABASE_URL tidak valid");
  });
});

describe("fixture akun uji", () => {
  it("satu akun per peran plus akun negatif, sandi seragam", () => {
    expect(TEST_PASSWORD).toBe("Test1234!");
    expect(AKUN_UJI.map((a) => a.email)).toEqual([
      "superadmin@test.local",
      "admin@test.local",
      "kepala@test.local",
      "pegawai@test.local",
      "pegawai2@test.local",
      "nonaktif@test.local",
      "tanpaunit@test.local",
    ]);
    expect(AKUN_UJI.every((a) => a.nama.startsWith("Uji "))).toBe(true);
    expect(new Set(AKUN_UJI.map((a) => a.id)).size).toBe(AKUN_UJI.length);
  });

  it("pegawai2 berperan sama dengan pegawai tetapi tertaut pegawai lain", () => {
    const pegawai = AKUN_UJI.find((a) => a.email === "pegawai@test.local")!;
    const pegawai2 = AKUN_UJI.find((a) => a.email === "pegawai2@test.local")!;
    expect(pegawai2.peran).toBe(pegawai.peran);
    expect(pegawai2.pegawai).not.toBe(pegawai.pegawai);
  });

  it("nonaktif tidak aktif, tanpaunit tanpa pegawai", () => {
    expect(AKUN_UJI.find((a) => a.email === "nonaktif@test.local")!.aktif).toBe(false);
    expect(AKUN_UJI.find((a) => a.email === "tanpaunit@test.local")!.pegawai).toBeNull();
  });
});

describe("akun worker", () => {
  const admin = AKUN_UJI.find((a) => a.email === "admin@test.local")!;
  const runId = "0123456789abcdef";

  it("suffix berbeda memakai peran yang sama dan identitas terpisah", () => {
    const a = akunWorker(admin, { runId, worker: "a" });
    const b = akunWorker(admin, { runId, worker: "b" });
    expect(a.peran).toBe("ADMIN");
    expect(b.peran).toBe(a.peran);
    expect(a.aktif).toBe(true);
    expect(a.pegawai).toBeNull();
    expect(a.email).toBe("admin+0123456789abcdef-a@test.local");
    expect(a.email).not.toBe(b.email);
    expect(a.id).not.toBe(b.id);
    expect(a.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(akunWorker(admin, { runId, worker: "a" }).id).toBe(a.id);
    expect(AKUN_UJI.find((akun) => akun.email === "admin@test.local")).toEqual(admin);
  });

  it("bukti negatif: suffix yang sama adalah satu identitas yang bisa saling timpa", () => {
    const pertama = akunWorker(admin, { runId, worker: "sama" });
    const kedua = akunWorker(admin, { runId, worker: "sama" });
    const tulisan = new Map<string, string>();
    tulisan.set(pertama.email, "nilai worker pertama");
    tulisan.set(kedua.email, "nilai worker kedua");
    expect(pertama.email).toBe(kedua.email);
    expect(tulisan.get(pertama.email)).toBe("nilai worker kedua");
  });

  it.each([
    { runId: "pendek", worker: "a" },
    { runId, worker: "A" },
    { runId, worker: "" },
  ])("menolak identitas %j", (pemilik) => {
    expect(() => akunWorker(admin, pemilik)).toThrow("ditolak");
  });
});
