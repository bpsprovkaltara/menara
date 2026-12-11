import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { Prisma } from "@/generated/prisma/client";
import {
  toPrismaDomainError,
  withPrismaErrorMapping,
} from "@/infrastructure/database/prisma/map-prisma-error";
import { DomainError, ValidationError } from "@/core/errors/domain-error";

function knownError(code: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError("prisma error", {
    code,
    clientVersion: "7.0.0",
    meta,
  });
}

describe("toPrismaDomainError", () => {
  it("P2002 → ConflictError dengan field target", () => {
    const mapped = toPrismaDomainError(knownError("P2002", { target: ["code"] }));
    assert.ok(mapped instanceof DomainError);
    assert.equal(mapped?.code, "CONFLICT");
    assert.match(mapped?.message ?? "", /code/);
  });

  it("P2025 → NotFoundError", () => {
    const mapped = toPrismaDomainError(knownError("P2025"));
    assert.ok(mapped instanceof DomainError);
    assert.equal(mapped?.code, "NOT_FOUND");
  });

  it("P2003 → ValidationError generik tanpa meta Prisma", () => {
    const mapped = toPrismaDomainError(
      knownError("P2003", { field_name: "pegawai_id_fkey (index)", modelName: "PenetapanPak" })
    );
    assert.ok(mapped instanceof ValidationError);
    assert.equal(mapped.code, "VALIDATION_ERROR");
    const bocor = JSON.stringify({ message: mapped.message, details: mapped.details });
    assert.doesNotMatch(bocor, /fkey|PenetapanPak|pegawai_id/);
  });

  it("kode lain → undefined", () => {
    assert.equal(toPrismaDomainError(knownError("P2000")), undefined);
  });

  it("error biasa → undefined", () => {
    assert.equal(toPrismaDomainError(new Error("boom")), undefined);
  });
});

describe("withPrismaErrorMapping", () => {
  it("meneruskan nilai saat sukses", async () => {
    const value = await withPrismaErrorMapping(async () => 42);
    assert.equal(value, 42);
  });

  it("menerjemahkan P2002 → ConflictError", async () => {
    await assert.rejects(
      withPrismaErrorMapping(async () => {
        throw knownError("P2002", { target: ["nip"] });
      }),
      (err: unknown) => err instanceof DomainError && err.code === "CONFLICT"
    );
  });

  it("menerjemahkan P2003 → ValidationError", async () => {
    await assert.rejects(
      withPrismaErrorMapping(async () => {
        throw knownError("P2003", { field_name: "golongan_id" });
      }),
      (err: unknown) => err instanceof ValidationError
    );
  });

  it("rethrow error yang tidak dipetakan apa adanya", async () => {
    const original = new Error("unmapped");
    await assert.rejects(
      withPrismaErrorMapping(async () => {
        throw original;
      }),
      (err: unknown) => err === original
    );
  });
});
