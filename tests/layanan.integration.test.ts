/**
 * Integration test: tiket layanan di DB uji worktree.
 *
 * - Kesetaraan filter SQL (`daftarTiket`, `hitungPemberitahuan`) dengan
 *   `bolehMelihatTiket`/`bolehMenjawabTiket` atas matriks fixture, termasuk
 *   ADMIN provinsi dengan `petugasDiSatkerId = null` (spec §7.3, §12).
 * - CAS: balasan paralel dengan penutupan tidak pernah menghasilkan PESAN
 *   sesudah entri status akhir; dua penutupan paralel → satu sukses.
 * - R4 lampiran: round-trip bytea, CHECK migrasi `layanan_r4_lampiran`, dan
 *   atomisitas entri + lampiran (migrasi R4 diterapkan ke templat oleh scripts/test.ts).
 *
 * Hanya aktif bila `scripts/test.ts` menyiapkan DB uji worktree
 * (`tests/helpers/menara-test-db.ts`); tanpa itu suite di-skip.
 */

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { describeRunIf } from "./helpers/bun-compat";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import {
  kriteriaAksesTiket,
  petugasDiSatker,
  type KriteriaAksesTiket,
} from "@/core/services/akses-tiket";
import {
  bolehMelihatTiket,
  bolehMenjawabTiket,
  gerbangAntrean,
  type GerbangAntrean,
  type PembacaTiket,
} from "@/core/services/gerbang-layanan";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";

const databaseUrl = safeTestDatabaseUrl();

const TERTUTUP: GerbangAntrean = {
  terbuka: false,
  alasan: "PETUGAS_KOSONG",
  petugas: [],
};

