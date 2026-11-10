import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { parseAbkWorkbookFile } from "@/infrastructure/abk/parse-abk-workbook";
import { matchAbkEmployees } from "@/core/use-cases/abk/import-match-employees";
import { planAbkDatabaseImport, applyAbkDatabaseImport } from "@/infrastructure/abk/import-abk-database";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { PrismaAbkQuery } from "@/infrastructure/database/repositories/PrismaAbkQuery";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { PrismaPeriodePerencanaanRepository } from "@/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { CreatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { ProyeksiPerencanaan } from "@/core/use-cases/abk/ProyeksiPerencanaan";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { safeTestDatabaseUrl, siapkanDatabaseUjiLokal, hapusDatabaseUjiLokal } from "./helpers/menara-test-db";
import { abkConflictRoster } from "./fixtures/abk-konflik";
import { deriveJenisJabatan, deriveRumpunJabatan } from "@/shared/utils/jabatan";

const databaseUrl = safeTestDatabaseUrl();
const suiteRunId = randomBytes(8).toString("hex");
const parsed = parseAbkWorkbookFile(path.join(import.meta.dirname, "fixtures/abk-konflik.xlsx"));
const employeeId = randomUUID();
const units = new Map(["6500", "6501", "6502", "6503", "6504", "6571"].map((code) => [code, randomUUID()]));
const clock = () => new Date("2026-11-10T04:00:00Z");

