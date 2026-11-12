/**
 * UpdatePegawaiAccountRoles dan CreatePegawaiAccount: role yang DIMINTA juga harus berada dalam wewenang actor,
 * bukan hanya role akun yang sudah ada. Pertahanan berlapis di use case; server action
 * `parseRoles` sudah memeriksa hal yang sama di boundary.
 */

import { describe, expect, it, vi } from "bun:test";
import { AppRole, StatusPegawai } from "../src/generated/prisma/enums";
import type { IUserAccountRepository } from "../src/core/repositories/IUserAccountRepository";
import { UpdatePegawaiAccountRoles } from "../src/core/use-cases/pegawai/UpdatePegawaiAccountRoles";
import { CreatePegawaiAccount } from "../src/core/use-cases/pegawai/CreatePegawaiAccount";
import { AuthorizationError } from "../src/core/errors/domain-error";

function repoUntukAkunPegawai() {
  return {
    findPegawaiAccountEligibility: vi.fn(),
    findUserAccount: vi.fn().mockResolvedValue({
      id: "user-1",
      isActive: true,
      activeRole: AppRole.PEGAWAI,
      roles: [AppRole.PEGAWAI],
      pegawaiId: "pg-1",
      pegawaiStatus: StatusPegawai.AKTIF,
    }),
    createUserAccount: vi.fn(),
    setUserActive: vi.fn(),
    resetUserPassword: vi.fn(),
    replaceUserRoles: vi.fn().mockResolvedValue(undefined),
    switchActiveRole: vi.fn(),
    isKepalaSatker: vi.fn().mockResolvedValue(true),
  } satisfies IUserAccountRepository;
}

const base = { userId: "user-1", pegawaiId: "pg-1", actorId: "actor-1" };

describe("UpdatePegawaiAccountRoles — wewenang atas role yang diminta", () => {
  it.each([[AppRole.SUPER_ADMIN], [AppRole.ADMIN]])(
    "ADMIN ditolak memberi role %s; tidak ada penulisan",
    async (terlarang) => {
      const repo = repoUntukAkunPegawai();
      const result = await new UpdatePegawaiAccountRoles(repo).execute({
        ...base,
        roles: [AppRole.PEGAWAI, terlarang],
        actorRole: AppRole.ADMIN,
      });
      expect(!result.ok && result.error).toBeInstanceOf(AuthorizationError);
      expect(repo.replaceUserRoles).not.toHaveBeenCalled();
    },
  );

  it("ADMIN tetap boleh memberi KEPALA dan PEGAWAI", async () => {
    const repo = repoUntukAkunPegawai();
    const result = await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI, AppRole.KEPALA],
      actorRole: AppRole.ADMIN,
    });
    expect(result.ok).toBe(true);
    expect(repo.replaceUserRoles).toHaveBeenCalledTimes(1);
  });

  it("SUPER_ADMIN boleh memberi role apa pun", async () => {
    const repo = repoUntukAkunPegawai();
    const result = await new UpdatePegawaiAccountRoles(repo).execute({
      ...base,
      roles: [AppRole.PEGAWAI, AppRole.ADMIN],
      actorRole: AppRole.SUPER_ADMIN,
    });
    expect(result.ok).toBe(true);
    expect(repo.replaceUserRoles).toHaveBeenCalledTimes(1);
  });
});

describe("CreatePegawaiAccount — wewenang atas role awal", () => {
  const input = {
    email: "baru@example.test",
    name: "Pegawai Baru",
    passwordHash: "hash",
    pegawaiId: "pg-1",
    roles: [AppRole.PEGAWAI],
    activeRole: AppRole.PEGAWAI,
    actorId: "actor-1",
  };

  function repoLayak() {
    const repo = repoUntukAkunPegawai();
    return Object.assign(repo, {
      findPegawaiAccountEligibility: vi
        .fn()
        .mockResolvedValue({ status: StatusPegawai.AKTIF, hasLiveAccount: false }),
      createUserAccount: vi.fn().mockResolvedValue("user-baru"),
    });
  }

  it.each([[AppRole.SUPER_ADMIN], [AppRole.ADMIN]])(
    "ADMIN ditolak membuat akun dengan role %s; tidak ada penulisan",
    async (terlarang) => {
      const repo = repoLayak();
      const result = await new CreatePegawaiAccount(repo).execute({
        ...input,
        roles: [AppRole.PEGAWAI, terlarang],
        actorRole: AppRole.ADMIN,
      });
      expect(!result.ok && result.error).toBeInstanceOf(AuthorizationError);
      expect(repo.createUserAccount).not.toHaveBeenCalled();
    },
  );

  it("ADMIN boleh membuat akun PEGAWAI/KEPALA; actorRole tidak diteruskan ke repository", async () => {
    const repo = repoLayak();
    const result = await new CreatePegawaiAccount(repo).execute({
      ...input,
      roles: [AppRole.PEGAWAI, AppRole.KEPALA],
      actorRole: AppRole.ADMIN,
    });
    expect(result).toEqual({ ok: true, value: { userId: "user-baru" } });
    expect(repo.createUserAccount.mock.calls[0][0]).not.toHaveProperty("actorRole");
  });

  it("SUPER_ADMIN boleh membuat akun ADMIN", async () => {
    const repo = repoLayak();
    const result = await new CreatePegawaiAccount(repo).execute({
      ...input,
      roles: [AppRole.ADMIN],
      activeRole: AppRole.ADMIN,
      actorRole: AppRole.SUPER_ADMIN,
    });
    expect(result.ok).toBe(true);
  });
});
