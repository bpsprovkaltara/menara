/** Route status/pemicu sinkronisasi tim: hanya ADMIN/SUPER_ADMIN (requireWrite). */
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { AuthorizationError, ConflictError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({ requireWrite: vi.fn(), sinkron: vi.fn(), status: vi.fn() }));

vi.mock("@/shared/lib/authz", () => ({ requireWrite: mocks.requireWrite }));
vi.mock("@/application/composition/kinara-tim-sync", () => ({
  resolveSinkronkanTimUseCase: () => ({ execute: mocks.sinkron }),
  resolveBacaStatusSinkronTimUseCase: () => ({ execute: mocks.status }),
}));

const post = (q = "") => POST(new Request(`http://localhost/api/v1/sinkronisasi-tim${q}`, { method: "POST" }));
import { GET, POST } from "../src/app/api/v1/sinkronisasi-tim/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.sinkron.mockResolvedValue({ ok: true, value: { status: "BERHASIL" } });
  mocks.status.mockResolvedValue({ ok: true, value: { dikonfigurasi: true } });
});

describe("akses", () => {
  it("403 untuk peran tanpa izin tulis; use case tidak dipanggil", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    expect((await GET()).status).toBe(403);
    expect((await post()).status).toBe(403);
    expect(mocks.sinkron).not.toHaveBeenCalled();
    expect(mocks.status).not.toHaveBeenCalled();
  });
});

describe("pemicu", () => {
  it("menjalankan sinkronisasi atas nama aktor", async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, data: { status: "BERHASIL" } });
    expect(mocks.sinkron).toHaveBeenCalledWith({ actorId: "user-1", mode: "OTOMATIS" });
  });

  it("?mode=snapshot memaksa muat ulang penuh (pemulihan)", async () => {
    await post("?mode=snapshot");
    expect(mocks.sinkron).toHaveBeenCalledWith({ actorId: "user-1", mode: "SNAPSHOT" });
  });

  it("409 saat belum dikonfigurasi atau sedang berjalan", async () => {
    mocks.sinkron.mockResolvedValue({ ok: false, error: new ConflictError("Sinkronisasi sedang berjalan.") });
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("CONFLICT");
  });

  it("status dibaca lewat GET", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ dikonfigurasi: true });
  });
});
