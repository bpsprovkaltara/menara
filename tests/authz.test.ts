import assert from "node:assert/strict";
import { describe, it, vi, beforeEach, type Mock } from "vitest";
import type { Session } from "next-auth";

vi.mock("@/infrastructure/auth", () => ({
  auth: vi.fn(),
}));
vi.mock("@/infrastructure/database/prisma/client", () => ({
  prisma: {
    user: { findFirst: vi.fn() },
    unitKerja: { findMany: vi.fn() },
  },
}));

import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  requireSession,
  requireWrite,
  requireRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";
import { AppRole } from "@/generated/prisma/client";
import { DomainError } from "@/core/errors/domain-error";

// `auth` adalah fungsi ber-overload (juga middleware wrapper); persempit ke
// signature pemanggilan tanpa argumen agar `mockResolvedValue` terketik benar.
const mockedAuth = auth as unknown as Mock<() => Promise<Session | null>>;
const mockedUserFindFirst = prisma.user.findFirst as unknown as Mock;
const mockedUnitKerjaFindMany = prisma.unitKerja.findMany as unknown as Mock;

function sessionWithRole(role: AppRole): Session {
  mockedUserFindFirst.mockResolvedValue({ activeRole: role });
  return { user: { id: "u1", role, roles: [role], pegawaiId: null } } as unknown as Session;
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
    mockedUserFindFirst.mockReset();
  });

  it("requireSession melempar AuthenticationError tanpa sesi", async () => {
    mockedAuth.mockResolvedValue(null);
    await expectCode(requireSession(), "AUTHENTICATION_ERROR");
  });

  it("requireSession mengembalikan sesi bila ada", async () => {
    const session = sessionWithRole(AppRole.KEPALA);
    mockedAuth.mockResolvedValue(session);
    assert.deepEqual(await requireSession(), session);
  });

  it("requireWrite melempar AuthorizationError untuk role non-write", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AppRole.KEPALA));
    await expectCode(requireWrite(), "AUTHORIZATION_ERROR");
  });

  it("requireWrite meloloskan role write", async () => {
    const session = sessionWithRole(AppRole.ADMIN);
    mockedAuth.mockResolvedValue(session);
    assert.deepEqual(await requireWrite(), session);
  });

  it("requireWrite melempar AuthenticationError tanpa sesi", async () => {
    mockedAuth.mockResolvedValue(null);
    await expectCode(requireWrite(), "AUTHENTICATION_ERROR");
  });

  it("requireRole melempar AuthorizationError bila role di luar daftar", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AppRole.ADMIN));
    await expectCode(requireRole([AppRole.SUPER_ADMIN]), "AUTHORIZATION_ERROR");
  });

  it("requireRole meloloskan role yang diizinkan", async () => {
    const session = sessionWithRole(AppRole.SUPER_ADMIN);
    mockedAuth.mockResolvedValue(session);
    assert.deepEqual(await requireRole([AppRole.SUPER_ADMIN]), session);
  });
});

describe("resolveUnitScopeForSession", () => {
  beforeEach(() => {
    mockedUnitKerjaFindMany.mockReset();
  });

  it("null (tanpa batas) untuk ADMIN/SUPER_ADMIN — tidak query DB", async () => {
    const session = { user: { id: "u1", role: AppRole.ADMIN, roles: [AppRole.ADMIN], pegawaiId: null } } as unknown as Session;
    assert.equal(await resolveUnitScopeForSession(session), null);
    assert.equal(mockedUnitKerjaFindMany.mock.calls.length, 0);
  });

  it("array subtree untuk KEPALA", async () => {
    mockedUnitKerjaFindMany.mockResolvedValue([
      { id: "unit-a", parentId: null, kepalaId: "pegawai-1" },
      { id: "unit-b", parentId: "unit-a", kepalaId: null },
      { id: "unit-c", parentId: null, kepalaId: null },
    ]);
    const session = {
      user: { id: "u2", role: AppRole.KEPALA, roles: [AppRole.KEPALA], pegawaiId: "pegawai-1" },
    } as unknown as Session;
    const scope = await resolveUnitScopeForSession(session);
    assert.deepEqual(new Set(scope), new Set(["unit-a", "unit-b"]));
  });

  it("array kosong fail-closed untuk KEPALA tanpa penetapan kepala satker", async () => {
    mockedUnitKerjaFindMany.mockResolvedValue([
      { id: "unit-a", parentId: null, kepalaId: "orang-lain" },
      { id: "unit-b", parentId: "unit-a", kepalaId: null },
    ]);
    const session = {
      user: { id: "u3", role: AppRole.KEPALA, roles: [AppRole.KEPALA], pegawaiId: "pegawai-1" },
    } as unknown as Session;
    const scope = await resolveUnitScopeForSession(session);
    assert.deepEqual(scope, []);
    assert.notEqual(scope, null, "scope kosong KEPALA tidak boleh berubah menjadi tanpa batas");
    assert.equal(mockedUnitKerjaFindMany.mock.calls.length, 1);
  });
});

describe("resolveKepalaUnitScope pada pohon Peraturan BPS 5/2023 Pasal 8", () => {
  beforeEach(() => {
    mockedUnitKerjaFindMany.mockReset();
  });

  // Hanya enam satker; Bagian/Subbagian adalah tim organik, bukan node pohon.
  const pohonPasal8 = [
    { id: "prov", parentId: null, kepalaId: "kepala-prov" },
    { id: "blg", parentId: "prov", kepalaId: null },
    { id: "mln", parentId: "prov", kepalaId: null },
    { id: "ttd", parentId: "prov", kepalaId: null },
    { id: "nnk", parentId: "prov", kepalaId: "kepala-nnk" },
    { id: "trk", parentId: "prov", kepalaId: null },
  ];

  it("kepala BPS Provinsi -> 6 satker (seluruh Kaltara)", async () => {
    mockedUnitKerjaFindMany.mockResolvedValue(pohonPasal8);
    const scope = await resolveKepalaUnitScope(prisma, "kepala-prov");
    assert.deepEqual(new Set(scope), new Set(["prov", "blg", "mln", "ttd", "nnk", "trk"]));
    assert.equal(scope.length, 6);
  });

  it("kepala BPS Kabupaten -> 1 satker", async () => {
    mockedUnitKerjaFindMany.mockResolvedValue(pohonPasal8);
    const scope = await resolveKepalaUnitScope(prisma, "kepala-nnk");
    assert.deepEqual(scope, ["nnk"]);
  });

  it("Ketua Bagian/Subbagian tanpa penetapan kepala satker -> []", async () => {
    mockedUnitKerjaFindMany.mockResolvedValue(pohonPasal8);
    const scope = await resolveKepalaUnitScope(prisma, "ketua-tim-organik");
    assert.deepEqual(scope, []);
    assert.notEqual(scope, null, "scope kosong tim organik tidak boleh menjadi tanpa batas");
  });
});
