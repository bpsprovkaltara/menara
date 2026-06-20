import assert from "node:assert/strict";
import { describe, it, vi, beforeEach, type Mock } from "vitest";
import type { Session } from "next-auth";

vi.mock("@/infrastructure/auth", () => ({
  auth: vi.fn(),
}));

import { auth } from "@/infrastructure/auth";
import {
  requireSession,
  requireWrite,
  requireRole,
} from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import { DomainError } from "@/core/errors/domain-error";

// `auth` adalah fungsi ber-overload (juga middleware wrapper); persempit ke
// signature pemanggilan tanpa argumen agar `mockResolvedValue` terketik benar.
const mockedAuth = auth as unknown as Mock<() => Promise<Session | null>>;

function sessionWithRole(role: AdminRole): Session {
  return { user: { id: "u1", role, pegawaiId: null } } as unknown as Session;
}

async function expectCode(p: Promise<unknown>, code: string) {
  await assert.rejects(p, (err: unknown) => {
    assert.ok(err instanceof DomainError);
    assert.equal(err.code, code);
    return true;
  });
}

describe("authz guards", () => {
  beforeEach(() => {
    mockedAuth.mockReset();
  });

  it("requireSession melempar AuthenticationError tanpa sesi", async () => {
    mockedAuth.mockResolvedValue(null);
    await expectCode(requireSession(), "AUTHENTICATION_ERROR");
  });

  it("requireSession mengembalikan sesi bila ada", async () => {
    const session = sessionWithRole(AdminRole.HR_VIEWER);
    mockedAuth.mockResolvedValue(session);
    assert.equal(await requireSession(), session);
  });

  it("requireWrite melempar AuthorizationError untuk role non-write", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AdminRole.HR_VIEWER));
    await expectCode(requireWrite(), "AUTHORIZATION_ERROR");
  });

  it("requireWrite meloloskan role write", async () => {
    const session = sessionWithRole(AdminRole.HR_ADMIN);
    mockedAuth.mockResolvedValue(session);
    assert.equal(await requireWrite(), session);
  });

  it("requireWrite melempar AuthenticationError tanpa sesi", async () => {
    mockedAuth.mockResolvedValue(null);
    await expectCode(requireWrite(), "AUTHENTICATION_ERROR");
  });

  it("requireRole melempar AuthorizationError bila role di luar daftar", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AdminRole.HR_ADMIN));
    await expectCode(requireRole([AdminRole.SUPER_ADMIN]), "AUTHORIZATION_ERROR");
  });

  it("requireRole meloloskan role yang diizinkan", async () => {
    const session = sessionWithRole(AdminRole.SUPER_ADMIN);
    mockedAuth.mockResolvedValue(session);
    assert.equal(await requireRole([AdminRole.SUPER_ADMIN]), session);
  });
});
