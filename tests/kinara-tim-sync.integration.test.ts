/**
 * Layanan sinkronisasi tim Kinara: klien tiruan + database uji asli (lease, urutan
 * commit, dan fencing tidak bisa dibuktikan dengan repository tiruan).
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaKinaraTimSyncStore } from "@/infrastructure/database/repositories/PrismaKinaraTimSyncStore";
import { SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { KinaraClientError, type IKinaraTimClient } from "@/core/repositories/IKinaraTimClient";
import { LeaseHilangError } from "@/core/repositories/IKinaraTimSyncStore";
import type { KinaraKeanggotaan, KinaraSnapshotPage } from "@/shared/validations/kinara-tim-sync.validation";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describeRunIf(databaseUrlUji)("Sinkronisasi tim Kinara (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaKinaraTimSyncStore;
  const marker = `uji-kts-${randomUUID()}`;
  const unit = randomUUID();
  /** ID unit di Kinara: sengaja beda dari ID Menara, seperti di produksi. */
  const unitKinara = randomUUID();
  const jabatan = randomUUID();
  const aktor = randomUUID();
  const pegawaiA = randomUUID();
  const pegawaiB = randomUUID();
  const nipB = `${marker}-nip-b`;
  const nipLambat = `${marker}-nip-lambat`;
  const pegawaiLambat = randomUUID();

  const baris = (n: number, over: Partial<KinaraKeanggotaan> = {}): KinaraKeanggotaan => ({
    id: `${marker}-m${n}`,
    timId: `${marker}-t1`,
    pegawaiId: randomUUID(),
    isKetua: n === 1,
    tanggalMulai: "2026-01-15T00:00:00.000Z",
    tanggalSelesai: null,
    sumber: "KIPAPP",
    status: "SESUAI",
    catatan: null,
    deletedAt: null,
    statusUpdatedAt: "2026-02-02T03:04:05.000Z",
    updatedAt: "2026-02-03T03:04:05.000Z",
    tim: {
      id: `${marker}-t1`,
      name: "Tim Sintetis",
      kipappTimId: "kipapp-t1",
      unitKerja: { id: unitKinara, name: "Satker sintetis", code: "0000", menaraUnitKerjaId: unit },
      periode: { id: randomUUID(), name: "Periode 2026", year: 2026, startDate: "2026-01-01", endDate: "2026-12-31" },
      deletedAt: null,
    },
    pegawai: { nip: `${marker}-nip-x${n}`, menaraPegawaiId: null },
    ...over,
  });

  /** Klien tiruan: halaman berurutan, `snapshotCursor` tetap dari halaman pertama. */
  function klien(halaman: KinaraKeanggotaan[][], opsi: { gagalDiHalaman?: number; tunggu?: number } = {}) {
    const panggilan: Array<{ after?: string | null; snapshotCursor?: string | null }> = [];
    const c: IKinaraTimClient = {
      async snapshot(q) {
        panggilan.push({ after: q.after, snapshotCursor: q.snapshotCursor });
        if (opsi.tunggu) await new Promise((r) => setTimeout(r, opsi.tunggu));
        const i = q.after ? Number(q.after) : 0;
        if (opsi.gagalDiHalaman === i) throw new KinaraClientError("TIDAK_TERJANGKAU", "Kinara tidak terjangkau.");
        const hasMore = i < halaman.length - 1;
        return {
          items: halaman[i] ?? [],
          snapshotCursor: i === 0 ? `cursor-${marker}` : q.snapshotCursor!,
          nextAfterId: hasMore ? String(i + 1) : null,
          hasMore,
        } satisfies KinaraSnapshotPage;
      },
      async changes() {
        throw new Error("tidak dipakai di tiket ini");
      },
    };
    return { c, panggilan };
  }
  const layanan = (c: IKinaraTimClient | null, ttlMs = 60_000) => new SinkronkanSnapshotTim(c, store, { ttlMs });
  const semua = () => prisma.kinaraTimKeanggotaan.findMany({ where: { id: { startsWith: marker } }, orderBy: { id: "asc" } });

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaKinaraTimSyncStore(prisma);
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA" } });
    await prisma.unitKerja.create({ data: { id: unit, code: marker, name: "Satker sintetis", jenisSatker: "KABUPATEN" } });
    await prisma.user.create({ data: { id: aktor, email: `${marker}@example.test`, password: "x", name: "Admin sintetis" } });
    for (const [id, nip, i] of [[pegawaiA, `${marker}-nip-a`, 0], [pegawaiB, nipB, 1]] as const) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unit, nip, email: `${marker}-${i}@example.test`, namaLengkap: `Pegawai sintetis ${i}`,
        jabatan: "Pelaksana", jabatanId: jabatan, jenisJabatan: "PELAKSANA", golongan: "III/a",
        tanggalMasuk: d("2020-01-01"), status: "AKTIF",
      } });
    }
  });
  beforeEach(async () => {
    await prisma.kinaraTimKeanggotaan.deleteMany({});
    await prisma.kinaraTimSyncState.deleteMany({});
  });
  afterAll(async () => {
    try {
      await prisma.kinaraTimKeanggotaan.deleteMany({});
      await prisma.kinaraTimSyncState.deleteMany({});
      await prisma.auditLog.deleteMany({ where: { entity: "kinara_tim_sync", actorId: aktor } });
      await prisma.pegawai.deleteMany({ where: { id: { in: [pegawaiA, pegawaiB, pegawaiLambat] } } });
      await prisma.user.deleteMany({ where: { id: aktor } });
      await prisma.unitKerja.deleteMany({ where: { id: unit } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });

  it("memuat snapshot berhalaman: satu baris per keanggotaan, pencocokan pegawai dan unit, baris belum cocok tetap", async () => {
    const { c, panggilan } = klien([
      [baris(1, { pegawai: { nip: "tidak-dikenal", menaraPegawaiId: pegawaiA } }), baris(2, { pegawai: { nip: nipB, menaraPegawaiId: null } })],
      [baris(3, { tim: { ...baris(3).tim, unitKerja: { id: randomUUID(), name: "Satker Kinara", code: "9", menaraUnitKerjaId: randomUUID() }, periode: null } })],
    ]);
    const r = await layanan(c).execute({ actorId: aktor });
    expect(r.ok && r.value.status).toBe("BERHASIL");

    const rows = await semua();
    expect(rows.map((x) => x.id)).toEqual([`${marker}-m1`, `${marker}-m2`, `${marker}-m3`]);
    expect(rows[0]).toMatchObject({ pegawaiId: pegawaiA, nip: "tidak-dikenal", isKetua: true, sumber: "KIPAPP", status: "SESUAI", unitKerjaId: unit, unitKerjaNama: "Satker sintetis", timNama: "Tim Sintetis", periodeTahun: 2026 });
    expect(rows[1]!.pegawaiId).toBe(pegawaiB); // cocok lewat NIP
    expect(rows[2]).toMatchObject({ pegawaiId: null, unitKerjaId: null, unitKerjaNama: "Satker Kinara", periodeNama: null });
    // snapshotCursor halaman pertama dipakai sampai selesai
    expect(panggilan[1]!.snapshotCursor).toBe(`cursor-${marker}`);

    const keadaan = await store.baca();
    expect(keadaan).toMatchObject({ status: "SUCCESS", cursor: `cursor-${marker}`, totalBaris: 3, belumCocok: 1 });
    expect(keadaan.lastSuccessAt).not.toBeNull();
    expect(keadaan.summary).toMatchObject({ halaman: 2, baris: 3, belumCocok: 1 });
    const audit = await prisma.auditLog.findMany({ where: { entity: "kinara_tim_sync", actorId: aktor } });
    expect(audit.length).toBe(1);
  });

  it("tautan unit hanya lewat menaraUnitKerjaId: ID Kinara yang kebetulan sama dengan ID Menara tidak ditautkan", async () => {
    const b = baris(1);
    const belumDipetakan = { ...b.tim, unitKerja: { id: unit, name: "Satker Kinara", code: "9", menaraUnitKerjaId: null } };
    await layanan(klien([[b, baris(2, { tim: belumDipetakan })]]).c).execute({ actorId: aktor });
    const rows = await semua();
    expect(rows[0]!.unitKerjaId).toBe(unit);
    expect(rows[1]).toMatchObject({ unitKerjaId: null, unitKerjaNama: "Satker Kinara" });
  });

  it("menyimpan field kontrak akhir; tim yang dihapus di sumber menandai barisnya", async () => {
    const b = baris(2);
    const tanpa = baris(3, { statusUpdatedAt: null, tim: { ...b.tim, kipappTimId: null, periode: null, deletedAt: "2026-03-01T00:00:00.000Z" } });
    await layanan(klien([[b, tanpa]]).c).execute({ actorId: aktor });
    const rows = await semua();
    expect(rows[0]).toMatchObject({
      kipappTimId: "kipapp-t1", statusDiubahPada: new Date("2026-02-02T03:04:05.000Z"), diperbaruiDiSumber: new Date("2026-02-03T03:04:05.000Z"),
      periodeMulai: d("2026-01-01"), periodeSelesai: d("2026-12-31"), dihapusDiSumber: null,
    });
    expect(rows[1]).toMatchObject({ kipappTimId: null, statusDiubahPada: null, periodeMulai: null, periodeSelesai: null, dihapusDiSumber: d("2026-03-01") });
  });

  it("aman diulang: sinkronisasi kedua tidak menggandakan baris", async () => {
    const { c } = klien([[baris(1), baris(2)]]);
    await layanan(c).execute({ actorId: aktor });
    await layanan(c).execute({ actorId: aktor });
    expect((await semua()).length).toBe(2);
  });

  it("baris yang tidak lagi dikirim snapshot ikut hilang; baris belum cocok dicocokkan lagi", async () => {
    await layanan(klien([[baris(1), baris(2, { pegawai: { nip: nipLambat, menaraPegawaiId: null } })]]).c).execute({ actorId: aktor });
    expect((await semua()).find((x) => x.id.endsWith("m2"))!.pegawaiId).toBeNull();

    await prisma.pegawai.create({ data: {
      id: pegawaiLambat, unitKerjaId: unit, nip: nipLambat, email: `${marker}-l@example.test`, namaLengkap: "Pegawai lambat",
      jabatan: "Pelaksana", jabatanId: jabatan, jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: d("2020-01-01"), status: "AKTIF",
    } });
    await layanan(klien([[baris(2, { pegawai: { nip: nipLambat, menaraPegawaiId: null } })]]).c).execute({ actorId: aktor });
    const rows = await semua();
    expect(rows.map((x) => x.id)).toEqual([`${marker}-m2`]);
    expect(rows[0]!.pegawaiId).toBe(pegawaiLambat);
  });

  it("gagal di tengah: halaman yang sudah commit tetap, cursor tidak maju, status gagal terbaca, ulang berhasil", async () => {
    const hal = [[baris(1)], [baris(2)]];
    const r = await layanan(klien(hal, { gagalDiHalaman: 1 }).c).execute({ actorId: aktor });
    expect(r.ok && r.value).toMatchObject({ status: "GAGAL" });

    const keadaan = await store.baca();
    expect(keadaan).toMatchObject({ status: "FAILED", cursor: null });
    expect(keadaan.lastFailureAt).not.toBeNull();
    expect(keadaan.lastFailureMessage).toBe("Kinara tidak terjangkau.");
    expect((await semua()).length).toBe(1);

    const ulang = await layanan(klien(hal).c).execute({ actorId: aktor });
    expect(ulang.ok && ulang.value.status).toBe("BERHASIL");
    expect((await semua()).length).toBe(2);
    expect((await store.baca()).cursor).toBe(`cursor-${marker}`);
  });

  it("kegagalan menulis halaman terakhir membatalkan seluruh halaman itu dan cursor tidak tersimpan", async () => {
    const rusak = { ...baris(2), tim: { ...baris(2).tim, name: undefined } } as unknown as KinaraKeanggotaan;
    const r = await layanan(klien([[baris(1), rusak]]).c).execute({ actorId: aktor });
    expect(r.ok && r.value.status).toBe("GAGAL");
    expect((await semua()).length).toBe(0);
    expect(await store.baca()).toMatchObject({ status: "FAILED", cursor: null });
  });

  it("kegagalan tidak mengubah data yang sudah ada", async () => {
    await layanan(klien([[baris(1), baris(2)]]).c).execute({ actorId: aktor });
    const sebelum = await semua();
    await layanan(klien([[baris(1)]], { gagalDiHalaman: 0 }).c).execute({ actorId: aktor });
    expect(await semua()).toEqual(sebelum);
    expect((await store.baca()).lastSuccessAt).not.toBeNull();
  });

  it("dua pemicu bersamaan: satu berjalan, satu ditolak, data tidak ganda", async () => {
    const { c } = klien([[baris(1), baris(2)]], { tunggu: 150 });
    const [a, b] = await Promise.all([layanan(c).execute({ actorId: aktor }), layanan(c).execute({ actorId: aktor })]);
    const hasil = [a, b];
    expect(hasil.filter((x) => x.ok).length).toBe(1);
    const ditolak = hasil.find((x) => !x.ok);
    expect(!ditolak!.ok && ditolak!.error.code).toBe("CONFLICT");
    expect((await semua()).length).toBe(2);
  });

  it("fencing: lease kedaluwarsa diambil pihak lain, pemegang lama tidak bisa menulis", async () => {
    const lama = await store.ambilLease(1);
    expect(lama).not.toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    const baru = await store.ambilLease(60_000);
    expect(baru).not.toBeNull();
    expect(baru!.token).toBeGreaterThan(lama!.token);

    await expect(store.tulisHalaman(lama!, [baris(1)], 60_000)).rejects.toBeInstanceOf(LeaseHilangError);
    await expect(store.selesaikanSnapshot(lama!, { cursor: "x", halaman: 1, baris: 1 }, aktor)).rejects.toBeInstanceOf(LeaseHilangError);
    expect((await semua()).length).toBe(0);
    expect((await store.baca()).cursor).toBeNull();

    // pemegang baru tetap bisa menulis
    expect(await store.tulisHalaman(baru!, [baris(1)], 60_000)).toBe(1);
    // lease yang masih berlaku tidak bisa diambil lagi
    expect(await store.ambilLease(60_000)).toBeNull();
  });

  it("tanpa klien (belum dikonfigurasi): ditolak tanpa menyentuh data", async () => {
    const r = await layanan(null).execute({ actorId: aktor });
    expect(!r.ok && r.error.code).toBe("CONFLICT");
    expect((await store.baca()).status).toBe("IDLE");
  });
});
