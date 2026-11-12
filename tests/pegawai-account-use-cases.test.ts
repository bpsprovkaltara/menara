/**
 * Use case akun pegawai: Create, Toggle status, Reset password, Update roles.
 * Fokus pada keputusan otorisasi ADMIN vs SUPER_ADMIN, kelayakan pegawai, dan
 * bahwa penulisan (repository) tidak terjadi saat ditolak. Repository fake in-memory.
 */

import { describe, expect, it, vi } from "bun:test";
import { AppRole, StatusPegawai } from "../src/generated/prisma/enums";
import type {
  IUserAccountRepository,
  UserAccountRecord,
} from "../src/core/repositories/IUserAccountRepository";
import { CreatePegawaiAccount } from "../src/core/use-cases/pegawai/CreatePegawaiAccount";
import { TogglePegawaiAccountStatus } from "../src/core/use-cases/pegawai/TogglePegawaiAccountStatus";
import { ResetPegawaiAccountPassword } from "../src/core/use-cases/pegawai/ResetPegawaiAccountPassword";
import { UpdatePegawaiAccountRoles } from "../src/core/use-cases/pegawai/UpdatePegawaiAccountRoles";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "../src/core/errors/domain-error";

function makeRepo(overrides: Partial<IUserAccountRepository> = {}) {
  const repo = {
    findPegawaiAccountEligibility: vi.fn(),
    findUserAccount: vi.fn(),
    createUserAccount: vi.fn().mockResolvedValue("user-baru"),
    setUserActive: vi.fn().mockResolvedValue(undefined),
    resetUserPassword: vi.fn().mockResolvedValue(undefined),
    replaceUserRoles: vi.fn().mockResolvedValue(undefined),
    switchActiveRole: vi.fn().mockResolvedValue(undefined),
    isKepalaSatker: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
  return repo satisfies IUserAccountRepository;
}

function akun(overrides: Partial<UserAccountRecord> = {}): UserAccountRecord {
  return {
    id: "user-1",
    isActive: true,
    activeRole: AppRole.PEGAWAI,
    roles: [AppRole.PEGAWAI],
    pegawaiId: "pg-1",
    pegawaiStatus: StatusPegawai.AKTIF,
    ...overrides,
  };
}

describe("CreatePegawaiAccount", () => {
  const input = {
    email: "a@example.test",
    name: "Pegawai Uji",
    passwordHash: "hash",
    pegawaiId: "pg-1",
    roles: [AppRole.PEGAWAI],
    activeRole: AppRole.PEGAWAI,
    actorId: "admin-1",
    actorRole: AppRole.ADMIN,
  };

  it("membuat akun untuk pegawai AKTIF atau CUTI yang belum punya akun", async () => {
    for (const status of [StatusPegawai.AKTIF, StatusPegawai.CUTI]) {
      const repo = makeRepo({
        findPegawaiAccountEligibility: vi.fn().mockResolvedValue({ status, hasLiveAccount: false }),
      });
      const result = await new CreatePegawaiAccount(repo).execute(input);
      expect(result).toEqual({ ok: true, value: { userId: "user-baru" } });
      expect(repo.createUserAccount).toHaveBeenCalledWith(
        expect.objectContaining({ email: input.email, pegawaiId: input.pegawaiId, roles: input.roles }),
      );
    }
  });

  it("NotFound bila pegawai tidak ada; tidak menulis", async () => {
    const repo = makeRepo({ findPegawaiAccountEligibility: vi.fn().mockResolvedValue(null) });
    const result = await new CreatePegawaiAccount(repo).execute(input);
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(repo.createUserAccount).not.toHaveBeenCalled();
  });

  it.each(
    Object.values(StatusPegawai).filter(
      (s) => s !== StatusPegawai.AKTIF && s !== StatusPegawai.CUTI,
    ),
  )("Conflict untuk pegawai berstatus %s", async (status) => {
    const repo = makeRepo({
      findPegawaiAccountEligibility: vi.fn().mockResolvedValue({ status, hasLiveAccount: false }),
    });
    const result = await new CreatePegawaiAccount(repo).execute(input);
    expect(!result.ok && result.error).toBeInstanceOf(ConflictError);
    expect(repo.createUserAccount).not.toHaveBeenCalled();
  });

  it("Conflict bila pegawai sudah punya akun live", async () => {
    const repo = makeRepo({
      findPegawaiAccountEligibility: vi
        .fn()
        .mockResolvedValue({ status: StatusPegawai.AKTIF, hasLiveAccount: true }),
    });
    const result = await new CreatePegawaiAccount(repo).execute(input);
    expect(!result.ok && result.error).toBeInstanceOf(ConflictError);
    expect(repo.createUserAccount).not.toHaveBeenCalled();
  });
});

describe("TogglePegawaiAccountStatus", () => {
  const base = { userId: "user-1", pegawaiId: "pg-1", actorId: "actor-1" };

  it("NotFound bila akun tidak milik pegawai itu", async () => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(null) });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: false,
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(repo.findUserAccount).toHaveBeenCalledWith("user-1", "pg-1");
  });

  it("ADMIN boleh menonaktifkan akun PEGAWAI/KEPALA", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ activeRole: AppRole.KEPALA, roles: [AppRole.KEPALA, AppRole.PEGAWAI] })),
    });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: false,
      actorRole: AppRole.ADMIN,
    });
    expect(result).toEqual({ ok: true, value: { changed: true } });
    expect(repo.setUserActive).toHaveBeenCalledWith({
      userId: "user-1",
      isActive: false,
      actorId: "actor-1",
    });
  });

  it.each([
    ["aktif role ADMIN", akun({ activeRole: AppRole.ADMIN, roles: [AppRole.ADMIN] })],
    [
      "salah satu role SUPER_ADMIN walau aktif PEGAWAI",
      akun({ activeRole: AppRole.PEGAWAI, roles: [AppRole.PEGAWAI, AppRole.SUPER_ADMIN] }),
    ],
  ])("ADMIN ditolak mengelola akun dengan %s", async (_label, target) => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(target) });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: false,
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(AuthorizationError);
    expect(repo.setUserActive).not.toHaveBeenCalled();
  });

  it("SUPER_ADMIN boleh mengelola akun ADMIN", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ activeRole: AppRole.ADMIN, roles: [AppRole.ADMIN] })),
    });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: false,
      actorRole: AppRole.SUPER_ADMIN,
    });
    expect(result).toEqual({ ok: true, value: { changed: true } });
  });

  it("aktivasi ditolak (Conflict) untuk pegawai bukan AKTIF/CUTI atau tanpa pegawai", async () => {
    for (const pegawaiStatus of [StatusPegawai.PENSIUN, null]) {
      const repo = makeRepo({
        findUserAccount: vi.fn().mockResolvedValue(akun({ isActive: false, pegawaiStatus })),
      });
      const result = await new TogglePegawaiAccountStatus(repo).execute({
        ...base,
        isActive: true,
        actorRole: AppRole.ADMIN,
      });
      expect(!result.ok && result.error).toBeInstanceOf(ConflictError);
      expect(repo.setUserActive).not.toHaveBeenCalled();
    }
  });

  it("penonaktifan tetap boleh untuk pegawai yang sudah tidak aktif", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ isActive: true, pegawaiStatus: StatusPegawai.PENSIUN })),
    });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: false,
      actorRole: AppRole.ADMIN,
    });
    expect(result).toEqual({ ok: true, value: { changed: true } });
  });

  it("no-op (changed:false) bila status sama; tidak menulis audit", async () => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(akun({ isActive: true })) });
    const result = await new TogglePegawaiAccountStatus(repo).execute({
      ...base,
      isActive: true,
      actorRole: AppRole.ADMIN,
    });
    expect(result).toEqual({ ok: true, value: { changed: false } });
    expect(repo.setUserActive).not.toHaveBeenCalled();
  });
});

