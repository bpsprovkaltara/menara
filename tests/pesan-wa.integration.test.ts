/** Antrean WhatsApp tiket di DB uji: atomisitas dengan tulisan tiket, klaim, dan urutan callback. */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import type { PrismaClient } from "@/generated/prisma/client";
import type { TulisPadaTiketTerbuka } from "@/core/repositories/ITiketStore";
import { PrismaPesanWaStore } from "@/infrastructure/database/repositories/PrismaPesanWaStore";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";

describeRunIf(databaseUrlUji)("antrean WhatsApp tiket (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaPesanWaStore;
  let tiketId: string;
  const satkerId = randomUUID();
  const pemilik = randomUUID();
  const petugas = randomUUID();

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaPesanWaStore(prisma);
    await prisma.unitKerja.create({ data: { id: satkerId, code: satkerId, name: "Uji WA", jenisSatker: "KABUPATEN" } });
    await prisma.pegawai.createMany({
      data: [pemilik, petugas].map((id) => ({
        id, unitKerjaId: satkerId, nip: id, namaLengkap: `Uji ${id.slice(0, 4)}`, email: `${id}@uji.invalid`, jabatan: "uji",
        jenisJabatan: "PELAKSANA" as const, golongan: "III/a", tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      })),
    });
  });

  beforeEach(async () => {
    // Antrean dibaca se-database: pesan sisa berkas tes lain ikut terambil bila tidak dikosongkan.
    await prisma.pesanWaTiket.deleteMany();
    ({ id: tiketId } = await new PrismaTiketStore(prisma, { catatPesanWa: true }).buatTiket({
      laci: "KONSULTASI", judul: "Uji", uraian: "Isi", pemilikPegawaiId: pemilik, dibuatOlehPegawaiId: pemilik, satkerId,
      jalur: "SATKER", dikecualikanPegawaiIds: [], lampiran: [], pada: new Date(),
      audit: { actorUserId: "uji", action: "CREATE", before: null, after: null },
    }));
  });

  afterAll(async () => {
    const tiket = { tiket: { satkerId } };
    await prisma.pesanWaTiket.deleteMany({ where: tiket });
    await prisma.tiketBacaan.deleteMany({ where: tiket });
    await prisma.tiketEntri.deleteMany({ where: tiket });
    await prisma.tiket.deleteMany({ where: { satkerId } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: satkerId } });
    await prisma.unitKerja.delete({ where: { id: satkerId } });
    await prisma.$disconnect();
  });

  const tulis = (sebagian: Partial<TulisPadaTiketTerbuka> = {}, catatPesanWa = true) =>
    new PrismaTiketStore(prisma, { catatPesanWa }).tulisPadaTiketTerbuka({
      tiketId, penulisPegawaiId: petugas, entri: { jenis: "PESAN", isi: "Jawaban rahasia" },
      set: { aktivitasPetugasTerakhir: "now" }, beriTahuPemilik: true, pada: new Date(), ...sebagian,
    });
  const semua = () => prisma.pesanWaTiket.findMany({ where: { tiketId }, orderBy: { createdAt: "asc" } });
  const gagal = (tanpaKabarSejak = new Date(0)) => store.daftarGagal({ skip: 0, take: 10, tanpaKabarSejak });
  const ambil = () => store.ambilBerikutnya(new Date(Date.now() + 1000));

  it("balasan dan perubahan status petugas mencatat satu pesan masing-masing", async () => {
    await tulis();
    await tulis({ entri: { jenis: "PERUBAHAN_STATUS", isi: "rahasia", statusLama: "TERBUKA", statusBaru: "SELESAI" }, set: { status: "SELESAI", ditutupPada: "now" } });
    expect((await semua()).map((p) => [p.statusTiket, p.status, p.percobaan])).toEqual([[null, "MENUNGGU", 0], ["SELESAI", "MENUNGGU", 0]]);
    expect(JSON.stringify(await semua())).not.toContain("rahasia");
  });

  it("tidak dicatat: balasan pemilik, fitur mati, atau tulisan yang batal", async () => {
    await tulis({ beriTahuPemilik: false });
    await tulis({}, false);
    // CAS gagal: status lama tidak cocok.
    expect(await tulis({ entri: { jenis: "PERUBAHAN_STATUS", isi: null, statusLama: "DIPROSES", statusBaru: "SELESAI" } })).toBeNull();
    // Galat sesudah pesan dicatat (CHECK lampiran atau audit) membatalkan semuanya.
    await expect(tulis({ audit: { actorUserId: "uji", action: "SALAH" as "UPDATE", before: null, after: null } })).rejects.toThrow();
    expect(await semua()).toEqual([]);
  });

  it("dua pengambil serentak tidak mendapat pesan yang sama; yang diambil tidak langsung jatuh tempo", async () => {
    await tulis();
    await tulis();
    const hasil = await Promise.all([ambil(), ambil(), ambil()]);
    const dapat = hasil.filter((p) => p !== null);
    expect(dapat).toHaveLength(2);
    expect(new Set(dapat.map((p) => p.id)).size).toBe(2);
    expect(dapat[0]).toMatchObject({ tiketId, pemilikPegawaiId: pemilik, percobaan: 1 });
    expect((await store.ambilBerikutnya(new Date(Date.now() + 3 * 60_000)))?.percobaan).toBe(2);
  });

  it("kabar lama usang setelah ada kabar baru; kabar terbaru tidak", async () => {
    await tulis();
    await new Promise((r) => setTimeout(r, 5));
    await tulis();
    expect([(await ambil())?.usang, (await ambil())?.usang]).toEqual([true, false]);
  });

  it("diterima tanpa kabar tampil hanya setelah lewat batas", async () => {
    await tulis();
    await store.simpanHasilKirim((await ambil())!.id, { status: "DITERIMA", notifikasiId: "nr-2", alasan: null });
    const ada = async (sejak: Date) => (await gagal(sejak)).rows.some((r) => r.tiketId === tiketId);
    expect(await ada(new Date(Date.now() - 60_000))).toBe(false);
    expect(await ada(new Date(Date.now() + 60_000))).toBe(true);
  });

  it("callback: ganda tidak mengubah hasil, SENT lalu FAILED = gagal, SENT terlambat diabaikan", async () => {
    await tulis();
    const p = (await ambil())!;
    expect(await store.catatCallback("nr-1", "TERKIRIM", null)).toBe(false);
    await store.simpanHasilKirim(p.id, { status: "DITERIMA", notifikasiId: "nr-1", alasan: null });
    const status = async () => (await semua())[0].status;

    expect(await store.catatCallback("nr-1", "TERKIRIM", null)).toBe(true);
    expect(await store.catatCallback("nr-1", "TERKIRIM", null)).toBe(true);
    expect(await status()).toBe("TERKIRIM");
    expect((await gagal()).rows.some((r) => r.tiketId === tiketId)).toBe(false);

    await store.catatCallback("nr-1", "GAGAL", "reachout_restricted");
    await store.catatCallback("nr-1", "TERKIRIM", null);
    expect(await status()).toBe("GAGAL");
    // Hasil kirim yang terlambat tidak menimpa callback.
    await store.simpanHasilKirim(p.id, { status: "DITERIMA", alasan: null });
    const { rows } = await gagal();
    expect(rows.find((r) => r.tiketId === tiketId)).toMatchObject({ status: "GAGAL", alasan: "reachout_restricted", pemilikNama: `Uji ${pemilik.slice(0, 4)}` });
  });
});
