/**
 * Test route API v1 tahap lanjut (G6): periode-kenaikan-pangkat (+[id]),
 * skenario-proyeksi (+[id]), penilaian-mutasi (+[id], rescore-batch),
 * penilaian-tugas-belajar (+[id], rescore-batch), ak-bulanan (+[id]),
 * usulan-kenaikan-pangkat (+[id]), audit, pegawai/[id]/proyeksi-pak,
 * kebutuhan-pegawai, ranking, profil-pengembangan, dashboard (kenaikan-pangkat,
 * ringkasan, rekap-abk), jabatan (+alias/pengganti), abk-name-mappings (+[id]),
 * penugasan-jabatan/batch, api-clients/[id] (+rotate).
 * Urutan guard → validasi Zod → use case → envelope ok()/error tetap
 * ditegakkan; guard, composition, dan prisma client di-mock; schema Zod dan
 * withErrorMapping nyata. Lihat tests/crud-routes.test.ts untuk pola asal.
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";

import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { SkenarioProyeksi } from "../src/core/entities/SkenarioProyeksi";

const guards = hoisted(() => ({
  requireSession: vi.fn(),
  requireHrRead: vi.fn(),
  requireRole: vi.fn(),
  requireWrite: vi.fn(),
  requireScoped: vi.fn(),
  requireDashboardRead: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => guards);

const auditLog = hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }));
vi.mock("@/infrastructure/database/prisma/client", () => ({
  prisma: { auditLog },
}));

// Route impor dan sync memuat berkas lewat helper bersama; helper dan
// service-nya di-mock supaya tidak ada parsing workbook sungguhan.
const impor = hoisted(() => ({
  readImportFile: vi.fn(),
  readImportFileFromFormData: vi.fn(),
  buildPak: vi.fn(),
  applyPak: vi.fn(),
  buildAbk: vi.fn(),
  applyAbk: vi.fn(),
  previewSync: vi.fn(),
  applySync: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/app/api/v1/import/_shared", () => ({
  readImportFile: impor.readImportFile,
  readImportFileFromFormData: impor.readImportFileFromFormData,
  maskSensitiveImportValue: (v: unknown) => v,
}));
vi.mock("@/app/api/v1/import/pak/_service", () => ({
  buildPakUploadPlan: impor.buildPak,
  applyPakUploadPlan: impor.applyPak,
}));
vi.mock("@/app/api/v1/import/abk/_service", () => ({
  buildAbkUploadPlan: impor.buildAbk,
  applyAbkUploadPlan: impor.applyAbk,
}));
vi.mock("@/app/api/v1/pegawai/sync/_shared", () => ({
  MAX_PEGAWAI_SYNC_FILE_SIZE: 20 * 1024 * 1024,
  validateWorkbookSignature: () => undefined,
  parseSyncMode: (v: unknown) => (v === "FULL_SNAPSHOT" ? "FULL_SNAPSHOT" : "DELTA"),
  requiredDigest: (v: unknown) => (typeof v === "string" ? v : null),
}));
vi.mock("@/core/use-cases/pegawai/SyncPegawaiFromExcel", () => ({
  previewPegawaiSync: impor.previewSync,
  applyPegawaiSync: impor.applySync,
}));
vi.mock("@/infrastructure/database/repositories/PrismaPegawaiSyncStore", () => ({
  PrismaPegawaiSyncStore: class {
    constructor(_prisma: unknown) {
      void _prisma; // hanya penanda argumen; store diuji lewat use case mock.
    }
  },
}));

type Exec = ReturnType<typeof vi.fn>;

/** Use case palsu per route; mock.module Bun tidak punya doMock, sekali saja. */
const E = hoisted(() => {
  const f = () => vi.fn();
  return {
    pkp: { list: f(), upsert: f(), del: f(), repoFindById: f() },
    skenario: { list: f(), save: f(), hitung: f(), del: f(), repoFindById: f() },
    mutasi: { list: f(), hitung: f(), rescore: f(), del: f() },
    tugasBelajar: { list: f(), hitung: f(), rescore: f(), del: f() },
    akBulanan: { list: f(), upsert: f(), del: f() },
    usulan: {
      list: f(),
      buat: f(),
      get: f(),
      update: f(),
      ubahStatus: f(),
      del: f(),
    },
    kebutuhan: { list: f(), set: f() },
    ranking: { ranking: f() },
    profil: { get: f(), set: f() },
    rekapAbk: { rekap: f() },
    pak: { hitungProyeksi: f(), daftar: f(), ringkasan: f() },
    jabatan: {
      list: f(),
      buat: f(),
      ubahAktif: f(),
      tambahAlias: f(),
      hapusAlias: f(),
      tetapkanPengganti: f(),
    },
    penugasanMassal: { massal: f() },
    apiClient: { revoke: f(), rotate: f() },
    pemetaan: { list: f(), save: f(), remove: f() },
  } satisfies Record<string, Record<string, Exec>>;
});

