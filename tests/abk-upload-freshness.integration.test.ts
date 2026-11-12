import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { poll } from "./helpers/bun-compat";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import * as XLSX from "@e965/xlsx";
import { PrismaClient } from "@/generated/prisma/client";
import type * as ImportService from "@/app/api/v1/import/abk/_service";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";
import { siapkanDatabaseUjiLokal, hapusDatabaseUjiLokal } from "./helpers/database-uji";

const runId = randomBytes(8).toString("hex");
const originalDatabaseUrl = process.env.DATABASE_URL;
const globalClient = globalThis as typeof globalThis & { prisma?: PrismaClient };
let db: PrismaClient;
let deliveryDb: PrismaClient;
let imports: typeof ImportService;
let url: string;
let satkerId: string;
let otherSatker: string;
let employeeId: string;
let formasiId: string;
let needId: string;
let jenjangId: string;

const workbook = XLSX.utils.book_new();
for (const code of ["6500", "6501", "6502", "6503", "6504", "6571"]) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ["ABK freshness sintetis"], [], [], [], [],
    [1, "Statistisi Ahli Pertama", code === "6500" ? "Uji Exact Freshness" : null, null,
      2, 0, 0, 2, 0, 0, 2, 0, 0, 2, 0, 0],
    ["JU MLAH"],
  ]), code);
}
const buffer: Buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
const payload = { buffer, fileName: "freshness.xlsx", sha256: createHash("sha256").update(buffer).digest("hex") };

beforeAll(async () => {
  const created = await siapkanDatabaseUjiLokal("", runId);
  if (!created) throw new Error("TEST_DATABASE_URL lokal wajib untuk freshness ABK");
  url = created;
  process.env.DATABASE_URL = url;
  delete globalClient.prisma;
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  imports = await import("@/app/api/v1/import/abk/_service");
  // The delivery singleton must bind to this suite's disposable URL, not the
  // process's earlier module instance or a development database.
  deliveryDb = (await import("@/infrastructure/database/prisma/client")).prisma;
  for (const kodeBps of ["6500", "6501", "6502", "6503", "6504", "6571"]) {
    const unit = await db.unitKerja.create({ data: { code: `freshness-${kodeBps}`, name: `Uji Freshness ${kodeBps}`, kodeBps } });
    if (kodeBps === "6500") satkerId = unit.id;
    if (kodeBps === "6501") otherSatker = unit.id;
  }
  const jenjang = await db.jenjangJabatan.create({ data: { nama: "Ahli Pertama", kategori: "KEAHLIAN", koefisienTahunan: 12.5 } });
  jenjangId = jenjang.id;
  const jabatan = await db.jabatan.create({ data: { nama: "Statistisi Ahli Pertama", rumpun: "Statistisi", jenisJabatan: "FUNGSIONAL", jenjangJabatanId: jenjang.id } });
  const employee = await db.pegawai.create({ data: {
    nip: "209901012099011081", namaLengkap: "Uji Exact Freshness", email: "freshness@test.local",
    unitKerjaId: satkerId, jabatan: jabatan.nama, jenisJabatan: "FUNGSIONAL", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
  } });
  employeeId = employee.id;
}, 120_000);

beforeEach(async () => {
  await db.abkConflictTransition.deleteMany();
  await db.abkConflictObservation.deleteMany();
  await db.penugasanJabatan.deleteMany();
  await db.kebutuhanPegawaiDetail.deleteMany();
  await db.kebutuhanPegawai.deleteMany();
  await db.formasiJabatan.deleteMany();
  await db.pegawai.update({ where: { id: employeeId }, data: { unitKerjaId: satkerId } });
  const jabatan = await db.jabatan.findUniqueOrThrow({ where: { nama: "Statistisi Ahli Pertama" } });
  const formasi = await db.formasiJabatan.create({ data: { satkerId, jabatanId: jabatan.id } });
  formasiId = formasi.id;
  needId = (await db.kebutuhanPegawai.create({ data: { formasiJabatanId: formasiId, tahun: 2026, kebutuhan: 5 } })).id;
});

afterAll(async () => {
  await deliveryDb?.$disconnect();
  await db?.$disconnect();
  delete globalClient.prisma;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
  await hapusDatabaseUjiLokal("", runId);
});

async function expectConflict(work: Promise<unknown>) {
  const error: unknown = await work.then(() => null, (failure: unknown) => failure);
  expect(error).toMatchObject({ code: "CONFLICT" });
  expect(mapErrorToHttp(error).status).toBe(409);
}

it("rejects a stale target correction even when both previews propose exactly the same writes", async () => {
  const before = await imports.buildAbkUploadPlan(payload, db);
  expect(before.preview.canApply).toBe(true);
  expect(before.plan.kebutuhanUpserts).toContainEqual(expect.objectContaining({ formasiJabatanId: formasiId, tahun: 2026, kebutuhan: 2 }));
  await db.kebutuhanPegawai.update({ where: { id: needId }, data: { kebutuhan: 6 } });
  const after = await imports.buildAbkUploadPlan(payload, db);
  expect(after.plan).toEqual(before.plan);
  expect(after.preview.planDigest).not.toBe(before.preview.planDigest);
  await expectConflict(imports.applyAbkUploadPlan(payload, before.preview.planDigest, db));
  expect((await db.kebutuhanPegawai.findUniqueOrThrow({ where: { id: needId } })).kebutuhan).toBe(6);
  expect(await db.formasiJabatan.count()).toBe(1);
  expect(await db.penugasanJabatan.count()).toBe(0);
});

