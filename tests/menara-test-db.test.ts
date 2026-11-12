import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "bun:test";
import {
  hashMigrasi,
  type KlienAdmin,
  namaDatabaseUji,
  pastikanNamaDatabaseUji,
  hapusDatabaseUjiLokal,
  siapkanDatabaseUji,
  siapkanDatabaseUjiLokal,
  slugWorktree,
  urlServerUji,
} from "./helpers/menara-test-db";

const SERVER = new URL("postgresql://uji@localhost:5432/");

function klienPalsu(komentarTemplat: string | null = null) {
  const sql: string[] = [];
  const admin: KlienAdmin = {
    query: vi.fn(async (teks: string) => {
      sql.push(teks);
      return { rows: teks.startsWith("SELECT") && komentarTemplat ? [{ komentar: komentarTemplat }] : [] };
    }),
  };
  return { admin, sql };
}

describe("guard nama database uji", () => {
  it.each(["menara", "menara_dev", "menara_main_dev", "Menara_main_test", 'menara_x_test"; DROP', "test"])(
    "menolak %s",
    (nama) => {
      expect(() => pastikanNamaDatabaseUji(nama)).toThrow("ditolak");
    },
  );

  it("menerima nama berakhiran _test", () => {
    expect(pastikanNamaDatabaseUji("menara_main_test")).toBe("menara_main_test");
  });

  it("menolak nama tanpa _test sebelum query pertama dikirim", async () => {
    const { admin } = klienPalsu();
    const migrasi = vi.fn();
    await expect(
      siapkanDatabaseUji({ server: SERVER, slug: "Bukan-Snake", admin, hash: "h", migrasi }),
    ).rejects.toThrow("ditolak");
    expect(admin.query).not.toHaveBeenCalled();
    expect(migrasi).not.toHaveBeenCalled();
  });
});

describe("DB per slug", () => {
  it("dua run dalam worktree yang sama memiliki database berbeda", () => {
    const pertama = namaDatabaseUji("main", "", "run_a");
    const kedua = namaDatabaseUji("main", "", "run_b");
    expect(pertama.templat).toBe(kedua.templat);
    expect(pertama.run).not.toBe(kedua.run);
    expect(pertama.run).toMatch(/^menara_main_run_a_test$/);
    expect(kedua.run).toMatch(/^menara_main_run_b_test$/);
  });
  it("slug panjang tetap unik dan muat dalam batas identifier PostgreSQL", () => {
    const awal = "a".repeat(100);
    const pertama = namaDatabaseUji(`${awal}1`, "_e2e", "0123456789abcdef");
    const kedua = namaDatabaseUji(`${awal}2`, "_e2e", "0123456789abcdef");
    expect(pertama.run.length).toBeLessThanOrEqual(63);
    expect(pertama.templat.length).toBeLessThanOrEqual(63);
    expect(pertama.run).not.toBe(kedua.run);
    expect(pertama.templat).not.toBe(kedua.templat);
  });
  it("dua slug menghasilkan dua pasangan templat/run yang berbeda", async () => {
    const a = klienPalsu();
    const b = klienPalsu();
    const urlA = await siapkanDatabaseUji({ server: SERVER, slug: "fitur_a", runId: "run_a", admin: a.admin, hash: "h", migrasi: vi.fn() });
    const urlB = await siapkanDatabaseUji({ server: SERVER, slug: "fitur_b", runId: "run_b", admin: b.admin, hash: "h", migrasi: vi.fn() });

    expect(namaDatabaseUji("fitur_a")).toEqual({ templat: "menara_fitur_a_tmpl_test", run: "menara_fitur_a_test" });
    expect(new URL(urlA).pathname).toBe("/menara_fitur_a_run_a_test");
    expect(new URL(urlB).pathname).toBe("/menara_fitur_b_run_b_test");
    expect(a.sql).toContain('CREATE DATABASE "menara_fitur_a_run_a_test" TEMPLATE "menara_fitur_a_tmpl_test"');
    expect(b.sql).toContain('CREATE DATABASE "menara_fitur_b_run_b_test" TEMPLATE "menara_fitur_b_tmpl_test"');
  });

  it("templat dengan hash migrasi sama tidak dimigrasikan ulang", async () => {
    const { admin, sql } = klienPalsu("menara-schema:sama");
    const migrasi = vi.fn();
    await siapkanDatabaseUji({ server: SERVER, slug: "main", admin, hash: "sama", migrasi });
    expect(migrasi).not.toHaveBeenCalled();
    expect(sql.some((s) => s.includes('DROP DATABASE IF EXISTS "menara_main_tmpl_test"'))).toBe(false);
  });

  it("hash migrasi berubah membangun ulang templat", async () => {
    const { admin, sql } = klienPalsu("menara-schema:lama");
    const migrasi = vi.fn();
    await siapkanDatabaseUji({ server: SERVER, slug: "main", admin, hash: "baru", migrasi });
    expect(migrasi).toHaveBeenCalledWith("postgresql://uji@localhost:5432/menara_main_tmpl_test");
    expect(sql).toContain(`COMMENT ON DATABASE "menara_main_tmpl_test" IS 'menara-schema:baru'`);
  });

  it("perubahan isi SQL saja menggagalkan pemakaian ulang templat", async () => {
    const akar = mkdtempSync(path.join(tmpdir(), "menara-migrasi-"));
    const tulis = (nama: string, sql: string) => {
      const dir = path.join(akar, nama, "20260101000000_sama");
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, "migration.sql"), sql);
    };
    try {
      tulis("lama", "SELECT 1;\n");
      tulis("baru", "SELECT 2;\n");
      const hashLama = hashMigrasi(path.join(akar, "lama"));
      const hashBaru = hashMigrasi(path.join(akar, "baru"));
      expect(hashBaru).not.toBe(hashLama);

      const tetap = klienPalsu(`menara-schema:${hashLama}`);
      const migrasiTetap = vi.fn();
      await siapkanDatabaseUji({ server: SERVER, slug: "main", admin: tetap.admin, hash: hashLama, migrasi: migrasiTetap });
      expect(migrasiTetap).not.toHaveBeenCalled();

      const ulang = klienPalsu(`menara-schema:${hashLama}`);
      const migrasiUlang = vi.fn();
      await siapkanDatabaseUji({ server: SERVER, slug: "main", admin: ulang.admin, hash: hashBaru, migrasi: migrasiUlang });
      expect(migrasiUlang).toHaveBeenCalledTimes(1);
    } finally {
      rmSync(akar, { recursive: true, force: true });
    }
  });
});

