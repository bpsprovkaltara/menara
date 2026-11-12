/**
 * Integration test PrismaUsulanKpStore — perilaku nyata terhadap DB uji:
 * mapping entity + fallback snapshot, filter findAll (termasuk scope KEPALA
 * unitKerjaIds kosong vs berisi), transaksi ubah status + riwayat + audit,
 * serta pemetaan error Prisma (P2002 → ConflictError, P2025 → NotFoundError).
 *
 * Catatan domain: indeks parsial `usulan_kenaikan_pangkat_one_active_per_pegawai`
 * membatasi satu usulan berstatus DRAFT/SIAP_VERIFIKASI/SIAP_USUL per pegawai —
 * test yang butuh banyak usulan untuk satu pegawai memakai status terminal
 * (DIUSULKAN/DITOLAK), dan tiap usulan aktif mendapat pegawai sendiri.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import { PrismaUsulanKpStore } from "@/infrastructure/database/repositories/PrismaUsulanKpStore";
import type { CreateUsulanDTO } from "@/core/repositories/IUsulanKpStore";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const runId = randomUUID().slice(0, 8);
const jauh = (menit: number) => new Date(Date.UTC(2030, 0, 1, 0, menit));

describeRunIf(databaseUrlUji)("PrismaUsulanKpStore (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaUsulanKpStore;

  // Id/data milik berkas ini — dipakai untuk assertion terfilter & pembersihan.
  let unitA: string;
  let unitB: string;
  let pegawaiA: string;
  let pegawaiB: string;
  let pegawaiHapus: string;
  let golAwal: string;
  let golTujuan: string;
  let golLanjutan: string;
  let periodeAktifId: string;
  let periodeMatiId: string;
  const usulanIds: string[] = [];
  const pegawaiIds: string[] = [];

  /** Pegawai segar untuk usulan berstatus aktif (satu aktif per pegawai). */
  async function buatPegawai(nip: string, nama: string, unitKerjaId: string) {
    const id = randomUUID();
    pegawaiIds.push(id);
    await prisma.pegawai.create({
      data: {
        id,
        unitKerjaId,
        nip,
        namaLengkap: nama,
        email: `${nip}@uji.invalid`,
        jabatan: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
        tanggalMasuk: jauh(0),
      },
    });
    return id;
  }

  function dtoUsulan(over: Partial<CreateUsulanDTO> = {}): CreateUsulanDTO {
    const id = randomUUID();
    usulanIds.push(id);
    return {
      id,
      pegawaiId: pegawaiA,
      periodeId: null,
      golonganAwalId: null,
      golonganTujuanId: null,
      akSaatUsul: 12.5,
      statusAk: false,
      statusDokumen: "BELUM_LENGKAP",
      statusUjiKompetensi: "TIDAK_PERLU",
      statusUsulan: "DIUSULKAN",
      pegawaiNipSnapshot: `t3-nip-${runId}`,
      pegawaiNamaSnapshot: `Pegawai A ${runId}`,
      golonganAwalKodeSnapshot: null,
      golonganTujuanKodeSnapshot: null,
      periodeNamaSnapshot: null,
      periodeTanggalEfektifSnapshot: null,
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: jauh(0),
      catatanVerifikator: null,
      createdBy: null,
      ...over,
    };
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaUsulanKpStore(prisma);

    unitA = randomUUID();
    unitB = randomUUID();
    await prisma.unitKerja.createMany({
      data: [
        { id: unitA, code: `t3a-${runId}`, name: `Unit A ${runId}` },
        { id: unitB, code: `t3b-${runId}`, name: `Unit B ${runId}` },
      ],
    });
    pegawaiA = randomUUID();
    pegawaiB = randomUUID();
    pegawaiHapus = randomUUID();
    pegawaiIds.push(pegawaiA, pegawaiB, pegawaiHapus);
    await prisma.pegawai.createMany({
      data: [
        {
          id: pegawaiA,
          unitKerjaId: unitA,
          nip: `t3-pa-${runId}`,
          namaLengkap: `Pegawai A ${runId}`,
          email: `t3-pa-${runId}@uji.invalid`,
          jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/a",
          tanggalMasuk: jauh(0),
        },
        {
          id: pegawaiB,
          unitKerjaId: unitB,
          nip: `t3-pb-${runId}`,
          namaLengkap: `Pegawai B ${runId}`,
          email: `t3-pb-${runId}@uji.invalid`,
          jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/b",
          tanggalMasuk: jauh(0),
        },
        {
          id: pegawaiHapus,
          unitKerjaId: unitA,
          nip: `t3-ph-${runId}`,
          namaLengkap: `Pegawai Hapus ${runId}`,
          email: `t3-ph-${runId}@uji.invalid`,
          jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/a",
          tanggalMasuk: jauh(0),
          deletedAt: jauh(0),
        },
      ],
    });

    const golDibuat = await prisma.golongan.createManyAndReturn({
      data: [
        { jenis: "PNS", kode: `t3-g1-${runId}`, batasBawah: 9000, batasAtas: 9025 },
        { jenis: "PNS", kode: `t3-g2-${runId}`, batasBawah: 9026, batasAtas: 9050 },
        { jenis: "PNS", kode: `t3-g3-${runId}`, batasBawah: 9051, batasAtas: 9075 },
      ],
    });
    golAwal = golDibuat[0].id;
    golTujuan = golDibuat[1].id;
    golLanjutan = golDibuat[2].id;

    const periode = await prisma.periodeKenaikanPangkat.createManyAndReturn({
      data: [
        {
          tahun: 2190,
          nama: `Periode Aktif ${runId}`,
          tanggalEfektif: new Date(Date.UTC(2190, 3, 1)),
          aktif: true,
        },
        {
          tahun: 2191,
          nama: `Periode Mati ${runId}`,
          tanggalEfektif: new Date(Date.UTC(2191, 3, 1)),
          aktif: false,
        },
      ],
    });
    periodeAktifId = periode[0].id;
    periodeMatiId = periode[1].id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityId: { in: usulanIds } } });
    await prisma.usulanKenaikanPangkat.deleteMany({
      where: { pegawaiId: { in: pegawaiIds } },
    });
    await prisma.penetapanPak.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.akBulanan.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.periodeKenaikanPangkat.deleteMany({
      where: { nama: { contains: runId } },
    });
    await prisma.golongan.deleteMany({ where: { kode: { contains: runId } } });
    await prisma.unitKerja.deleteMany({ where: { code: { contains: runId } } });
    await prisma.$disconnect();
  });

  describe("create & findById — mapping entity dan fallback snapshot", () => {
    it("menyimpan lalu memetakan baris lengkap ke entity", async () => {
      const dto = dtoUsulan({
        pegawaiId: pegawaiA,
        golonganAwalId: golAwal,
        golonganTujuanId: golTujuan,
        periodeId: periodeAktifId,
        golonganAwalKodeSnapshot: `III/a`,
        periodeNamaSnapshot: `Snapshot Periode ${runId}`,
      });
      const dibuat = await repo.create(dto);
      expect(dibuat.id).toBe(dto.id);
      expect(dibuat.statusUsulan).toBe("DIUSULKAN");
      expect(dibuat.akSaatUsul).toBe(12.5);
      expect(dibuat.pegawaiNipSnapshot).toBe(dto.pegawaiNipSnapshot);

      const dicari = await repo.findById(dto.id);
      expect(dicari?.statusDokumen).toBe("BELUM_LENGKAP");
      // Snapshot menang atas relasi.
      expect(dicari?.toJSON().golonganAwalKode).toBe("III/a");
      expect(dicari?.toJSON().periodeNama).toBe(`Snapshot Periode ${runId}`);
    });

    it("mengisi field tampilan dari relasi saat snapshot kosong", async () => {
      const dto = dtoUsulan({
        statusUsulan: "DITOLAK",
        golonganAwalId: golAwal,
        golonganTujuanId: golTujuan,
        periodeId: periodeAktifId,
      });
      await repo.create(dto);
      const e = await repo.findById(dto.id);
      expect(e?.toJSON().golonganAwalKode).toBe(`t3-g1-${runId}`);
      expect(e?.toJSON().golonganTujuanKode).toBe(`t3-g2-${runId}`);
      expect(e?.toJSON().periodeNama).toBe(`Periode Aktif ${runId}`);
      expect(e?.toJSON().pegawaiNama).toBe(`Pegawai A ${runId}`);
      // pegawaiNipSnapshot NOT NULL selalu menang; relasi hanya fallback.
      expect(e?.toJSON().pegawaiNip).toBe(`t3-nip-${runId}`);
    });

    it("mengembalikan null untuk id yang tidak ada", async () => {
      expect(await repo.findById(randomUUID())).toBeNull();
    });

    it("memetakan id duplikat (P2002) menjadi ConflictError", async () => {
      const dto = dtoUsulan();
      await repo.create(dto);
      let tertangkap: unknown;
      try {
        await repo.create(dto);
      } catch (e) {
        tertangkap = e;
      }
      expect(tertangkap).toBeInstanceOf(ConflictError);
    });

    it("menolak usulan aktif kedua untuk pegawai yang sama (constraint domain)", async () => {
      const pegawaiBaru = await buatPegawai(`t3-akt-${runId}`, `Pegawai Aktif ${runId}`, unitA);
      await repo.create(dtoUsulan({ pegawaiId: pegawaiBaru, statusUsulan: "DRAFT" }));
      let tertangkap: unknown;
      try {
        await repo.create(
          dtoUsulan({ pegawaiId: pegawaiBaru, statusUsulan: "SIAP_VERIFIKASI" })
        );
      } catch (e) {
        tertangkap = e;
      }
      // Dipetakan P2002 → ConflictError oleh boundary repo.
      expect(tertangkap).toBeInstanceOf(ConflictError);
    });
  });

  describe("findAll — filter, scope, urutan, dan halaman", () => {
    // Pegawai khusus daftar: lima usulan terminal dengan createdAt naik; plus
    // satu DRAFT milik pegawai segar di unit A dan satu usulan terminal unit B.
    let idsA: string[];
    let pegawaiList: string;

    beforeAll(async () => {
      pegawaiList = await buatPegawai(
        `t3-pl-${runId}`,
        `Pegawai List ${runId}`,
        unitA
      );
      idsA = [];
      const statusBerurut = ["DITOLAK", "DIUSULKAN", "DITOLAK", "DITOLAK", "DITOLAK"] as const;
      for (let i = 0; i < 5; i++) {
        const id = randomUUID();
        usulanIds.push(id);
        idsA.push(id);
        await prisma.usulanKenaikanPangkat.create({
          data: {
            id,
            pegawaiId: pegawaiList,
            akSaatUsul: i,
            statusAk: false,
            pegawaiNipSnapshot: `t3-pl-${runId}`,
            pegawaiNamaSnapshot: `Pegawai List ${runId}`,
            akFormulaVersion: "AK_USULAN_V1",
            computedAt: jauh(0),
            createdAt: jauh(i),
            statusUsulan: statusBerurut[i],
          },
        });
      }
      // Satu-satunya usulan aktif di unit A, milik pegawai segar.
      const pegawaiDraft = await buatPegawai(
        `t3-pd-${runId}`,
        `Pegawai Draft ${runId}`,
        unitA
      );
      const idDraft = randomUUID();
      usulanIds.push(idDraft);
      await prisma.usulanKenaikanPangkat.create({
        data: {
          id: idDraft,
          pegawaiId: pegawaiDraft,
          akSaatUsul: 7,
          statusAk: false,
          pegawaiNipSnapshot: `t3-pd-${runId}`,
          pegawaiNamaSnapshot: `Pegawai Draft ${runId}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: jauh(0),
          createdAt: jauh(10),
          statusUsulan: "DRAFT",
        },
      });
      const idB = randomUUID();
      usulanIds.push(idB);
      await prisma.usulanKenaikanPangkat.create({
        data: {
          id: idB,
          pegawaiId: pegawaiB,
          akSaatUsul: 99,
          statusAk: false,
          pegawaiNipSnapshot: `t3-pb-${runId}`,
          pegawaiNamaSnapshot: `Pegawai B ${runId}`,
          akFormulaVersion: "AK_USULAN_V1",
          computedAt: jauh(0),
          createdAt: jauh(50),
          statusUsulan: "DITOLAK",
        },
      });
    });

    it("terurut createdAt desc dan terpaginasi dengan total penuh", async () => {
      const hal1 = await repo.findAll({ pegawaiId: pegawaiList, page: 1, limit: 2 });
      expect(hal1.total).toBe(5);
      expect(hal1.data.map((u) => u.id)).toEqual([idsA[4], idsA[3]]);
      const hal3 = await repo.findAll({ pegawaiId: pegawaiList, page: 3, limit: 2 });
      expect(hal3.data.map((u) => u.id)).toEqual([idsA[0]]);
    });

    it("memfilter statusUsulan", async () => {
      const hasil = await repo.findAll({ pegawaiId: pegawaiList, statusUsulan: "DITOLAK" });
      expect(hasil.total).toBe(4);
      expect(hasil.data.every((u) => u.statusUsulan === "DITOLAK")).toBe(true);
    });

    it("memfilter lewat scope unitKerjaIds (join pegawai.unitKerjaId)", async () => {
      const hanyaA = await repo.findAll({ unitKerjaIds: [unitA] });
      const idA = new Set(idsA);
      expect(hanyaA.data.filter((u) => idA.has(u.id))).toHaveLength(5);
      // Usulan unit B tidak ikut.
      expect(hanyaA.data.every((u) => u.pegawaiId !== pegawaiB)).toBe(true);
      // Usulan DRAFT pegawai segar di unit A ikut karena scoping via unit.
      expect(hanyaA.data.some((u) => u.statusUsulan === "DRAFT")).toBe(true);
    });

    it("scope unitKerjaIds kosong [] menghasilkan himpunan kosong, bukan tanpa batas", async () => {
      const hasil = await repo.findAll({ unitKerjaIds: [] });
      expect(hasil.data).toEqual([]);
      expect(hasil.total).toBe(0);
    });

    it("countActive hanya menghitung status non-terminal", async () => {
      // Pegawai khusus: satu DRAFT (aktif) + satu DITOLAK (terminal).
      const pegawaiKhusus = await buatPegawai(
        `t3-ck-${runId}`,
        `Pegawai Count ${runId}`,
        unitA
      );
      for (const statusUsulan of ["DRAFT", "DITOLAK"] as const) {
        await prisma.usulanKenaikanPangkat.create({
          data: {
            id: randomUUID(),
            pegawaiId: pegawaiKhusus,
            akSaatUsul: 0,
            statusAk: false,
            pegawaiNipSnapshot: `t3-ck-${runId}`,
            pegawaiNamaSnapshot: `Pegawai Count ${runId}`,
            akFormulaVersion: "AK_USULAN_V1",
            computedAt: jauh(0),
            statusUsulan,
          },
        });
      }
      expect(await repo.countActive(pegawaiKhusus)).toBe(1);
      expect(await repo.countActive(randomUUID())).toBe(0);
    });
  });

  describe("delete", () => {
    it("menghapus baris secara permanen", async () => {
      const dto = dtoUsulan({ statusUsulan: "DITOLAK" });
      await repo.create(dto);
      await repo.delete(dto.id);
      expect(await repo.findById(dto.id)).toBeNull();
    });
  });

  describe("updateDenganAudit", () => {
    it("menambal field, menulis audit log, dan mengembalikan entity baru", async () => {
      const dto = dtoUsulan({ statusDokumen: "BELUM_LENGKAP", statusUsulan: "DITOLAK" });
      await repo.create(dto);
      const hasil = await repo.updateDenganAudit(
        dto.id,
        { statusDokumen: "LENGKAP", catatanVerifikator: "lengkap", updatedBy: "verifikator-1" },
        { action: "UPDATE", actorId: "verifikator-1", before: { a: 1 }, after: { a: 2 } }
      );
      expect(hasil.statusDokumen).toBe("LENGKAP");
      expect(hasil.catatanVerifikator).toBe("lengkap");
      expect(hasil.updatedBy).toBe("verifikator-1");

      const audit = await prisma.auditLog.findFirst({
        where: { entity: "usulan_kp", entityId: dto.id },
      });
      expect(audit?.action).toBe("UPDATE");
      expect(audit?.actorId).toBe("verifikator-1");
      // before/after tersimpan sebagai Json.
      expect(audit?.before).toEqual({ a: 1 });
      expect(audit?.after).toEqual({ a: 2 });
    });

    it("memetakan id tak dikenal (P2025) menjadi NotFoundError", async () => {
      let tertangkap: unknown;
      try {
        await repo.updateDenganAudit(
          randomUUID(),
          { statusDokumen: "LENGKAP" },
          { action: "UPDATE", actorId: null }
        );
      } catch (e) {
        tertangkap = e;
      }
      expect(tertangkap).toBeInstanceOf(NotFoundError);
    });
  });

  describe("ubahStatusDenganRiwayatAudit", () => {
    it("mengubah status secara kondisional + riwayat + audit dalam satu transaksi", async () => {
      const pegawaiBaru = await buatPegawai(
        `t3-u1-${runId}`,
        `Pegawai Ubah1 ${runId}`,
        unitA
      );
      const dto = dtoUsulan({ pegawaiId: pegawaiBaru, statusUsulan: "DRAFT", akSaatUsul: 10 });
      await repo.create(dto);
      const hasil = await repo.ubahStatusDenganRiwayatAudit(
        dto.id,
        "DRAFT",
        { statusUsulan: "SIAP_VERIFIKASI", akSaatUsul: 15.5, statusAk: true, updatedBy: "admin-1" },
        { fromStatus: "DRAFT", toStatus: "SIAP_VERIFIKASI", actorId: "admin-1", catatan: "siap" },
        { action: "STATUS", actorId: "admin-1", before: null, after: { status: "SIAP_VERIFIKASI" } }
      );
      expect(hasil?.statusUsulan).toBe("SIAP_VERIFIKASI");
      expect(hasil?.akSaatUsul).toBe(15.5);
      expect(hasil?.statusAk).toBe(true);

      const baris = await prisma.usulanKenaikanPangkat.findUnique({ where: { id: dto.id } });
      expect(baris?.statusUsulan).toBe("SIAP_VERIFIKASI");

      const riwayat = await prisma.usulanStatusHistory.findMany({ where: { usulanId: dto.id } });
      expect(riwayat).toHaveLength(1);
      expect(riwayat[0].fromStatus).toBe("DRAFT");
      expect(riwayat[0].toStatus).toBe("SIAP_VERIFIKASI");
      expect(riwayat[0].catatan).toBe("siap");

      const audit = await prisma.auditLog.findMany({
        where: { entity: "usulan_kp", entityId: dto.id },
      });
      expect(audit).toHaveLength(1);
      expect(audit[0].action).toBe("STATUS");
    });

    it("mengembalikan null dan tidak menulis apa pun bila status sumber bergeser", async () => {
      const pegawaiBaru = await buatPegawai(
        `t3-u2-${runId}`,
        `Pegawai Ubah2 ${runId}`,
        unitA
      );
      const dto = dtoUsulan({ pegawaiId: pegawaiBaru, statusUsulan: "DRAFT" });
      await repo.create(dto);
      const hasil = await repo.ubahStatusDenganRiwayatAudit(
        dto.id,
        "SIAP_VERIFIKASI", // status sumber tidak cocok
        { statusUsulan: "DIUSULKAN", akSaatUsul: 1, statusAk: false, updatedBy: null },
        { fromStatus: "SIAP_VERIFIKASI", toStatus: "DIUSULKAN", actorId: null, catatan: null },
        { action: "STATUS", actorId: null }
      );
      expect(hasil).toBeNull();
      expect(
        await prisma.usulanKenaikanPangkat.findUnique({ where: { id: dto.id } })
      ).toMatchObject({ statusUsulan: "DRAFT" });
      expect(
        await prisma.usulanStatusHistory.count({ where: { usulanId: dto.id } })
      ).toBe(0);
      expect(
        await prisma.auditLog.count({ where: { entity: "usulan_kp", entityId: dto.id } })
      ).toBe(0);
    });

    it("riwayat null berarti tanpa baris status history namun audit tetap tertulis", async () => {
      const pegawaiBaru = await buatPegawai(
        `t3-u3-${runId}`,
        `Pegawai Ubah3 ${runId}`,
        unitA
      );
      const dto = dtoUsulan({ pegawaiId: pegawaiBaru, statusUsulan: "DRAFT" });
      await repo.create(dto);
      const hasil = await repo.ubahStatusDenganRiwayatAudit(
        dto.id,
        "DRAFT",
        {
          statusUsulan: "DITOLAK",
          akSaatUsul: 3,
          statusAk: false,
          catatanVerifikator: "kurang",
          updatedBy: "v",
        },
        null,
        { action: "STATUS", actorId: "v" }
      );
      expect(hasil?.statusUsulan).toBe("DITOLAK");
      expect(hasil?.catatanVerifikator).toBe("kurang");
      expect(
        await prisma.usulanStatusHistory.count({ where: { usulanId: dto.id } })
      ).toBe(0);
      expect(
        await prisma.auditLog.count({ where: { entity: "usulan_kp", entityId: dto.id } })
      ).toBe(1);
    });
  });

  describe("query bantu kelayakan usulan", () => {
    it("findPegawaiUntukUsulan membedakan pegawai aktif, soft-delete, dan tak ada", async () => {
      const aktif = await repo.findPegawaiUntukUsulan(pegawaiA);
      expect(aktif).toMatchObject({
        nip: `t3-pa-${runId}`,
        namaLengkap: `Pegawai A ${runId}`,
      });
      expect(await repo.findPegawaiUntukUsulan(pegawaiHapus)).toBeNull();
      expect(await repo.findPegawaiUntukUsulan(randomUUID())).toBeNull();
    });

    it("findUnitKerjaPegawai mengembalikan unit pegawai atau null", async () => {
      expect(await repo.findUnitKerjaPegawai(pegawaiA)).toBe(unitA);
      expect(await repo.findUnitKerjaPegawai(randomUUID())).toBeNull();
    });

    it("findGolongan dan findNextGolongan mengurutkan batasBawah PNS", async () => {
      expect(await repo.findGolongan(golAwal)).toMatchObject({
        id: golAwal,
        kode: `t3-g1-${runId}`,
        batasAtas: 9025,
      });
      // Golongan lanjutan pertama setelah batasAtas golAwal, diri sendiri dikecualikan.
      expect(await repo.findNextGolongan(9025, golAwal)).toMatchObject({
        id: golTujuan,
        kode: `t3-g2-${runId}`,
      });
      // notId menggeser pilihan ke golongan setelahnya.
      expect(await repo.findNextGolongan(9026, golTujuan)).toMatchObject({
        id: golLanjutan,
      });
      // Batas yang tak dijangkau baris mana pun → null.
      expect(await repo.findNextGolongan(99999, golAwal)).toBeNull();
    });

    it("findJenjangAkFungsional membaca jenjang per kode golongan", async () => {
      const kode = `t3-ak-${runId}`;
      await prisma.akFungsional.create({
        data: {
          kategori: "Keahlian",
          jenjang: "Ahli Pertama",
          golongan: kode,
          gabungan: `Ahli Pertama ${kode}`,
          batasBawah: 100,
          batasAtas: 200,
          nilaiDasar: 0,
          nilaiBatasBaru: 0,
        },
      });
      expect(await repo.findJenjangAkFungsional(kode)).toBe("Ahli Pertama");
      expect(await repo.findJenjangAkFungsional(`t3-tidak-ada-${runId}`)).toBeNull();
    });

    it("findPeriodeAktif hanya mengembalikan periode aktif; findPeriode membaca nama", async () => {
      const aktif = await repo.findPeriodeAktif();
      const milikFile = aktif.filter((p) => p.nama.endsWith(runId));
      expect(milikFile.map((p) => p.id)).toEqual([periodeAktifId]);
      expect(milikFile[0].tahun).toBe(2190);

      const detail = await repo.findPeriode(periodeMatiId);
      expect(detail?.nama).toBe(`Periode Mati ${runId}`);
      expect(await repo.findPeriode(randomUUID())).toBeNull();
    });
  });

  describe("query PAK & AK bulanan", () => {
    let pegawaiPak: string;

    beforeAll(async () => {
      pegawaiPak = await buatPegawai(`t3-pp-${runId}`, `Pegawai PAK ${runId}`, unitA);
      const pak = await prisma.penetapanPak.createManyAndReturn({
        data: [
          {
            pegawaiId: pegawaiPak,
            tanggalPak: new Date(Date.UTC(2080, 0, 1)),
            periodeAkhir: new Date(Date.UTC(2080, 11, 31)),
            nilaiAkKumulatif: 100,
            targetAkSnapshot: 100,
            nilaiPakLama: 40,
            nilaiAkIntegrasi: 10,
            pegawaiNipSnapshot: `t3-pp-${runId}`,
            pegawaiNamaSnapshot: `Pegawai PAK ${runId}`,
            golonganKodeSnapshot: "III/a",
          },
          {
            pegawaiId: pegawaiPak,
            tanggalPak: new Date(Date.UTC(2082, 0, 1)),
            periodeAkhir: new Date(Date.UTC(2082, 11, 31)),
            nilaiAkKumulatif: 200,
            targetAkSnapshot: 200,
            nilaiPakLama: 50,
            nilaiAkIntegrasi: 20,
            pegawaiNipSnapshot: `t3-pp-${runId}`,
            pegawaiNamaSnapshot: `Pegawai PAK ${runId}`,
            golonganKodeSnapshot: "III/b",
          },
          {
            pegawaiId: pegawaiPak,
            tanggalPak: new Date(Date.UTC(2084, 0, 1)),
            periodeAkhir: new Date(Date.UTC(2084, 11, 31)),
            nilaiAkKumulatif: 300,
            targetAkSnapshot: 300,
            nilaiPakLama: 60,
            nilaiAkIntegrasi: 30,
            pegawaiNipSnapshot: `t3-pp-${runId}`,
            pegawaiNamaSnapshot: `Pegawai PAK ${runId}`,
            golonganKodeSnapshot: "III/c",
          },
        ],
      });
      expect(pak).toHaveLength(3);
      // Tahun dibatasi check constraint 2000–2100.
      await prisma.akBulanan.createMany({
        data: [
          { pegawaiId: pegawaiPak, tahun: 2098, bulan: 3, akFinal: 1.5, sumberAk: "MANUAL" },
          { pegawaiId: pegawaiPak, tahun: 2098, bulan: 7, akFinal: 2.5, sumberAk: "MANUAL" },
          { pegawaiId: pegawaiPak, tahun: 2098, bulan: 9, akFinal: 3.5, sumberAk: "SKP" },
          { pegawaiId: pegawaiPak, tahun: 2097, bulan: 9, akFinal: 9.9, sumberAk: "SKP" },
        ],
      });
    });

    it("findLatestTargetAkSnapshot mengambil PAK dengan periodeAkhir terbaru", async () => {
      expect(await repo.findLatestTargetAkSnapshot(pegawaiPak)).toBe(300);
      expect(await repo.findLatestTargetAkSnapshot(randomUUID())).toBeNull();
    });

    it("findLatestPakSampai membatasi periodeAkhir <= batas waktu", async () => {
      const batas = new Date(Date.UTC(2083, 5, 30));
      const pak = await repo.findLatestPakSampai(pegawaiPak, batas);
      expect(pak?.periodeAkhir).toEqual(new Date(Date.UTC(2082, 11, 31)));
      expect(pak?.targetAkSnapshot).toBe(200);
      expect(pak?.golonganKodeSnapshot).toBe("III/b");
      expect(await repo.findLatestPakSampai(randomUUID(), batas)).toBeNull();
    });

    it("findAkBulananSetelah memfilter tahun dan bulan >= mulai", async () => {
      const rows = await repo.findAkBulananSetelah(pegawaiPak, 2098, 7);
      expect(rows.map((r) => r.akFinal).sort((a, b) => a - b)).toEqual([2.5, 3.5]);
    });

    it("countPenetapanPak menghitung semua PAK pegawai", async () => {
      expect(await repo.countPenetapanPak(pegawaiPak)).toBe(3);
      expect(await repo.countPenetapanPak(randomUUID())).toBe(0);
    });
  });
});