describe("ResetPegawaiAccountPassword", () => {
  const base = { userId: "user-1", pegawaiId: "pg-1", passwordHash: "hash-baru", actorId: "actor-1" };

  it("mereset password akun yang boleh dikelola", async () => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(akun()) });
    const result = await new ResetPegawaiAccountPassword(repo).execute({
      ...base,
      actorRole: AppRole.ADMIN,
    });
    expect(result).toEqual({ ok: true, value: undefined });
    expect(repo.resetUserPassword).toHaveBeenCalledWith({
      userId: "user-1",
      passwordHash: "hash-baru",
      actorId: "actor-1",
    });
  });

  it("NotFound bila akun tidak ada", async () => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(null) });
    const result = await new ResetPegawaiAccountPassword(repo).execute({
      ...base,
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(repo.resetUserPassword).not.toHaveBeenCalled();
  });

  it("ADMIN ditolak mereset password akun ADMIN/SUPER_ADMIN", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ activeRole: AppRole.SUPER_ADMIN, roles: [AppRole.SUPER_ADMIN] })),
    });
    const result = await new ResetPegawaiAccountPassword(repo).execute({
      ...base,
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(AuthorizationError);
    expect(repo.resetUserPassword).not.toHaveBeenCalled();
  });

  it("role non-admin ditolak, SUPER_ADMIN diizinkan", async () => {
    const target = akun({ activeRole: AppRole.ADMIN, roles: [AppRole.ADMIN] });
    const denied = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(target) });
    const allowed = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(target) });
    const kepala = await new ResetPegawaiAccountPassword(denied).execute({
      ...base,
      actorRole: AppRole.KEPALA,
    });
    const superAdmin = await new ResetPegawaiAccountPassword(allowed).execute({
      ...base,
      actorRole: AppRole.SUPER_ADMIN,
    });
    expect(!kepala.ok && kepala.error).toBeInstanceOf(AuthorizationError);
    expect(superAdmin.ok).toBe(true);
  });
});

