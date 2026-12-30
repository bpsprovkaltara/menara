import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import * as XLSX from "@e965/xlsx";
import { afterAll, beforeAll, expect, it, vi, type Mock } from "bun:test";
import { describeRunIf } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type AppRole } from "../src/generated/prisma/client";
import { applyPegawaiSync, previewPegawaiSync } from "../src/core/use-cases/pegawai/SyncPegawaiFromExcel";
import { PrismaPegawaiSyncStore } from "../src/infrastructure/database/repositories/PrismaPegawaiSyncStore";
import { safeTestDatabaseUrl, siapkanDatabaseUjiLokal, hapusDatabaseUjiLokal } from "./helpers/menara-test-db";

vi.mock("@/infrastructure/auth", () => ({ auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const enabled = safeTestDatabaseUrl();
const runId = randomBytes(8).toString("hex");
const buffer = readFileSync(new URL("./fixtures/pegawai-impor.xlsx", import.meta.url));
const fileSha256 = createHash("sha256").update(buffer).digest("hex");
const nip = "209901012099011059";
const oldNip = "209901012099011058";
const apiKey = randomBytes(32).toString("hex");

describeRunIf(enabled)("impor pegawai: HTTP, transaksi nyata, Sync API", () => {
  let db: PrismaClient;
  let shared: PrismaClient;
  let store: PrismaPegawaiSyncStore;
  let previewRoute: (req: NextRequest) => Promise<Response>;
  let applyRoute: (req: NextRequest) => Promise<Response>;
  let snapshot: (req: NextRequest) => Promise<Response>;
  let changes: (req: NextRequest) => Promise<Response>;
  const originalUrl = process.env.DATABASE_URL;

  async function role(activeRole: AppRole) {
    await db.user.update({ where: { id: "actor59" }, data: { activeRole } });
  }
  function upload(mode = "SAFE_MERGE", digest?: string, confirm = false, bytes = buffer) {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(bytes)], `roster-${nip}.xlsx`));
    form.set("mode", mode);
    if (digest) form.set("planDigest", digest);
    form.set("confirmFullSnapshot", String(confirm));
    return new NextRequest("http://localhost/api/v1/pegawai/sync", { method: "POST", body: form });
  }
  function syncRequest(path: string) {
    return new NextRequest(`http://localhost/api/sync/v1/pegawai/${path}`, { headers: { Authorization: `Bearer ${apiKey}` } });
  }
  async function state() {
    return {
      people: await db.pegawai.findMany({ orderBy: { nip: "asc" } }),
      accounts: await db.user.findMany({ orderBy: { id: "asc" } }),
      logs: await db.pegawaiChangeLog.findMany({ orderBy: { id: "asc" } }),
      audits: await db.auditLog.findMany({ orderBy: { id: "asc" } }),
    };
  }

  beforeAll(async () => {
    // Snapshot penuh bersifat global: DB tersendiri mencegah perubahan suite lain.
    const url = await siapkanDatabaseUjiLokal("_verify", runId);
    if (!url) throw new Error("DB impor uji tidak tersedia");
    process.env.DATABASE_URL = url;
    delete (globalThis as { prisma?: PrismaClient }).prisma;
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    shared = (await import("../src/infrastructure/database/prisma/client")).prisma;
    const auth = await import("@/infrastructure/auth");
    (auth.auth as unknown as Mock<() => Promise<unknown>>).mockResolvedValue({ expires: "2099-01-01", user: { id: "actor59", email: "admin@test.local", name: "Admin Uji", role: "ADMIN", roles: ["ADMIN"], pegawaiId: null } } as never);
    // Singleton route harus diimpor setelah URL DB uji dipasang.
    previewRoute = (await import("../src/app/api/v1/pegawai/sync/preview/route")).POST;
    applyRoute = (await import("../src/app/api/v1/pegawai/sync/apply/route")).POST;
    snapshot = (await import("../src/app/api/sync/v1/pegawai/snapshot/route")).GET;
    changes = (await import("../src/app/api/sync/v1/pegawai/changes/route")).GET;
    store = new PrismaPegawaiSyncStore(db);
    await db.unitKerja.create({ data: { id: "unit59", code: "6500", kodeBps: "6500", name: "Unit Sintetis" } });
    await db.golongan.create({ data: { id: "gol59", kode: "III/a", jenis: "PNS" } });
    await db.jabatan.create({ data: { id: "jab59", nama: "Statistisi Ahli Pertama", rumpun: "Statistisi", jenisJabatan: "FUNGSIONAL" } });
    await db.pegawai.create({ data: { id: "old59", nip: oldNip, namaLengkap: "Pegawai Di Luar Berkas", email: "pegawai@test.local", unitKerjaId: "unit59", jabatan: "Pelaksana", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"), status: "CUTI" } });
    await db.riwayatJabatan.create({ data: { id: "history59", pegawaiId: "old59", unitKerjaId: "unit59", jabatan: "Pelaksana", tglMulai: new Date("2020-01-01") } });
    await db.user.createMany({ data: [
      { id: "actor59", email: "admin@test.local", name: "Admin Uji", password: "unused", activeRole: "ADMIN" },
      { id: "linked59", email: "pegawai@test.local", name: "Pegawai Uji", password: "unused", pegawaiId: "old59" },
    ] });
    await db.apiClient.create({ data: { name: "uji59", keyHash: createHash("sha256").update(apiKey).digest("hex"), keyPrefix: "uji", scopes: ["pegawai:read"] } });
  }, 120_000);

  afterAll(async () => {
    await Promise.all([db?.$disconnect(), shared?.$disconnect()]);
    delete (globalThis as { prisma?: PrismaClient }).prisma;
    if (originalUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalUrl;
    await hapusDatabaseUjiLokal("_verify", runId);
  });

  it("rejects unauthorized direct requests and keeps safe merge non-destructive", async () => {
    for (const denied of ["KEPALA", "PEGAWAI"] as const) {
      await role(denied);
      expect((await previewRoute(upload())).status).toBe(403);
      expect((await applyRoute(upload("SAFE_MERGE", "0".repeat(64)))).status).toBe(403);
    }
    await role("ADMIN");
    expect((await previewRoute(upload("FULL_SNAPSHOT"))).status).toBe(403);
    expect((await applyRoute(upload("FULL_SNAPSHOT", "0".repeat(64), true))).status).toBe(403);
    expect((await previewRoute(upload("SAFE_MERGE", undefined, false, Buffer.from("not excel")))).status).toBe(400);
    expect((await previewRoute(upload("SAFE_MERGE", undefined, false, Buffer.alloc(20 * 1024 * 1024 + 1)))).status).toBe(400);
    expect(await db.pegawai.count()).toBe(1);
    const previewResponse = await previewRoute(upload());
    expect(previewResponse.status).toBe(200);
    const preview = await previewResponse.json();
    expect(preview.data.summary).toMatchObject({ created: 1, employeeDeactivations: 0 });
    expect(JSON.stringify(preview)).not.toContain(nip);
    expect((await applyRoute(upload("FULL_SNAPSHOT", preview.data.planDigest, true))).status).toBe(403);
    const edited = XLSX.read(buffer);
    edited.Sheets.Pegawai.B2 = { t: "s", v: "Perubahan Setelah Preview" };
    expect((await applyRoute(upload("SAFE_MERGE", preview.data.planDigest, false, XLSX.write(edited, { type: "buffer", bookType: "xlsx" })))).status).toBe(409);
    const applied = await applyRoute(upload("SAFE_MERGE", preview.data.planDigest));
    expect(applied.status).toBe(200);
    const appliedBody = await applied.text();
    expect(appliedBody).not.toContain(nip);
    expect(JSON.parse(appliedBody).data).toMatchObject({ accountsCreated: 1, accountEmailConflicts: [], accountsNeedingReview: [] });
    const akunBaru = await db.user.findFirstOrThrow({ where: { pegawai: { nip } }, include: { roles: true } });
    expect(akunBaru).toMatchObject({ isActive: true, activeRole: "PEGAWAI", roles: [{ role: "PEGAWAI" }] });
    expect(appliedBody).not.toContain(akunBaru.password);
    expect(await db.pegawai.findUnique({ where: { id: "old59" } })).toMatchObject({ status: "CUTI", deletedAt: null });
    expect(await db.pegawai.findFirst({ where: { nip } })).toMatchObject({ jabatanId: "jab59" });
    expect((await applyRoute(upload("SAFE_MERGE", preview.data.planDigest))).status).toBe(409);
    // Daftar bentrokan dan tinjauan tidak membocorkan NIP utuh lewat HTTP.
    await db.user.update({ where: { id: akunBaru.id }, data: { isActive: false } });
    const tinjau = await (await previewRoute(upload())).json();
    const ditinjau = await (await applyRoute(upload("SAFE_MERGE", tinjau.data.planDigest))).text();
    expect(JSON.parse(ditinjau).data.accountsNeedingReview).toHaveLength(1);
    expect(ditinjau).not.toContain(nip);
    await db.user.update({ where: { id: akunBaru.id }, data: { pegawaiId: null, isActive: true } });
    const bentrok = await (await previewRoute(upload())).json();
    const berbentrok = await (await applyRoute(upload("SAFE_MERGE", bentrok.data.planDigest))).text();
    expect(JSON.parse(berbentrok).data.accountEmailConflicts).toHaveLength(1);
    expect(berbentrok).not.toContain(nip);
    await db.user.update({ where: { id: akunBaru.id }, data: { pegawaiId: akunBaru.pegawaiId } });
    const again = await (await previewRoute(upload())).json();
    expect(again.data.summary).toMatchObject({ created: 0, updated: 0, unchanged: 1 });
    expect((await applyRoute(upload("SAFE_MERGE", again.data.planDigest))).status).toBe(200);
    expect(await db.pegawai.count({ where: { nip } })).toBe(1);
    expect(await db.pegawaiChangeLog.count()).toBe(1);
  });

  it("requires fresh preview and explicit snapshot confirmation, then rolls back every side effect on audit failure", async () => {
    await role("SUPER_ADMIN");
    const initial = await (await previewRoute(upload("FULL_SNAPSHOT"))).json();
    expect(initial.data.summary).toMatchObject({ employeeDeactivations: 1, accountDeactivations: 1 });
    expect((await applyRoute(upload("FULL_SNAPSHOT", initial.data.planDigest))).status).toBe(400);
    await db.user.update({ where: { id: "linked59" }, data: { updatedAt: new Date("2027-01-01") } });
    expect((await applyRoute(upload("FULL_SNAPSHOT", initial.data.planDigest, true))).status).toBe(409);
    const employeePreview = await (await previewRoute(upload("FULL_SNAPSHOT"))).json();
    await db.pegawai.update({ where: { id: "old59" }, data: { namaLengkap: "Pegawai Diubah Setelah Preview" } });
    expect((await applyRoute(upload("FULL_SNAPSHOT", employeePreview.data.planDigest, true))).status).toBe(409);
    const invalid = XLSX.read(buffer);
    invalid.Sheets.Pegawai.D2 = { t: "s", v: "Wilayah Tidak Dikenal" };
    const beforeInvalid = await state();
    expect((await previewRoute(upload("SAFE_MERGE", undefined, false, XLSX.write(invalid, { type: "buffer", bookType: "xlsx" })))).status).toBe(400);
    expect(await state()).toEqual(beforeInvalid);
    const fresh = await previewPegawaiSync(store, { buffer, fileName: "pegawai-impor.xlsx", fileSha256, mode: "FULL_SNAPSHOT" });
    const before = await state();
    // Constraint DB gagal setelah mutasi/outbox; bukan mock transaksi.
    await db.$executeRawUnsafe("ALTER TABLE audit_log ADD CONSTRAINT import59_audit_failure CHECK (entity <> 'pegawai_sync') NOT VALID");
    try {
      await expect(applyPegawaiSync(store, { buffer, fileSha256, mode: "FULL_SNAPSHOT", expectedPlanDigest: fresh.preview.planDigest, confirmFullSnapshot: true, actorId: "actor59", passwordHasher: { hash: async () => "hash-uji", verify: async () => false } })).rejects.toThrow();
      expect(await state()).toEqual(before);
    } finally {
      await db.$executeRawUnsafe("ALTER TABLE audit_log DROP CONSTRAINT import59_audit_failure");
    }
  });

  it("soft-deletes atomically, preserves history, and exposes DELETE consistently through actual Sync routes", async () => {
    const before = await (await snapshot(syncRequest("snapshot"))).json();
    expect(before.data.some((row: { nip: string }) => row.nip === oldNip)).toBe(true);
    const preview = await (await previewRoute(upload("FULL_SNAPSHOT"))).json();
    expect((await applyRoute(upload("FULL_SNAPSHOT", preview.data.planDigest, true))).status).toBe(200);
    const old = await db.pegawai.findUniqueOrThrow({ where: { id: "old59" } });
    expect(old.status).toBe("NON_AKTIF");
    expect(old.deletedAt).toBeInstanceOf(Date);
    expect(await db.user.findUnique({ where: { id: "linked59" } })).toMatchObject({ isActive: false });
    expect(await db.riwayatJabatan.findUnique({ where: { id: "history59" } })).toMatchObject({ pegawaiId: "old59" });
    expect(await db.auditLog.count({ where: { entity: "user_account", entityId: "linked59" } })).toBe(1);
    const delta = await (await changes(syncRequest(`changes?since=${before.cursor}`))).json();
    expect(delta.data).toEqual([expect.objectContaining({ action: "DELETE", pegawai: expect.objectContaining({ nip: oldNip, deleted: true, status: "NON_AKTIF" }) })]);
    const after = await (await snapshot(syncRequest("snapshot"))).json();
    expect(after.data.some((row: { nip: string }) => row.nip === oldNip)).toBe(false);
    const blocked = await previewRoute(upload("SAFE_MERGE", undefined, false, Buffer.from(buffer)));
    expect(blocked.status).toBe(200);
    // The deleted identity itself must never return via an import.
    const workbook = XLSX.read(buffer);
    workbook.Sheets.Pegawai.A2 = { t: "s", v: oldNip };
    const collision = await previewRoute(upload("SAFE_MERGE", undefined, false, XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })));
    expect(collision.status).toBe(400);
    expect(await collision.text()).not.toContain(oldNip);
    expect(await db.pegawai.count({ where: { nip: oldNip } })).toBe(1);
    const repeat = await (await previewRoute(upload("FULL_SNAPSHOT"))).json();
    expect(repeat.data.summary.employeeDeactivations).toBe(0);
    expect((await applyRoute(upload("FULL_SNAPSHOT", repeat.data.planDigest, true))).status).toBe(200);
    expect(await db.pegawaiChangeLog.count({ where: { action: "DELETE" } })).toBe(1);
  });
});
