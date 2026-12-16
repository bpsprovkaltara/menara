/**
 * Test route: /api/v1/api-clients — status, envelope, typed error, dan
 * pastikan key plaintext hanya keluar sekali pada respons 201.
 */

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";

import { ConflictError } from "@/core/errors/domain-error";
import { err, ok } from "@/shared-kernel/result";

const mocks = hoisted(() => ({
  requireRole: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requireRole: mocks.requireRole }));
vi.mock("@/application/composition/api-client", () => ({
  resolveListApiClientsUseCase: () => ({ execute: mocks.list }),
  resolveCreateApiClientUseCase: () => ({ execute: mocks.create }),
  resolveRevokeApiClientUseCase: () => ({ execute: vi.fn() }),
  resolveRotateApiClientKeyUseCase: () => ({ execute: vi.fn() }),
}));

import { GET, POST } from "@/app/api/v1/api-clients/route";

function postRequest(body: unknown) {
  return new NextRequest("http://localhost:3002/api/v1/api-clients", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue({ user: { id: "u-1" } });
});

describe("GET /api/v1/api-clients", () => {
  it("membatasi ke SUPER_ADMIN", async () => {
    mocks.list.mockResolvedValue(ok([]));
    await GET(new NextRequest("http://localhost:3000/api/v1/api-clients"));
    expect(mocks.requireRole).toHaveBeenCalledWith(["SUPER_ADMIN"]);
  });

  it("mengembalikan daftar tanpa hash", async () => {
    mocks.list.mockResolvedValue(ok([{ id: "c-1", name: "suaraku", keyPrefix: "mnr_abc" }]));
    const res = await GET(new NextRequest("http://localhost:3000/api/v1/api-clients"));
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).not.toContain("keyHash");
  });

  it("meneruskan query q dan status ke use case; status invalid diabaikan", async () => {
    mocks.list.mockResolvedValue(ok([]));
    await GET(new NextRequest("http://localhost:3000/api/v1/api-clients?q=suaraku&status=aktif"));
    expect(mocks.list).toHaveBeenLastCalledWith({ q: "suaraku", status: "AKTIF" });

    await GET(new NextRequest("http://localhost:3000/api/v1/api-clients?status=aneh"));
    expect(mocks.list).toHaveBeenLastCalledWith(undefined);
  });
});

describe("POST /api/v1/api-clients", () => {
  it("menolak body invalid", async () => {
    const res = await POST(postRequest({ name: "" }));
    expect(res.status).toBe(400);
  });

  it("menolak scope di luar katalog pada boundary", async () => {
    const res = await POST(postRequest({ name: "x", scopes: ["pegawai:write"] }));
    expect(res.status).toBe(400);
  });

  it("mengembalikan key plaintext tepat satu kali pada 201", async () => {
    mocks.create.mockResolvedValue(
      ok({ client: { id: "c-1", name: "suaraku", keyPrefix: "mnr_abc" }, key: "mnr_rahasia" }),
    );
    const res = await POST(postRequest({ name: "suaraku", scopes: ["pegawai:read"] }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data.key).toBe("mnr_rahasia");
  });

  it("meneruskan id pembuat dari sesi", async () => {
    mocks.create.mockResolvedValue(ok({ client: {}, key: "mnr_x" }));
    await POST(postRequest({ name: "suaraku", scopes: ["pegawai:read"] }));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ createdById: "u-1" }));
  });

  it("memetakan nama duplikat ke 409", async () => {
    mocks.create.mockResolvedValue(err(new ConflictError('Client "suaraku" sudah terdaftar')));
    const res = await POST(postRequest({ name: "suaraku", scopes: ["pegawai:read"] }));
    expect(res.status).toBe(409);
  });
});
