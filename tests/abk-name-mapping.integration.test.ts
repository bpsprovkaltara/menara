import { randomBytes, randomUUID, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import type { Session } from "next-auth";
import { PrismaPg } from "@prisma/adapter-pg";
import { AppRole, PrismaClient } from "@/generated/prisma/client";
import { PrismaAbkNameMappingStore } from "@/infrastructure/database/repositories/PrismaAbkNameMappingStore";
import { KelolaPemetaanNama } from "@/core/use-cases/abk/KelolaPemetaanNama";
import type * as ImportService from "@/app/api/v1/import/abk/_service";
import type * as CollectionRoute from "@/app/api/v1/abk-name-mappings/route";
import type * as ItemRoute from "@/app/api/v1/abk-name-mappings/[id]/route";
import { auth } from "@/infrastructure/auth";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { siapkanDatabaseUjiLokal, hapusDatabaseUjiLokal } from "./helpers/database-uji";

vi.mock("@/infrastructure/auth", () => ({ auth: vi.fn() }));

const runId = randomBytes(8).toString("hex");
const originalDatabaseUrl = process.env.DATABASE_URL;
let db: PrismaClient;
let deliveryDb: PrismaClient;
let useCase: KelolaPemetaanNama;
let imports: typeof ImportService;
let collection: typeof CollectionRoute;
let item: typeof ItemRoute;
// NextAuth overloads its callable; this fixture uses only its session-returning form.
const mockedAuth = auth as unknown as Mock<() => Promise<Session | null>>;
const globalClient = globalThis as typeof globalThis & { prisma?: PrismaClient };
let satkerId: string;
let wrongSatker: string;
const pegawaiId = randomUUID();
const otherPegawaiId = randomUUID();
const actorId = randomUUID();
const buffer = readFileSync(new URL("./fixtures/abk-pemetaan.xlsx", import.meta.url));
const payload = { buffer, fileName: "abk-pemetaan.xlsx", sha256: createHash("sha256").update(buffer).digest("hex") };

beforeAll(async () => {
  const url = await siapkanDatabaseUjiLokal("", runId);
  if (!url) throw new Error("TEST_DATABASE_URL lokal wajib untuk pemetaan ABK");
  process.env.DATABASE_URL = url;
  delete globalClient.prisma;
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  // Delivery singletons must load only after the disposable database URL exists.
  imports = await import("@/app/api/v1/import/abk/_service");
  collection = await import("@/app/api/v1/abk-name-mappings/route");
  item = await import("@/app/api/v1/abk-name-mappings/[id]/route");
  deliveryDb = (await import("@/infrastructure/database/prisma/client")).prisma;
  mockedAuth.mockResolvedValue(null);
  for (const kodeBps of ["6500", "6501", "6502", "6503", "6504", "6571"]) {
    const unit = await db.unitKerja.create({ data: { code: "mapping-" + kodeBps, name: "Satker Uji " + kodeBps, kodeBps } });
    if (kodeBps === "6500") satkerId = unit.id;
    if (kodeBps === "6501") wrongSatker = unit.id;
  }
  const jenjang = await db.jenjangJabatan.create({ data: { nama: "Ahli Pertama", kategori: "KEAHLIAN", koefisienTahunan: 12.5 } });
  await db.jabatan.create({ data: { nama: "Statistisi Ahli Pertama", rumpun: "Statistisi", jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjang.id } });
  const employee = { nip: "209901012099011061", namaLengkap: "Uji Pemetaan", email: "mapping@test.local", unitKerjaId: satkerId, jabatan: "Statistisi Ahli Pertama", jenisJabatan: "FUNGSIONAL" as const, golongan: "III/a", tanggalMasuk: new Date("2099-01-01") };
  await db.pegawai.create({ data: { id: pegawaiId, ...employee } });
  await db.pegawai.create({ data: { ...employee, id: otherPegawaiId, nip: "209901012099011062", email: "mapping-lain@test.local", unitKerjaId: wrongSatker } });
  await db.user.create({ data: { id: actorId, email: "admin@test.local", name: "Admin Uji", password: "unused-session-fixture", activeRole: AppRole.ADMIN } });
  useCase = new KelolaPemetaanNama(new PrismaAbkNameMappingStore(db));
}, 120_000);
afterAll(async () => {
  await deliveryDb?.$disconnect();
  await db?.$disconnect();
  delete globalClient.prisma;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
  await hapusDatabaseUjiLokal("", runId);
});

it("CRUD validates normalized scoped identity and targets, atomically audits, and retains deletion history", async () => {
  const input = { satkerId, namaSumber: "Uji Pemetaan Ejaan SE", pegawaiId, alasan: "Ejaan dikonfirmasi" };
  const { id } = unwrap(await useCase.save(null, input, actorId));
  const options = unwrap(await useCase.options());
  expect(options.pegawai).toContainEqual({ id: pegawaiId, namaLengkap: "Uji Pemetaan", nipMasked: "**************1061", unitKerjaId: satkerId });
  expect(JSON.stringify(options)).not.toContain("209901012099011061");
  expect((await useCase.save(null, { ...input, namaSumber: "DR. UJI PEMETAAN EJAAN SE, S.Stat." }, actorId)).ok).toBe(false);
  expect((await useCase.save(null, { ...input, satkerId: wrongSatker }, actorId)).ok).toBe(false);
  expect((await useCase.save(null, { ...input, pegawaiId: randomUUID() }, actorId)).ok).toBe(false);
  expect((await useCase.save(null, { ...input, alasan: " " }, actorId)).ok).toBe(false);
  expect((await useCase.save(null, { ...input, namaSumber: " , S.Stat." }, actorId)).ok).toBe(false);
  const other = unwrap(await useCase.save(null, { ...input, satkerId: wrongSatker, pegawaiId: otherPegawaiId }, actorId));
  expect((await useCase.save(id, { ...input, satkerId: wrongSatker, pegawaiId: otherPegawaiId }, actorId)).ok).toBe(false);
  await db.pegawai.update({ where: { id: pegawaiId }, data: { status: "NON_AKTIF" } });
  expect((await useCase.save(id, input, actorId)).ok).toBe(false);
  expect(unwrap(await useCase.options()).pegawai.some((p) => p.id === pegawaiId)).toBe(false);
  await db.pegawai.update({ where: { id: pegawaiId }, data: { status: "AKTIF", deletedAt: new Date() } });
  expect((await useCase.save(id, input, actorId)).ok).toBe(false);
  expect(unwrap(await useCase.options()).pegawai.some((p) => p.id === pegawaiId)).toBe(false);
  await db.pegawai.update({ where: { id: pegawaiId }, data: { deletedAt: null } });
  await db.unitKerja.update({ where: { id: satkerId }, data: { deletedAt: new Date() } });
  expect((await useCase.save(id, input, actorId)).ok).toBe(false);
  await db.unitKerja.update({ where: { id: satkerId }, data: { deletedAt: null } });
  unwrap(await useCase.save(id, { ...input, alasan: "Ditinjau ulang" }, actorId));
  expect(unwrap(await useCase.list())).toHaveLength(2);
  unwrap(await useCase.remove(id, "Tidak diperlukan lagi", actorId));
  unwrap(await useCase.remove(other.id, "Bersihkan satker lain", actorId));
  expect(await db.abkNameMapping.count()).toBe(0);
  const audits = await db.auditLog.findMany({ where: { entity: "abk_name_mapping", entityId: id }, orderBy: { occurredAt: "asc" } });
  expect(audits.map((a) => a.action)).toEqual(["CREATE", "UPDATE", "DELETE"]);
  expect(audits.map((a) => [a.actorId, a.catatan])).toEqual([[actorId, "Ejaan dikonfirmasi"], [actorId, "Ditinjau ulang"], [actorId, "Tidak diperlukan lagi"]]);
});

it("rolls back create, update, and deletion when their audit insert fails", async () => {
  const input = { satkerId, namaSumber: "Rollback", pegawaiId, alasan: "Uji atomik" };
  const { id } = unwrap(await useCase.save(null, input, actorId));
  await db.$executeRawUnsafe("CREATE FUNCTION reject_mapping_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.entity = 'abk_name_mapping' THEN RAISE EXCEPTION 'audit fault'; END IF; RETURN NEW; END $$");
  await db.$executeRawUnsafe("CREATE TRIGGER reject_mapping_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION reject_mapping_audit()");
  try {
    await expect(useCase.save(null, { ...input, namaSumber: "Rollback create" }, actorId)).rejects.toThrow();
    await expect(useCase.save(id, { ...input, alasan: "Tidak boleh tersimpan" }, actorId)).rejects.toThrow();
    await expect(useCase.remove(id, "Tidak boleh terhapus", actorId)).rejects.toThrow();
    expect(unwrap(await useCase.list())).toEqual([expect.objectContaining({ id, alasan: input.alasan })]);
    expect(await db.auditLog.count({ where: { entity: "abk_name_mapping", entityId: id } })).toBe(1);
  } finally {
    await db.$executeRawUnsafe("DROP TRIGGER reject_mapping_audit ON audit_log");
    await db.$executeRawUnsafe("DROP FUNCTION reject_mapping_audit()");
    unwrap(await useCase.remove(id, "Bersihkan", actorId));
  }
});

it("DB mapping resolves preview/apply, irrelevant rows do not block, and stale mapping changes abort before writes", async () => {
  const input = { satkerId, namaSumber: "Uji Pemetaan Ejaan SE", pegawaiId, alasan: "Ejaan workbook" };
  const before = await imports.buildAbkUploadPlan(payload, db);
  expect(before.preview.summary.unmatched).toBe(1);
  const { id } = unwrap(await useCase.save(null, input, actorId));
  const resolved = await imports.buildAbkUploadPlan(payload, db);
  expect(resolved.preview.summary.overrideMatches).toBe(1);
  expect(resolved.preview.canApply).toBe(true);
  expect(JSON.stringify(resolved.preview)).not.toContain("209901012099011061");
  const other = unwrap(await useCase.save(null, { ...input, namaSumber: "Workbook Lain", satkerId: wrongSatker, pegawaiId: otherPegawaiId }, actorId));
  await db.pegawai.update({ where: { id: otherPegawaiId }, data: { status: "NON_AKTIF" } });
  expect((await imports.buildAbkUploadPlan(payload, db)).preview.planDigest).toBe(resolved.preview.planDigest);
  unwrap(await useCase.save(id, { ...input, alasan: "Alasan berubah" }, actorId));
  expect((await imports.buildAbkUploadPlan(payload, db)).preview.planDigest).not.toBe(resolved.preview.planDigest);
  await expect(imports.applyAbkUploadPlan(resolved.plan, resolved.parsed, resolved.mappingDigest, db)).rejects.toThrow(/berubah/);
  expect(await db.formasiJabatan.count()).toBe(0);
  const fresh = await imports.buildAbkUploadPlan(payload, db);
  await db.pegawai.update({ where: { id: pegawaiId }, data: { unitKerjaId: wrongSatker } });
  await expect(imports.applyAbkUploadPlan(fresh.plan, fresh.parsed, fresh.mappingDigest, db)).rejects.toThrow(/tidak lagi sah/);
  expect(await db.formasiJabatan.count()).toBe(0);
  await db.pegawai.update({ where: { id: pegawaiId }, data: { unitKerjaId: satkerId } });
  const valid = await imports.buildAbkUploadPlan(payload, db);
  await imports.applyAbkUploadPlan(valid.plan, valid.parsed, valid.mappingDigest, db);
  expect(await db.penugasanJabatan.count({ where: { pegawaiId } })).toBe(1);
  const repeat = await imports.buildAbkUploadPlan(payload, db);
  await imports.applyAbkUploadPlan(repeat.plan, repeat.parsed, repeat.mappingDigest, db);
  expect(await db.penugasanJabatan.count({ where: { pegawaiId } })).toBe(1);
  unwrap(await useCase.remove(id, "Bersihkan", actorId));
  unwrap(await useCase.remove(other.id, "Bersihkan", actorId));
});

it("HTTP uses current authorization, rejects invalid input without writes, and lets both admin roles audit CRUD", async () => {
  const base = "http://localhost/api/v1/abk-name-mappings";
  const context = { params: Promise.resolve({ id: randomUUID() }) };
  const request = (method: string, body: unknown) => new NextRequest(base, { method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
  const input = { satkerId, namaSumber: "HTTP Ejaan", pegawaiId, alasan: "Periksa HTTP" };
  mockedAuth.mockResolvedValue(null);
  expect((await collection.GET()).status).toBe(401);
  const session: Session = { expires: "2099-01-01T00:00:00.000Z", user: { id: actorId, email: "admin@test.local", name: "Admin Uji", role: AppRole.ADMIN, roles: [AppRole.ADMIN], pegawaiId: null } };
  mockedAuth.mockResolvedValue(session);
  for (const role of [AppRole.KEPALA, AppRole.PEGAWAI]) {
    await db.user.update({ where: { id: actorId }, data: { activeRole: role } });
    expect((await collection.GET()).status).toBe(403);
    expect((await collection.POST(request("POST", input))).status).toBe(403);
    expect((await item.PUT(request("PUT", input), context)).status).toBe(403);
    expect((await item.DELETE(request("DELETE", { alasan: "Ditolak" }), context)).status).toBe(403);
  }
  expect(await db.abkNameMapping.count()).toBe(0);
  for (const role of [AppRole.ADMIN, AppRole.SUPER_ADMIN]) {
    await db.user.update({ where: { id: actorId }, data: { activeRole: role } });
    expect((await collection.POST(request("POST", { ...input, alasan: " " }))).status).toBe(400);
    expect((await collection.POST(request("POST", { ...input, satkerId: wrongSatker }))).status).toBe(400);
    const response = await collection.POST(request("POST", input));
    expect(response.status).toBe(201);
    const { data: { id } } = await response.json();
    const ctx = { params: Promise.resolve({ id }) };
    expect((await collection.POST(request("POST", { ...input, namaSumber: "DR. HTTP EJAAN, S.Stat." }))).status).toBe(409);
    expect((await collection.GET()).status).toBe(200);
    expect((await item.PUT(request("PUT", { ...input, alasan: "Ditinjau HTTP" }), ctx)).status).toBe(200);
    expect((await item.DELETE(request("DELETE", { alasan: " " }), ctx)).status).toBe(400);
    expect((await item.DELETE(request("DELETE", { alasan: "Dihapus HTTP" }), ctx)).status).toBe(204);
    const audits = await db.auditLog.findMany({ where: { entity: "abk_name_mapping", entityId: id }, orderBy: { occurredAt: "asc" } });
    expect(audits.map((a) => [a.action, a.actorId])).toEqual([["CREATE", actorId], ["UPDATE", actorId], ["DELETE", actorId]]);
  }
  expect(await db.abkNameMapping.count()).toBe(0);
});
