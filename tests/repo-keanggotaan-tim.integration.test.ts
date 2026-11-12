/**
 * Integration test PrismaKeanggotaanTimStore terhadap DB uji nyata:
 * validasi ketua tim organik (aktif, satker sama, jabatan sama, tanpa ketua
 * aktif lain), atomicitas mutasi + audit log dalam satu transaksi (rollback
 * saat ConflictError), tutup keanggotaan, dan ganti jabatan.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { PrismaKeanggotaanTimStore } from "@/infrastructure/database/repositories/PrismaKeanggotaanTimStore";
import type { KeanggotaanAuditInput, KeanggotaanCreateData } from "@/core/repositories/IKeanggotaanTimStore";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const TGL = {
  jan: new Date(Date.UTC(2026, 0, 1)),
  jun30: new Date(Date.UTC(2026, 5, 30)),
  jul: new Date(Date.UTC(2026, 6, 1)),
};

describeRunIf(databaseUrlUji)("PrismaKeanggotaanTimStore (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaKeanggotaanTimStore;
  const marker = `UjiKT-${randomUUID().slice(0, 8)}`;
  const keanggotaanIds: string[] = [];
  const timIds: string[] = [];
  const pegawaiIds: string[] = [];
  const unitIds: string[] = [];
  let jpKetua = "";
  let jpAnggota = "";
  let jpMarker = "";
  let jabatanKetuaId = "";
  let satkerId = "";
  let satkerLainId = "";
  let timOrganikId = "";
  let timTeknisId = "";
  let timTerhapusId = "";
  let pLayak = "";
  let pLayak2 = "";
  let pAnggota = "";
  let pNonAktif = "";
  let pBedaSatker = "";
  let pBedaJabatan = "";

  const audit: KeanggotaanAuditInput = {
    action: "CREATE",
    actorId: null,
    before: null,
    after: { uji: marker },
    catatan: `uji ${marker}`,
  };

  const dataKeanggotaan = (tambahan: Partial<KeanggotaanCreateData>): KeanggotaanCreateData => ({
    timKerjaId: timOrganikId,
    unitKerjaId: satkerId,
    pegawaiId: pAnggota,
    jabatanPenugasanId: jpAnggota,
    sumber: "MANUAL",
    tglMulai: TGL.jan,
    keterangan: null,
    ...tambahan,
  });

  const catat = <T extends { id: string }>(row: T): T => {
    keanggotaanIds.push(row.id);
    return row;
  };

  const hitungAudit = (entityId: string) =>
    prisma.auditLog.count({ where: { entity: "keanggotaan_tim", entityId } });

  const buatPegawai = (opts: { unitKerjaId: string; status?: string; jabatanId?: string | null }) => {
    const id = randomUUID();
    pegawaiIds.push(id);
    return prisma.pegawai
      .create({
        data: {
          id,
          unitKerjaId: opts.unitKerjaId,
          nip: `198001012026${randomUUID().replace(/[^0-9]/g, "").slice(0, 6)}`,
          namaLengkap: `Pegawai ${marker} ${id.slice(0, 4)}`,
          email: `pgw-${id}@${marker}.test`,
          jabatan: "Statistisi",
          jenisJabatan: "FUNGSIONAL",
          golongan: "III/a",
          status: (opts.status ?? "AKTIF") as "AKTIF",
          jabatanId: opts.jabatanId ?? null,
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
        select: { id: true },
      })
      .then((r) => r.id);
  };

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaKeanggotaanTimStore(prisma);
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({
      where: { entity: "keanggotaan_tim", entityId: { in: keanggotaanIds } },
    });
    await prisma.keanggotaanTim.deleteMany({ where: { id: { in: keanggotaanIds } } });
    await prisma.timJabatanPenugasan.deleteMany({ where: { timKerjaId: { in: timIds } } });
    await prisma.timKerja.deleteMany({ where: { id: { in: timIds } } });
    await prisma.jabatanPenugasan.deleteMany({ where: { id: jpMarker } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.jabatan.deleteMany({ where: { nama: { startsWith: marker } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    await prisma.$disconnect();
  });

  it("menyiapkan fixture: tim organik/teknis, satker, dan pegawai uji", async () => {
    const slotKanonis = await prisma.jabatanPenugasan.findMany({
      where: { kode: { in: ["KETUA", "ANGGOTA"] }, deletedAt: null },
      select: { id: true, kode: true },
    });
    const ketuaRow = slotKanonis.find((s) => s.kode === "KETUA");
    const anggotaRow = slotKanonis.find((s) => s.kode === "ANGGOTA");
    if (!ketuaRow || !anggotaRow) throw new Error("DB uji tidak punya slot KETUA/ANGGOTA kanonis");
    jpKetua = ketuaRow.id;
    jpAnggota = anggotaRow.id;
    const jpBaru = await prisma.jabatanPenugasan.create({
      data: { kode: `SLOT-${marker}`, nama: `Slot ${marker}` },
      select: { id: true },
    });
    jpMarker = jpBaru.id;

    const jabatanKetua = await prisma.jabatan.create({
      data: {
        nama: `${marker} Koordinator Statistik Uji`,
        rumpun: `${marker} Koordinator`,
        jenisJabatan: "ADMINISTRATOR",
        pimpinanUnit: true,
      },
      select: { id: true },
    });
    jabatanKetuaId = jabatanKetua.id;

    const satker = await prisma.unitKerja.create({
      data: { code: `${marker}-A`, name: `Satker A ${marker}`, level: 1, jenisSatker: "KABUPATEN" },
      select: { id: true },
    });
    const satkerLain = await prisma.unitKerja.create({
      data: { code: `${marker}-B`, name: `Satker B ${marker}`, level: 1, jenisSatker: "KABUPATEN" },
      select: { id: true },
    });
    unitIds.push(satker.id, satkerLain.id);
    satkerId = satker.id;
    satkerLainId = satkerLain.id;

    const timOrganik = await prisma.timKerja.create({
      data: {
        nama: `Tim Organik ${marker}`,
        jabatanKetuaId,
        berlakuPadaJenisSatker: ["KABUPATEN"],
        slot: {
          create: [
            { jabatanPenugasanId: jpKetua },
            { jabatanPenugasanId: jpAnggota },
            { jabatanPenugasanId: jpMarker },
          ],
        },
      },
      select: { id: true },
    });
    const timTeknis = await prisma.timKerja.create({
      data: {
        nama: `Tim Teknis ${marker}`,
        berlakuPadaJenisSatker: ["KABUPATEN"],
        slot: { create: [{ jabatanPenugasanId: jpKetua }, { jabatanPenugasanId: jpAnggota }] },
      },
      select: { id: true },
    });
    const timTerhapus = await prisma.timKerja.create({
      data: { nama: `Tim Hapus ${marker}`, berlakuPadaJenisSatker: [], deletedAt: new Date() },
      select: { id: true },
    });
    timIds.push(timOrganik.id, timTeknis.id, timTerhapus.id);
    timOrganikId = timOrganik.id;
    timTeknisId = timTeknis.id;
    timTerhapusId = timTerhapus.id;

    pLayak = await buatPegawai({ unitKerjaId: satkerId, jabatanId: jabatanKetuaId });
    pLayak2 = await buatPegawai({ unitKerjaId: satkerId, jabatanId: jabatanKetuaId });
    pAnggota = await buatPegawai({ unitKerjaId: satkerId });
    pNonAktif = await buatPegawai({ unitKerjaId: satkerId, status: "NON_AKTIF", jabatanId: jabatanKetuaId });
    pBedaSatker = await buatPegawai({ unitKerjaId: satkerLainId, jabatanId: jabatanKetuaId });
    pBedaJabatan = await buatPegawai({ unitKerjaId: satkerId, jabatanId: null });
    expect(pLayak).toBeTruthy();
  });

  it("findTimUntukKeanggotaan memuat jabatan ketua dan slot berkode; tim terhapus tidak tampil", async () => {
    const tim = await store.findTimUntukKeanggotaan(timOrganikId);
    expect(tim?.jabatanKetuaId).toBe(jabatanKetuaId);
    expect(tim?.jabatanKetuaNama).toBe(`${marker} Koordinator Statistik Uji`);
    expect(tim?.berlakuPadaJenisSatker).toEqual(["KABUPATEN"]);
    const kodeSlot = tim?.slot.map((s) => s.kode).sort();
    expect(kodeSlot).toEqual(["ANGGOTA", "KETUA", `SLOT-${marker}`].sort());

    const teknis = await store.findTimUntukKeanggotaan(timTeknisId);
    expect(teknis?.jabatanKetuaId).toBeNull();

    expect(await store.findTimUntukKeanggotaan(timTerhapusId)).toBeNull();
    expect(await store.findTimUntukKeanggotaan(randomUUID())).toBeNull();
  });

  it("findPegawaiRingkas mengembalikan atribut kelayakan; pegawai terhapus tidak tampil", async () => {
    const ringkas = await store.findPegawaiRingkas(pLayak);
    expect(ringkas).toEqual({ id: pLayak, unitKerjaId: satkerId, status: "AKTIF", jabatanId: jabatanKetuaId });

    const terhapus = await buatPegawai({ unitKerjaId: satkerId });
    await prisma.pegawai.update({ where: { id: terhapus }, data: { deletedAt: new Date() } });
    expect(await store.findPegawaiRingkas(terhapus)).toBeNull();
    expect(await store.findPegawaiRingkas(randomUUID())).toBeNull();
  });

  it("findUnitSatker mengembalikan jenis satker unit aktif saja", async () => {
    expect(await store.findUnitSatker(satkerId)).toEqual({ id: satkerId, jenisSatker: "KABUPATEN" });
    expect(await store.findUnitSatker(randomUUID())).toBeNull();

    const unitTerhapus = await prisma.unitKerja.create({
      data: { code: `${marker}-DEL`, name: `Unit Del ${marker}`, level: 2, deletedAt: new Date() },
      select: { id: true },
    });
    unitIds.push(unitTerhapus.id);
    expect(await store.findUnitSatker(unitTerhapus.id)).toBeNull();
  });

  it("createDenganAudit menulis baris anggota biasa + audit dalam satu transaksi", async () => {
    const row = catat(
      await store.createDenganAudit(dataKeanggotaan({ pegawaiId: pAnggota }), audit),
    );
    expect(row.timKerjaId).toBe(timOrganikId);
    expect(row.jabatanPenugasanId).toBe(jpAnggota);
    expect(row.tglSelesai).toBeNull();

    const barisAudit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "keanggotaan_tim", entityId: row.id },
    });
    expect(barisAudit.action).toBe("CREATE");
    expect(barisAudit.actorId).toBeNull();
    expect(barisAudit.after).toEqual({ uji: marker });

    // Baris ini terbuka → terdeteksi sebagai keanggotaan aktif.
    expect(await store.findKeanggotaanAktif(timOrganikId, satkerId, pAnggota)).toEqual({ id: row.id });
  });

  it("findBaris dan findKeanggotaanAktif membedakan baris terbuka vs tertutup", async () => {
    const terbuka = await store.findKeanggotaanAktif(timOrganikId, satkerId, pAnggota);
    expect(terbuka?.id).toBeTruthy();

    const baris = await store.findBaris(terbuka!.id);
    expect(baris?.pegawaiId).toBe(pAnggota);
    expect(baris?.sumber).toBe("MANUAL");
    expect(baris?.tglMulai.toISOString()).toBe(TGL.jan.toISOString());
    expect(await store.findBaris(randomUUID())).toBeNull();

    const tertutup = catat(
      await prisma.keanggotaanTim.create({
        data: {
          timKerjaId: timOrganikId,
          unitKerjaId: satkerId,
          pegawaiId: pAnggota,
          jabatanPenugasanId: jpAnggota,
          tglMulai: new Date(Date.UTC(2025, 0, 1)),
          tglSelesai: new Date(Date.UTC(2025, 11, 31)),
        },
        select: { id: true },
      }),
    );
    expect(tertutup.id).toBeTruthy();
    // Pasangan (tim, unit, pegawai) sama namun baris lama sudah tertutup.
    expect(await store.findKeanggotaanAktif(timOrganikId, satkerId, pAnggota)).toEqual({ id: terbuka!.id });
  });

  it("createDenganAudit menerima ketua organik yang memenuhi semua syarat", async () => {
    const row = catat(
      await store.createDenganAudit(
        dataKeanggotaan({ pegawaiId: pLayak, jabatanPenugasanId: jpKetua }),
        audit,
      ),
    );
    expect(row.jabatanPenugasanId).toBe(jpKetua);
    expect(await hitungAudit(row.id)).toBe(1);
  });

  it("menolak ketua kedua saat masih ada ketua aktif lain, dan transaksi digulung balik", async () => {
    const sebelumBaris = await prisma.keanggotaanTim.count({ where: { timKerjaId: timOrganikId } });
    const sebelumAudit = await prisma.auditLog.count({
      where: { entity: "keanggotaan_tim", entityId: { in: keanggotaanIds } },
    });

    const err = await store
      .createDenganAudit(
        dataKeanggotaan({ pegawaiId: pLayak2, jabatanPenugasanId: jpKetua }),
        audit,
      )
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictError);
    expect((err as Error).message).toContain("ketua");

    // Rollback: tidak ada baris maupun audit baru.
    expect(await prisma.keanggotaanTim.count({ where: { timKerjaId: timOrganikId } })).toBe(sebelumBaris);
    expect(
      await prisma.auditLog.count({ where: { entity: "keanggotaan_tim", entityId: { in: keanggotaanIds } } }),
    ).toBe(sebelumAudit);
  });

  it("menolak ketua non-aktif, beda satker, beda jabatan, dan pegawai tak dikenal", async () => {
    for (const pegawaiId of [pNonAktif, pBedaSatker, pBedaJabatan, randomUUID()]) {
      const err = await store
        .createDenganAudit(
          dataKeanggotaan({ pegawaiId, jabatanPenugasanId: jpKetua }),
          audit,
        )
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ConflictError);
    }
    // Tidak ada baris KETUA baru untuk pegawai-pegawai itu.
    const barisKetua = await prisma.keanggotaanTim.findMany({
      where: { timKerjaId: timOrganikId, jabatanPenugasanId: jpKetua },
      select: { pegawaiId: true },
    });
    expect(barisKetua.map((b) => b.pegawaiId)).toEqual([pLayak]);
  });

  it("slot KETUA di tim tanpa jabatan ketua resmi (teknis) tidak diperiksa kelayakannya", async () => {
    const row = catat(
      await store.createDenganAudit(
        dataKeanggotaan({ timKerjaId: timTeknisId, pegawaiId: pBedaJabatan, jabatanPenugasanId: jpKetua }),
        audit,
      ),
    );
    expect(row.timKerjaId).toBe(timTeknisId);
    expect(await hitungAudit(row.id)).toBe(1);
  });

  it("tutupDenganAudit menutup baris dan mencatat audit UPDATE", async () => {
    const terbuka = await store.findKeanggotaanAktif(timOrganikId, satkerId, pAnggota);
    expect(terbuka).not.toBeNull();

    await store.tutupDenganAudit(
      terbuka!.id,
      { tglSelesai: TGL.jun30, keterangan: "rotasi" },
      { ...audit, action: "UPDATE", before: { status: "terbuka" }, after: { status: "tertutup" } },
    );
    const baris = await store.findBaris(terbuka!.id);
    expect(baris?.tglSelesai?.toISOString()).toBe(TGL.jun30.toISOString());
    expect(baris?.keterangan).toBe("rotasi");
    expect(await store.findKeanggotaanAktif(timOrganikId, satkerId, pAnggota)).toBeNull();

    const barisAudit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "keanggotaan_tim", entityId: terbuka!.id, action: "UPDATE" },
    });
    expect(barisAudit.after).toEqual({ status: "tertutup" });
  });

  it("setelah ketua lama ditutup, ketua baru boleh mulai setelah tanggal tutup", async () => {
    // pLayak masih tercatat ketua aktif sejak Jan; tutup dulu di 30 Jun.
    const ketuaLama = await prisma.keanggotaanTim.findFirstOrThrow({
      where: { timKerjaId: timOrganikId, jabatanPenugasanId: jpKetua, pegawaiId: pLayak },
    });
    await store.tutupDenganAudit(ketuaLama.id, { tglSelesai: TGL.jun30 }, { ...audit, action: "UPDATE" });

    const row = catat(
      await store.createDenganAudit(
        dataKeanggotaan({ pegawaiId: pLayak2, jabatanPenugasanId: jpKetua, tglMulai: TGL.jul }),
        audit,
      ),
    );
    expect(row.tglMulai.toISOString()).toBe(TGL.jul.toISOString());
  });

  it("gantiJabatanDenganAudit menutup baris lama, membuka baris baru, dua audit", async () => {
    const barisLama = catat(
      await store.createDenganAudit(
        dataKeanggotaan({ pegawaiId: pLayak, jabatanPenugasanId: jpAnggota }),
        audit,
      ),
    );
    const barisBaru = catat(
      await store.gantiJabatanDenganAudit(
        barisLama.id,
        {
          tglTutup: TGL.jun30,
          barisBaru: {
            timKerjaId: timOrganikId,
            unitKerjaId: satkerId,
            pegawaiId: pLayak,
            jabatanPenugasanId: jpMarker,
            sumber: "MANUAL",
            tglMulai: TGL.jul,
          },
        },
        {
          actorId: null,
          tutup: { before: { slot: "ANGGOTA" }, after: { slot: "SLOT" }, catatan: `ganti ${marker}` },
          buka: { after: { slot: `SLOT-${marker}` }, catatan: `ganti ${marker}` },
        },
      ),
    );
    expect(barisBaru.jabatanPenugasanId).toBe(jpMarker);
    expect(barisBaru.tglMulai.toISOString()).toBe(TGL.jul.toISOString());

    const lama = await store.findBaris(barisLama.id);
    expect(lama?.tglSelesai?.toISOString()).toBe(TGL.jun30.toISOString());
    expect(await store.findKeanggotaanAktif(timOrganikId, satkerId, pLayak)).toEqual({ id: barisBaru.id });

    expect(await hitungAudit(barisLama.id)).toBe(2); // CREATE + UPDATE
    expect(await hitungAudit(barisBaru.id)).toBe(1); // CREATE
  });

  it("gantiJabatanDenganAudit yang melanggar aturan ketua menggulung balik penutupan baris lama", async () => {
    const barisLama = catat(
      await store.createDenganAudit(
        dataKeanggotaan({ pegawaiId: pBedaJabatan, jabatanPenugasanId: jpAnggota }),
        audit,
      ),
    );
    const err = await store
      .gantiJabatanDenganAudit(
        barisLama.id,
        {
          tglTutup: TGL.jun30,
          barisBaru: {
            timKerjaId: timOrganikId,
            unitKerjaId: satkerId,
            pegawaiId: pNonAktif,
            jabatanPenugasanId: jpKetua,
            sumber: "MANUAL",
            tglMulai: TGL.jul,
          },
        },
        {
          actorId: null,
          tutup: { before: null, after: null, catatan: null },
          buka: { after: null, catatan: null },
        },
      )
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictError);

    // Baris lama tetap terbuka; tidak ada baris baru untuk pNonAktif.
    const lama = await store.findBaris(barisLama.id);
    expect(lama?.tglSelesai).toBeNull();
    expect(
      await prisma.keanggotaanTim.findFirst({ where: { timKerjaId: timOrganikId, pegawaiId: pNonAktif } }),
    ).toBeNull();
    expect(await hitungAudit(barisLama.id)).toBe(1); // hanya CREATE awal
  });

  it("menolak dua keanggotaan aktif untuk pegawai yang sama di tim+satker yang sama (P2002 → ConflictError)", async () => {
    // pLayak2 masih punya baris KETUA aktif di timOrganik+satkerId.
    const err = await store
      .createDenganAudit(
        dataKeanggotaan({ pegawaiId: pLayak2, jabatanPenugasanId: jpAnggota }),
        audit,
      )
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictError);

    // Baris aktifnya tetap satu.
    const aktif = await prisma.keanggotaanTim.findMany({
      where: { timKerjaId: timOrganikId, unitKerjaId: satkerId, pegawaiId: pLayak2, tglSelesai: null },
    });
    expect(aktif).toHaveLength(1);
  });
});
