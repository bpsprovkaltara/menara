import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import type { z } from "zod";
import {
  createPegawaiSchema,
  updatePegawaiSchema,
} from "@/shared/validations/pegawai.validation";
import {
  createPenetapanPakSchema,
  updatePenetapanPakSchema,
} from "@/shared/validations/penetapan-pak.validation";
import {
  createRiwayatJabatanSchema,
  updateRiwayatJabatanSchema,
} from "@/shared/validations/riwayat-jabatan.validation";

// z.coerce.date() turns null into new Date(null), i.e. 1970-01-01. A form that
// lost its date then saved 1970 instead of being rejected.
const cases: Array<[string, z.ZodType, string]> = [
  ["createPegawaiSchema", createPegawaiSchema, "tanggalMasuk"],
  ["updatePegawaiSchema", updatePegawaiSchema, "tanggalMasuk"],
  ["createPenetapanPakSchema", createPenetapanPakSchema, "tanggalPak"],
  ["updatePenetapanPakSchema", updatePenetapanPakSchema, "tanggalPak"],
  ["createRiwayatJabatanSchema", createRiwayatJabatanSchema, "tglMulai"],
  ["updateRiwayatJabatanSchema", updateRiwayatJabatanSchema, "tglMulai"],
];

function issuePaths(schema: z.ZodType, input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
}

describe("required date fields", () => {
  for (const [name, schema, field] of cases) {
    it(`${name}.${field} rejects null and ""`, () => {
      assert.ok(issuePaths(schema, { [field]: null }).includes(field));
      assert.ok(issuePaths(schema, { [field]: "" }).includes(field));
    });

    it(`${name}.${field} accepts yyyy-MM-dd and an ISO timestamp`, () => {
      assert.ok(!issuePaths(schema, { [field]: "2026-10-22" }).includes(field));
      assert.ok(
        !issuePaths(schema, { [field]: "2026-10-22T00:00:00.000Z" }).includes(field),
      );
    });
  }
});