describe("TEST_DATABASE_URL", () => {
  it("kosong tidak memakai DATABASE_URL aplikasi sebagai fallback", () => {
    expect(urlServerUji({ DATABASE_URL: "postgresql://uji@localhost:5432/menara" })).toBeNull();
  });

  it.each([
    "postgresql://uji@db.example.com:5432/",
    "postgresql://uji@localhost:5432/?host=produksi.example.com",
    "https://localhost:5432/",
  ])("menolak target tidak aman: %s", (nilai) => {
    expect(() => urlServerUji({ TEST_DATABASE_URL: nilai })).toThrow();
  });

  it.each([
    "postgresql://uji@db.example.com:5432/",
    "postgresql://uji@localhost:5432/?host=produksi.example.com",
    "https://localhost:5432/",
  ])("setup menolak server tidak aman sebelum query: %s", async (nilai) => {
    const { admin } = klienPalsu();
    const migrasi = vi.fn();
    await expect(siapkanDatabaseUji({ server: new URL(nilai), slug: "main", admin, hash: "h", migrasi })).rejects.toThrow();
    expect(admin.query).not.toHaveBeenCalled();
    expect(migrasi).not.toHaveBeenCalled();
  });

  it.each([
    ["", ""],
    ["", "0123456789ABCDEf"],
    ["", "0123456789abcdef0"],
    ["_dev", "0123456789abcdef"],
    ['_test"; DROP', "0123456789abcdef"],
  ])("setup dan cleanup menolak identitas di luar batas: %s %s", async (akhiran, runId) => {
    await expect(siapkanDatabaseUjiLokal(akhiran, runId)).rejects.toThrow("ditolak");
    await expect(hapusDatabaseUjiLokal(akhiran, runId)).rejects.toThrow("ditolak");
  });
});

describe("slug worktree", () => {
  const akar = realpathSync(mkdtempSync(path.join(tmpdir(), "menara-slug-")));
  const utama = path.join(akar, "menara");
  const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
  git(akar, "init", "-q", utama);
  git(utama, "-c", "user.email=uji@test.local", "-c", "user.name=Uji", "commit", "-q", "--allow-empty", "-m", "awal");
  git(utama, "worktree", "add", "-q", path.join(utama, ".claude/worktrees/Fitur-Baru"));

  afterAll(() => rmSync(akar, { recursive: true, force: true }));

  it("checkout utama memakai main, worktree memakai nama foldernya", () => {
    expect(slugWorktree(utama, {})).toBe("main");
    expect(slugWorktree(path.join(utama, ".claude/worktrees/Fitur-Baru"), {})).toBe("fitur_baru");
  });

  it("TEST_DB_SLUG menimpa dan tetap dinormalkan", () => {
    expect(slugWorktree(utama, { TEST_DB_SLUG: "CI Run-7" })).toBe("ci_run_7");
  });
});