it("binds detail baseline and remains deterministic across reads", async () => {
  const detail = await db.kebutuhanPegawaiDetail.create({ data: { kebutuhanPegawaiId: needId, jenjangJabatanId: jenjangId, jumlah: 5 } });
  const before = await imports.buildAbkUploadPlan(payload, db);
  expect((await imports.buildAbkUploadPlan(payload, db)).preview.planDigest).toBe(before.preview.planDigest);
  await db.kebutuhanPegawaiDetail.update({ where: { id: detail.id }, data: { jumlah: 6 } });
  await expectConflict(imports.applyAbkUploadPlan(payload, before.preview.planDigest, db));
  expect((await db.kebutuhanPegawaiDetail.findUniqueOrThrow({ where: { id: detail.id } })).jumlah).toBe(6);
});

it("re-matches an exactly named employee who moves between preview and apply, without a mapping", async () => {
  const before = await imports.buildAbkUploadPlan(payload, db);
  expect(before.preview.summary.exactMatches).toBe(1);
  expect(await db.abkNameMapping.count()).toBe(0);
  await db.pegawai.update({ where: { id: employeeId }, data: { unitKerjaId: otherSatker } });
  await expectConflict(imports.applyAbkUploadPlan(payload, before.preview.planDigest, db));
  expect(await db.penugasanJabatan.count()).toBe(0);
  expect(await db.abkConflictObservation.count()).toBe(0);
  const fresh = await imports.buildAbkUploadPlan(payload, db);
  expect(fresh.preview.summary.satkerConflicts).toBe(1);
  await imports.applyAbkUploadPlan(payload, fresh.preview.planDigest, db);
  expect(await db.penugasanJabatan.count()).toBe(0);
  expect(await db.abkConflictObservation.count({ where: { pegawaiId: employeeId } })).toBe(1);
});

it("rebuilds the complete plan after waiting for an in-flight employee correction", async () => {
  const before = await imports.buildAbkUploadPlan(payload, db);
  const correction = new Client({ connectionString: url });
  await correction.connect();
  let pending: Promise<void> | undefined;
  try {
    await correction.query("BEGIN");
    const pid = (await correction.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
    await correction.query("UPDATE pegawai SET unit_kerja_id=$1 WHERE id=$2", [otherSatker, employeeId]);
    pending = expectConflict(imports.applyAbkUploadPlan(payload, before.preview.planDigest, db));
    await poll(async () => {
      const rows = await db.$queryRaw<Array<{ blocked: boolean }>>`SELECT EXISTS (
        SELECT 1 FROM pg_stat_activity WHERE datname = current_database()
        AND ${pid}::int = ANY(pg_blocking_pids(pid))
      ) AS blocked`;
      return rows[0].blocked;
    }).toBe(true);
    await correction.query("COMMIT");
    await pending;
    expect(await db.penugasanJabatan.count()).toBe(0);
    expect((await db.kebutuhanPegawai.findUniqueOrThrow({ where: { id: needId } })).kebutuhan).toBe(5);
    expect(await db.formasiJabatan.count()).toBe(1);
  } finally {
    await correction.query("ROLLBACK");
    await pending;
    await correction.end();
  }
});

it("rolls back all rebuilt plan writes when the final real assignment insert fails", async () => {
  const before = await imports.buildAbkUploadPlan(payload, db);
  await db.$executeRawUnsafe("CREATE FUNCTION reject_freshness_assignment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic assignment failure'; END $$");
  await db.$executeRawUnsafe("CREATE TRIGGER reject_freshness_assignment BEFORE INSERT ON penugasan_jabatan FOR EACH ROW EXECUTE FUNCTION reject_freshness_assignment()");
  try {
    await expect(imports.applyAbkUploadPlan(payload, before.preview.planDigest, db)).rejects.toThrow();
    expect(await db.formasiJabatan.count()).toBe(1);
    expect(await db.kebutuhanPegawai.count()).toBe(1);
    expect((await db.kebutuhanPegawai.findUniqueOrThrow({ where: { id: needId } })).kebutuhan).toBe(5);
    expect(await db.kebutuhanPegawaiDetail.count()).toBe(0);
    expect(await db.penugasanJabatan.count()).toBe(0);
    expect(await db.abkConflictObservation.count()).toBe(0);
  } finally {
    await db.$executeRawUnsafe("DROP TRIGGER reject_freshness_assignment ON penugasan_jabatan");
    await db.$executeRawUnsafe("DROP FUNCTION reject_freshness_assignment()");
  }
  await imports.applyAbkUploadPlan(payload, before.preview.planDigest, db);
  expect(await db.penugasanJabatan.count({ where: { pegawaiId: employeeId } })).toBe(1);
  expect((await db.kebutuhanPegawai.findUniqueOrThrow({ where: { id: needId } })).kebutuhan).toBe(2);
});
