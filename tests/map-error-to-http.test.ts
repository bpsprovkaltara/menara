import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { mapErrorToHttp } from "../src/interface-adapters/http/map-error-to-http";
import {
  DomainError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
} from "../src/core/errors/domain-error";

describe("mapErrorToHttp", () => {
  const cases: Array<{ error: DomainError; status: number; code: string }> = [
    { error: new ValidationError("invalid"), status: 400, code: "VALIDATION_ERROR" },
    { error: new AuthenticationError(), status: 401, code: "AUTHENTICATION_ERROR" },
    { error: new AuthorizationError(), status: 403, code: "AUTHORIZATION_ERROR" },
    { error: new NotFoundError("nope"), status: 404, code: "NOT_FOUND" },
    { error: new ConflictError("dup"), status: 409, code: "CONFLICT" },
    {
      error: new DomainError("APPLICATION_ERROR", "boom"),
      status: 500,
      code: "APPLICATION_ERROR",
    },
  ];

  for (const { error, status, code } of cases) {
    it(`memetakan ${code} → ${status}`, async () => {
      const res = mapErrorToHttp(error);
      assert.equal(res.status, status);
      const body = await res.json();
      assert.equal(body.code, code);
      assert.equal(body.error, error.message);
    });
  }

  it("menyertakan details bila ada", async () => {
    const res = mapErrorToHttp(new ValidationError("invalid", [{ path: "x" }]));
    const body = await res.json();
    assert.deepEqual(body.details, [{ path: "x" }]);
  });

  it("menghilangkan details bila tidak ada", async () => {
    const res = mapErrorToHttp(new NotFoundError("nope"));
    const body = await res.json();
    assert.equal("details" in body, false);
  });

  it("error tak dikenal → 500 INTERNAL_SERVER_ERROR", async () => {
    const res = mapErrorToHttp(new Error("unexpected"));
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.code, "INTERNAL_SERVER_ERROR");
  });
});
