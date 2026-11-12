import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { NotFoundError } from "../src/core/errors/domain-error";
import { unwrap } from "../src/interface-adapters/http/unwrap";
import { err, isErr, isOk, ok } from "../src/shared-kernel/result";

describe("Result shared kernel", () => {
  it("creates typed ok and err variants", () => {
    const success = ok("value");
    const failure = err(new NotFoundError("missing"));

    assert.equal(isOk(success), true);
    assert.equal(isErr(success), false);
    assert.equal(success.value, "value");
    assert.equal(isErr(failure), true);
    assert.equal(isOk(failure), false);
    assert.equal(failure.error.code, "NOT_FOUND");
  });

  it("unwraps ok values and throws domain errors", () => {
    const domainError = new NotFoundError("missing");

    assert.equal(unwrap(ok(123)), 123);
    assert.throws(() => unwrap(err(domainError)), domainError);
  });
});