describe.runIf(databaseUrl)("ABK conflict observations on a real disposable DB", () => {
  let db: PrismaClient;
  const matched = () => matchAbkEmployees(parsed, abkConflictRoster, [{
    kodeBps: "6500", namaSumber: "Uji Ejaan Workbook ABK", nip: abkConflictRoster[1].nip, alasan: "Ejaan sintetis",
  }]);

  beforeAll(async () => {
    const suiteUrl = await siapkanDatabaseUjiLokal("", suiteRunId);
    if (!suiteUrl) throw new Error("ABK conflict integration requires the disposable test database.");
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: suiteUrl }) });
    await db.unitKerja.createMany({ data: [...units].map(([code, id]) => ({ id, code: `abk57-${id}`, kodeBps: code, name: `Uji ABK ${code}` })) });
    const jenjang = await db.jenjangJabatan.upsert({
      where: { nama: "Ahli Pertama" }, update: {},
      create: { nama: "Ahli Pertama", kategori: "KEAHLIAN", koefisienTahunan: 12.5 },
    });
    for (const nama of ["Penata Laksana Barang Terampil", "Arsiparis Terampil", "Pengolah Data", "Pengelola Barang dan Jasa", "Statistisi Ahli Pertama"]) {
      await db.jabatan.create({ data: { nama, rumpun: deriveRumpunJabatan(nama), jenisJabatan: deriveJenisJabatan(nama), jenjangJabatanId: nama.endsWith("Ahli Pertama") ? jenjang.id : null } });
    }
    await db.pegawai.createMany({ data: abkConflictRoster.map((row, index) => ({
      id: index === 0 ? employeeId : randomUUID(),
      nip: row.nip, namaLengkap: row.nama, email: `abk57-${index}@test.local`,
      unitKerjaId: units.get(index === 0 || index === 3 ? "6504" : index === 2 ? "6502" : "6500")!,
      jabatan: "Pengolah Data", jenisJabatan: "PELAKSANA", golongan: "III/a",
      statusKepegawaian: index === 3 ? "PNS_TB" : "PNS", tanggalMasuk: new Date("2020-01-01"),
    })) });
  });
  afterAll(async () => {
    await db?.$disconnect();
    await hapusDatabaseUjiLokal("", suiteRunId);
  });

  async function assertSurfaces(conflicts: number, actual: number) {
    const petaRepo = new PrismaPetaJabatanRepository(db);
    const peta = unwrap(await new PetaJabatan(petaRepo, () => 2026, clock).execute({ tahun: 2026, allSatker: true }));
    const employee = peta.satker.flatMap((s) => [...s.konflik, ...s.belumTerpetakan, ...s.formasi.flatMap((f) => f.pegawai)]).find((p) => p.id === employeeId);
    expect(employee?.status).toBe(conflicts ? "KONFLIK" : actual ? "TERPETAKAN" : "BELUM_TERPETAKAN");
    const recap = unwrap(await new RekapSelisih(new PrismaAbkQuery(db), clock).execute({ tahun: 2026, satkerIds: [units.get("6504")!] }));
    expect(recap.total.konflik).toBe(conflicts);
    expect(recap.total.existingAktual).toBe(actual);
    const projection = unwrap(await new ProyeksiPerencanaan(petaRepo, new PrismaRencanaPenugasanRepository(db), new PrismaPeriodePerencanaanRepository(db), () => 2026, clock).execute({ satkerIds: [units.get("6504")!] }));
    expect(projection.satker[0].footerPerTahun[2026].konflik).toBe(conflicts);
    expect(projection.satker[0].formasi.reduce((n, f) => n + (f.perTahun[2026]?.proyeksiTerisi ?? 0), 0)).toBe(actual);
  }

  it("imports a warning atomically, preserves provenance, reimport idempotency, scope and real assignment counts", async () => {
    const plan = await planAbkDatabaseImport(db, matched());
    expect(plan.blockers).toEqual([]);
    expect(plan.warnings.join(" ")).toContain("dilewati");
    expect(plan.conflictObservations).toMatchObject([{ pegawaiId: employeeId, sourceRow: 8, satkerSumberId: units.get("6500"), workbook: "abk-konflik.xlsx" }]);
    await applyAbkDatabaseImport(db, plan);
    await assertSurfaces(1, 0);
    const history = await db.abkConflictObservation.findMany({ where: { pegawaiId: employeeId }, include: { history: true } });
    expect(history).toHaveLength(1);
    expect(history[0].history).toMatchObject([{ active: true, reason: "IMPORT_OBSERVATION" }]);
    await applyAbkDatabaseImport(db, await planAbkDatabaseImport(db, matched()));
    expect(await db.abkConflictObservation.count({ where: { pegawaiId: employeeId } })).toBe(1);
    expect(await db.abkConflictTransition.count({ where: { observationId: history[0].id } })).toBe(1);
    const scoped = await new PrismaAbkQuery(db).loadRekapData({ satkerIds: [units.get("6500")!] });
    expect(scoped.conflicts).toEqual([]);
    expect(scoped.pegawai.some((p) => p.id === employeeId)).toBe(false);
    const outsideSelection = await new PrismaAbkQuery(db).loadRekapData({ satkerId: units.get("6504")!, satkerIds: [units.get("6500")!] });
    expect(outsideSelection.pegawai).toEqual([]);
    expect(outsideSelection.kebutuhan).toEqual([]);
    expect(outsideSelection.conflicts).toEqual([]);
    const scopedProjection = unwrap(await new ProyeksiPerencanaan(new PrismaPetaJabatanRepository(db), new PrismaRencanaPenugasanRepository(db), new PrismaPeriodePerencanaanRepository(db), () => 2026, clock).execute({ satkerIds: [units.get("6500")!] }));
    expect(JSON.stringify(scopedProjection)).not.toContain(abkConflictRoster[0].nama);
    expect(JSON.stringify(scopedProjection)).not.toContain(abkConflictRoster[0].nip);
    const empty = unwrap(await new RekapSelisih(new PrismaAbkQuery(db), clock).execute({ satkerIds: [] }));
    expect(empty.baris).toEqual([]);
    expect(unwrap(await new ProyeksiPerencanaan(new PrismaPetaJabatanRepository(db), new PrismaRencanaPenugasanRepository(db), new PrismaPeriodePerencanaanRepository(db), () => 2026, clock).execute({ satkerIds: [] })).satker).toEqual([]);
  });

  it("keeps another source observation when a partial upload is applied", async () => {
    const partial = structuredClone(parsed);
    partial.satker = [{ kodeBps: "6501", jabatan: [structuredClone(parsed.satker[0].jabatan.find((p) => p.nama === "Pengolah Data")!)], diLuarFormasi: [] }];
    partial.satker[0].jabatan[0].definitif = [partial.satker[0].jabatan[0].definitif[0]];
    await applyAbkDatabaseImport(db, await planAbkDatabaseImport(db, matchAbkEmployees(partial, abkConflictRoster, [])));
    expect(await db.abkConflictObservation.count({ where: { pegawaiId: employeeId } })).toBe(2);
    await applyAbkDatabaseImport(db, await planAbkDatabaseImport(db, matched()));
    expect(await db.abkConflictObservation.count({ where: { pegawaiId: employeeId } })).toBe(2);
    await assertSurfaces(1, 0);
  });

  it("corrects through the employee use case, reopens on regression, then resolves through legitimate placement without deleting history", async () => {
    const update = new UpdatePegawai(new PrismaPegawaiRepository(db));
    unwrap(await update.execute(employeeId, { unitKerjaId: units.get("6500")! }));
    const snapshot = await new PrismaPetaJabatanRepository(db).loadSnapshot(2026);
    expect(snapshot.conflicts.filter((p) => p.nip === abkConflictRoster[0].nip)).toHaveLength(1); // other source remains
    const source = await db.abkConflictObservation.findFirstOrThrow({ where: { pegawaiId: employeeId, satkerSumberId: units.get("6500")! }, include: { history: { orderBy: { id: "asc" } } } });
    expect(source.history.map((h) => h.active)).toEqual([true, false]);
    unwrap(await update.execute(employeeId, { unitKerjaId: units.get("6504")! }));
    await assertSurfaces(1, 0);
    const formasi = await db.formasiJabatan.findFirstOrThrow({ where: { satkerId: units.get("6504")!, jabatan: { nama: "Pengolah Data" } } });
    unwrap(await new CreatePenugasanJabatan(new PrismaPenugasanJabatanRepository(db)).execute({ pegawaiId: employeeId, formasiJabatanId: formasi.id, statusPengisian: "DEFINITIF", tglMulai: new Date("2026-01-01") }));
    await assertSurfaces(0, 1);
    expect((await db.abkConflictTransition.findMany({ where: { observationId: source.id }, orderBy: { id: "asc" } })).map((h) => [h.active, h.reason])).toEqual([
      [true, "IMPORT_OBSERVATION"], [false, "EMPLOYEE_CORRECTION"], [true, "EMPLOYEE_CORRECTION"], [false, "PLACEMENT_CORRECTION"],
    ]);
    await applyAbkDatabaseImport(db, await planAbkDatabaseImport(db, matched()));
    await assertSurfaces(0, 1);
  });

  it("rolls back observations, history, formasi and needs when assignment fails in the same apply", async () => {
    const plan = await planAbkDatabaseImport(db, matched());
    const newOrigin = { ...plan.conflictObservations[0], id: randomUUID(), namaJabatanSumber: "Uji rollback" };
    const formasiId = randomUUID();
    const jabatan = await db.jabatan.create({ data: { nama: `Uji rollback ${formasiId}`, rumpun: "Uji rollback", jenisJabatan: "PELAKSANA" } });
    plan.conflictObservations = [newOrigin];
    plan.formasiCreates = [{ id: formasiId, satkerId: units.get("6500")!, jabatanId: jabatan.id }];
    plan.kebutuhanUpserts = [{ id: randomUUID(), formasiJabatanId: formasiId, tahun: 2026, kebutuhan: 5, jenjangJabatanId: null }];
    plan.assignmentCreates = [{ id: randomUUID(), formasiJabatanId: formasiId, pegawaiId: randomUUID(), statusPengisian: "DEFINITIF", tglMulai: null, tglSelesai: null }];
    await expect(applyAbkDatabaseImport(db, plan)).rejects.toThrow();
    expect(await db.abkConflictObservation.count({ where: { id: newOrigin.id } })).toBe(0);
    expect(await db.abkConflictTransition.count({ where: { observationId: newOrigin.id } })).toBe(0);
    expect(await db.formasiJabatan.count({ where: { id: formasiId } })).toBe(0);
    expect(await db.kebutuhanPegawai.count({ where: { formasiJabatanId: formasiId } })).toBe(0);
  });
});
