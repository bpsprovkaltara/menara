import { createHash } from "node:crypto";
import { describe, expect, it } from "bun:test";

import { ApiClient } from "@/core/entities/ApiClient";
import { generateApiKey, hashApiKey } from "@/core/use-cases/api-client/generate-api-key";

describe("generateApiKey", () => {
  it("menghasilkan key berprefiks mnr_ dengan entropi 32 byte", () => {
    const { key } = generateApiKey();
    expect(key.startsWith("mnr_")).toBe(true);
    expect(key.length).toBe(4 + 43); // base64url dari 32 byte = 43 karakter
  });

  it("tidak pernah menghasilkan key yang sama dua kali", () => {
    const keys = new Set(Array.from({ length: 200 }, () => generateApiKey().key));
    expect(keys.size).toBe(200);
  });

  it("keyHash adalah SHA-256 hex dari key penuh", () => {
    const { key, keyHash } = generateApiKey();
    expect(keyHash).toBe(createHash("sha256").update(key).digest("hex"));
    expect(hashApiKey(key)).toBe(keyHash);
  });

  it("keyPrefix adalah 12 karakter pertama dan bukan rahasia yang dapat dipulihkan", () => {
    const { key, keyPrefix } = generateApiKey();
    expect(keyPrefix).toBe(key.slice(0, 12));
    expect(key.startsWith(keyPrefix)).toBe(true);
    expect(keyPrefix.length).toBeLessThan(key.length);
  });
});

describe("ApiClient entity", () => {
  const base = {
    id: "c-1",
    name: "suaraku",
    description: null,
    keyHash: "hash-rahasia",
    keyPrefix: "mnr_abcdefg",
    scopes: ["pegawai:read"],
    isActive: true,
    expiresAt: null,
    revokedAt: null,
    createdById: "u-1",
    lastUsedAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  };

  it("menolak nama kosong", () => {
    expect(() => ApiClient.create({ ...base, name: "  " })).toThrow(/nama/i);
  });

  it("menolak client tanpa scope", () => {
    expect(() => ApiClient.create({ ...base, scopes: [] })).toThrow(/scope/i);
  });

  it("toJSON tidak pernah membocorkan keyHash", () => {
    const json = ApiClient.create(base).toJSON();
    expect(json).not.toHaveProperty("keyHash");
    expect(JSON.stringify(json)).not.toContain("hash-rahasia");
    expect(json.keyPrefix).toBe("mnr_abcdefg");
  });

  it("revoke mengembalikan instance baru tanpa memutasi yang lama", () => {
    const client = ApiClient.create(base);
    const revoked = client.revoke(new Date("2026-08-02T00:00:00.000Z"));
    expect(client.isUsable(new Date("2026-08-03T00:00:00.000Z"))).toBe(true);
    expect(revoked.isUsable(new Date("2026-08-03T00:00:00.000Z"))).toBe(false);
    expect(revoked).not.toBe(client);
  });

  it("rotasi tidak menghidupkan kembali client yang sudah dicabut", () => {
    const dicabut = ApiClient.create(base).revoke(new Date("2026-08-02T00:00:00.000Z"));
    const diputar = dicabut.withNewKey({ keyHash: "hash-baru", keyPrefix: "mnr_baru123" });

    expect(diputar.keyPrefix).toBe("mnr_baru123");
    expect(diputar.isRevoked).toBe(true);
    expect(diputar.isUsable(new Date("2026-08-03T00:00:00.000Z"))).toBe(false);
  });

  it("tidak dapat dipakai bila nonaktif atau kedaluwarsa", () => {
    const now = new Date("2026-08-03T00:00:00.000Z");
    expect(ApiClient.create({ ...base, isActive: false }).isUsable(now)).toBe(false);
    expect(
      ApiClient.create({ ...base, expiresAt: new Date("2026-08-02T00:00:00.000Z") }).isUsable(now),
    ).toBe(false);
    expect(
      ApiClient.create({ ...base, expiresAt: new Date("2026-08-04T00:00:00.000Z") }).isUsable(now),
    ).toBe(true);
  });
});
