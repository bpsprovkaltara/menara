import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";

const mocks = hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/infrastructure/database/prisma/client", () => ({
  prisma: { apiClient: { findUnique: mocks.findUnique, update: mocks.update } },
}));

import { hashApiKey, requireApiClient } from "@/infrastructure/auth/api-client.middleware";

const KEY = "mnr_kunci-uji";

function request(headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3002/api/sync/v1/pegawai/changes", { headers });
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "c-1",
    name: "suaraku",
    description: null,
    keyHash: hashApiKey(KEY),
    keyPrefix: "mnr_kunci-u",
    scopes: ["pegawai:read"],
    isActive: true,
    expiresAt: null,
    revokedAt: null,
    createdById: null,
    lastUsedAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("requireApiClient", () => {
  it("menerima key aktif dengan scope yang cocok", async () => {
    mocks.findUnique.mockResolvedValue(row());
    await expect(
      requireApiClient(request({ Authorization: `Bearer ${KEY}` }), "pegawai:read"),
    ).resolves.toMatchObject({ name: "suaraku" });
  });

  it("menolak key yang sudah dicabut", async () => {
    mocks.findUnique.mockResolvedValue(
      row({ isActive: false, revokedAt: new Date("2026-08-02T00:00:00.000Z") }),
    );
    await expect(
      requireApiClient(request({ Authorization: `Bearer ${KEY}` }), "pegawai:read"),
    ).rejects.toThrow(/tidak valid/i);
  });

  it("menolak key yang kedaluwarsa", async () => {
    mocks.findUnique.mockResolvedValue(row({ expiresAt: new Date("2020-01-01T00:00:00.000Z") }));
    await expect(
      requireApiClient(request({ Authorization: `Bearer ${KEY}` }), "pegawai:read"),
    ).rejects.toThrow(/tidak valid/i);
  });

  it("menolak scope yang tidak dimiliki", async () => {
    mocks.findUnique.mockResolvedValue(row({ scopes: ["lain:read"] }));
    await expect(
      requireApiClient(request({ Authorization: `Bearer ${KEY}` }), "pegawai:read"),
    ).rejects.toThrow(/scope/i);
  });

  it("menolak permintaan tanpa header Authorization", async () => {
    await expect(requireApiClient(request(), "pegawai:read")).rejects.toThrow(/Authorization/i);
  });

  it("tidak pernah memuat key pada pesan error", async () => {
    mocks.findUnique.mockResolvedValue(null);
    const error = await requireApiClient(
      request({ Authorization: `Bearer ${KEY}` }),
      "pegawai:read",
    ).catch((e: Error) => e);
    expect(String(error)).not.toContain(KEY);
  });
});