vi.mock("@/application/composition/periode-kp", () => ({
  resolveListPeriodeKenaikanPangkatUseCase: () => ({ execute: E.pkp.list }),
  resolveUpsertPeriodeKenaikanPangkatUseCase: () => ({ execute: E.pkp.upsert }),
  resolveDeletePeriodeKenaikanPangkatUseCase: () => ({ execute: E.pkp.del }),
  resolvePeriodeKenaikanPangkatRepository: () => ({
    findById: E.pkp.repoFindById,
  }),
}));
vi.mock("@/application/composition/skenario-proyeksi", () => ({
  resolveListSkenarioProyeksiUseCase: () => ({ execute: E.skenario.list }),
  resolveSaveSkenarioProyeksiUseCase: () => ({ execute: E.skenario.save }),
  resolveHitungSkenarioProyeksiUseCase: () => ({ execute: E.skenario.hitung }),
  resolveDeleteSkenarioProyeksiUseCase: () => ({ execute: E.skenario.del }),
  resolveSkenarioProyeksiRepository: () => ({
    findById: E.skenario.repoFindById,
  }),
}));
vi.mock("@/application/composition/mutasi", () => ({
  resolveListPenilaianMutasiUseCase: () => ({ execute: E.mutasi.list }),
  resolveHitungSkorMutasiUseCase: () => ({ execute: E.mutasi.hitung }),
  resolveRescoreSemuaMutasiUntukPeriodeUseCase: () => ({
    execute: E.mutasi.rescore,
  }),
  resolveDeletePenilaianMutasiUseCase: () => ({ execute: E.mutasi.del }),
}));
vi.mock("@/application/composition/tugas-belajar", () => ({
  resolveListPenilaianTugasBelajarUseCase: () => ({
    execute: E.tugasBelajar.list,
  }),
  resolveHitungSkorTugasBelajarUseCase: () => ({
    execute: E.tugasBelajar.hitung,
  }),
  resolveRescoreSemuaTugasBelajarUntukPeriodeUseCase: () => ({
    execute: E.tugasBelajar.rescore,
  }),
  resolveDeletePenilaianTugasBelajarUseCase: () => ({
    execute: E.tugasBelajar.del,
  }),
}));
vi.mock("@/application/composition/ak-bulanan", () => ({
  resolveListAkBulananUseCase: () => ({ execute: E.akBulanan.list }),
  resolveUpsertAkBulananUseCase: () => ({ execute: E.akBulanan.upsert }),
  resolveDeleteAkBulananUseCase: () => ({ execute: E.akBulanan.del }),
}));
vi.mock("@/application/composition/usulan-kp", () => ({
  resolveListUsulanUseCase: () => ({ execute: E.usulan.list }),
  resolveBuatUsulanUseCase: () => ({ execute: E.usulan.buat }),
  resolveGetUsulanUseCase: () => ({ execute: E.usulan.get }),
  resolveUpdateUsulanUseCase: () => ({ execute: E.usulan.update }),
  resolveUbahStatusUsulanUseCase: () => ({ execute: E.usulan.ubahStatus }),
  resolveDeleteUsulanUseCase: () => ({ execute: E.usulan.del }),
}));
vi.mock("@/application/composition/pak", () => ({
  resolveHitungProyeksiPAKUseCase: () => ({ execute: E.pak.hitungProyeksi }),
  resolveDaftarKenaikanPangkatUseCase: () => ({ execute: E.pak.daftar }),
  resolveRingkasanKenaikanPangkatUseCase: () => ({ execute: E.pak.ringkasan }),
}));
vi.mock("@/application/composition/kebutuhan-pegawai", () => ({
  resolveListKebutuhanPegawaiUseCase: () => ({ execute: E.kebutuhan.list }),
  resolveSetKebutuhanTahunanUseCase: () => ({ execute: E.kebutuhan.set }),
}));
vi.mock("@/application/composition/kelayakan", () => ({
  resolveRankingKelayakanUseCase: () => ({ execute: E.ranking.ranking }),
}));
vi.mock("@/application/composition/profil-pengembangan", () => ({
  resolveGetProfilPengembanganUseCase: () => ({ execute: E.profil.get }),
  resolveSetProfilPengembanganUseCase: () => ({ execute: E.profil.set }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveRekapSelisihUseCase: () => ({ execute: E.rekapAbk.rekap }),
}));
vi.mock("@/application/composition/jabatan", () => ({
  resolveListKatalogJabatanUseCase: () => ({ execute: E.jabatan.list }),
  resolveBuatJabatanUseCase: () => ({ execute: E.jabatan.buat }),
  resolveUbahAktifJabatanUseCase: () => ({ execute: E.jabatan.ubahAktif }),
  resolveTambahAliasJabatanUseCase: () => ({ execute: E.jabatan.tambahAlias }),
  resolveHapusAliasJabatanUseCase: () => ({ execute: E.jabatan.hapusAlias }),
  resolveTetapkanPenggantiJabatanUseCase: () => ({
    execute: E.jabatan.tetapkanPengganti,
  }),
}));
vi.mock("@/application/composition/penugasan-jabatan", () => ({
  resolveTempatkanPegawaiMassalUseCase: () => ({
    execute: E.penugasanMassal.massal,
  }),
}));
vi.mock("@/application/composition/api-client", () => ({
  resolveRevokeApiClientUseCase: () => ({ execute: E.apiClient.revoke }),
  resolveRotateApiClientKeyUseCase: () => ({ execute: E.apiClient.rotate }),
}));
vi.mock("@/application/composition/abk-name-mapping", () => ({
  resolveKelolaPemetaanNama: () => ({
    list: E.pemetaan.list,
    save: E.pemetaan.save,
    remove: E.pemetaan.remove,
  }),
}));

const UUID = "11111111-1111-4111-8111-111111111111";
const UUID2 = "22222222-2222-4222-8222-222222222222";

const entity = { toJSON: () => ({ id: "row-1" }) };
const okEntity = () => ({ ok: true, value: entity });
const okNil = () => ({ ok: true, value: undefined });
const idCtx = { params: Promise.resolve({ id: "row-1" }) };
const aliasCtx = { params: Promise.resolve({ aliasId: "alias-1" }) };

const json = (method: string, body?: unknown, search = "") =>
  new NextRequest(`http://test/api${search}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const noBody = (method: string, search = "") =>
  new NextRequest(`http://test/api${search}`, { method });

beforeEach(() => {
  const semuaFn: Exec[] = [
    ...Object.values(guards),
    auditLog.findMany,
    auditLog.count,
    ...Object.values(E).flatMap((g) => Object.values(g)),
    ...Object.values(impor),
  ];
  for (const fn of semuaFn) fn.mockReset();
  impor.readImportFile.mockResolvedValue({ fileName: "uji.xlsx" });
  impor.readImportFileFromFormData.mockResolvedValue({
    buffer: Buffer.from([]),
    fileName: "uji.xlsx",
    sha256: "abc123",
  });
  impor.buildPak.mockResolvedValue({
    preview: { canApply: true, blockers: [], summary: { total: 1 } },
  });
  impor.applyPak.mockResolvedValue({
    alreadyApplied: false,
    batchId: "b-1",
    imported: 1,
    unchanged: 0,
  });
  impor.buildAbk.mockResolvedValue({ preview: { summary: { total: 2 } } });
  impor.applyAbk.mockResolvedValue({ summary: { total: 2 } });
  impor.previewSync.mockResolvedValue({
    preview: { fileSha256: "abc123", planDigest: "d-1", rows: [] },
  });
  impor.applySync.mockResolvedValue({ diproses: 1 });
  for (const g of Object.values(guards))
    g.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  guards.requireScoped.mockResolvedValue({
    session: { user: { id: "u-1", role: "KEPALA" } },
    scope: ["unit-9"],
  });
  for (const g of Object.values(E)) {
    for (const fn of Object.values(g)) fn.mockResolvedValue(okEntity());
  }
  E.pkp.repoFindById.mockResolvedValue(entity);
  E.skenario.repoFindById.mockResolvedValue(null);
  E.usulan.get.mockResolvedValue(okEntity());
  E.usulan.del.mockResolvedValue(okNil());
  E.akBulanan.del.mockResolvedValue(okNil());
  E.mutasi.del.mockResolvedValue(okNil());
  E.tugasBelajar.del.mockResolvedValue(okNil());
  E.skenario.del.mockResolvedValue(okNil());
  E.pkp.del.mockResolvedValue(okNil());
  E.jabatan.hapusAlias.mockResolvedValue(okNil());
  E.pemetaan.remove.mockResolvedValue(okNil());
  E.pemetaan.list.mockResolvedValue({ ok: true, value: [entity] });
  auditLog.findMany.mockResolvedValue([]);
  auditLog.count.mockResolvedValue(0);
});

// ---------------------------------------------------------------------------
// Koleksi GET + POST dengan pola seragam.
// ---------------------------------------------------------------------------

interface KoleksiSpec {
  dir: string;
  getGuard: keyof typeof guards;
  list: Exec;
  /** Nilai resolve list; default { data: [entity], total: 1 }. */
  listValue?: unknown;
  /** Query valid bila wajib (mis. pegawaiId). */
  validQuery?: string;
  invalidQuery?: string;
  post?: Exec;
  createBody?: Record<string, unknown>;
  invalidCreate?: Record<string, unknown>;
  /** Nilai resolve POST; default entity. */
  postValue?: unknown;
  /** Klaim tambahan pada argumen create (mis. createdBy dari sesi). */
  createArg?: Record<string, unknown>;
}

const KOLEKSI: KoleksiSpec[] = [
  {
    dir: "periode-kenaikan-pangkat",
    getGuard: "requireHrRead",
    list: E.pkp.list,
    listValue: [entity],
    invalidQuery: "?tahun=1999",
    post: E.pkp.upsert,
    createBody: { tahun: 2026, nama: "Periode April", tanggalEfektif: "2026-04-01" },
    invalidCreate: { tahun: 1999, nama: "x", tanggalEfektif: "2026-04-01" },
    createArg: { createdBy: "u-1" },
  },
  {
    dir: "skenario-proyeksi",
    getGuard: "requireHrRead",
    list: E.skenario.list,
    listValue: [entity],
    validQuery: `?pegawaiId=${UUID}`,
    invalidQuery: "?pegawaiId=bukan-uuid",
    post: E.skenario.save,
    createBody: {
      pegawaiId: UUID,
      nama: "Skenario A",
      jenis: "MANUAL_AK",
      tahunMulai: 2026,
      bulanMulai: 1,
    },
    // FIXED_PREDIKAT tanpa predikatAsumsiId gagal refine skema.
    invalidCreate: {
      pegawaiId: UUID,
      nama: "S",
      jenis: "FIXED_PREDIKAT",
      tahunMulai: 2026,
      bulanMulai: 1,
    },
    createArg: { createdBy: "u-1" },
  },
  {
    dir: "penilaian-mutasi",
    getGuard: "requireRole",
    list: E.mutasi.list,
    invalidQuery: "?limit=0",
    post: E.mutasi.hitung,
    createBody: { pegawaiId: UUID, periode: "2026-H1" },
    invalidCreate: { pegawaiId: "bukan-uuid", periode: "x" },
    postValue: { penilaian: entity, komponen: [], total: 5, masaKerjaBulan: 10 },
  },
  {
    dir: "penilaian-tugas-belajar",
    getGuard: "requireRole",
    list: E.tugasBelajar.list,
    invalidQuery: "?page=0",
    post: E.tugasBelajar.hitung,
    createBody: { pegawaiId: UUID, periode: "2026-S1" },
    invalidCreate: { pegawaiId: UUID, periode: "" },
    postValue: { penilaian: entity, komponen: [], total: 4 },
  },
  {
    dir: "ak-bulanan",
    getGuard: "requireHrRead",
    list: E.akBulanan.list,
    invalidQuery: "?bulan=13",
    post: E.akBulanan.upsert,
    createBody: { pegawaiId: UUID, tahun: 2026, bulan: 3, akManual: 2.5 },
    // Tanpa akManual maupun predikatSkpId gagal refine skema.
    invalidCreate: { pegawaiId: UUID, tahun: 2026, bulan: 3 },
    createArg: { createdBy: "u-1" },
  },
  {
    dir: "usulan-kenaikan-pangkat",
    getGuard: "requireHrRead",
    list: E.usulan.list,
    invalidQuery: "?statusUsulan=BOGUS",
    post: E.usulan.buat,
    createBody: { pegawaiId: UUID },
    invalidCreate: { pegawaiId: "bukan-uuid" },
    createArg: { createdBy: "u-1" },
  },
  {
    dir: "kebutuhan-pegawai",
    getGuard: "requireRole",
    list: E.kebutuhan.list,
    invalidQuery: "?limit=0",
    post: E.kebutuhan.set,
    createBody: { formasiJabatanId: UUID, tahun: 2026, kebutuhan: 3 },
    invalidCreate: { formasiJabatanId: UUID, tahun: 2026, kebutuhan: -1 },
  },
  {
    dir: "profil-pengembangan",
    getGuard: "requireHrRead",
    list: E.profil.get,
    listValue: entity,
    validQuery: `?pegawaiId=${UUID}`,
    invalidQuery: "?pegawaiId=bukan-uuid",
    post: E.profil.set,
    createBody: { pegawaiId: UUID, pengalamanKetuaTim: true },
    invalidCreate: { pegawaiId: "bukan-uuid" },
  },
  {
    dir: "jabatan",
    getGuard: "requireDashboardRead",
    list: E.jabatan.list,
    listValue: [{ id: "j-1", nama: "Statistisi" }],
    post: E.jabatan.buat,
    createBody: { nama: "Statistisi Ahli Pertama" },
    invalidCreate: { nama: "" },
  },
  {
    // Guard baca route ini requireWrite (khusus admin impor ABK).
    dir: "abk-name-mappings",
    getGuard: "requireWrite",
    list: E.pemetaan.list,
    listValue: [entity],
    post: E.pemetaan.save,
    createBody: {
      satkerId: UUID,
      namaSumber: "Staf Statistik",
      pegawaiId: UUID2,
      alasan: "Koreksi pencocokan",
    },
    invalidCreate: {
      satkerId: "bukan-uuid",
      namaSumber: "x",
      pegawaiId: UUID2,
      alasan: "y",
    },
  },
];

describe.each(KOLEKSI)("Route /api/v1/$dir", (spec) => {
  let collection: Record<string, (req: NextRequest) => Promise<Response>>;

  beforeAll(async () => {
    collection = (await import(
      /* @vite-ignore */ `../src/app/api/v1/${spec.dir}/route`
    )) as never;
  });

  describe("GET (koleksi)", () => {
    it("200 — envelope success + guard baca dipanggil", async () => {
      spec.list.mockResolvedValue({
        ok: true,
        value: spec.listValue ?? { data: [entity], total: 1 },
      });
      const res = await collection.GET(json("GET", undefined, spec.validQuery ?? ""));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ success: true });
      expect(guards[spec.getGuard]).toHaveBeenCalledTimes(1);
      expect(spec.list).toHaveBeenCalledTimes(1);
    });

    if (spec.invalidQuery) {
      it("400 — query tidak valid ditolak sebelum use case", async () => {
        const res = await collection.GET(json("GET", undefined, spec.invalidQuery));
        expect(res.status).toBe(400);
        expect(spec.list).not.toHaveBeenCalled();
      });
    }

    it("401 — tanpa sesi", async () => {
      guards[spec.getGuard].mockRejectedValue(new AuthenticationError());
      const res = await collection.GET(json("GET", undefined, spec.validQuery ?? ""));
      expect(res.status).toBe(401);
      expect(spec.list).not.toHaveBeenCalled();
    });

    it("403 — role tidak diizinkan", async () => {
      guards[spec.getGuard].mockRejectedValue(new AuthorizationError());
      const res = await collection.GET(json("GET", undefined, spec.validQuery ?? ""));
      expect(res.status).toBe(403);
      expect(spec.list).not.toHaveBeenCalled();
    });
  });

  if (spec.post && spec.createBody) {
    describe("POST", () => {
      // Dikonstantakan supaya TS mengetahui keduanya ada di dalam callback it;
      // fallback ?? tidak pernah terpakai karena describe digerbang if di atas.
      const post: Exec = spec.post ?? vi.fn();
      const createBody: Record<string, unknown> = spec.createBody ?? {};

      it("201 — resource dibuat; sesi diteruskan bila relevan", async () => {
        post.mockResolvedValue({ ok: true, value: spec.postValue ?? entity });
        const res = await collection.POST(json("POST", createBody));
        expect(res.status).toBe(201);
        expect(guards.requireWrite).toHaveBeenCalledTimes(1);
        expect(post).toHaveBeenCalledTimes(1);
        if (!spec.createArg) return;
        expect(post).toHaveBeenCalledWith(
          expect.objectContaining(spec.createArg),
        );
      });

      it("400 — body tidak valid", async () => {
        const res = await collection.POST(
          json("POST", spec.invalidCreate ?? { tidak: "lengkap" }),
        );
        expect(res.status).toBe(400);
        expect(post).not.toHaveBeenCalled();
      });

      it("400 — JSON rusak diperlakukan sebagai body kosong", async () => {
        const req = new NextRequest("http://test/api", {
          method: "POST",
          body: "{bukan json",
        });
        const res = await collection.POST(req);
        expect(res.status).toBe(400);
        expect(post).not.toHaveBeenCalled();
      });

      it("403 — guard tulis menolak, use case tidak jalan", async () => {
        guards.requireWrite.mockRejectedValue(new AuthorizationError());
        const res = await collection.POST(json("POST", createBody));
        expect(res.status).toBe(403);
        expect(post).not.toHaveBeenCalled();
      });

      it("409 — konflik domain dipetakan", async () => {
        post.mockResolvedValue({
          ok: false,
          error: new ConflictError("duplikat"),
        });
        const res = await collection.POST(json("POST", createBody));
        expect(res.status).toBe(409);
      });
    });
  }
});

