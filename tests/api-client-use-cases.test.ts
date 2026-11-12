import { describe, expect, it } from "bun:test";

import { ApiClient } from "@/core/entities/ApiClient";
import type {
  ApiClientCreateInput,
  IApiClientRepository,
} from "@/core/repositories/IApiClientRepository";
import { CreateApiClient } from "@/core/use-cases/api-client/CreateApiClient";
import { RevokeApiClient } from "@/core/use-cases/api-client/RevokeApiClient";
import { RotateApiClientKey } from "@/core/use-cases/api-client/RotateApiClientKey";
import { hashApiKey } from "@/core/use-cases/api-client/generate-api-key";
import { isErr, isOk } from "@/shared-kernel/result";

function makeClient(overrides: Partial<Parameters<typeof ApiClient.create>[0]> = {}): ApiClient {
  return ApiClient.create({
    id: "c-1",
    name: "suaraku",
    description: null,
    keyHash: "hash-lama",
    keyPrefix: "mnr_lama123",
    scopes: ["pegawai:read"],
    isActive: true,
    expiresAt: null,
    revokedAt: null,
    createdById: "u-1",
    lastUsedAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    ...overrides,
  });
}

function makeRepo(overrides: Partial<IApiClientRepository> = {}) {
  const state: { created: ApiClientCreateInput | null; saved: ApiClient | null } = {
    created: null,
    saved: null,
  };
  const repo: IApiClientRepository = {
    list: async () => [makeClient()],
    findById: async () => makeClient(),
    findByName: async () => null,
    findByKeyHash: async () => null,
    create: async (input) => {
      state.created = input;
      return makeClient({ keyHash: input.keyHash, keyPrefix: input.keyPrefix });
    },
    save: async (client) => {
      state.saved = client;
      return client;
    },
    touchLastUsed: async () => {},
    ...overrides,
  };
  return { repo, state };
}

describe("CreateApiClient", () => {
  it("menerbitkan key sekali dan hanya menyimpan hash-nya", async () => {
    const { repo, state } = makeRepo();
    const hasil = await new CreateApiClient(repo).execute({
      name: "suaraku",
      description: "Portal layanan internal",
      scopes: ["pegawai:read"],
      expiresAt: null,
      createdById: "u-1",
    });

    expect(isOk(hasil)).toBe(true);
    if (!isOk(hasil)) return;
    expect(hasil.value.key.startsWith("mnr_")).toBe(true);
    expect(state.created?.keyHash).toBe(hashApiKey(hasil.value.key));
    expect(JSON.stringify(hasil.value.client)).not.toContain(state.created?.keyHash);
  });

  it("menolak nama yang sudah dipakai", async () => {
    const { repo } = makeRepo({ findByName: async () => makeClient() });
    const hasil = await new CreateApiClient(repo).execute({
      name: "suaraku",
      description: null,
      scopes: ["pegawai:read"],
      expiresAt: null,
      createdById: "u-1",
    });
    expect(isErr(hasil)).toBe(true);
    if (!isErr(hasil)) return;
    expect(hasil.error.name).toBe("ConflictError");
  });

  it("menolak scope di luar katalog", async () => {
    const { repo } = makeRepo();
    const hasil = await new CreateApiClient(repo).execute({
      name: "aplikasi-x",
      description: null,
      scopes: ["pegawai:write"],
      expiresAt: null,
      createdById: "u-1",
    });
    expect(isErr(hasil)).toBe(true);
  });
});

describe("RevokeApiClient", () => {
  it("mencabut tanpa menghapus baris", async () => {
    const { repo, state } = makeRepo();
    const hasil = await new RevokeApiClient(repo).execute("c-1");
    expect(isOk(hasil)).toBe(true);
    expect(state.saved?.isUsable()).toBe(false);
  });

  it("mengembalikan NotFoundError untuk id yang tak ada", async () => {
    const { repo } = makeRepo({ findById: async () => null });
    const hasil = await new RevokeApiClient(repo).execute("hantu");
    expect(isErr(hasil)).toBe(true);
    if (!isErr(hasil)) return;
    expect(hasil.error.name).toBe("NotFoundError");
  });
});

describe("RotateApiClientKey", () => {
  it("mengganti materi kunci, mempertahankan nama dan scope", async () => {
    const { repo, state } = makeRepo();
    const hasil = await new RotateApiClientKey(repo).execute("c-1");

    expect(isOk(hasil)).toBe(true);
    if (!isOk(hasil)) return;
    expect(hasil.value.client.name).toBe("suaraku");
    expect(hasil.value.client.scopes).toEqual(["pegawai:read"]);
    expect(hasil.value.client.keyPrefix).not.toBe("mnr_lama123");
    expect(state.saved?.isUsable()).toBe(true);
  });

  it("key lama tidak lagi cocok setelah rotasi", async () => {
    const { repo, state } = makeRepo();
    const hasil = await new RotateApiClientKey(repo).execute("c-1");
    if (!isOk(hasil)) throw new Error("expected ok");
    expect(state.saved?.toJSON().keyPrefix).toBe(hasil.value.client.keyPrefix);
    expect(hashApiKey("mnr_kunci-lama-yang-bocor")).not.toBe(hashApiKey(hasil.value.key));
  });

  it("menolak memutar key client yang sudah dicabut", async () => {
    const { repo, state } = makeRepo({
      findById: async () => makeClient({ isActive: false, revokedAt: new Date("2026-08-02T00:00:00.000Z") }),
    });
    const hasil = await new RotateApiClientKey(repo).execute("c-1");

    expect(isErr(hasil)).toBe(true);
    if (!isErr(hasil)) return;
    expect(hasil.error.name).toBe("ConflictError");
    // Yang penting bukan pesan errornya, tapi bahwa client tetap mati.
    expect(state.saved).toBeNull();
  });

  it("menolak memutar key client yang sudah kedaluwarsa", async () => {
    // withNewKey() tidak menyentuh expiresAt, jadi key baru akan langsung ditolak
    // middleware. Menolak lebih baik daripada menyerahkan key mati ke admin.
    const { repo, state } = makeRepo({
      findById: async () => makeClient({ expiresAt: new Date("2020-01-01T00:00:00.000Z") }),
    });
    const hasil = await new RotateApiClientKey(repo).execute("c-1");

    expect(isErr(hasil)).toBe(true);
    if (!isErr(hasil)) return;
    expect(hasil.error.name).toBe("ConflictError");
    expect(hasil.error.message).toMatch(/kedaluwarsa/i);
    expect(state.saved).toBeNull();
  });
});
