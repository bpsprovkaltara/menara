/**
 * Uji integrasi guard sesi terhadap DB uji PostgreSQL nyata:
 * perubahan status/soft-delete `Pegawai` langsung menolak guard HTTP maupun
 * guard halaman walau `User.isActive = true` dan JWT masih berlaku;
 * `AKTIF`/`CUTI` tetap lolos dengan cakupan KEPALA (subtree dan kosong `[]`);
 * akun admin aktif tanpa tautan `pegawaiId` tetap lolos.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi, type Mock } from "bun:test";
import type { Session } from "next-auth";
import { PrismaPg } from "@prisma/adapter-pg";
import { AdminRole, AppRole, PrismaClient, StatusPegawai } from "@/generated/prisma/client";
import { AuthenticationError } from "@/core/errors/domain-error";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { describeRunIf } from "./helpers/bun-compat";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";

vi.mock("@/infrastructure/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const databaseUrl = safeTestDatabaseUrl();
const runId = randomBytes(6).toString("hex");

function sesiJwt(id: string, role: AppRole, pegawaiId: string | null): Session {
  return {
    expires: "2099-01-01T00:00:00.000Z",
    user: {
      id,
      email: `${id}@uji.invalid`,
      name: "Pengguna Uji Sesi",
      role,
      roles: [role],
      pegawaiId,
    },
  };
}

describeRunIf(databaseUrl)("guard sesi: kelayakan status Pegawai (DB uji)", () => {
  let prisma: PrismaClient;
  let deliveryDb: PrismaClient | undefined;
  let mockedAuth: Mock<() => Promise<Session | null>>;
  let authz: typeof import("@/shared/lib/authz");
  let notifikasiGet: () => Promise<Response>;
  const databaseUrlAwal = process.env.DATABASE_URL;

  const unitIndukId = randomUUID();
  const unitAnakId = randomUUID();
  const pegawaiKepalaId = randomUUID();
  const pegawaiKepalaTanpaUnitId = randomUUID();
  const userKepalaId = randomUUID();
  const userKepalaTanpaUnitId = randomUUID();
  const userAdminDaruratId = randomUUID();

  function lepasKlienBersama() {
    delete (globalThis as { prisma?: PrismaClient }).prisma;
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl!;
    lepasKlienBersama();
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });

    authz = await import("@/shared/lib/authz");
    const notifikasiRoute = await import("@/app/api/v1/notifikasi/route");
    notifikasiGet = notifikasiRoute.GET;
    deliveryDb = (await import("@/infrastructure/database/prisma/client")).prisma;
    mockedAuth = (await import("@/infrastructure/auth"))
      .auth as unknown as Mock<() => Promise<Session | null>>;

    await prisma.unitKerja.createMany({
      data: [
        { id: unitIndukId, code: `sesi-induk-${runId}`, name: `Unit Induk ${runId}` },
        {
          id: unitAnakId,
          code: `sesi-anak-${runId}`,
          name: `Unit Anak ${runId}`,
          parentId: unitIndukId,
        },
      ],
    });

    await prisma.pegawai.createMany({
      data: [
        {
          id: pegawaiKepalaId,
          unitKerjaId: unitIndukId,
          nip: `209901${runId.slice(0, 6)}0001`,
          namaLengkap: "Kepala Subtree Uji",
          email: `kepala-subtree-${runId}@uji.invalid`,
          jabatan: "Kepala Unit",
          jenisJabatan: "ADMINISTRATOR",
          golongan: "IV/a",
          tanggalMasuk: new Date("2020-01-01"),
          status: StatusPegawai.AKTIF,
        },
        {
          id: pegawaiKepalaTanpaUnitId,
          unitKerjaId: unitAnakId,
          nip: `209901${runId.slice(0, 6)}0002`,
          namaLengkap: "Kepala Scope Kosong Uji",
          email: `kepala-kosong-${runId}@uji.invalid`,
          jabatan: "Ketua Tim",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/d",
          tanggalMasuk: new Date("2020-01-01"),
          status: StatusPegawai.AKTIF,
        },
      ],
    });

    await prisma.unitKerja.update({
      where: { id: unitIndukId },
      data: { kepalaId: pegawaiKepalaId },
    });

    await prisma.user.createMany({
      data: [
        {
          id: userKepalaId,
          email: `user-kepala-${runId}@uji.invalid`,
          name: "Kepala Subtree Uji",
          password: "unused-session-fixture",
          isActive: true,
          activeRole: AppRole.KEPALA,
          legacyRole: AdminRole.HR_VIEWER,
          pegawaiId: pegawaiKepalaId,
        },
        {
          id: userKepalaTanpaUnitId,
          email: `user-kepala-kosong-${runId}@uji.invalid`,
          name: "Kepala Scope Kosong Uji",
          password: "unused-session-fixture",
          isActive: true,
          activeRole: AppRole.KEPALA,
          legacyRole: AdminRole.HR_VIEWER,
          pegawaiId: pegawaiKepalaTanpaUnitId,
        },
        {
          id: userAdminDaruratId,
          email: `admin-darurat-${runId}@uji.invalid`,
          name: "Admin Darurat Uji",
          password: "unused-session-fixture",
          isActive: true,
          activeRole: AppRole.SUPER_ADMIN,
          legacyRole: AdminRole.SUPER_ADMIN,
          pegawaiId: null,
        },
      ],
    });
  });

  beforeEach(async () => {
    mockedAuth.mockReset();
    await prisma.pegawai.updateMany({
      where: { id: { in: [pegawaiKepalaId, pegawaiKepalaTanpaUnitId] } },
      data: { status: StatusPegawai.AKTIF, deletedAt: null },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [userKepalaId, userKepalaTanpaUnitId, userAdminDaruratId] } },
    });
    await prisma.unitKerja.updateMany({
      where: { id: { in: [unitIndukId, unitAnakId] } },
      data: { kepalaId: null },
    });
    await prisma.pegawai.deleteMany({
      where: { id: { in: [pegawaiKepalaId, pegawaiKepalaTanpaUnitId] } },
    });
    await prisma.unitKerja.deleteMany({
      where: { id: { in: [unitAnakId, unitIndukId] } },
    });
    await deliveryDb?.$disconnect();
    await prisma?.$disconnect();
    lepasKlienBersama();
    if (databaseUrlAwal === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = databaseUrlAwal;
  });

  it.each([
    StatusPegawai.PENSIUN,
    StatusPegawai.PINDAH,
    StatusPegawai.NON_AKTIF,
  ])("menolak guard API, rute HTTP, dan guard halaman saat Pegawai berubah menjadi %s meski User aktif", async (status) => {
    mockedAuth.mockResolvedValue(sesiJwt(userKepalaId, AppRole.KEPALA, pegawaiKepalaId));

    // Awalnya AKTIF → lolos.
    const awal = await authz.requireSession();
    expect(awal.user.id).toBe(userKepalaId);

    // Status Pegawai berubah di DB sementara User tetap isActive=true & JWT terbuka.
    await prisma.pegawai.update({
      where: { id: pegawaiKepalaId },
      data: { status },
    });

    await expect(authz.requireSession()).rejects.toThrow(AuthenticationError);
    await expect(authz.requireScoped(DASHBOARD_ROLES)).rejects.toThrow(AuthenticationError);
    await expect(authz.requirePageSession()).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(authz.requirePageRole(DASHBOARD_ROLES)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(authz.requireScopedPage([AppRole.KEPALA])).rejects.toThrow("NEXT_REDIRECT:/login");

    const res = await notifikasiGet();
    expect(res.status).toBe(401);
  });

  it("menolak guard API, rute HTTP, dan guard halaman saat Pegawai di-soft-delete meski User aktif", async () => {
    mockedAuth.mockResolvedValue(sesiJwt(userKepalaId, AppRole.KEPALA, pegawaiKepalaId));

    await prisma.pegawai.update({
      where: { id: pegawaiKepalaId },
      data: { deletedAt: new Date() },
    });

    await expect(authz.requireSession()).rejects.toThrow(AuthenticationError);
    await expect(authz.requirePageSession()).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(authz.requirePageRole(DASHBOARD_ROLES)).rejects.toThrow("NEXT_REDIRECT:/login");

    const res = await notifikasiGet();
    expect(res.status).toBe(401);
  });

  it.each([StatusPegawai.AKTIF, StatusPegawai.CUTI])(
    "pegawai %s lolos guard sesi dan mempertahankan cakupan KEPALA (subtree dan kosong [])",
    async (status) => {
      await prisma.pegawai.updateMany({
        where: { id: { in: [pegawaiKepalaId, pegawaiKepalaTanpaUnitId] } },
        data: { status },
      });

      mockedAuth.mockResolvedValue(sesiJwt(userKepalaId, AppRole.KEPALA, pegawaiKepalaId));
      const denganSubtree = await authz.requireScoped(DASHBOARD_ROLES);
      expect(denganSubtree.session.user.role).toBe(AppRole.KEPALA);
      expect(new Set(denganSubtree.scope)).toEqual(new Set([unitIndukId, unitAnakId]));
      const resSubtree = await notifikasiGet();
      expect(resSubtree.status).toBe(200);

      mockedAuth.mockResolvedValue(
        sesiJwt(userKepalaTanpaUnitId, AppRole.KEPALA, pegawaiKepalaTanpaUnitId)
      );
      const denganScopeKosong = await authz.requireScopedPage([AppRole.KEPALA]);
      expect(denganScopeKosong.scope).toEqual([]);
      expect(authz.scopeKepalaKosong(denganScopeKosong.scope)).toBe(true);
    }
  );

  it("memakai tautan pegawai dari DB, bukan pegawaiId lama di JWT", async () => {
    mockedAuth.mockResolvedValue(sesiJwt(userKepalaTanpaUnitId, AppRole.KEPALA, pegawaiKepalaId));
    const { session, scope } = await authz.requireScoped(DASHBOARD_ROLES);
    expect(session.user.pegawaiId).toBe(pegawaiKepalaTanpaUnitId);
    expect(scope).toEqual([]);
  });

  it("akun admin aktif tanpa tautan pegawaiId tetap lolos guard API dan halaman", async () => {
    mockedAuth.mockResolvedValue(sesiJwt(userAdminDaruratId, AppRole.SUPER_ADMIN, null));

    const apiSession = await authz.requireSession();
    expect(apiSession.user.role).toBe(AppRole.SUPER_ADMIN);
    expect(apiSession.user.pegawaiId).toBeNull();

    const pageSession = await authz.requirePageRole([AppRole.SUPER_ADMIN]);
    expect(pageSession.user.role).toBe(AppRole.SUPER_ADMIN);
    expect(pageSession.user.pegawaiId).toBeNull();

    const res = await notifikasiGet();
    expect(res.status).toBe(200);
  });
});
