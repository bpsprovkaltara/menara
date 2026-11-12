/**
 * Test route: argumen `roles` yang diteruskan ke `requireScoped` dan wiring
 * scope KEPALA kosong `[]` (harus sampai ke use case sebagai `[]`, bukan
 * undefined/null — kalau tidak, scope kosong bocor jadi tak terbatas).
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { NotFoundError } from "../src/core/errors/domain-error";
import { AppRole } from "../src/generated/prisma/enums";
import { DASHBOARD_ROLES, HR_READ_ROLES } from "../src/shared/lib/roles";

const mocks = hoisted(() => ({
  requireScoped: vi.fn(),
  requireWrite: vi.fn(),
  requireHrRead: vi.fn(),
  statistik: vi.fn(),
  notifikasi: vi.fn(),
  riwayatTim: vi.fn(),
  rekList: vi.fn(),
  rekUpsert: vi.fn(),
  rekDelete: vi.fn(),
  rencanaList: vi.fn(),
  saran: vi.fn(),
  timList: vi.fn(),
  timGet: vi.fn(),
  usulanGet: vi.fn(),
  usulanStatus: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScoped: mocks.requireScoped,
  requireWrite: mocks.requireWrite,
  requireHrRead: mocks.requireHrRead,
}));

vi.mock("@/application/composition/dashboard", () => ({
  resolveRingkasanStatistikSDMUseCase: () => ({ execute: mocks.statistik }),
  resolveNotifikasiRingkasanUseCase: () => ({ execute: mocks.notifikasi }),
}));
vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListRiwayatTimPegawaiUseCase: () => ({ execute: mocks.riwayatTim }),
  resolveListTimKerjaUseCase: () => ({ execute: mocks.timList }),
  resolveGetTimKerjaUseCase: () => ({ execute: mocks.timGet }),
}));
vi.mock("@/application/composition/rekomendasi", () => ({
  resolveListRekomendasiKepalaUseCase: () => ({ execute: mocks.rekList }),
  resolveUpsertRekomendasiKepalaUseCase: () => ({ execute: mocks.rekUpsert }),
  resolveDeleteRekomendasiKepalaUseCase: () => ({ execute: mocks.rekDelete }),
}));
vi.mock("@/application/composition/rencana-penugasan", () => ({
  resolveListRencanaPenugasanUseCase: () => ({ execute: mocks.rencanaList }),
  resolveCreateRencanaPenugasanUseCase: () => ({ execute: vi.fn() }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveSaranPromosiUseCase: () => ({ execute: mocks.saran }),
}));
vi.mock("@/application/composition/usulan-kp", () => ({
  resolveGetUsulanUseCase: () => ({ execute: mocks.usulanGet }),
  resolveUpdateUsulanUseCase: () => ({ execute: vi.fn() }),
  resolveUbahStatusUsulanUseCase: () => ({ execute: mocks.usulanStatus }),
  resolveDeleteUsulanUseCase: () => ({ execute: vi.fn() }),
}));

import { GET as statistikGET } from "../src/app/api/v1/dashboard/statistik-sdm/route";
import { GET as notifikasiGET } from "../src/app/api/v1/notifikasi/route";
import { GET as riwayatTimGET } from "../src/app/api/v1/pegawai/[id]/riwayat-tim/route";
import { GET as rekGET, POST as rekPOST } from "../src/app/api/v1/rekomendasi/route";
import { DELETE as rekDELETE } from "../src/app/api/v1/rekomendasi/[id]/route";
import { GET as rencanaGET } from "../src/app/api/v1/rencana-penugasan/route";
import { GET as saranGET } from "../src/app/api/v1/saran-promosi/route";
import { GET as timListGET } from "../src/app/api/v1/tim-kerja/route";
import { GET as timDetailGET } from "../src/app/api/v1/tim-kerja/[id]/route";
import {
  GET as usulanGET,
  PATCH as usulanPATCH,
} from "../src/app/api/v1/usulan-kenaikan-pangkat/[id]/route";

const UUID = "00000000-0000-4000-8000-000000000000";
const req = (url = "http://localhost/api", init?: ConstructorParameters<typeof NextRequest>[1]) =>
  new NextRequest(url, init);
const ctx = { params: Promise.resolve({ id: UUID }) };
const empty = { ok: true, value: {} };

type Case = {
  name: string;
  roles: AppRole[];
  mock: keyof typeof mocks;
  /** Field scope yang harus `[]` pada argumen use case. */
  field: string;
  call: () => Promise<Response>;
};

const SA_KEPALA = [AppRole.SUPER_ADMIN, AppRole.KEPALA];

