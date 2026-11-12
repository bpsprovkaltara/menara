import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { describe, expect, it } from "bun:test";

const ROOT = process.cwd();
const SOURCE_ROOT = join(ROOT, "src");
const ARRAY_TRANSACTION = /\$transaction\s*\(\s*\[/m;

function collectTypeScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === "generated") return [];
      return collectTypeScriptFiles(path);
    }

    return [".ts", ".tsx"].includes(extname(entry.name)) ? [path] : [];
  });
}

describe("Prisma transaction style", () => {
  it("does not use array-form transactions in application source", () => {
    const offenders = collectTypeScriptFiles(SOURCE_ROOT)
      .filter((file) => ARRAY_TRANSACTION.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));

    expect(
      offenders,
      "Array-form Prisma transactions can overlap pg client queries; use an interactive transaction with sequential awaits.",
    ).toEqual([]);
  });
});
