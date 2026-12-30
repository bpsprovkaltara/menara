import assert from "node:assert/strict";
import { describe, it, vi, beforeEach, type Mock } from "bun:test";
import type { Session } from "next-auth";

vi.mock("@/infrastructure/auth", () => ({
  auth: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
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
  requirePageSession,
  requirePageRole,
  requireScoped,
  requireScopedPage,
  scopeKepalaKosong,
} from "@/shared/lib/authz";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";
import { DASHBOARD_ROLES, HR_READ_ROLES } from "@/shared/lib/roles";
import { AppRole, StatusPegawai } from "@/generated/prisma/client";
import { DomainError } from "@/core/errors/domain-error";

// `auth` adalah fungsi ber-overload (juga middleware wrapper); persempit ke
// signature pemanggilan tanpa argumen agar `mockResolvedValue` terketik benar.
const mockedAuth = auth as unknown as Mock<() => Promise<Session | null>>;
const mockedUserFindFirst = prisma.user.findFirst as unknown as Mock<() => Promise<unknown>>;
const mockedUnitKerjaFindMany = prisma.unitKerja.findMany as unknown as Mock<() => Promise<unknown>>;

function sessionWithRole(
  role: AppRole,
  pegawaiId: string | null = null,
  pegawai: { status: StatusPegawai; deletedAt: Date | null } | null = pegawaiId
    ? { status: StatusPegawai.AKTIF, deletedAt: null }
    : null
): Session {
  mockedUserFindFirst.mockResolvedValue({
    activeRole: role,
    pegawaiId,
    pegawai,
  });
  return {
    user: { id: "u1", role, roles: [role], pegawaiId },
  } as unknown as Session;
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

describe("kelayakan status Pegawai pada penyegaran sesi", () => {
  beforeEach(() => {
    mockedAuth.mockReset();
    mockedUserFindFirst.mockReset();
    mockedUnitKerjaFindMany.mockReset();
  });

  it.each([
    StatusPegawai.PENSIUN,
    StatusPegawai.PINDAH,
    StatusPegawai.NON_AKTIF,
  ])("menolak guard API dan halaman saat Pegawai berstatus %s", async (status) => {
    const session = sessionWithRole(AppRole.PEGAWAI, "peg-1", {
      status,
      deletedAt: null,
    });
    mockedAuth.mockResolvedValue(session);

    await expectCode(requireSession(), "AUTHENTICATION_ERROR");
    await assert.rejects(
      requirePageRole([AppRole.PEGAWAI]),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /^REDIRECT:\/login$/);
        return true;
      }
    );
  });

  it("menolak guard API dan halaman saat Pegawai tertaut di-soft-delete", async () => {
    const session = sessionWithRole(AppRole.PEGAWAI, "peg-1", {
      status: StatusPegawai.AKTIF,
      deletedAt: new Date("2026-12-01T00:00:00Z"),
    });
    mockedAuth.mockResolvedValue(session);

    await expectCode(requireSession(), "AUTHENTICATION_ERROR");
    await assert.rejects(
      requirePageRole([AppRole.PEGAWAI]),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /^REDIRECT:\/login$/);
        return true;
      }
    );
  });

  it.each([StatusPegawai.AKTIF, StatusPegawai.CUTI])(
    "meloloskan pegawai berstatus %s dan menjaga cakupan KEPALA (subtree dan kosong [])",
    async (status) => {
      const session = sessionWithRole(AppRole.KEPALA, "peg-kepala", {
        status,
        deletedAt: null,
      });
      mockedAuth.mockResolvedValue(session);
      mockedUnitKerjaFindMany.mockResolvedValueOnce([
        { id: "unit-a", parentId: null, kepalaId: "peg-kepala" },
        { id: "unit-b", parentId: "unit-a", kepalaId: null },
      ]);

      const withSubtree = await requireScoped(DASHBOARD_ROLES);
      assert.equal(withSubtree.session.user.role, AppRole.KEPALA);
      assert.deepEqual(new Set(withSubtree.scope), new Set(["unit-a", "unit-b"]));

      mockedUnitKerjaFindMany.mockResolvedValueOnce([
        { id: "unit-a", parentId: null, kepalaId: "orang-lain" },
      ]);

      const withEmptyScope = await requireScopedPage([AppRole.KEPALA]);
      assert.deepEqual(withEmptyScope.scope, []);
      assert.equal(scopeKepalaKosong(withEmptyScope.scope), true);
    }
  );

  it("meloloskan akun admin aktif tanpa tautan pegawaiId pada guard API dan halaman", async () => {
    const session = sessionWithRole(AppRole.SUPER_ADMIN, null, null);
    mockedAuth.mockResolvedValue(session);

    const apiSession = await requireSession();
    assert.equal(apiSession.user.role, AppRole.SUPER_ADMIN);
    assert.equal(apiSession.user.pegawaiId, null);

    const pageSession = await requirePageRole([AppRole.SUPER_ADMIN]);
    assert.equal(pageSession.user.role, AppRole.SUPER_ADMIN);
    assert.equal(pageSession.user.pegawaiId, null);
  });

  it("requirePageSession menolak pegawai non-aktif dan meloloskan pegawai CUTI", async () => {
    const nonAktif = sessionWithRole(AppRole.PEGAWAI, "peg-1", {
      status: StatusPegawai.NON_AKTIF,
      deletedAt: null,
    });
    mockedAuth.mockResolvedValue(nonAktif);
    await assert.rejects(requirePageSession(), (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /^REDIRECT:\/login$/);
      return true;
    });

    const cuti = sessionWithRole(AppRole.PEGAWAI, "peg-2", {
      status: StatusPegawai.CUTI,
      deletedAt: null,
    });
    mockedAuth.mockResolvedValue(cuti);
    const refreshed = await requirePageSession();
    assert.equal(refreshed.user.role, AppRole.PEGAWAI);
    assert.equal(refreshed.user.pegawaiId, "peg-2");
  });
});


