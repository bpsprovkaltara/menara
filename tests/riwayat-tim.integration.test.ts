/** Query riwayat tim terhadap DB uji asli: baris dihapus di sumber tersembunyi, urutan terbaru dulu. */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaRiwayatTimQuery } from "@/infrastructure/database/repositories/PrismaRiwayatTimQuery";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describeRunIf(databaseUrlUji)("Riwayat tim (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = `uji-rt-${randomUUID()}`;
  const unit = randomUUID();
  const jabatan = randomUUID();
  const pegawai = randomUUID();
  const lain = randomUUID();

  const baris = (n: string, over: Record<string, unknown> = {}) => ({
    id: `${marker}-${n}`, pegawaiId: pegawai, nip: `${marker}-nip`, isKetua: false,
    tanggalMulai: d("2026-01-01"), status: "SESUAI", sumber: "KIPAPP", timId: `${marker}-t`, timNama: `Tim ${n}`,
    putaranSinkron: marker, ...over,
  });

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA" } });
    await prisma.unitKerja.create({ data: { id: unit, code: marker, name: "Satker sintetis", jenisSatker: "KABUPATEN" } });
    for (const [id, i] of [[pegawai, 0], [lain, 1]] as const) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unit, nip: `${marker}-p${i}`, email: `${marker}-${i}@example.test`, namaLengkap: `Pegawai sintetis ${i}`,
        jabatan: "Pelaksana", jabatanId: jabatan, jenisJabatan: "PELAKSANA", golongan: "III/a",
        tanggalMasuk: d("2020-01-01"), status: "AKTIF",
      } });
    }
    await prisma.kinaraTimKeanggotaan.createMany({ data: [
      baris("lama", { tanggalMulai: d("2025-01-01"), tanggalSelesai: d("2025-12-31"), unitKerjaNama: "Nama payload" }),
      baris("baru", { tanggalMulai: d("2026-03-01"), isKetua: true, unitKerjaId: unit, periodeNama: "Periode 2026", periodeTahun: 2026, periodeMulai: d("2026-01-01"), periodeSelesai: d("2026-12-31"), catatan: "ada catatan" }),
      baris("tengah", { tanggalMulai: d("2025-06-01"), periodeNama: "Semester I", periodeTahun: 2025 }),
      baris("dihapus", { tanggalMulai: d("2027-01-01"), dihapusDiSumber: d("2026-05-05") }),
      baris("milik-lain", { pegawaiId: lain, tanggalMulai: d("2028-01-01") }),
    ] });
  });

  afterAll(async () => {
    await prisma.kinaraTimKeanggotaan.deleteMany({ where: { id: { startsWith: marker } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: [pegawai, lain] } } });
    await prisma.unitKerja.delete({ where: { id: unit } });
    await prisma.jabatan.delete({ where: { id: jabatan } });
    await prisma.$disconnect();
  });

  it("terbaru dulu, tanpa baris dihapus di sumber dan tanpa milik pegawai lain", async () => {
    const hasil = await new PrismaRiwayatTimQuery(prisma).daftar(pegawai);
    expect(hasil.map((r) => r.timNama)).toEqual(["Tim baru", "Tim tengah", "Tim lama"]);
  });

  it("satker dari unit kerja, cadangan nama payload; periode dan catatan terbawa", async () => {
    const hasil = await new PrismaRiwayatTimQuery(prisma).daftar(pegawai);
    expect(hasil[0]).toMatchObject({ satker: "Satker sintetis", periode: "Periode 2026", periodeMulai: d("2026-01-01"), periodeSelesai: d("2026-12-31"), isKetua: true, catatan: "ada catatan" });
    expect(hasil[1]).toMatchObject({ periodeMulai: null, periodeSelesai: null });
    expect(hasil[1].periode).toBe("Semester I 2025");
    expect(hasil[2].satker).toBe("Nama payload");
  });

  it("waktu sinkron terakhir bertipe tanggal atau null", async () => {
    const t = await new PrismaRiwayatTimQuery(prisma).sinkronTerakhir();
    expect(t === null || t instanceof Date).toBe(true);
  });
});
