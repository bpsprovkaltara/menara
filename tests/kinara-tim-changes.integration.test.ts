/**
 * Sinkronisasi rutin tim Kinara (changes) di database uji asli: cursor, idempotensi,
 * kegagalan di tengah halaman, pemanggil bersamaan, fencing, dan pemulihan snapshot.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaKinaraTimSyncStore } from "@/infrastructure/database/repositories/PrismaKinaraTimSyncStore";
import { SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { SinkronkanPerubahanTim } from "@/core/use-cases/tim-sync/SinkronkanPerubahanTim";
import { SinkronkanTim } from "@/core/use-cases/tim-sync/SinkronkanTim";
import { KinaraClientError, type IKinaraTimClient } from "@/core/repositories/IKinaraTimClient";
import { LeaseHilangError } from "@/core/repositories/IKinaraTimSyncStore";
import type { KinaraChangeItem, KinaraKeanggotaan } from "@/shared/validations/kinara-tim-sync.validation";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describeRunIf(databaseUrlUji)("Sinkronisasi changes tim Kinara (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaKinaraTimSyncStore;
  const marker = `uji-ktc-${randomUUID()}`;
  const unit = randomUUID();
  const jabatan = randomUUID();
  const aktor = randomUUID();
  const pegawaiA = randomUUID();
  const pegawaiLambat = randomUUID();
  const nipA = `${marker}-nip-a`;
  const nipLambat = `${marker}-nip-lambat`;

  const baris = (n: number, over: Partial<KinaraKeanggotaan> = {}): KinaraKeanggotaan => ({
    id: `${marker}-m${n}`,
    timId: `${marker}-t1`,
    pegawaiId: `${marker}-kp${n}`,
    isKetua: false,
    tanggalMulai: "2026-01-15T00:00:00.000Z",
    tanggalSelesai: null,
    sumber: "KIPAPP",
    status: "SESUAI",
    catatan: null,
    deletedAt: null,
    tim: { id: `${marker}-t1`, name: "Tim Sintetis", unitKerja: { id: unit, name: "Satker sintetis", code: "0000" }, periode: null },
    pegawai: { nip: `${marker}-nip-x${n}`, menaraPegawaiId: null },
    ...over,
  });
  /** Entri changes dari keadaan keanggotaan; `tim` hanya disertakan untuk TIM_*. */
  const ubah = (
    k: KinaraKeanggotaan,
    changeType: KinaraChangeItem["changeType"] = "UBAH_STATUS",
    over: Partial<KinaraChangeItem["membership"]> = {},
  ): KinaraChangeItem => {
    const { tim, ...m } = k;
    delete (m as { pegawai?: unknown }).pegawai;
    const timTim = changeType.startsWith("TIM_") ? { ...tim, deletedAt: changeType === "TIM_DIHAPUS" ? "2026-03-01T00:00:00.000Z" : null } : undefined;
    return { cursor: `k-${randomUUID()}`, changeType, occurredAt: "2026-02-01T00:00:00.000Z", membership: { ...m, ...(timTim ? { tim: timTim } : {}), ...over } };
  };

  /** Klien tiruan: snapshot satu halaman; changes berhalaman, cursor `c<i>` = halaman ke-i. */
  function klien(snap: KinaraKeanggotaan[], halaman: KinaraChangeItem[][] = [[]], opsi: { gagalChangesDiHalaman?: number; tunggu?: number } = {}) {
    const panggilan: Array<{ cursor?: string | null; snapshotCursor?: string | null }> = [];
    let snapshots = 0;
    const c: IKinaraTimClient = {
      async snapshot() {
        snapshots += 1;
        return { items: snap, snapshotCursor: `snap-${marker}`, nextAfterId: null, hasMore: false };
      },
      async changes(q) {
        panggilan.push({ cursor: q.cursor, snapshotCursor: q.snapshotCursor });
        if (opsi.tunggu) await new Promise((r) => setTimeout(r, opsi.tunggu));
        const i = q.cursor ? Number(q.cursor.slice(1)) : 0;
        if (opsi.gagalChangesDiHalaman === i) throw new KinaraClientError("TIDAK_TERJANGKAU", "Kinara tidak terjangkau.");
        return { items: halaman[i] ?? [], nextCursor: `c${i + 1}`, hasMore: i < halaman.length - 1 };
      },
    };
    return { c, panggilan, snapshots: () => snapshots };
  }
  const layanan = (c: IKinaraTimClient | null, ttlMs = 60_000) =>
    new SinkronkanTim(new SinkronkanSnapshotTim(c, store, { ttlMs }), new SinkronkanPerubahanTim(c, store, { ttlMs }), store);
  const semua = () => prisma.kinaraTimKeanggotaan.findMany({ where: { id: { startsWith: marker } }, orderBy: { id: "asc" } });
  const baru = (i: string) => semua().then((r) => r.find((x) => x.id.endsWith(i))!);

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaKinaraTimSyncStore(prisma);
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA" } });
    await prisma.unitKerja.create({ data: { id: unit, code: marker, name: "Satker sintetis", jenisSatker: "KABUPATEN" } });
    await prisma.user.create({ data: { id: aktor, email: `${marker}@example.test`, password: "x", name: "Admin sintetis" } });
    await prisma.pegawai.create({ data: {
      id: pegawaiA, unitKerjaId: unit, nip: nipA, email: `${marker}-0@example.test`, namaLengkap: "Pegawai sintetis",
      jabatan: "Pelaksana", jabatanId: jabatan, jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: d("2020-01-01"), status: "AKTIF",
    } });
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
      await prisma.pegawai.deleteMany({ where: { id: { in: [pegawaiA, pegawaiLambat] } } });
      await prisma.user.deleteMany({ where: { id: aktor } });
      await prisma.unitKerja.deleteMany({ where: { id: unit } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });

  it("setelah muat awal: snapshotCursor dipakai sekali, lalu nextCursor; peran, status, catatan, tanggal selesai, nama tim tercermin", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const m2 = baris(2);
    const m2Ubah = { ...m2, status: "TIDAK_SESUAI", catatan: "perlu SK" };
    // tim diubah: nama baru pada entri TIM_DIUBAH
    const entriTim = ubah({ ...m1, isKetua: true }, "TIM_DIUBAH");
    entriTim.membership.tim = { ...entriTim.membership.tim!, name: "Tim Baru", periode: { id: "p", name: "P2027", year: 2027 } };
    const dua = klien([m1, m2], [
      [ubah({ ...m1, isKetua: true }, "UBAH_PERAN"), ubah(m2Ubah)],
      [ubah({ ...m2Ubah, tanggalSelesai: "2026-06-30T00:00:00.000Z" }, "KELUAR"), entriTim],
    ]);

    expect((await layanan(dua.c).execute({ actorId: aktor })).ok).toBe(true); // muat awal (tanpa cursor)
    expect(dua.snapshots()).toBe(1);
    expect((await store.baca()).cursorJenis).toBe("SNAPSHOT");

    const r = await layanan(dua.c).execute({ actorId: aktor });
    expect(r.ok && r.value.status).toBe("BERHASIL");
    expect(dua.snapshots()).toBe(1); // tidak memuat ulang
    expect(dua.panggilan).toEqual([{ cursor: null, snapshotCursor: `snap-${marker}` }, { cursor: "c1", snapshotCursor: null }]);

    expect(await baru("m1")).toMatchObject({ isKetua: true, timNama: "Tim Baru", periodeNama: "P2027", periodeTahun: 2027, pegawaiId: pegawaiA, nip: nipA });
    expect(await baru("m2")).toMatchObject({ status: "TIDAK_SESUAI", catatan: "perlu SK", tanggalSelesai: new Date("2026-06-30T00:00:00.000Z"), timNama: "Tim Sintetis" });
    expect(await store.baca()).toMatchObject({ status: "SUCCESS", cursor: "c2", cursorJenis: "CHANGES" });

    // sinkronisasi berikutnya lanjut dari cursor changes tersimpan
    await layanan(dua.c).execute({ actorId: aktor });
    expect(dua.panggilan.at(-1)).toEqual({ cursor: "c2", snapshotCursor: null });
  });

  it("keanggotaan dan tim yang dihapus di Kinara ditandai dihapus di sumber (baris tidak dibuang)", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const m2 = baris(2);
    const m3 = baris(3);
    const { c } = klien([m1, m2, m3], [[
      ubah({ ...m1, deletedAt: "2026-02-10T00:00:00.000Z" }, "KELUAR"),
      ubah(m2, "TIM_DIHAPUS"),
    ]]);
    await layanan(c).execute({ actorId: aktor });
    await layanan(c).execute({ actorId: aktor });
    expect((await baru("m1")).dihapusDiSumber).toEqual(new Date("2026-02-10T00:00:00.000Z"));
    expect((await baru("m2")).dihapusDiSumber).toEqual(new Date("2026-03-01T00:00:00.000Z"));
    expect((await baru("m3")).dihapusDiSumber).toBeNull();
    expect((await store.baca()).summary).toMatchObject({ dihapus: 2 });
  });

  it("baris yang pegawainya belum cocok dicocokkan lagi pada sinkronisasi changes", async () => {
    const m = baris(1, { pegawai: { nip: nipLambat, menaraPegawaiId: null } });
    const { c } = klien([m], [[ubah(m, "UBAH_STATUS")]]);
    await layanan(c).execute({ actorId: aktor });
    expect((await baru("m1")).pegawaiId).toBeNull();
    expect((await store.baca()).belumCocok).toBe(1);

    await prisma.pegawai.create({ data: {
      id: pegawaiLambat, unitKerjaId: unit, nip: nipLambat, email: `${marker}-l@example.test`, namaLengkap: "Pegawai lambat",
      jabatan: "Pelaksana", jabatanId: jabatan, jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: d("2020-01-01"), status: "AKTIF",
    } });
    await layanan(c).execute({ actorId: aktor });
    expect((await baru("m1")).pegawaiId).toBe(pegawaiLambat);
    expect((await store.baca()).belumCocok).toBe(0);
  });

  it("changes tanpa NIP: keanggotaan baru orang yang sudah dikenal meminjam NIP dan tautan pegawai, tanpa snapshot ulang", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const tambah = baris(2, { pegawaiId: m1.pegawaiId }); // orang sama, tim sama
    const { c, snapshots } = klien([m1], [[ubah(tambah, "TAMBAH")]]);
    await layanan(c).execute({ actorId: aktor });
    await layanan(c).execute({ actorId: aktor });
    expect(await baru("m2")).toMatchObject({ nip: nipA, pegawaiId: pegawaiA, timNama: "Tim Sintetis" });
    expect(snapshots()).toBe(1);
  });

  it("changes tanpa NIP: orang baru memicu snapshot otomatis yang melengkapi baris", async () => {
    const m1 = baris(1);
    const orangBaru = baris(2, { pegawaiId: `${marker}-kp-baru`, pegawai: { nip: `${marker}-nip-baru`, menaraPegawaiId: null } });
    const { c, snapshots } = klien([m1], [[ubah(orangBaru, "TAMBAH")]]);
    await layanan(c).execute({ actorId: aktor });
    // Kinara kini memuat orang baru juga di snapshot
    const kedua = klien([m1, orangBaru], [[ubah(orangBaru, "TAMBAH")]]);
    await layanan(kedua.c).execute({ actorId: aktor });
    expect(kedua.snapshots()).toBe(1);
    expect((await baru("m2")).nip).toBe(`${marker}-nip-baru`);
    expect(snapshots()).toBe(1);
  });

  it("menerapkan halaman yang sama dua kali menghasilkan keadaan yang sama", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    await layanan(klien([m1]).c).execute({ actorId: aktor });
    const halaman = { items: [ubah({ ...m1, isKetua: true, catatan: "x" }, "UBAH_PERAN"), ubah({ ...m1, isKetua: true, catatan: "y" })], nextCursor: "c1" };
    const lease = (await store.ambilLease(60_000))!;
    await store.tulisPerubahan(lease, halaman, 60_000);
    const sekali = await semua();
    await store.tulisPerubahan(lease, halaman, 60_000);
    const dua = (await semua()).map((x) => ({ ...x, disinkronPada: undefined }));
    expect(dua).toEqual(sekali.map((x) => ({ ...x, disinkronPada: undefined })));
    expect(sekali[0]).toMatchObject({ catatan: "y", isKetua: true });
  });

  it("gagal di tengah halaman: cursor tidak maju, halaman yang sudah commit tetap, ulang melanjutkan dari titik aman", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const hal = [[ubah({ ...m1, catatan: "h0" })], [ubah({ ...m1, catatan: "h1" })]];
    await layanan(klien([m1]).c).execute({ actorId: aktor });

    const r = await layanan(klien([m1], hal, { gagalChangesDiHalaman: 1 }).c).execute({ actorId: aktor });
    expect(r.ok && r.value).toMatchObject({ status: "GAGAL" });
    expect(await store.baca()).toMatchObject({ status: "FAILED", cursor: "c1", cursorJenis: "CHANGES", lastFailureMessage: "Kinara tidak terjangkau." });
    expect((await baru("m1")).catatan).toBe("h0");

    const ulang = klien([m1], hal);
    expect((await layanan(ulang.c).execute({ actorId: aktor })).ok).toBe(true);
    expect(ulang.panggilan[0]).toEqual({ cursor: "c1", snapshotCursor: null });
    expect((await baru("m1")).catatan).toBe("h1");
    expect((await store.baca()).cursor).toBe("c2");
  });

  it("halaman yang gagal ditulis dibatalkan seluruhnya dan cursor tetap", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    await layanan(klien([m1]).c).execute({ actorId: aktor });
    const rusak = ubah(baris(2));
    (rusak.membership as { tanggalMulai: string }).tanggalMulai = "bukan-tanggal";
    const r = await layanan(klien([m1], [[ubah({ ...m1, catatan: "x" }), rusak]]).c).execute({ actorId: aktor });
    expect(r.ok && r.value.status).toBe("GAGAL");
    expect((await baru("m1")).catatan).toBeNull();
    expect(await store.baca()).toMatchObject({ status: "FAILED", cursor: `snap-${marker}`, cursorJenis: "SNAPSHOT" });
  });

  it("dua pemanggil bersamaan: hanya satu yang menulis", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    await layanan(klien([m1]).c).execute({ actorId: aktor });
    const { c } = klien([m1], [[ubah({ ...m1, catatan: "z" })]], { tunggu: 150 });
    const hasil = await Promise.all([layanan(c).execute({ actorId: aktor }), layanan(c).execute({ actorId: aktor })]);
    expect(hasil.filter((x) => x.ok).length).toBe(1);
    expect(hasil.find((x) => !x.ok)!).toMatchObject({ error: { code: "CONFLICT" } });
    expect((await store.baca()).cursor).toBe("c1");
  });

  it("fencing: pemegang lease kedaluwarsa tidak bisa menulis changes setelah lease diambil alih", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    await layanan(klien([m1]).c).execute({ actorId: aktor });
    const lama = (await store.ambilLease(1))!;
    await new Promise((r) => setTimeout(r, 20));
    const pengganti = (await store.ambilLease(60_000))!;
    expect(pengganti.token).toBeGreaterThan(lama.token);

    const halaman = { items: [ubah({ ...m1, catatan: "lama" })], nextCursor: "c9" };
    await expect(store.tulisPerubahan(lama, halaman, 60_000)).rejects.toBeInstanceOf(LeaseHilangError);
    await expect(store.selesaikanPerubahan(lama, { halaman: 1 }, aktor)).rejects.toBeInstanceOf(LeaseHilangError);
    expect((await baru("m1")).catatan).toBeNull();
    expect((await store.baca()).cursor).toBe(`snap-${marker}`);
    expect(await store.tulisPerubahan(pengganti, halaman, 60_000)).toBe(1);
  });

  it("pemulihan: mode SNAPSHOT memuat ulang penuh, membuang baris yang tak lagi dikirim, dan menormalkan cursor", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const m2 = baris(2);
    const lama = klien([m1, m2], [[ubah({ ...m1, catatan: "menyimpang" }), ubah(m2, "TIM_DIHAPUS")]]);
    await layanan(lama.c).execute({ actorId: aktor });
    await layanan(lama.c).execute({ actorId: aktor });
    expect((await baru("m2")).dihapusDiSumber).not.toBeNull();

    const kinara = klien([m1], [[]]); // keadaan sebenarnya di Kinara
    const r = await layanan(kinara.c).execute({ actorId: aktor, mode: "SNAPSHOT" });
    expect(r.ok && r.value.status).toBe("BERHASIL");
    const rows = await semua();
    expect(rows.map((x) => x.id)).toEqual([`${marker}-m1`]);
    expect(rows[0]).toMatchObject({ catatan: null, dihapusDiSumber: null, pegawaiId: pegawaiA });
    expect(await store.baca()).toMatchObject({ cursor: `snap-${marker}`, cursorJenis: "SNAPSHOT", totalBaris: 1 });
  });

  it("entri changes tanpa info hapus tidak menghidupkan lagi baris yang dihapus di sumber", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    const lama = klien([m1], [[ubah(m1, "TIM_DIHAPUS"), ubah(m1, "UBAH_STATUS", { status: "TIDAK_SESUAI" })]]);
    await layanan(lama.c).execute({ actorId: aktor });
    await layanan(lama.c).execute({ actorId: aktor });
    expect(await baru("m1")).toMatchObject({ status: "TIDAK_SESUAI" });
    expect((await baru("m1")).dihapusDiSumber).not.toBeNull();
  });
  it("tidakLengkap hanya menghitung baris aktif", async () => {
    const m1 = baris(1, { pegawai: { nip: nipA, menaraPegawaiId: null } });
    await layanan(klien([m1]).c).execute({ actorId: aktor });
    const lease = (await store.ambilLease(60_000))!;
    // m9 baru lewat changes (NIP kosong) dan dihapus di sumber; m8 aktif tak lengkap
    const baru9 = ubah(baris(9), "TIM_DIHAPUS");
    await store.tulisPerubahan(lease, { items: [baru9], nextCursor: "c1" }, 60_000);
    expect((await store.selesaikanPerubahan(lease, { halaman: 1 }, aktor)).tidakLengkap).toBe(0);
    const lease2 = (await store.ambilLease(60_000))!;
    await store.tulisPerubahan(lease2, { items: [ubah(baris(8), "UBAH_STATUS")], nextCursor: "c2" }, 60_000);
    expect((await store.selesaikanPerubahan(lease2, { halaman: 1 }, aktor)).tidakLengkap).toBe(1);
  });
  it("tanpa klien: ditolak tanpa menyentuh data", async () => {
    const r = await layanan(null).execute({ actorId: aktor });
    expect(!r.ok && r.error.code).toBe("CONFLICT");
  });
});