describe("requireScoped", () => {
  beforeEach(() => {
    mockedAuth.mockReset();
    mockedUserFindFirst.mockReset();
    mockedUnitKerjaFindMany.mockReset();
  });

  it("ADMIN: scope null (tanpa batas) tanpa query unit kerja", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AppRole.ADMIN));
    const { session, scope } = await requireScoped(HR_READ_ROLES);
    assert.equal(session.user.role, AppRole.ADMIN);
    assert.equal(scope, null);
    assert.equal(mockedUnitKerjaFindMany.mock.calls.length, 0);
  });

  it("KEPALA: scope subtree unit yang dipimpin", async () => {
    mockedAuth.mockResolvedValue(
      sessionWithRole(AppRole.KEPALA, "pegawai-1")
    );
    mockedUnitKerjaFindMany.mockResolvedValue([
      { id: "unit-a", parentId: null, kepalaId: "pegawai-1" },
      { id: "unit-b", parentId: "unit-a", kepalaId: null },
      { id: "unit-c", parentId: null, kepalaId: null },
    ]);
    const { session, scope } = await requireScoped(DASHBOARD_ROLES);
    assert.equal(session.user.role, AppRole.KEPALA);
    assert.deepEqual(new Set(scope), new Set(["unit-a", "unit-b"]));
  });

  it("KEPALA tanpa penetapan kepala: scope [] fail-closed, bukan null", async () => {
    mockedAuth.mockResolvedValue(
      sessionWithRole(AppRole.KEPALA, "pegawai-1")
    );
    mockedUnitKerjaFindMany.mockResolvedValue([
      { id: "unit-a", parentId: null, kepalaId: "orang-lain" },
      { id: "unit-b", parentId: "unit-a", kepalaId: null },
    ]);
    const { scope } = await requireScoped(DASHBOARD_ROLES);
    assert.deepEqual(scope, []);
    assert.notEqual(scope, null, "scope kosong KEPALA tidak boleh berubah menjadi tanpa batas");
    assert.equal(mockedUnitKerjaFindMany.mock.calls.length, 1);
  });

  it("PEGAWAI di luar daftar role: AuthorizationError", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AppRole.PEGAWAI));
    await expectCode(requireScoped(HR_READ_ROLES), "AUTHORIZATION_ERROR");
  });
});

describe("scopeKepalaKosong", () => {
  it("tabel kebenaran tri-state scope", () => {
    assert.equal(scopeKepalaKosong(null), false);
    assert.equal(scopeKepalaKosong([]), true);
    assert.equal(scopeKepalaKosong(["u1"]), false);
  });
});

describe("requireScopedPage", () => {
  beforeEach(() => {
    mockedAuth.mockReset();
    mockedUserFindFirst.mockReset();
    mockedUnitKerjaFindMany.mockReset();
  });

  it("mengembalikan sesi + scope untuk role yang diizinkan", async () => {
    mockedAuth.mockResolvedValue(
      sessionWithRole(AppRole.KEPALA, "pegawai-1")
    );
    mockedUnitKerjaFindMany.mockResolvedValue([
      { id: "unit-a", parentId: null, kepalaId: "pegawai-1" },
      { id: "unit-b", parentId: "unit-a", kepalaId: null },
    ]);
    const { session, scope } = await requireScopedPage([
      AppRole.KEPALA,
    ]);
    assert.equal(session.user.role, AppRole.KEPALA);
    assert.deepEqual(new Set(scope), new Set(["unit-a", "unit-b"]));
  });

  it("redirect ke /dashboard saat role ditolak", async () => {
    mockedAuth.mockResolvedValue(sessionWithRole(AppRole.PEGAWAI));
    await assert.rejects(
      requireScopedPage(HR_READ_ROLES),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /^REDIRECT:\/dashboard$/);
        return true;
      }
    );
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