// ---------------------------------------------------------------------------
// /api/v1/audit — dua mode guard berbeda; satu-satunya route yang memakai
// prisma langsung (pembacaan read-only AuditLog).
// ---------------------------------------------------------------------------

describe("GET /api/v1/audit", () => {
  let GET: (req: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    ({ GET } = await import("../src/app/api/v1/audit/route"));
  });

  it("200 mode lookup — riwayat satu entitas lewat guard HR-read", async () => {
    auditLog.findMany.mockResolvedValue([{ id: "a-1", action: "UPDATE" }]);
    const res = await GET(json("GET", undefined, "?entity=Pegawai&entityId=e-1"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: [{ id: "a-1", action: "UPDATE" }],
    });
    expect(guards.requireHrRead).toHaveBeenCalledTimes(1);
    expect(auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { entity: "Pegawai", entityId: "e-1" },
        take: 50,
      }),
    );
  });

  it("400 mode lookup — entityId tanpa entity ditolak", async () => {
    const res = await GET(json("GET", undefined, "?entityId=e-1"));
    expect(res.status).toBe(400);
    expect(auditLog.findMany).not.toHaveBeenCalled();
  });

  it("401 mode lookup — tanpa sesi", async () => {
    guards.requireHrRead.mockRejectedValue(new AuthenticationError());
    const res = await GET(json("GET", undefined, "?entity=Pegawai&entityId=e-1"));
    expect(res.status).toBe(401);
  });

  it("200 mode list — hanya SUPER_ADMIN, meta paginasi di tingkat atas", async () => {
    auditLog.findMany.mockResolvedValue([{ id: "a-2" }]);
    auditLog.count.mockResolvedValue(7);
    const res = await GET(json("GET"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: [{ id: "a-2" }],
      page: 1,
      limit: 25,
      total: 7,
    });
    expect(guards.requireRole).toHaveBeenCalledTimes(1);
    expect(auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 25 }),
    );
  });

  it("200 mode list — rentang from/to diteruskan sebagai filter occurredAt", async () => {
    await GET(json("GET", undefined, "?from=2026-01-01&to=2026-12-31"));
    expect(auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          occurredAt: {
            gte: new Date("2026-01-01"),
            lte: new Date("2026-12-31"),
          },
        },
      }),
    );
  });

  it("400 mode list — action di luar CREATE/UPDATE/DELETE/STATUS", async () => {
    const res = await GET(json("GET", undefined, "?action=BOGUS"));
    expect(res.status).toBe(400);
    expect(auditLog.findMany).not.toHaveBeenCalled();
  });

  it("403 mode list — bukan SUPER_ADMIN", async () => {
    guards.requireRole.mockRejectedValue(new AuthorizationError());
    const res = await GET(json("GET"));
    expect(res.status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// /api/v1/pegawai/[id]/proyeksi-pak — requireSession + object-level PEGAWAI.
// ---------------------------------------------------------------------------

describe("GET /api/v1/pegawai/[id]/proyeksi-pak", () => {
  let GET: (
    req: NextRequest,
    ctx: { params: Promise<{ id: string }> },
  ) => Promise<Response>;

  beforeAll(async () => {
    ({ GET } = await import("../src/app/api/v1/pegawai/[id]/proyeksi-pak/route"));
  });

  it("200 — tahun default tahun berjalan", async () => {
    E.pak.hitungProyeksi.mockResolvedValue({ ok: true, value: { totalAk: 100 } });
    const res = await GET(json("GET"), idCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { totalAk: 100 },
    });
    expect(E.pak.hitungProyeksi).toHaveBeenCalledWith(
      "row-1",
      new Date().getFullYear(),
    );
  });

  it("200 — ?tahun= diteruskan ke use case", async () => {
    const res = await GET(json("GET", undefined, "?tahun=2027"), idCtx);
    expect(res.status).toBe(200);
    expect(E.pak.hitungProyeksi).toHaveBeenCalledWith("row-1", 2027);
  });

  it("200 — PEGAWAI boleh melihat proyeksi miliknya sendiri", async () => {
    guards.requireSession.mockResolvedValue({
      user: { id: "u-9", role: "PEGAWAI", pegawaiId: "row-1" },
    });
    const res = await GET(json("GET"), idCtx);
    expect(res.status).toBe(200);
  });

  it("403 — PEGAWAI melihat pegawai lain ditolak sebelum use case", async () => {
    guards.requireSession.mockResolvedValue({
      user: { id: "u-9", role: "PEGAWAI", pegawaiId: "peg-sendiri" },
    });
    const res = await GET(json("GET"), idCtx);
    expect(res.status).toBe(403);
    expect(E.pak.hitungProyeksi).not.toHaveBeenCalled();
  });

  it("400 — tahun di luar rentang skema", async () => {
    const res = await GET(json("GET", undefined, "?tahun=1999"), idCtx);
    expect(res.status).toBe(400);
    expect(E.pak.hitungProyeksi).not.toHaveBeenCalled();
  });

  it("401 — tanpa sesi", async () => {
    guards.requireSession.mockRejectedValue(new AuthenticationError());
    const res = await GET(json("GET"), idCtx);
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// [id] dan subroute yang bentuknya berbeda per domain.
// ---------------------------------------------------------------------------

describe("/api/v1/periode-kenaikan-pangkat/[id]", () => {
  type H = (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;
  let item: Record<string, H>;

  beforeAll(async () => {
    item = (await import(
      "../src/app/api/v1/periode-kenaikan-pangkat/[id]/route"
    )) as never;
  });

  // Skema upsert memvalidasi id sebagai uuid — path param harus uuid valid.
  const ctx = { params: Promise.resolve({ id: UUID }) };

  it("200 GET — detail dari repository", async () => {
    const res = await item.GET(noBody("GET"), ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { id: "row-1" },
    });
    expect(E.pkp.repoFindById).toHaveBeenCalledWith(UUID);
  });

  it("404 GET — periode tidak ada", async () => {
    E.pkp.repoFindById.mockResolvedValue(null);
    const res = await item.GET(noBody("GET"), ctx);
    expect(res.status).toBe(404);
  });

  it("401 GET — tanpa sesi", async () => {
    guards.requireHrRead.mockRejectedValue(new AuthenticationError());
    const res = await item.GET(noBody("GET"), ctx);
    expect(res.status).toBe(401);
  });

  it("200 PATCH — upsert dengan id dari path", async () => {
    const res = await item.PATCH(
      json("PATCH", { tahun: 2026, nama: "Revisi", tanggalEfektif: "2026-04-01" }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(E.pkp.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ id: UUID, createdBy: "u-1" }),
    );
  });

  it("400 PATCH — body tidak valid", async () => {
    const res = await item.PATCH(
      json("PATCH", { tahun: 1999, nama: "x", tanggalEfektif: "2026-04-01" }),
      ctx,
    );
    expect(res.status).toBe(400);
    expect(E.pkp.upsert).not.toHaveBeenCalled();
  });

  it("403 PATCH — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await item.PATCH(
      json("PATCH", { tahun: 2026, nama: "R", tanggalEfektif: "2026-04-01" }),
      ctx,
    );
    expect(res.status).toBe(403);
    expect(E.pkp.upsert).not.toHaveBeenCalled();
  });

  it("204/404 DELETE — sukses lalu tidak ditemukan", async () => {
    expect((await item.DELETE(noBody("DELETE"), ctx)).status).toBe(204);
    expect(E.pkp.del).toHaveBeenCalledWith(UUID);
    E.pkp.del.mockResolvedValue({ ok: false, error: new NotFoundError() });
    expect((await item.DELETE(noBody("DELETE"), ctx)).status).toBe(404);
  });
});

describe("/api/v1/skenario-proyeksi/[id]", () => {
  type H = (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;
  let item: Record<string, H>;

  const skenario = SkenarioProyeksi.reconstitute({
    id: "row-1",
    pegawaiId: "peg-1",
    nama: "Skenario A",
    jenis: "FIXED_PREDIKAT",
    tahunMulai: 2026,
    bulanMulai: 4,
    predikatAsumsiId: "pred-1",
    catatan: null,
    createdBy: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    details: [
      {
        id: "d-1",
        skenarioId: "row-1",
        tahun: 2026,
        bulan: 5,
        predikatSkpId: "pred-2",
        akManual: null,
      },
    ],
  });

  beforeAll(async () => {
    item = (await import(
      "../src/app/api/v1/skenario-proyeksi/[id]/route"
    )) as never;
  });

  it("200 GET — skenario + hasil proyeksi terhitung", async () => {
    E.skenario.repoFindById.mockResolvedValue(skenario);
    E.skenario.hitung.mockResolvedValue({ ok: true, value: { totalAk: 42 } });
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { skenario: { id: "row-1" }, hasil: { totalAk: 42 } },
    });
    expect(E.skenario.hitung).toHaveBeenCalledWith(
      expect.objectContaining({
        pegawaiId: "peg-1",
        jenis: "FIXED_PREDIKAT",
        tahunMulai: 2026,
        bulanMulai: 4,
        predikatAsumsiId: "pred-1",
        details: [
          { tahun: 2026, bulan: 5, predikatSkpId: "pred-2", akManual: null },
        ],
      }),
    );
  });

  it("404 GET — skenario tidak ada", async () => {
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(404);
    expect(E.skenario.hitung).not.toHaveBeenCalled();
  });

  it("403 GET — guard baca menolak", async () => {
    guards.requireHrRead.mockRejectedValue(new AuthorizationError());
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(403);
  });

  it("204/404/403 DELETE", async () => {
    expect((await item.DELETE(noBody("DELETE"), idCtx)).status).toBe(204);
    expect(E.skenario.del).toHaveBeenCalledWith("row-1");
    E.skenario.del.mockResolvedValue({ ok: false, error: new NotFoundError() });
    expect((await item.DELETE(noBody("DELETE"), idCtx)).status).toBe(404);
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    expect((await item.DELETE(noBody("DELETE"), idCtx)).status).toBe(403);
  });
});

describe("rescore-batch mutasi & tugas belajar", () => {
  const kasus = [
    { dir: "penilaian-mutasi", exec: E.mutasi.rescore },
    { dir: "penilaian-tugas-belajar", exec: E.tugasBelajar.rescore },
  ];
  const muat = (dir: string) =>
    import(
      /* @vite-ignore */ `../src/app/api/v1/${dir}/rescore-batch/route`
    ) as Promise<{ POST: (req: NextRequest) => Promise<Response> }>;

  for (const { dir, exec } of kasus) {
    it(`200 sukses: /${dir}/rescore-batch`, async () => {
      exec.mockResolvedValue({ ok: true, value: { diproses: 3 } });
      const { POST } = await muat(dir);
      const res = await POST(json("POST", { periode: "2026-H1" }));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        success: true,
        data: { diproses: 3 },
      });
      expect(exec).toHaveBeenCalledWith("2026-H1");
    });

    it(`400: /${dir}/rescore-batch periode kosong`, async () => {
      const { POST } = await muat(dir);
      const res = await POST(json("POST", { periode: "" }));
      expect(res.status).toBe(400);
      expect(exec).not.toHaveBeenCalled();
    });

    it(`403: /${dir}/rescore-batch guard tulis`, async () => {
      guards.requireWrite.mockRejectedValue(new AuthorizationError());
      const { POST } = await muat(dir);
      const res = await POST(json("POST", { periode: "2026-H1" }));
      expect(res.status).toBe(403);
    });
  }
});

describe("DELETE /[id] penilaian-mutasi, penilaian-tugas-belajar, ak-bulanan", () => {
  // ak-bulanan mencatat siapa yang menghapus; dua lainnya hanya id.
  const kasus = [
    { dir: "penilaian-mutasi", exec: E.mutasi.del, args: ["row-1"] },
    { dir: "penilaian-tugas-belajar", exec: E.tugasBelajar.del, args: ["row-1"] },
    { dir: "ak-bulanan", exec: E.akBulanan.del, args: ["row-1", "u-1"] },
  ];
  const muat = (dir: string) =>
    import(
      /* @vite-ignore */ `../src/app/api/v1/${dir}/[id]/route`
    ) as Promise<{
      DELETE: (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;
    }>;

  for (const { dir, exec, args } of kasus) {
    it(`${dir}: 204 sukses`, async () => {
      const { DELETE } = await muat(dir);
      const res = await DELETE(noBody("DELETE"), idCtx);
      expect(res.status).toBe(204);
      expect(exec).toHaveBeenCalledWith(...args);
    });

    it(`${dir}: 404 tidak ditemukan`, async () => {
      exec.mockResolvedValue({ ok: false, error: new NotFoundError() });
      const { DELETE } = await muat(dir);
      const res = await DELETE(noBody("DELETE"), idCtx);
      expect(res.status).toBe(404);
    });

    it(`${dir}: 403 guard tulis`, async () => {
      guards.requireWrite.mockRejectedValue(new AuthorizationError());
      const { DELETE } = await muat(dir);
      const res = await DELETE(noBody("DELETE"), idCtx);
      expect(res.status).toBe(403);
      expect(exec).not.toHaveBeenCalled();
    });
  }
});

describe("/api/v1/usulan-kenaikan-pangkat/[id]", () => {
  type H = (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;
  let item: Record<string, H>;

  beforeAll(async () => {
    item = (await import(
      "../src/app/api/v1/usulan-kenaikan-pangkat/[id]/route"
    )) as never;
  });

  it("200 GET — detail usulan", async () => {
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(200);
    expect(E.usulan.get).toHaveBeenCalledWith("row-1");
  });

  it("404 GET — usulan tidak ada", async () => {
    E.usulan.get.mockResolvedValue({ ok: false, error: new NotFoundError() });
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(404);
  });

  it("401 GET — tanpa sesi", async () => {
    guards.requireHrRead.mockRejectedValue(new AuthenticationError());
    const res = await item.GET(noBody("GET"), idCtx);
    expect(res.status).toBe(401);
  });

  it("200 PATCH statusUsulan — transisi status lewat requireScoped + scope", async () => {
    const res = await item.PATCH(json("PATCH", { statusUsulan: "DIUSULKAN" }), idCtx);
    expect(res.status).toBe(200);
    expect(guards.requireScoped).toHaveBeenCalledTimes(1);
    expect(E.usulan.ubahStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "row-1",
        statusUsulan: "DIUSULKAN",
        updatedBy: "u-1",
        actorRole: "KEPALA",
        actorAllowedUnitIds: ["unit-9"],
      }),
    );
  });

  it("400 PATCH statusUsulan — enum tidak sah", async () => {
    const res = await item.PATCH(json("PATCH", { statusUsulan: "BOGUS" }), idCtx);
    expect(res.status).toBe(400);
    expect(E.usulan.ubahStatus).not.toHaveBeenCalled();
  });

  it("403 PATCH statusUsulan — guard scoped menolak", async () => {
    guards.requireScoped.mockRejectedValue(new AuthorizationError());
    const res = await item.PATCH(json("PATCH", { statusUsulan: "DIUSULKAN" }), idCtx);
    expect(res.status).toBe(403);
    expect(E.usulan.ubahStatus).not.toHaveBeenCalled();
  });

  it("200 PATCH edit — tanpa statusUsulan lewat requireWrite", async () => {
    const res = await item.PATCH(
      json("PATCH", { catatanVerifikator: "Lengkapi SK" }),
      idCtx,
    );
    expect(res.status).toBe(200);
    expect(guards.requireWrite).toHaveBeenCalledTimes(1);
    expect(E.usulan.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "row-1", updatedBy: "u-1" }),
    );
  });

  it("400 PATCH edit — body kosong bukan Zod valid", async () => {
    const req = new NextRequest("http://test/api", {
      method: "PATCH",
      body: "{bukan json",
    });
    const res = await item.PATCH(req, idCtx);
    expect(res.status).toBe(400);
    expect(E.usulan.update).not.toHaveBeenCalled();
  });

  it("404 PATCH — usulan tidak ada", async () => {
    E.usulan.update.mockResolvedValue({ ok: false, error: new NotFoundError() });
    const res = await item.PATCH(json("PATCH", { statusAk: true }), idCtx);
    expect(res.status).toBe(404);
  });

  it("204 DELETE lalu 403", async () => {
    expect((await item.DELETE(noBody("DELETE"), idCtx)).status).toBe(204);
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    expect((await item.DELETE(noBody("DELETE"), idCtx)).status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// Route GET tunggal: dashboard dan ranking.
// ---------------------------------------------------------------------------

describe("Route GET tunggal dashboard & ranking", () => {
  const kasus: Array<{
    path: string;
    exec: Exec;
    value: unknown;
    valid: string;
    invalid: string;
    args: unknown[];
  }> = [
    {
      path: "dashboard/kenaikan-pangkat",
      exec: E.pak.daftar,
      value: [{ nip: "123" }],
      valid: "?tahun=2027",
      invalid: "?tahun=abc",
      args: [2027],
    },
    {
      path: "dashboard/kenaikan-pangkat/ringkasan",
      exec: E.pak.ringkasan,
      value: { siapUsul: 4 },
      valid: "?tahun=2027",
      invalid: "?tahun=abc",
      args: [2027],
    },
    {
      path: "ranking",
      exec: E.ranking.ranking,
      value: [{ totalPoin: 9 }],
      valid: "?modul=MUTASI&periode=2026-H1",
      invalid: "?modul=BOGUS&periode=2026-H1",
      args: ["MUTASI", "2026-H1"],
    },
  ];
  const muat = (path: string) =>
    import(
      /* @vite-ignore */ `../src/app/api/v1/${path}/route`
    ) as Promise<{ GET: (req: NextRequest) => Promise<Response> }>;

  for (const k of kasus) {
    it(`200 — ${k.path} menjalankan use case`, async () => {
      k.exec.mockResolvedValue({ ok: true, value: k.value });
      const { GET } = await muat(k.path);
      const res = await GET(json("GET", undefined, k.valid));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ success: true, data: k.value });
      expect(k.exec).toHaveBeenCalledWith(...k.args);
    });

    it(`400 — ${k.path} query tidak valid`, async () => {
      const { GET } = await muat(k.path);
      const res = await GET(json("GET", undefined, k.invalid));
      expect(res.status).toBe(400);
      expect(k.exec).not.toHaveBeenCalled();
    });
  }
});

describe("GET /api/v1/dashboard/rekap-abk", () => {
  let GET: (req: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    ({ GET } = await import("../src/app/api/v1/dashboard/rekap-abk/route"));
  });

  it("200 — rekap dibungkus kunci rekap", async () => {
    E.rekapAbk.rekap.mockResolvedValue({ ok: true, value: [{ selisih: -2 }] });
    const res = await GET(json("GET", undefined, "?tahun=2026"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { rekap: [{ selisih: -2 }] },
    });
  });

  it("400 — tahun di luar rentang", async () => {
    const res = await GET(json("GET", undefined, "?tahun=1999"));
    expect(res.status).toBe(400);
  });

  it("403 — guard dashboard menolak", async () => {
    guards.requireRole.mockRejectedValue(new AuthorizationError());
    const res = await GET(json("GET"));
    expect(res.status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// Katalog jabatan: [id], alias, pengganti.
// ---------------------------------------------------------------------------

describe("Katalog jabatan /api/v1/jabatan/*", () => {
  type H = (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;

  it("200 PATCH [id] — aktif/nonaktif", async () => {
    const { PATCH } = (await import("../src/app/api/v1/jabatan/[id]/route")) as {
      PATCH: H;
    };
    const res = await PATCH(json("PATCH", { aktif: false }), idCtx);
    expect(res.status).toBe(200);
    expect(E.jabatan.ubahAktif).toHaveBeenCalledWith("row-1", false);
  });

  it("400 PATCH [id] — aktif bukan boolean", async () => {
    const { PATCH } = (await import("../src/app/api/v1/jabatan/[id]/route")) as {
      PATCH: H;
    };
    const res = await PATCH(json("PATCH", { aktif: "ya" }), idCtx);
    expect(res.status).toBe(400);
    expect(E.jabatan.ubahAktif).not.toHaveBeenCalled();
  });

  it("403 PATCH [id] — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const { PATCH } = (await import("../src/app/api/v1/jabatan/[id]/route")) as {
      PATCH: H;
    };
    const res = await PATCH(json("PATCH", { aktif: true }), idCtx);
    expect(res.status).toBe(403);
  });

  it("201 POST [id]/alias — alias ditautkan ke jabatan path", async () => {
    const { POST } = (await import(
      "../src/app/api/v1/jabatan/[id]/alias/route"
    )) as { POST: H };
    const res = await POST(json("POST", { alias: "Kepala Statistik" }), idCtx);
    expect(res.status).toBe(201);
    expect(E.jabatan.tambahAlias).toHaveBeenCalledWith("row-1", "Kepala Statistik");
  });

  it("400 POST [id]/alias — alias kosong", async () => {
    const { POST } = (await import(
      "../src/app/api/v1/jabatan/[id]/alias/route"
    )) as { POST: H };
    const res = await POST(json("POST", { alias: "" }), idCtx);
    expect(res.status).toBe(400);
  });

  // Handler alias memakai params.aliasId, bukan id.
  type AliasH = (req: Request, ctx: typeof aliasCtx) => Promise<Response>;

  it("204 DELETE [id]/alias/[aliasId] — hapus pakai aliasId", async () => {
    const { DELETE } = (await import(
      "../src/app/api/v1/jabatan/[id]/alias/[aliasId]/route"
    )) as { DELETE: AliasH };
    const res = await DELETE(noBody("DELETE"), aliasCtx);
    expect(res.status).toBe(204);
    expect(E.jabatan.hapusAlias).toHaveBeenCalledWith("alias-1");
  });

  it("403 DELETE [id]/alias/[aliasId] — guard tulis", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const { DELETE } = (await import(
      "../src/app/api/v1/jabatan/[id]/alias/[aliasId]/route"
    )) as { DELETE: AliasH };
    const res = await DELETE(noBody("DELETE"), aliasCtx);
    expect(res.status).toBe(403);
  });

  it("200 PUT [id]/pengganti — menautkan pengganti", async () => {
    const { PUT } = (await import(
      "../src/app/api/v1/jabatan/[id]/pengganti/route"
    )) as { PUT: H };
    const res = await PUT(json("PUT", { digantikanOlehId: UUID2 }), idCtx);
    expect(res.status).toBe(200);
    expect(E.jabatan.tetapkanPengganti).toHaveBeenCalledWith("row-1", UUID2);
  });

  it("400 PUT [id]/pengganti — id pengganti bukan uuid/null", async () => {
    const { PUT } = (await import(
      "../src/app/api/v1/jabatan/[id]/pengganti/route"
    )) as { PUT: H };
    const res = await PUT(json("PUT", { digantikanOlehId: "bukan-uuid" }), idCtx);
    expect(res.status).toBe(400);
    expect(E.jabatan.tetapkanPengganti).not.toHaveBeenCalled();
  });

  it("200 PUT [id]/pengganti — null melepas tautan", async () => {
    const { PUT } = (await import(
      "../src/app/api/v1/jabatan/[id]/pengganti/route"
    )) as { PUT: H };
    const res = await PUT(json("PUT", { digantikanOlehId: null }), idCtx);
    expect(res.status).toBe(200);
    expect(E.jabatan.tetapkanPengganti).toHaveBeenCalledWith("row-1", null);
  });
});

// ---------------------------------------------------------------------------
// abk-name-mappings [id] dan penempatan massal.
// ---------------------------------------------------------------------------

describe("/api/v1/abk-name-mappings/[id]", () => {
  type H = (req: NextRequest, ctx: typeof idCtx) => Promise<Response>;

  let itemPut: H;
  let itemDelete: H;

  beforeAll(async () => {
    ({ PUT: itemPut, DELETE: itemDelete } = await import(
      "../src/app/api/v1/abk-name-mappings/[id]/route"
    ));
  });

  it("200 PUT — simpan dengan id path", async () => {
    const res = await itemPut(
      json("PUT", {
        satkerId: UUID,
        namaSumber: "Staf Statistik",
        pegawaiId: UUID2,
        alasan: "Koreksi",
      }),
      idCtx,
    );
    expect(res.status).toBe(200);
    expect(E.pemetaan.save).toHaveBeenCalledWith(
      "row-1",
      expect.objectContaining({ namaSumber: "Staf Statistik" }),
      "u-1",
    );
  });

  it("400 PUT — body tidak valid", async () => {
    const res = await itemPut(json("PUT", { satkerId: "bukan-uuid" }), idCtx);
    expect(res.status).toBe(400);
    expect(E.pemetaan.save).not.toHaveBeenCalled();
  });

  it("204 DELETE — alasan wajib tercatat", async () => {
    const res = await itemDelete(json("DELETE", { alasan: "salah petakan" }), idCtx);
    expect(res.status).toBe(204);
    expect(E.pemetaan.remove).toHaveBeenCalledWith("row-1", "salah petakan", "u-1");
  });

  it("400 DELETE — tanpa alasan", async () => {
    const res = await itemDelete(json("DELETE", { alasan: " " }), idCtx);
    expect(res.status).toBe(400);
    expect(E.pemetaan.remove).not.toHaveBeenCalled();
  });

  it("403 PUT — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await itemPut(json("PUT", { alasan: "x" }), idCtx);
    expect(res.status).toBe(403);
  });
});

describe("POST /api/v1/penugasan-jabatan/batch", () => {
  let POST: (req: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    ({ POST } = await import("../src/app/api/v1/penugasan-jabatan/batch/route"));
  });

  const baris = {
    satkerId: UUID,
    baris: [{ pegawaiId: UUID2, formasiJabatanId: UUID }],
  };

  it("201 — penempatan massal dalam satu transaksi", async () => {
    E.penugasanMassal.massal.mockResolvedValue({ ok: true, value: { dibuat: 1 } });
    const res = await POST(json("POST", baris));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ success: true, data: { dibuat: 1 } });
    expect(E.penugasanMassal.massal).toHaveBeenCalledWith({
      satkerId: UUID,
      baris: [
        {
          pegawaiId: UUID2,
          formasiJabatanId: UUID,
          statusPengisian: "DEFINITIF",
          tglMulai: null,
        },
      ],
    });
  });

  it("400 — baris kosong ditolak Zod", async () => {
    const res = await POST(json("POST", { satkerId: UUID, baris: [] }));
    expect(res.status).toBe(400);
    expect(E.penugasanMassal.massal).not.toHaveBeenCalled();
  });

  it("403 — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await POST(json("POST", baris));
    expect(res.status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// api-clients/[id] dan rotate — SUPER_ADMIN saja.
// ---------------------------------------------------------------------------

describe("/api/v1/api-clients/[id] (+rotate)", () => {
  type H = (req: Request, ctx: typeof idCtx) => Promise<Response>;

  let itemDelete: H;
  let rotatePost: H;

  beforeAll(async () => {
    const item = (await import("../src/app/api/v1/api-clients/[id]/route")) as {
      DELETE: H;
    };
    const rotate = (await import(
      "../src/app/api/v1/api-clients/[id]/rotate/route"
    )) as { POST: H };
    itemDelete = item.DELETE;
    rotatePost = rotate.POST;
  });

  it("200 DELETE — pencabutan key mengembalikan data", async () => {
    E.apiClient.revoke.mockResolvedValue({ ok: true, value: { id: "row-1" } });
    const res = await itemDelete(noBody("DELETE"), idCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, data: { id: "row-1" } });
    expect(E.apiClient.revoke).toHaveBeenCalledWith("row-1");
  });

  it("404 DELETE — client tidak ada", async () => {
    E.apiClient.revoke.mockResolvedValue({ ok: false, error: new NotFoundError() });
    const res = await itemDelete(noBody("DELETE"), idCtx);
    expect(res.status).toBe(404);
  });

  it("403 DELETE/rotate — bukan SUPER_ADMIN", async () => {
    guards.requireRole.mockRejectedValue(new AuthorizationError());
    expect((await itemDelete(noBody("DELETE"), idCtx)).status).toBe(403);
    expect((await rotatePost(noBody("POST"), idCtx)).status).toBe(403);
  });

  it("200 POST rotate — key baru diputar", async () => {
    E.apiClient.rotate.mockResolvedValue({ ok: true, value: { id: "row-1" } });
    const res = await rotatePost(noBody("POST"), idCtx);
    expect(res.status).toBe(200);
    expect(E.apiClient.rotate).toHaveBeenCalledWith("row-1");
  });
});

// ---------------------------------------------------------------------------
// Impor ABK/PAK dan sync pegawai — helper berkas dan service di-mock; hanya
// urutan guard → baca berkas → service → envelope yang diuji.
// ---------------------------------------------------------------------------

describe("Route impor /api/v1/import/*", () => {
  const muat = (path: string) =>
    import(
      /* @vite-ignore */ `../src/app/api/v1/import/${path}`
    ) as Promise<{ POST: (req: NextRequest) => Promise<Response> }>;

  it("200 pak/preview — hanya SUPER_ADMIN/ADMIN, preview dikembalikan", async () => {
    impor.buildPak.mockResolvedValue({
      preview: { canApply: true, blockers: [], summary: { total: 3 } },
    });
    const { POST } = await muat("pak/preview/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { canApply: true, summary: { total: 3 } },
    });
    expect(guards.requireRole).toHaveBeenCalledTimes(1);
    expect(impor.readImportFile).toHaveBeenCalledTimes(1);
  });

  it("403 pak/preview — role tanpa izin", async () => {
    guards.requireRole.mockRejectedValue(new AuthorizationError());
    const { POST } = await muat("pak/preview/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(403);
    expect(impor.readImportFile).not.toHaveBeenCalled();
  });

  it("400 pak/preview — berkas tidak valid gagal sebelum service", async () => {
    impor.readImportFile.mockRejectedValue(
      new ValidationError("Berkas wajib .xls/.xlsx"),
    );
    const { POST } = await muat("pak/preview/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(400);
    expect(impor.buildPak).not.toHaveBeenCalled();
  });

  it("200 pak/apply — apply setelah preview tanpa blocker", async () => {
    const { POST } = await muat("pak/apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: {
        kind: "PAK",
        fileName: "uji.xlsx",
        applied: true,
        alreadyApplied: false,
        batchId: "b-1",
      },
    });
    expect(impor.applyPak).toHaveBeenCalledTimes(1);
  });

  it("400 pak/apply — masih ada blocker tidak boleh apply", async () => {
    impor.buildPak.mockResolvedValue({
      preview: { canApply: false, blockers: ["nama jabatan tak dikenal"] },
    });
    const { POST } = await muat("pak/apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(400);
    expect(impor.applyPak).not.toHaveBeenCalled();
  });

  it("403 pak/apply — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const { POST } = await muat("pak/apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(403);
  });

  it("200 abk/preview — preview ABK dikembalikan", async () => {
    impor.buildAbk.mockResolvedValue({
      preview: { summary: { formasi: 4 }, blockers: [] },
    });
    const { POST } = await muat("abk/preview/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { summary: { formasi: 4 } },
    });
  });

  it("403 abk/preview — role tanpa izin", async () => {
    guards.requireRole.mockRejectedValue(new AuthorizationError());
    const { POST } = await muat("abk/preview/route");
    expect((await POST(noBody("POST"))).status).toBe(403);
  });

  it("200 abk/apply — apply dari formData dengan plan digest", async () => {
    const { POST } = await muat("abk/apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { kind: "ABK", fileName: "uji.xlsx", applied: true },
    });
    expect(impor.applyAbk).toHaveBeenCalledTimes(1);
  });

  it("400 abk/apply — formData tidak terbaca", async () => {
    impor.readImportFileFromFormData.mockRejectedValue(
      new ValidationError("Field file wajib"),
    );
    const { POST } = await muat("abk/apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(400);
    expect(impor.applyAbk).not.toHaveBeenCalled();
  });
});

describe("Route sync /api/v1/pegawai/sync/*", () => {
  const muat = (path: string) =>
    import(
      /* @vite-ignore */ `../src/app/api/v1/pegawai/sync/${path}`
    ) as Promise<{ POST: (req: NextRequest) => Promise<Response> }>;

  it("200 preview — mode DELTA default untuk admin", async () => {
    const { POST } = await muat("preview/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { fileSha256: "abc123", planDigest: "d-1" },
    });
    expect(impor.previewSync).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ mode: "DELTA" }),
    );
  });

  it("403 preview — FULL_SNAPSHOT ditolak untuk non-SUPER_ADMIN", async () => {
    const { POST } = await muat("preview/route");
    // parseSyncMode membaca field formData "mode", bukan query string.
    const fd = new FormData();
    fd.append("mode", "FULL_SNAPSHOT");
    const req = new NextRequest("http://test/api", { method: "POST", body: fd });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(impor.previewSync).not.toHaveBeenCalled();
  });

  it("200 preview — FULL_SNAPSHOT diizinkan untuk SUPER_ADMIN", async () => {
    guards.requireWrite.mockResolvedValue({
      user: { id: "u-1", role: "SUPER_ADMIN" },
    });
    const { POST } = await muat("preview/route");
    const fd = new FormData();
    fd.append("mode", "FULL_SNAPSHOT");
    const req = new NextRequest("http://test/api", { method: "POST", body: fd });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(impor.previewSync).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ mode: "FULL_SNAPSHOT" }),
    );
  });

  it("403 preview — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const { POST } = await muat("preview/route");
    expect((await POST(noBody("POST"))).status).toBe(403);
  });

  it("200 apply — hasil sync dikembalikan dengan masking", async () => {
    const { POST } = await muat("apply/route");
    const res = await POST(noBody("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: { kind: "PEGAWAI", fileName: "uji.xlsx", applied: true },
    });
    expect(impor.applySync).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actorId: "u-1" }),
    );
  });

  it("403 apply — guard tulis menolak", async () => {
    guards.requireWrite.mockRejectedValue(new AuthorizationError());
    const { POST } = await muat("apply/route");
    expect((await POST(noBody("POST"))).status).toBe(403);
  });
});