describeRunIf(databaseUrl)("layanan tiket (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaTiketStore;
  let gerbangQuery: PrismaGerbangLayananQuery;

  const uji = `uji-${randomUUID()}`;
  const satkerProv = randomUUID();
  const satkerKab = randomUUID();
  const peg = {
    pemilikKab: randomUUID(),
    kasub: randomUUID(),
    anggotaSdm: randomUUID(),
    adminProv: randomUUID(),
    kasubLama: randomUUID(),
  };
  const alamat: Record<string, string> = {
    [peg.pemilikKab]: satkerKab,
    [peg.kasub]: satkerKab,
    [peg.anggotaSdm]: satkerProv,
    [peg.adminProv]: satkerProv,
    [peg.kasubLama]: satkerProv,
  };
  const tiketUji: string[] = [];

  async function gerbangSatker(satkerId: string): Promise<GerbangAntrean> {
    const konteks = await gerbangQuery.muatKonteks(satkerId);
    return konteks ? gerbangAntrean(konteks) : TERTUTUP;
  }

  async function buat(
    pemilik: string,
    satkerId: string,
    jalur: "SATKER" | "PROVINSI",
    dikecualikan: string[] = [],
  ): Promise<string> {
    const { id } = await store.buatTiket({
      laci: "KONSULTASI",
      judul: `${uji} tiket`,
      uraian: "Isi uji",
      pemilikPegawaiId: pemilik,
      dibuatOlehPegawaiId: pemilik,
      satkerId,
      jalur,
      dikecualikanPegawaiIds: dikecualikan,
      lampiran: [],
      pada: new Date(),
      audit: {
        actorUserId: "uji",
        action: "CREATE",
        before: null,
        after: { laci: "KONSULTASI", jenisPermintaan: null },
      },
    });
    tiketUji.push(id);
    return id;
  }

  beforeAll(async () => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl! }),
    });
    store = new PrismaTiketStore(prisma);
    gerbangQuery = new PrismaGerbangLayananQuery(prisma);

    await prisma.unitKerja.createMany({
      data: [
        { id: satkerProv, code: `${uji}-prov`, name: `${uji} prov`, jenisSatker: "PROVINSI" },
        { id: satkerKab, code: `${uji}-kab`, name: `${uji} kab`, jenisSatker: "KABUPATEN" },
      ],
    });

    await prisma.pegawai.createMany({
      data: Object.entries(peg).map(([nama, id]) => ({
        id,
        unitKerjaId: alamat[id],
        nip: `${uji}-${nama}`.slice(0, 60),
        namaLengkap: `${uji} ${nama}`,
        email: `${nama}.${id}@uji.invalid`,
        jabatan: nama,
        jenisJabatan: "PELAKSANA" as const,
        golongan: "III/a",
        status: nama === "pemilikKab" ? ("CUTI" as const) : ("AKTIF" as const),
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      })),
    });

    // Petugas layanan: satker kab = kasub, satker prov = anggotaSdm. Dua baris
    // lain tidak boleh dihitung: penetapan yang sudah berakhir (kasubLama,
    // selesai eksklusif hari ini) dan petugas yang beralamat di satker lain.
    const hariIni = new Date(
      new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Makassar" }),
    );
    await prisma.petugasLayanan.createMany({
      data: [
        { satkerId: satkerKab, pegawaiId: peg.kasub, tanggalMulai: new Date(Date.UTC(2020, 0, 1)) },
        { satkerId: satkerProv, pegawaiId: peg.anggotaSdm, tanggalMulai: new Date(Date.UTC(2020, 0, 1)) },
        {
          satkerId: satkerProv,
          pegawaiId: peg.kasubLama,
          tanggalMulai: new Date(Date.UTC(2020, 0, 1)),
          tanggalSelesai: hariIni,
        },
        // pemilikKab bertugas di satkerKab dan berstatus CUTI: bukan petugas satkerProv.
        { satkerId: satkerProv, pegawaiId: peg.pemilikKab, tanggalMulai: new Date(Date.UTC(2020, 0, 1)) },
      ],
    });

    // Matriks tiket: satker × jalur × snapshot × pemilik.
    for (const satkerId of [satkerKab, satkerProv]) {
      for (const jalur of ["SATKER", "PROVINSI"] as const) {
        for (const snapshot of [[], [peg.kasubLama]]) {
          for (const pemilik of [peg.pemilikKab, peg.kasub]) {
            await buat(pemilik, satkerId, jalur, snapshot);
          }
        }
      }
    }
  });

  afterAll(async () => {
    if (!prisma) return;
    const satker = [satkerProv, satkerKab];
    const pegawaiIds = Object.values(peg);
    await prisma.auditLog
      .deleteMany({ where: { entity: "tiket", entityId: { in: tiketUji } } })
      .catch(() => {});
    await prisma.tiketBacaan.deleteMany({ where: { tiket: { satkerId: { in: satker } } } }).catch(() => {});
    await prisma.tiketLampiran.deleteMany({ where: { tiket: { satkerId: { in: satker } } } }).catch(() => {});
    await prisma.tiketEntri.deleteMany({ where: { tiket: { satkerId: { in: satker } } } }).catch(() => {});
    // FK asal RESTRICT dicek per baris: hapus turunan dulu.
    await prisma.tiket
      .deleteMany({ where: { satkerId: { in: satker }, asalTiketId: { not: null } } })
      .catch(() => {});
    await prisma.tiket.deleteMany({ where: { satkerId: { in: satker } } }).catch(() => {});
    await prisma.petugasLayanan.deleteMany({ where: { satkerId: { in: satker } } }).catch(() => {});
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } }).catch(() => {});
    await prisma.unitKerja.deleteMany({ where: { id: { in: satker } } }).catch(() => {});
    await prisma.$disconnect();
  });

  async function pembacaUji(): Promise<Array<{ p: PembacaTiket; k: KriteriaAksesTiket }>> {
    const hasil: Array<{ p: PembacaTiket; k: KriteriaAksesTiket }> = [];
    for (const pegawaiId of Object.values(peg)) {
      const petugasDi = petugasDiSatker(
        { pegawaiId, satkerId: alamat[pegawaiId] },
        await gerbangSatker(alamat[pegawaiId]),
      );
      for (const flags of [
        {},
        { adminProvinsi: true },
        { adminProvinsi: true, kepalaBagianUmum: true },
      ]) {
        const p = {
          pegawaiId,
          adminProvinsi: false,
          superAdmin: false,
          kepalaSatker: false,
          kepalaBagianUmum: false,
          ...flags,
        };
        const k = kriteriaAksesTiket({ ...p, petugasDiSatkerId: petugasDi });
        hasil.push({ p, k: k! });
      }
    }
    return hasil;
  }

  it("gerbang hanya menghitung petugas yang berlaku, aktif, dan bertugas di satkernya", async () => {
    const ids = async (satkerId: string) =>
      (await gerbangSatker(satkerId)).petugas.map((x) => x.pegawaiId).sort();
    // satkerProv: kasubLama berakhir hari ini (eksklusif), pemilikKab beralamat di satkerKab.
    expect(await ids(satkerProv)).toEqual([peg.anggotaSdm]);
    expect(await ids(satkerKab)).toEqual([peg.kasub]);
  });

  it("daftarTiket SAYA/ANTREAN setara dengan fungsi per objek", async () => {
    const tiket = await prisma.tiket.findMany({
      where: { id: { in: tiketUji } },
      select: { id: true, pemilikPegawaiId: true, satkerId: true, jalur: true, dikecualikanPegawaiIds: true },
    });
    const gerbang = new Map<string, GerbangAntrean>();
    for (const satkerId of [satkerProv, satkerKab]) {
      gerbang.set(satkerId, await gerbangSatker(satkerId));
    }
    for (const { p, k } of await pembacaUji()) {
      for (const mode of ["SAYA", "ANTREAN"] as const) {
        const { rows } = await store.daftarTiket(k, mode, {
          kelompok: "TERBUKA",
          skip: 0,
          take: 1000,
        });
        const dariDb = rows.map((r) => r.id).filter((id) => tiketUji.includes(id)).sort();
        const harapan = tiket
          .filter((t) =>
            mode === "SAYA"
              ? t.pemilikPegawaiId === p.pegawaiId
              : t.pemilikPegawaiId !== p.pegawaiId &&
                bolehMelihatTiket(t, p, gerbang.get(t.satkerId)!),
          )
          .map((t) => t.id)
          .sort();
        expect(dariDb, JSON.stringify({ p, k, mode })).toEqual(harapan);
      }
    }
  });

  it("hitungPemberitahuan setara dengan rumus spec §12", async () => {
    // Petugas satker kab membalas satu tiket SATKER milik pemilik kab.
    const target = await prisma.tiket.findFirstOrThrow({
      where: { id: { in: tiketUji }, satkerId: satkerKab, jalur: "SATKER", pemilikPegawaiId: peg.pemilikKab },
      select: { id: true },
    });
    const gerbangKab = await gerbangSatker(satkerKab);
    if (gerbangKab.petugas.some((x) => x.pegawaiId === peg.kasub)) {
      await store.tulisPadaTiketTerbuka({
        tiketId: target.id,
        penulisPegawaiId: peg.kasub,
        entri: { jenis: "PESAN", isi: "jawab" },
        set: { menungguPetugasSejak: null, aktivitasPetugasTerakhir: "now" },
        pada: new Date(),
      });
    }

    const semua = await prisma.tiket.findMany({
      select: {
        id: true,
        pemilikPegawaiId: true,
        satkerId: true,
        jalur: true,
        dikecualikanPegawaiIds: true,
        status: true,
        menungguPetugasSejak: true,
        aktivitasPemilikTerakhir: true,
        aktivitasPetugasTerakhir: true,
      },
    });
    const gerbang = new Map<string, GerbangAntrean>();
    for (const t of semua) {
      if (!gerbang.has(t.satkerId)) gerbang.set(t.satkerId, await gerbangSatker(t.satkerId));
    }
    for (const { p, k } of await pembacaUji()) {
      const bacaan = new Map(
        (
          await prisma.tiketBacaan.findMany({
            where: { pegawaiId: k.pegawaiId },
            select: { tiketId: true, terakhirDibacaPada: true },
          })
        ).map((b) => [b.tiketId, b.terakhirDibacaPada.getTime()]),
      );
      const dibaca = (id: string) => bacaan.get(id) ?? -Infinity;
      const harapan = {
        tanggapanUntukPemilik: semua.filter(
          (t) =>
            t.pemilikPegawaiId === k.pegawaiId &&
            t.aktivitasPetugasTerakhir !== null &&
            t.aktivitasPetugasTerakhir.getTime() > dibaca(t.id),
        ).length,
        menungguPenjawab: semua.filter(
          (t) =>
            bolehMenjawabTiket(t, p, gerbang.get(t.satkerId)!) &&
            t.status === "TERBUKA" &&
            t.menungguPetugasSejak !== null &&
            t.aktivitasPemilikTerakhir.getTime() > dibaca(t.id),
        ).length,
      };
      expect(await store.hitungPemberitahuan(k), JSON.stringify({ p, k })).toEqual(harapan);
    }
  });

  it("balas ∥ tutup: tidak ada PESAN sesudah entri status akhir", async () => {
    for (let i = 0; i < 20; i++) {
      const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
      await Promise.all([
        store.tulisPadaTiketTerbuka({
          tiketId: id,
          penulisPegawaiId: peg.pemilikKab,
          entri: { jenis: "PESAN", isi: `balas ${i}` },
          set: { menungguPetugasSejak: "coalesce-now", aktivitasPemilikTerakhir: "now" },
          pada: new Date(),
        }),
        store.tulisPadaTiketTerbuka({
          tiketId: id,
          penulisPegawaiId: peg.kasub,
          entri: { jenis: "PERUBAHAN_STATUS", isi: null, statusLama: "TERBUKA", statusBaru: "SELESAI" },
          set: {
            menungguPetugasSejak: null,
            aktivitasPetugasTerakhir: "now",
            status: "SELESAI",
            ditutupPada: "now",
          },
          pada: new Date(),
        }),
      ]);
      const utas = await store.muatUtas(id);
      const akhir = utas.filter((e) => e.jenis === "PERUBAHAN_STATUS");
      expect(akhir).toHaveLength(1);
      const posisiAkhir = utas.indexOf(akhir[0]);
      expect(utas.slice(posisiAkhir + 1).filter((e) => e.jenis === "PESAN")).toEqual([]);
      for (const e of utas.filter((x) => x.jenis === "PESAN")) {
        expect(e.createdAt.getTime()).toBeLessThanOrEqual(akhir[0].createdAt.getTime());
      }
    }
  });

  it("tutup ∥ tutup: tepat satu sukses", async () => {
    const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
    const tutup = () =>
      store.tulisPadaTiketTerbuka({
        tiketId: id,
        penulisPegawaiId: peg.kasub,
        entri: { jenis: "PERUBAHAN_STATUS", isi: null, statusLama: "TERBUKA", statusBaru: "SELESAI" },
        set: { menungguPetugasSejak: null, aktivitasPetugasTerakhir: "now", status: "SELESAI", ditutupPada: "now" },
        pada: new Date(),
      });
    const hasil = await Promise.all([tutup(), tutup()]);
    expect(hasil.filter((h) => h === null)).toHaveLength(1);
    expect(hasil.filter((h) => h !== null)).toHaveLength(1);
  });

  it("DIPROSES: tetap terbuka, dapat dibalas, CAS status tepat, lalu ditutup", async () => {
    const { id } = await store.buatTiket({
      laci: "PERMINTAAN",
      jenisPermintaan: "SALINAN_SK",
      judul: `${uji} diproses`,
      uraian: "Minta salinan SK",
      pemilikPegawaiId: peg.pemilikKab,
      dibuatOlehPegawaiId: peg.pemilikKab,
      satkerId: satkerKab,
      jalur: "SATKER",
      dikecualikanPegawaiIds: [],
      lampiran: [],
      pada: new Date(),
      audit: { actorUserId: "uji", action: "CREATE", before: null, after: null },
    });
    tiketUji.push(id);
    const ubah = (penulis: string, statusLama: "TERBUKA" | "DIPROSES", statusBaru: "DIPROSES" | "DIBATALKAN" | "DITOLAK") =>
      store.tulisPadaTiketTerbuka({
        tiketId: id,
        penulisPegawaiId: penulis,
        entri: { jenis: "PERUBAHAN_STATUS", isi: statusBaru === "DITOLAK" ? "Bukan wewenang" : null, statusLama, statusBaru },
        set: {
          menungguPetugasSejak: null,
          status: statusBaru,
          ...(statusBaru === "DIPROSES" ? {} : { ditutupPada: "now" as const }),
        },
        pada: new Date(),
      });

    expect(await ubah(peg.kasub, "TERBUKA", "DIPROSES")).not.toBeNull();
    expect(await prisma.tiket.findUnique({ where: { id }, select: { status: true, ditutupPada: true } })).toEqual({
      status: "DIPROSES",
      ditutupPada: null,
    });

    const balasan = await store.tulisPadaTiketTerbuka({
      tiketId: id,
      penulisPegawaiId: peg.pemilikKab,
      entri: { jenis: "PESAN", isi: "Terima kasih" },
      set: { menungguPetugasSejak: "coalesce-now", aktivitasPemilikTerakhir: "now" },
      pada: new Date(),
    });
    expect(balasan).not.toBeNull();

    // Pemilik membatalkan dari bacaan TERBUKA yang basi: kalah CAS.
    expect(await ubah(peg.pemilikKab, "TERBUKA", "DIBATALKAN")).toBeNull();

    expect(await ubah(peg.kasub, "DIPROSES", "DITOLAK")).not.toBeNull();
    const akhir = await prisma.tiket.findUnique({ where: { id }, select: { status: true, ditutupPada: true } });
    expect(akhir?.status).toBe("DITOLAK");
    expect(akhir?.ditutupPada).not.toBeNull();
    expect((await store.muatUtas(id)).map((e) => e.statusBaru ?? e.jenis)).toEqual([
      "PESAN",
      "DIPROSES",
      "PESAN",
      "DITOLAK",
    ]);
  });

  it("CHECK menolak DIPROSES pada konsultasi", async () => {
    const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
    const hasil = await prisma.tiket
      .update({ where: { id }, data: { status: "DIPROSES" } })
      .then(() => "lolos", (e: Error) => e.message);
    expect(hasil).toContain("tiket_status_sesuai_laci");
  });

  describe("lampiran R4", () => {
    const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const lampiran = (sebagian: Record<string, unknown> = {}) => ({
      namaTampil: "sk.pdf",
      mimeType: "application/pdf",
      ukuran: PDF.length,
      sha256: "a".repeat(64),
      isi: PDF,
      ...sebagian,
    });
    const balas = (tiketId: string, l: ReturnType<typeof lampiran>) =>
      store.tulisPadaTiketTerbuka({
        tiketId,
        penulisPegawaiId: peg.pemilikKab,
        entri: { jenis: "PESAN", isi: null },
        lampiran: [l],
        set: { aktivitasPemilikTerakhir: "now" },
        pada: new Date(),
      });

    it("pesan hanya-lampiran: utas memuat metadata, ambilLampiran mengembalikan bytes yang sama", async () => {
      const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const tulis = await balas(id, lampiran());
      expect(tulis).not.toBeNull();
      const entri = (await store.muatUtas(id)).find((e) => e.id === tulis!.entriId)!;
      expect(entri.isi).toBeNull();
      expect(entri.lampiran).toHaveLength(1);
      expect(entri.lampiran[0]).not.toHaveProperty("isi");
      const berkas = await store.ambilLampiran(id, entri.lampiran[0].id);
      expect(Array.from(berkas!.isi)).toEqual(Array.from(PDF));
      const lain = await buat(peg.pemilikKab, satkerKab, "SATKER");
      expect(await store.ambilLampiran(lain, entri.lampiran[0].id)).toBeNull();
    });

    it("tiga lampiran satu pesan tampil sesuai urutan unggah", async () => {
      const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const nama = ["c.pdf", "a.pdf", "b.pdf"];
      const tulis = await store.tulisPadaTiketTerbuka({
        tiketId: id,
        penulisPegawaiId: peg.pemilikKab,
        entri: { jenis: "PESAN", isi: null },
        lampiran: nama.map((namaTampil) => lampiran({ namaTampil })),
        set: { aktivitasPemilikTerakhir: "now" },
        pada: new Date(),
      });
      const entri = (await store.muatUtas(id)).find((e) => e.id === tulis!.entriId)!;
      expect(entri.lampiran.map((l) => l.namaTampil)).toEqual(nama);
    });

    it("CHECK menolak tipe di luar allowlist dan ukuran yang tidak sama dengan isi; entri ikut batal", async () => {
      const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const sebelum = (await store.muatUtas(id)).length;
      await expect(balas(id, lampiran({ mimeType: "image/gif" }))).rejects.toThrow();
      await expect(balas(id, lampiran({ ukuran: PDF.length + 1 }))).rejects.toThrow();
      expect(await store.muatUtas(id)).toHaveLength(sebelum);
    });

    it("DOCX (tipe 71 karakter) tersimpan utuh dan bisa diambil; tipe lain tetap ditolak CHECK", async () => {
      const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const id = await buat(peg.pemilikKab, satkerKab, "SATKER");
      expect((await balas(id, lampiran({ mimeType: docx, namaTampil: "usulan.docx" }))) !== null).toBe(true);
      const entri = (await store.muatUtas(id)).at(-1)!;
      expect(entri.lampiran[0]).toMatchObject({ mimeType: docx, namaTampil: "usulan.docx" });
      expect((await store.ambilLampiran(id, entri.lampiran[0].id))?.mimeType).toBe(docx);
      await expect(balas(id, lampiran({ mimeType: `${docx}.macroEnabled` }))).rejects.toThrow();
    });

    it("PERMINTAAN_SK: tiket dibuat tanpa kategori; CHECK kategori hanya untuk PERUBAHAN_DATA tetap berlaku", async () => {
      const { id } = await store.buatTiket({
        laci: "PERMINTAAN",
        jenisPermintaan: "PERMINTAAN_SK",
        judul: `${uji} permintaan sk`,
        uraian: "Mohon SK baru",
        pemilikPegawaiId: peg.pemilikKab,
        dibuatOlehPegawaiId: peg.pemilikKab,
        satkerId: satkerKab,
        jalur: "SATKER",
        dikecualikanPegawaiIds: [],
        lampiran: [],
        aktivitasPetugasTerakhir: "now",
        pada: new Date(),
        audit: { actorUserId: "uji", action: "CREATE", before: null, after: null },
      });
      tiketUji.push(id);
      await expect(
        Promise.resolve(
          prisma.$executeRawUnsafe(`UPDATE tiket SET kategori_perubahan_data = 'PRESENSI' WHERE id = $1`, id),
        ),
      ).rejects.toThrow();
    });

    it("buatTiket dengan lampiran tidak sah tidak meninggalkan tiket", async () => {
      const judul = `${uji} atomik`;
      await expect(
        store.buatTiket({
          laci: "KONSULTASI",
          judul,
          uraian: null,
          pemilikPegawaiId: peg.pemilikKab,
          dibuatOlehPegawaiId: peg.pemilikKab,
          satkerId: satkerKab,
          jalur: "SATKER",
          dikecualikanPegawaiIds: [],
          lampiran: [lampiran({ mimeType: "text/html" })],
          pada: new Date(),
          audit: { actorUserId: "uji", action: "CREATE", before: null, after: null },
        }),
      ).rejects.toThrow();
      expect(await prisma.tiket.count({ where: { judul } })).toBe(0);
    });
  });
  describe("permintaan R2", () => {
    const permintaanDari = (asalTiketId: string | null, jenis: "PERUBAHAN_DATA" | "SALINAN_SK") =>
      store.buatTiket({
        laci: "PERMINTAAN",
        jenisPermintaan: jenis,
        kategoriPerubahanData: jenis === "PERUBAHAN_DATA" ? "PRESENSI" : null,
        asalTiketId,
        judul: `${uji} permintaan`,
        uraian: "Isi uji",
        pemilikPegawaiId: peg.pemilikKab,
        dibuatOlehPegawaiId: peg.kasub,
        satkerId: satkerKab,
        jalur: "SATKER",
        dikecualikanPegawaiIds: [],
        lampiran: [],
        aktivitasPetugasTerakhir: "now",
        pada: new Date(),
        audit: { actorUserId: "uji", action: "CREATE", before: null, after: null },
      }).then(({ id }) => (tiketUji.push(id), id));

    it("buka permintaan dari konsultasi: tautan dua arah dan stempel petugas", async () => {
      const asal = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const minta = await permintaanDari(asal, "PERUBAHAN_DATA");
      const t = await store.cariTiket(minta);
      expect(t).toMatchObject({
        laci: "PERMINTAAN",
        jenisPermintaan: "PERUBAHAN_DATA",
        kategoriPerubahanData: "PRESENSI",
        asalTiketId: asal,
      });
      expect(t!.aktivitasPetugasTerakhir).not.toBeNull();
      expect((await store.muatTautan(asal)).turunan.map((x) => x.id)).toEqual([minta]);
      expect((await store.muatTautan(minta)).asal?.id).toBe(asal);
    });

    it("CHECK: DITERUSKAN hanya untuk PERUBAHAN_DATA; status sesuai laci", async () => {
      const konsultasi = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const salinan = await permintaanDari(null, "SALINAN_SK");
      // PrismaPromise lazy-thenable: `expect().rejects` Bun butuh Promise sungguhan.
      const ubah = (id: string, status: string) =>
        Promise.resolve(prisma.$executeRawUnsafe(
          `UPDATE tiket SET status = $1::"StatusTiket", ditutup_pada = now() WHERE id = $2`,
          status,
          id,
        ));
      await expect(ubah(konsultasi, "DITERUSKAN")).rejects.toThrow(/tiket_/);
      await expect(ubah(salinan, "DITERUSKAN")).rejects.toThrow(/tiket_diteruskan_hanya_perubahan_data/);
      await expect(ubah(salinan, "SELESAI")).rejects.toThrow(/tiket_status_sesuai_laci/);
      expect(await ubah(salinan, "DIKABULKAN")).toBe(1);
    });

    it("CHECK: jenis dan kategori sesuai laci; asal hanya pada permintaan", async () => {
      const konsultasi = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const lain = await buat(peg.pemilikKab, satkerKab, "SATKER");
      const set = (sql: string, ...nilai: unknown[]) => Promise.resolve(prisma.$executeRawUnsafe(sql, ...nilai));
      await expect(
        set(`UPDATE tiket SET jenis_permintaan = 'SALINAN_SK' WHERE id = $1`, konsultasi),
      ).rejects.toThrow(/tiket_jenis_sesuai_laci/);
      await expect(
        set(`UPDATE tiket SET asal_tiket_id = $1 WHERE id = $2`, lain, konsultasi),
      ).rejects.toThrow(/tiket_asal_hanya_permintaan/);
      const salinan = await permintaanDari(null, "SALINAN_SK");
      await expect(
        set(`UPDATE tiket SET kategori_perubahan_data = 'PRESENSI' WHERE id = $1`, salinan),
      ).rejects.toThrow(/tiket_kategori_sesuai_jenis/);
    });
  });
});