const cases: Case[] = [
  { name: "GET dashboard/statistik-sdm", roles: DASHBOARD_ROLES, mock: "statistik", field: "unitKerjaIds", call: () => statistikGET() },
  { name: "GET notifikasi", roles: DASHBOARD_ROLES, mock: "notifikasi", field: "unitKerjaIds", call: () => notifikasiGET() },
  { name: "GET pegawai/[id]/riwayat-tim", roles: DASHBOARD_ROLES, mock: "riwayatTim", field: "unitKerjaIds", call: () => riwayatTimGET(req(), ctx) },
  { name: "GET rekomendasi", roles: DASHBOARD_ROLES, mock: "rekList", field: "unitKerjaIds", call: () => rekGET(req()) },
  {
    name: "POST rekomendasi",
    roles: SA_KEPALA,
    mock: "rekUpsert",
    field: "allowedUnitIds",
    call: () =>
      rekPOST(
        req("http://localhost/api", {
          method: "POST",
          body: JSON.stringify({ pegawaiId: UUID, periode: "2026", modul: "MUTASI" }),
        }),
      ),
  },
  { name: "DELETE rekomendasi/[id]", roles: SA_KEPALA, mock: "rekDelete", field: "allowedUnitIds", call: () => rekDELETE(req(), ctx) },
  { name: "GET rencana-penugasan", roles: DASHBOARD_ROLES, mock: "rencanaList", field: "satkerIds", call: () => rencanaGET(req()) },
  { name: "GET saran-promosi", roles: DASHBOARD_ROLES, mock: "saran", field: "unitKerjaIds", call: () => saranGET() },
  { name: "GET tim-kerja", roles: DASHBOARD_ROLES, mock: "timList", field: "unitKerjaIds", call: () => timListGET(req()) },
  { name: "GET tim-kerja/[id]", roles: DASHBOARD_ROLES, mock: "timGet", field: "unitKerjaIds", call: () => timDetailGET(req(), ctx) },
  {
    name: "PATCH usulan-kenaikan-pangkat/[id] (statusUsulan)",
    roles: [AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA],
    mock: "usulanStatus",
    field: "actorAllowedUnitIds",
    call: () =>
      usulanPATCH(
        req("http://localhost/api", {
          method: "PATCH",
          body: JSON.stringify({ statusUsulan: "DITOLAK" }),
        }),
        ctx,
      ),
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScoped.mockResolvedValue({
    session: { user: { id: "k-1", role: "KEPALA", pegawaiId: "p-1" } },
    scope: [],
  });
  mocks.requireHrRead.mockResolvedValue({ user: { id: "a-1", role: "ADMIN" } });
  // Minimal agar route tidak melempar: list → rows kosong, lainnya → objek kosong.
  mocks.statistik.mockResolvedValue(empty);
  mocks.notifikasi.mockResolvedValue(empty);
  mocks.riwayatTim.mockResolvedValue({ ok: true, value: { rows: [] } });
  mocks.rekList.mockResolvedValue({ ok: true, value: [] });
  mocks.rekUpsert.mockResolvedValue({ ok: true, value: { toJSON: () => ({}) } });
  mocks.rekDelete.mockResolvedValue({ ok: true, value: undefined });
  mocks.rencanaList.mockResolvedValue({ ok: true, value: { data: [], total: 0 } });
  mocks.saran.mockResolvedValue({ ok: true, value: [] });
  mocks.timList.mockResolvedValue({ ok: true, value: { rows: [], total: 0 } });
  mocks.timGet.mockResolvedValue({
    ok: true,
    value: { tim: { toJSON: () => ({}) }, anggota: [] },
  });
  mocks.usulanStatus.mockResolvedValue({ ok: true, value: { toJSON: () => ({}) } });
});

describe("requireScoped: roles + scope KEPALA kosong diteruskan apa adanya", () => {
  it.each(cases)("$name", async (c) => {
    const res = await c.call();
    expect(res.status).toBeLessThan(300);
    expect(mocks.requireScoped).toHaveBeenCalledWith(c.roles);
    const arg = (mocks[c.mock] as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(arg[c.field]).toEqual([]);
  });
});

describe("GET usulan-kenaikan-pangkat/[id]", () => {
  it("requireHrRead dipanggil; NotFoundError → 404", async () => {
    mocks.usulanGet.mockResolvedValue({
      ok: false,
      error: new NotFoundError("Usulan tidak ditemukan"),
    });
    const res = await usulanGET(req(), ctx);
    expect(mocks.requireHrRead).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(404);
  });
});

// Penjaga: HR_READ_ROLES tidak boleh sama dengan DASHBOARD_ROLES (KEPALA).
it("DASHBOARD_ROLES memuat KEPALA, HR_READ_ROLES tidak", () => {
  expect(DASHBOARD_ROLES).toContain(AppRole.KEPALA);
  expect(HR_READ_ROLES).not.toContain(AppRole.KEPALA);
});
