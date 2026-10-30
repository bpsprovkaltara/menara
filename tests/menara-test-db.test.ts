import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  type KlienAdmin,
  namaDatabaseUji,
  pastikanNamaDatabaseUji,
  siapkanDatabaseUji,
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
  it("dua slug menghasilkan dua pasangan templat/run yang berbeda", async () => {
    const a = klienPalsu();
    const b = klienPalsu();
    const urlA = await siapkanDatabaseUji({ server: SERVER, slug: "fitur_a", admin: a.admin, hash: "h", migrasi: vi.fn() });
    const urlB = await siapkanDatabaseUji({ server: SERVER, slug: "fitur_b", admin: b.admin, hash: "h", migrasi: vi.fn() });

    expect(namaDatabaseUji("fitur_a")).toEqual({ templat: "menara_fitur_a_tmpl_test", run: "menara_fitur_a_test" });
    expect(new URL(urlA).pathname).toBe("/menara_fitur_a_test");
    expect(new URL(urlB).pathname).toBe("/menara_fitur_b_test");
    expect(a.sql).toContain('CREATE DATABASE "menara_fitur_a_test" TEMPLATE "menara_fitur_a_tmpl_test"');
    expect(b.sql).toContain('CREATE DATABASE "menara_fitur_b_test" TEMPLATE "menara_fitur_b_tmpl_test"');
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
});

describe("TEST_DATABASE_URL", () => {
  it("kosong berarti suite integrasi skip", () => {
    expect(urlServerUji({})).toBeNull();
  });

  it.each([
    "postgresql://uji@db.example.com:5432/",
    "postgresql://uji@localhost:5432/?host=produksi.example.com",
    "https://localhost:5432/",
  ])("menolak target tidak aman: %s", (nilai) => {
    expect(() => urlServerUji({ TEST_DATABASE_URL: nilai })).toThrow();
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
