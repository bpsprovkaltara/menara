import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  createPegawaiSchema,
  updatePegawaiSchema,
} from "@/shared/validations/pegawai.validation";

const ditolak = (
  schema: typeof createPegawaiSchema | typeof updatePegawaiSchema,
  field: string,
  value: unknown,
) => {
  const result = schema.safeParse({ [field]: value });
  return !result.success && result.error.issues.some((i) => i.path[0] === field);
};

describe("identitas pegawai yang dipakai aplikasi lain", () => {
  it("NIP wajib 18 digit angka", () => {
    assert.ok(!ditolak(createPegawaiSchema, "nip", "199001012015031001"));
    for (const nip of ["", "19900101", "1990010120150310011", "19900101201503100X"]) {
      assert.ok(ditolak(createPegawaiSchema, "nip", nip), nip);
    }
  });

  it("nomor HP menerima format Indonesia atau kosong, menolak lainnya", () => {
    for (const schema of [createPegawaiSchema, updatePegawaiSchema]) {
      for (const hp of [null, undefined, "081100000001", "6281100000001", "+62 811-0000-0001"]) {
        assert.ok(!ditolak(schema, "nomorHp", hp), String(hp));
      }
      for (const hp of ["", "12", "0215550100", "bukan nomor", "+1 202 555 0100"]) {
        assert.ok(ditolak(schema, "nomorHp", hp), hp);
      }
    }
  });

  it("nomor HP disimpan tanpa spasi dan tanda hubung", () => {
    assert.equal(updatePegawaiSchema.parse({ nomorHp: "+62 811-0000-0001" }).nomorHp, "+6281100000001");
  });
});
