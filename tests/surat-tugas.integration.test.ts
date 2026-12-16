/**
 * Integration: permintaan surat tugas dibuat dan disunting lewat use case dengan
 * adapter Prisma sungguhan di DB uji worktree (spec surat tugas §5–§6).
 */

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { describeRunIf } from "./helpers/bun-compat";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { MENGINGAT_BAWAAN, MENIMBANG_BAWAAN, TEKS_SURAT_TUGAS_DIPERBARUI } from "@/core/services/surat-tugas";
import { BuatTiket } from "@/core/use-cases/layanan/BuatTiket";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import { UbahSuratTugas } from "@/core/use-cases/layanan/UbahSuratTugas";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";
import { PrismaPembacaTiketQuery } from "@/infrastructure/database/repositories/PrismaPembacaTiketQuery";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";
import { isianSurat } from "./helpers/surat-tugas-fixture";

const databaseUrl = safeTestDatabaseUrl();

describeRunIf(databaseUrl)("surat tugas (DB uji)", () => {
  let prisma: PrismaClient;
  let deps: { tiket: PrismaTiketStore; pembaca: PrismaPembacaTiketQuery; gerbang: PrismaGerbangLayananQuery };

  const uji = `st-${randomUUID()}`;
  const satker = randomUUID();
  const peg = { pemohon: randomUUID(), petugas: randomUUID(), ditugaskan: randomUUID(), pensiun: randomUUID() };
  const user = { pemohon: randomUUID(), petugas: randomUUID() };

  beforeAll(async () => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    deps = {
      tiket: new PrismaTiketStore(prisma),
      pembaca: new PrismaPembacaTiketQuery(prisma),
      gerbang: new PrismaGerbangLayananQuery(prisma),
    };
    await prisma.unitKerja.create({
      data: { id: satker, code: uji.slice(0, 20), name: `${uji} kab`, jenisSatker: "KABUPATEN" },
    });
    await prisma.pegawai.createMany({
      data: Object.entries(peg).map(([nama, id]) => ({
        id,
        unitKerjaId: satker,
        nip: id.replace(/\D/g, "").padEnd(18, "0").slice(0, 18),
        namaLengkap: `${nama} sintetis`,
        email: `${id}@uji.invalid`,
        jabatan: "Pelaksana",
        jenisJabatan: "PELAKSANA" as const,
        golongan: "III/a",
        status: nama === "pensiun" ? ("PENSIUN" as const) : ("AKTIF" as const),
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      })),
    });
    for (const [nama, id] of Object.entries(user)) {
      await prisma.user.create({
        data: { id, email: `${id}@uji.invalid`, password: "x", name: nama, pegawaiId: peg[nama as keyof typeof user] },
      });
    }
    await prisma.petugasLayanan.create({
      data: { satkerId: satker, pegawaiId: peg.petugas, tanggalMulai: new Date(Date.UTC(2020, 0, 1)) },
    });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const ajukan = async () => {
    const hasil = await new BuatTiket(deps).execute({
      userId: user.pemohon,
      laci: "PERMINTAAN",
      jenisPermintaan: "SURAT_TUGAS",
      uraian: null,
      kirimKeProvinsi: false,
      suratTugas: isianSurat({
        rujukanPengirim: "Instansi Sintetis",
        rujukanNomor: "B-001",
        rujukanTanggal: "2026-11-30",
        penerima: [
          { jenis: "MITRA", nama: "Mitra Sintetis", posisi: "Pencacah", sobatId: "7301" },
          { jenis: "PEGAWAI", pegawaiId: peg.ditugaskan },
        ],
      }),
    });
    if (!hasil.ok) throw hasil.error;
    return hasil.value.id;
  };

  const detail = async (userId: string, tiketId: string) => {
    const hasil = await new GetTiket(deps).execute({ userId, tiketId });
    if (!hasil.ok) throw hasil.error;
    return hasil.value;
  };

  const sunting = (tiketId: string, kegiatan: string) =>
    new UbahSuratTugas(deps).execute({
      userId: user.pemohon,
      tiketId,
      suratTugas: isianSurat({ kegiatan, penerima: [{ jenis: "PEGAWAI", pegawaiId: peg.petugas }] }),
    });

  it("daftar pegawai aktif tidak memuat yang tidak aktif", async () => {
    const aktif = await deps.pembaca.muatPegawaiAktif([peg.ditugaskan, peg.pensiun]);
    expect(aktif.map((p) => p.pegawaiId)).toEqual([peg.ditugaskan]);
    expect(aktif[0].unitKerjaNama).toBe(`${uji} kab`);
  });

  it("buat: data 1:1, urutan surat, tanggal tidak bergeser, bawaan disalin, audit tanpa isi", async () => {
    const id = await ajukan();
    const { tiket, suratTugas, utas } = await detail(user.petugas, id);
    expect(tiket.judul).toBe("Surat tugas: Pelatihan Petugas Uji");
    expect(utas).toHaveLength(1);
    expect(suratTugas).toMatchObject({
      tanggalMulai: "2026-12-03",
      tanggalSelesai: "2026-12-05",
      rujukanTanggal: "2026-11-30",
      menimbang: MENIMBANG_BAWAAN,
      mengingat: [...MENGINGAT_BAWAAN],
    });
    expect(suratTugas!.penerima.map((p) => [p.jenis, p.nama])).toEqual([
      ["MITRA", "Mitra Sintetis"],
      ["PEGAWAI", "ditugaskan sintetis"],
    ]);
    const audit = await prisma.auditLog.findMany({ where: { entity: "tiket", entityId: id } });
    expect(JSON.stringify(audit)).not.toContain("sintetis");
    expect(JSON.stringify(audit)).not.toContain("Pelatihan");
  });

  it("sunting selagi TERBUKA mengganti data dan penerima serta menambah entri teks tetap", async () => {
    const id = await ajukan();
    expect((await sunting(id, "Rapat Sintetis")).ok).toBe(true);
    const { tiket, suratTugas, utas } = await detail(user.petugas, id);
    expect(tiket.judul).toBe("Surat tugas: Rapat Sintetis");
    expect(suratTugas!.rujukanNomor).toBeNull();
    expect(suratTugas!.menimbang).toBe(MENIMBANG_BAWAAN);
    expect(suratTugas!.penerima.map((p) => p.nama)).toEqual(["petugas sintetis"]);
    expect(utas.map((e) => e.isi).at(-1)).toBe(TEKS_SURAT_TUGAS_DIPERBARUI);
    expect(await prisma.auditLog.count({ where: { entity: "tiket", entityId: id, action: "UPDATE" } })).toBe(1);
  });

  it("setelah Proses: use case dan CAS store menolak, data tidak berubah", async () => {
    const id = await ajukan();
    const proses = await new UbahStatusTiket(deps).execute({ userId: user.petugas, tiketId: id, ke: "DIPROSES" });
    expect(proses.ok).toBe(true);

    expect((await sunting(id, "Terlambat")).ok).toBe(false);
    // CAS store sendiri, seperti bacaan TERBUKA yang basi.
    const lama = (await deps.tiket.muatSuratTugas(id))!;
    const tersimpan = await deps.tiket.ubahSuratTugas({
      tiketId: id,
      penulisPegawaiId: peg.pemohon,
      judul: "Surat tugas: Basi",
      data: { ...lama, kegiatan: "Basi", penerima: [] },
      entri: TEKS_SURAT_TUGAS_DIPERBARUI,
      pada: new Date(),
      audit: { actorUserId: user.pemohon, action: "UPDATE", before: null, after: null },
    });
    expect(tersimpan).toBe(false);
    const sesudah = await detail(user.petugas, id);
    expect(sesudah.suratTugas!.kegiatan).toBe("Pelatihan Petugas Uji");
    expect(sesudah.suratTugas!.penerima).toHaveLength(2);
  });
});
