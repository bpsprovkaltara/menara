/**
 * Pintu masuk halaman/action yang sebelumnya membaca `auth()` mentah tanpa
 * penyegaran sesi DB: `(dashboard)/layout.tsx` dan `switchRoleAction`.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { AuthenticationError } from "@/core/errors/domain-error";
import { AppRole } from "@/generated/prisma/enums";

const mocks = hoisted(() => ({
  requirePageSession: vi.fn(),
  requireSession: vi.fn(),
  auth: vi.fn(),
  signOut: vi.fn(),
  updateSession: vi.fn(),
  kapasitasLayanan: vi.fn(),
  switchActiveRole: vi.fn(),
  cookies: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageSession: mocks.requirePageSession,
  requireSession: mocks.requireSession,
}));
vi.mock("@/infrastructure/auth", () => ({
  auth: mocks.auth,
  signOut: mocks.signOut,
  updateSession: mocks.updateSession,
}));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/application/composition/layanan", () => ({
  resolveKapasitasLayananUseCase: () => ({ execute: mocks.kapasitasLayanan }),
}));
vi.mock("@/application/composition/auth", () => ({
  resolveSwitchActiveRoleUseCase: () => ({ execute: mocks.switchActiveRole }),
}));
vi.mock("@/presentation/components/layout/dashboard-shell", () => ({
  DashboardShell: ({ user }: { user: { name: string; role: string } }) =>
    `[shell:${user.name}|${user.role}]`,
}));

import DashboardLayout from "../src/app/(dashboard)/layout";
import { switchRoleAction } from "../src/app/actions/auth";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: "u-1", name: "Stale JWT", role: AppRole.ADMIN, roles: [AppRole.ADMIN] } });
  mocks.cookies.mockResolvedValue({ get: () => undefined });
  mocks.kapasitasLayanan.mockResolvedValue({ ok: true, value: { bolehAntrean: false } });
  mocks.switchActiveRole.mockResolvedValue({ ok: true, value: { activeRole: AppRole.PEGAWAI } });
});

describe("DashboardLayout memakai guard penyegaran sesi (requirePageSession)", () => {
  it("menolak sesi yang gagal penyegaran DB tanpa memuat kapasitas layanan", async () => {
    mocks.requirePageSession.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(DashboardLayout({ children: null })).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.requirePageSession).toHaveBeenCalledTimes(1);
    expect(mocks.kapasitasLayanan).not.toHaveBeenCalled();
  });
});

describe("switchRoleAction memakai guard penyegaran sesi (requireSession)", () => {
  it("menolak perpindahan peran saat guard sesi menolak pegawai non-layak", async () => {
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Akun tidak aktif."));
    const formData = new FormData();
    formData.set("role", AppRole.PEGAWAI);

    await expect(switchRoleAction(formData)).rejects.toThrow(AuthenticationError);
    expect(mocks.requireSession).toHaveBeenCalledTimes(1);
    expect(mocks.switchActiveRole).not.toHaveBeenCalled();
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });
});