describe("UpdatePegawaiAccountRoles", () => {
  const base = { userId: "user-1", pegawaiId: "pg-1", actorId: "actor-1" };

  it("NotFound bila akun tidak ada", async () => {
    const repo = makeRepo({ findUserAccount: vi.fn().mockResolvedValue(null) });
    const result = await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI],
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(repo.replaceUserRoles).not.toHaveBeenCalled();
  });

  it("ADMIN ditolak mengubah akun yang sudah memegang role di luar KEPALA/PEGAWAI", async () => {
    const repo = makeRepo({
      findUserAccount: vi.fn().mockResolvedValue(akun({ roles: [AppRole.PEGAWAI, AppRole.ADMIN] })),
    });
    const result = await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI],
      actorRole: AppRole.ADMIN,
    });
    expect(!result.ok && result.error).toBeInstanceOf(AuthorizationError);
    expect(repo.replaceUserRoles).not.toHaveBeenCalled();
  });

  it("mempertahankan activeRole lama bila masih termasuk role baru", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ activeRole: AppRole.KEPALA, roles: [AppRole.KEPALA] })),
    });
    await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI, AppRole.KEPALA],
      actorRole: AppRole.ADMIN,
    });
    expect(repo.replaceUserRoles).toHaveBeenCalledWith(
      expect.objectContaining({ activeRole: AppRole.KEPALA, userId: "user-1", actorId: "actor-1" }),
    );
  });

  it("memindahkan activeRole bila role lama dicabut", async () => {
    const repo = makeRepo({
      findUserAccount: vi
        .fn()
        .mockResolvedValue(akun({ activeRole: AppRole.KEPALA, roles: [AppRole.KEPALA, AppRole.PEGAWAI] })),
    });
    await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI],
      actorRole: AppRole.ADMIN,
    });
    expect(repo.replaceUserRoles).toHaveBeenCalledWith(
      expect.objectContaining({ activeRole: AppRole.PEGAWAI }),
    );
  });

  it("peringatan kopling KEPALA hanya bila KEPALA diberikan tetapi bukan kepala satker", async () => {
    const buat = (isKepala: boolean) =>
      makeRepo({
        findUserAccount: vi.fn().mockResolvedValue(akun()),
        isKepalaSatker: vi.fn().mockResolvedValue(isKepala),
      });
    const tanpaKopling = await new UpdatePegawaiAccountRoles(buat(false)).execute({
      ...base,
      roles: [AppRole.KEPALA],
      actorRole: AppRole.ADMIN,
    });
    const denganKopling = await new UpdatePegawaiAccountRoles(buat(true)).execute({
      ...base,
      roles: [AppRole.KEPALA],
      actorRole: AppRole.ADMIN,
    });
    const tanpaKepala = await new UpdatePegawaiAccountRoles(buat(false)).execute({
      ...base,
      roles: [AppRole.PEGAWAI],
      actorRole: AppRole.ADMIN,
    });
    expect(tanpaKopling).toEqual({ ok: true, value: { needsKepalaCouplingWarning: true } });
    expect(denganKopling).toEqual({ ok: true, value: { needsKepalaCouplingWarning: false } });
    expect(tanpaKepala).toEqual({ ok: true, value: { needsKepalaCouplingWarning: false } });
  });
});
