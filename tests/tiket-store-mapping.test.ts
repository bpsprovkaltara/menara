import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import type { KriteriaAksesTiket } from "@/core/services/akses-tiket";
import {
  PrismaTiketStore,
  petakanWhereAkses,
} from "@/infrastructure/database/repositories/PrismaTiketStore";

const kriteria = (sebagian: Partial<KriteriaAksesTiket> = {}): KriteriaAksesTiket => ({
  pegawaiId: "peg-1",
  tertutup: false,
  adminProvinsi: false,
  petugasDiSatkerId: null,
  ...sebagian,
});

describe("petakanWhereAkses", () => {
  it("SAYA: hanya milik sendiri", () => {
    assert.deepEqual(petakanWhereAkses(kriteria(), "SAYA"), { pemilikPegawaiId: "peg-1" });
  });

  it("ANTREAN tertutup: null (hasil kosong tanpa query)", () => {
    assert.equal(petakanWhereAkses(kriteria({ tertutup: true, adminProvinsi: true }), "ANTREAN"), null);
  });

  it("ANTREAN tanpa cabang (bukan admin, bukan petugas): null", () => {
    assert.equal(petakanWhereAkses(kriteria(), "ANTREAN"), null);
  });

  it("ANTREAN petugas satker: hanya jalur SATKER di satkernya", () => {
    assert.deepEqual(petakanWhereAkses(kriteria({ petugasDiSatkerId: "kab" }), "ANTREAN"), {
      pemilikPegawaiId: { not: "peg-1" },
      OR: [{ jalur: "SATKER", satkerId: "kab" }],
    });
  });

  it("ANTREAN ADMIN provinsi tanpa satker petugas: tidak ada kunci satkerId di cabang PROVINSI", () => {
    const where = petakanWhereAkses(kriteria({ adminProvinsi: true }), "ANTREAN");
    assert.deepEqual(where, {
      pemilikPegawaiId: { not: "peg-1" },
      OR: [
        { jalur: "SATKER" },
        {
          jalur: "PROVINSI",
          NOT: { dikecualikanPegawaiIds: { has: "peg-1" } },
        },
      ],
    });
    const cabangProvinsi = (where as { OR: object[] }).OR[1];
    assert.equal("satkerId" in cabangProvinsi, false);
  });

  it("ANTREAN ADMIN provinsi yang juga petugas: mengecualikan satker petugasnya di jalur PROVINSI", () => {
    const where = petakanWhereAkses(
      kriteria({ adminProvinsi: true, petugasDiSatkerId: "prov" }),
      "ANTREAN",
    );
    assert.deepEqual(where, {
      pemilikPegawaiId: { not: "peg-1" },
      OR: [
        { jalur: "SATKER" },
        { jalur: "SATKER", satkerId: "prov" },
        {
          jalur: "PROVINSI",
          NOT: { dikecualikanPegawaiIds: { has: "peg-1" } },
          satkerId: { not: "prov" },
        },
      ],
    });
  });
});

function bangunPrisma() {
  const urutan: string[] = [];
  const rekam = <T,>(nama: string, nilai: T) =>
    vi.fn(async () => {
      urutan.push(nama);
      return nilai;
    });
  const tx = {
    tiket: {
      create: rekam("tiket.create", { id: "t-baru" }),
      updateMany: rekam("tiket.updateMany", { count: 1 }),
    },
    tiketEntri: { create: rekam("tiketEntri.create", { id: "e-baru" }) },
    tiketLampiran: { createMany: rekam("tiketLampiran.createMany", { count: 1 }) },
    tiketBacaan: { upsert: rekam("tiketBacaan.upsert", {}) },
    auditLog: { create: rekam("auditLog.create", {}) },
  };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    $queryRaw: vi.fn(async () => [{ tanggapan: 2, menunggu: 3 }]),
  } as unknown as PrismaClient;
  return { prisma, tx, urutan, store: new PrismaTiketStore(prisma) };
}

const PADA = new Date("2026-10-15T03:00:00Z");

describe("PrismaTiketStore.buatTiket", () => {
  it("menulis tiket, entri pertama, bacaan pembuat, dan audit dalam satu transaksi", async () => {
    const w = bangunPrisma();
    const hasil = await w.store.buatTiket({
      laci: "KONSULTASI",
      judul: "Judul",
      uraian: "Isi",
      pemilikPegawaiId: "pemilik",
      dibuatOlehPegawaiId: "pemilik",
      satkerId: "kab",
      jalur: "SATKER",
      dikecualikanPegawaiIds: [],
      lampiran: [],
      pada: PADA,
      audit: {
        actorUserId: "u1",
        action: "CREATE",
        before: null,
        after: { laci: "KONSULTASI", jenisPermintaan: null },
      },
    });
    assert.deepEqual(hasil, { id: "t-baru" });
    assert.deepEqual(w.urutan, [
      "tiket.create",
      "tiketEntri.create",
      "tiketBacaan.upsert",
      "auditLog.create",
    ]);
    assert.equal((w.prisma.$transaction as unknown as { mock: { calls: unknown[] } }).mock.calls.length, 1);
    const auditData = (w.tx.auditLog.create.mock.calls as unknown as Array<[{ data: Record<string, unknown> }]>)[0][0].data;
    assert.deepEqual(auditData.after, { laci: "KONSULTASI", jenisPermintaan: null });
    assert.equal(auditData.catatan, null);
    assert.equal(auditData.entity, "tiket");
    assert.equal(auditData.actorId, "u1");
    const tiketData = (w.tx.tiket.create.mock.calls as unknown as Array<[{ data: Record<string, unknown> }]>)[0][0].data;
    assert.equal(tiketData.jenisPermintaan, null);
    assert.equal(tiketData.aktivitasPetugasTerakhir, null);
  });

  it("R2: permintaan dari konsultasi menyimpan jenis, kategori, asal, dan stempel petugas", async () => {
    const w = bangunPrisma();
    await w.store.buatTiket({
      laci: "PERMINTAAN",
      jenisPermintaan: "PERUBAHAN_DATA",
      kategoriPerubahanData: "PRESENSI",
      asalTiketId: "asal",
      aktivitasPetugasTerakhir: "now",
      judul: "Judul",
      uraian: "Isi",
      pemilikPegawaiId: "pemilik",
      dibuatOlehPegawaiId: "ptg",
      satkerId: "kab",
      jalur: "SATKER",
      dikecualikanPegawaiIds: [],
      lampiran: [],
      pada: PADA,
      audit: { actorUserId: "u1", action: "CREATE", before: null, after: { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" } },
    });
    const tiketData = (w.tx.tiket.create.mock.calls as unknown as Array<[{ data: Record<string, unknown> }]>)[0][0].data;
    assert.equal(tiketData.laci, "PERMINTAAN");
    assert.equal(tiketData.jenisPermintaan, "PERUBAHAN_DATA");
    assert.equal(tiketData.kategoriPerubahanData, "PRESENSI");
    assert.equal(tiketData.asalTiketId, "asal");
    assert.equal(tiketData.aktivitasPetugasTerakhir, PADA);
    // Bacaan untuk pembuat (penjawab), bukan pemilik: pemilik tetap diberi tahu.
    const bacaan = (w.tx.tiketBacaan.upsert.mock.calls as unknown as Array<[{ create: Record<string, unknown> }]>)[0][0].create;
    assert.equal(bacaan.pegawaiId, "ptg");
  });
});

const LAMPIRAN = {
  namaTampil: "sk.pdf",
  mimeType: "application/pdf",
  ukuran: 5,
  sha256: "a".repeat(64),
  isi: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
};

function dataLampiran(w: ReturnType<typeof bangunPrisma>) {
  return (w.tx.tiketLampiran.createMany.mock.calls as unknown as Array<[{ data: unknown[] }]>)[0][0].data;
}

describe("PrismaTiketStore lampiran", () => {
  const buat = {
    laci: "KONSULTASI" as const,
    judul: "Judul",
    uraian: null,
    pemilikPegawaiId: "pemilik",
    dibuatOlehPegawaiId: "pemilik",
    satkerId: "kab",
    jalur: "SATKER" as const,
    dikecualikanPegawaiIds: [],
    lampiran: [LAMPIRAN],
    pada: PADA,
    audit: { actorUserId: "u1", action: "CREATE" as const, before: null, after: null },
  };

  it("buatTiket: lampiran ditulis sesudah entri pembuka, di transaksi yang sama", async () => {
    const w = bangunPrisma();
    await w.store.buatTiket(buat);
    assert.deepEqual(w.urutan, [
      "tiket.create",
      "tiketEntri.create",
      "tiketLampiran.createMany",
      "tiketBacaan.upsert",
      "auditLog.create",
    ]);
    assert.deepEqual(dataLampiran(w), [{ tiketId: "t-baru", entriId: "e-baru", urutan: 0, ...LAMPIRAN }]);
  });

  it("urutan lampiran = urutan unggah (created_at satu transaksi selalu seri)", async () => {
    const w = bangunPrisma();
    const tiga = ["a.pdf", "b.pdf", "c.pdf"].map((namaTampil) => ({ ...LAMPIRAN, namaTampil }));
    await w.store.buatTiket({ ...buat, lampiran: tiga });
    assert.deepEqual(
      (dataLampiran(w) as Array<{ namaTampil: string; urutan: number }>).map((l) => [l.namaTampil, l.urutan]),
      [["a.pdf", 0], ["b.pdf", 1], ["c.pdf", 2]],
    );
  });

  it("buatTiket tanpa lampiran: createMany tidak dipanggil", async () => {
    const w = bangunPrisma();
    await w.store.buatTiket({ ...buat, uraian: "Isi", lampiran: [] });
    assert.equal(w.tx.tiketLampiran.createMany.mock.calls.length, 0);
  });

  it("tulisPadaTiketTerbuka: lampiran menempel pada entri baru; kalah CAS tidak menulis lampiran", async () => {
    const tulis = {
      tiketId: "t1",
      penulisPegawaiId: "peg-1",
      entri: { jenis: "PESAN" as const, isi: null },
      lampiran: [LAMPIRAN],
      set: { aktivitasPemilikTerakhir: "now" as const },
      pada: PADA,
    };
    const w = bangunPrisma();
    await w.store.tulisPadaTiketTerbuka(tulis);
    assert.deepEqual(w.urutan, [
      "tiket.updateMany",
      "tiketEntri.create",
      "tiketLampiran.createMany",
      "tiketBacaan.upsert",
    ]);
    assert.deepEqual(dataLampiran(w), [{ tiketId: "t1", entriId: "e-baru", urutan: 0, ...LAMPIRAN }]);

    const kalah = bangunPrisma();
    kalah.tx.tiket.updateMany.mockImplementationOnce(async () => ({ count: 0 }));
    assert.equal(await kalah.store.tulisPadaTiketTerbuka(tulis), null);
    assert.equal(kalah.tx.tiketLampiran.createMany.mock.calls.length, 0);
  });

  it("muatUtas memuat metadata lampiran tanpa isi berkas", async () => {
    const findMany = vi.fn(async () => [
      {
        id: "e1",
        jenis: "PESAN",
        isi: null,
        statusLama: null,
        statusBaru: null,
        createdAt: PADA,
        pengirim: { id: "p1", namaLengkap: "Ani" },
        lampiran: [{ id: "l1", namaTampil: "sk.pdf", mimeType: "application/pdf", ukuran: 5 }],
      },
    ]);
    const prisma = { tiketEntri: { findMany } } as unknown as PrismaClient;
    const utas = await new PrismaTiketStore(prisma).muatUtas("t1");
    const [{ select, orderBy }] = findMany.mock.calls[0] as unknown as [
      { select: { lampiran: { select: object; orderBy: unknown } }; orderBy: unknown },
    ];
    assert.deepEqual(select.lampiran.select, { id: true, namaTampil: true, mimeType: true, ukuran: true });
    assert.deepEqual(orderBy, { urutan: "asc" });
    assert.deepEqual(select.lampiran.orderBy, { urutan: "asc" });
    assert.deepEqual(utas[0].lampiran, [{ id: "l1", namaTampil: "sk.pdf", mimeType: "application/pdf", ukuran: 5 }]);
  });

  it("ambilLampiran mencocokkan id dan tiketId sekaligus, dan memuat isi", async () => {
    const findFirst = vi.fn(async () => null);
    const prisma = { tiketLampiran: { findFirst } } as unknown as PrismaClient;
    assert.equal(await new PrismaTiketStore(prisma).ambilLampiran("t1", "l1"), null);
    const [{ where, select }] = findFirst.mock.calls[0] as unknown as [{ where: object; select: Record<string, unknown> }];
    assert.deepEqual(where, { id: "l1", tiketId: "t1" });
    assert.equal(select.isi, true);
  });
});

describe("PrismaTiketStore.tulisPadaTiketTerbuka", () => {
  const masukan = {
    tiketId: "t1",
    penulisPegawaiId: "peg-1",
    entri: { jenis: "PESAN" as const, isi: "halo" },
    set: { menungguPetugasSejak: null, aktivitasPetugasTerakhir: "now" as const },
    pada: PADA,
    audit: {
      actorUserId: "u1",
      action: "STATUS" as const,
      before: { status: "TERBUKA" },
      after: { status: "SELESAI" },
    },
  };

  it("kalah CAS (count 0): null tanpa menulis entri atau audit", async () => {
    const w = bangunPrisma();
    w.tx.tiket.updateMany.mockImplementationOnce(async () => ({ count: 0 }));
    assert.equal(await w.store.tulisPadaTiketTerbuka(masukan), null);
    assert.equal(w.tx.tiketEntri.create.mock.calls.length, 0);
    assert.equal(w.tx.auditLog.create.mock.calls.length, 0);
  });

  it("CAS lolos: updateMany lebih dulu, lalu entri, bacaan, audit", async () => {
    const w = bangunPrisma();
    const hasil = await w.store.tulisPadaTiketTerbuka(masukan);
    assert.deepEqual(hasil, { entriId: "e-baru" });
    assert.deepEqual(w.urutan, [
      "tiket.updateMany",
      "tiketEntri.create",
      "tiketBacaan.upsert",
      "auditLog.create",
    ]);
    const [{ where, data }] = w.tx.tiket.updateMany.mock.calls[0] as unknown as [
      { where: Record<string, unknown>; data: Record<string, unknown> },
    ];
    assert.deepEqual(where, { id: "t1", status: { in: ["TERBUKA", "DIPROSES"] } });
    assert.equal(data.menungguPetugasSejak, null);
    assert.equal(data.aktivitasPetugasTerakhir, PADA);
  });

  it("perubahan status: CAS memakai status lama yang tepat", async () => {
    const w = bangunPrisma();
    await w.store.tulisPadaTiketTerbuka({
      ...masukan,
      entri: { jenis: "PERUBAHAN_STATUS", isi: null, statusLama: "TERBUKA", statusBaru: "DIBATALKAN" },
    });
    const [{ where }] = w.tx.tiket.updateMany.mock.calls[0] as unknown as [{ where: unknown }];
    assert.deepEqual(where, { id: "t1", status: "TERBUKA" });
  });

  it("coalesce-now: updateMany kedua hanya mengisi bila masih null", async () => {
    const w = bangunPrisma();
    await w.store.tulisPadaTiketTerbuka({
      ...masukan,
      set: { menungguPetugasSejak: "coalesce-now", aktivitasPemilikTerakhir: "now" },
      audit: undefined,
    });
    const panggilan = w.tx.tiket.updateMany.mock.calls as unknown as Array<[{ where: object; data: Record<string, unknown> }]>;
    assert.equal(panggilan.length, 2);
    assert.equal("menungguPetugasSejak" in panggilan[0][0].data, false);
    assert.deepEqual(panggilan[1][0].where, { id: "t1", menungguPetugasSejak: null });
    assert.deepEqual(panggilan[1][0].data, { menungguPetugasSejak: PADA });
  });

  it("tanpa audit: auditLog tidak ditulis", async () => {
    const w = bangunPrisma();
    await w.store.tulisPadaTiketTerbuka({ ...masukan, audit: undefined });
    assert.equal(w.tx.auditLog.create.mock.calls.length, 0);
  });

  it("tidak pernah mengubah kolom identitas tiket", async () => {
    const w = bangunPrisma();
    await w.store.tulisPadaTiketTerbuka(masukan);
    const [{ data }] = w.tx.tiket.updateMany.mock.calls[0] as unknown as [{ data: Record<string, unknown> }];
    for (const kolom of ["jalur", "dikecualikanPegawaiIds", "satkerId", "pemilikPegawaiId", "dibuatOlehPegawaiId"]) {
      assert.equal(kolom in data, false, kolom);
    }
  });
});

describe("PrismaTiketStore.hitungPemberitahuan", () => {
  function sql(prismaMock: PrismaClient) {
    const panggilan = (prismaMock.$queryRaw as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    return panggilan[0][0] as { strings: string[]; values: unknown[] };
  }

  it("memakai SQL berparameter dan IS DISTINCT FROM untuk ADMIN provinsi petugas", async () => {
    const w = bangunPrisma();
    const hasil = await w.store.hitungPemberitahuan(
      kriteria({ adminProvinsi: true, petugasDiSatkerId: "prov" }),
    );
    assert.deepEqual(hasil, { tanggapanUntukPemilik: 2, menungguPenjawab: 3 });
    const { strings, values } = sql(w.prisma);
    assert.ok(values.includes("peg-1"));
    assert.ok(values.includes("prov"));
    assert.match(strings.join(" "), /IS DISTINCT FROM/);
  });

  it("petugasDiSatkerId null: tidak ada perbandingan satker dengan NULL", async () => {
    const w = bangunPrisma();
    await w.store.hitungPemberitahuan(kriteria({ adminProvinsi: true }));
    const { strings, values } = sql(w.prisma);
    assert.doesNotMatch(strings.join(" "), /satker_id\s*=\s*NULL/i);
    assert.equal(values.includes(null), false);
  });

  it("tertutup: hanya hitung tanggapan untuk pemilik, antrean selalu 0 tanpa nilai satker", async () => {
    const w = bangunPrisma();
    await w.store.hitungPemberitahuan(kriteria({ tertutup: true, adminProvinsi: true, petugasDiSatkerId: "prov" }));
    const { strings, values } = sql(w.prisma);
    assert.equal(values.includes("prov"), false);
    assert.match(strings.join(" "), /FALSE/);
  });
});

describe("PrismaTiketStore.daftarTiket", () => {
  it("memilih nama pemilik dan nama satker saja dari relasi", async () => {
    const findMany = vi.fn(async () => [
      { id: "t1", pemilik: { namaLengkap: "Ani" }, satker: { name: "BPS Kabupaten Nunukan" } },
    ]);
    const count = vi.fn(async () => 1);
    const prisma = { tiket: { findMany, count } } as unknown as PrismaClient;
    const hasil = await new PrismaTiketStore(prisma).daftarTiket(kriteria(), "SAYA", {
      kelompok: "TERBUKA",
      skip: 0,
      take: 20,
    });
    const [{ select, where, orderBy }] = findMany.mock.calls[0] as unknown as [
      { select: { pemilik: unknown; satker: unknown }; where: unknown; orderBy: unknown },
    ];
    assert.deepEqual(select.pemilik, { select: { namaLengkap: true } });
    assert.deepEqual(select.satker, { select: { name: true } });
    assert.deepEqual(hasil.rows, [
      { id: "t1", pemilikNama: "Ani", satkerNama: "BPS Kabupaten Nunukan" },
    ]);
    assert.deepEqual(where, { pemilikPegawaiId: "peg-1", status: { in: ["TERBUKA", "DIPROSES"] } });
    assert.deepEqual(orderBy, [{ updatedAt: "desc" }]);
  });

  it("ANTREAN tertutup: kosong tanpa query", async () => {
    const findMany = vi.fn();
    const prisma = { tiket: { findMany, count: vi.fn() } } as unknown as PrismaClient;
    const hasil = await new PrismaTiketStore(prisma).daftarTiket(
      kriteria({ tertutup: true }),
      "ANTREAN",
      { kelompok: "TERBUKA", skip: 0, take: 20 },
    );
    assert.deepEqual(hasil, { rows: [], total: 0 });
    assert.equal(findMany.mock.calls.length, 0);
  });

  it("kelompok DITUTUP memfilter status selain TERBUKA dan DIPROSES, ANTREAN urut tertua dulu", async () => {
    const findMany = vi.fn(async () => []);
    const prisma = { tiket: { findMany, count: vi.fn(async () => 0) } } as unknown as PrismaClient;
    await new PrismaTiketStore(prisma).daftarTiket(
      kriteria({ petugasDiSatkerId: "kab" }),
      "ANTREAN",
      { kelompok: "DITUTUP", skip: 20, take: 20 },
    );
    const [{ where, orderBy, skip, take }] = findMany.mock.calls[0] as unknown as [
      { where: Record<string, unknown>; orderBy: unknown; skip: number; take: number },
    ];
    assert.deepEqual(where.status, { notIn: ["TERBUKA", "DIPROSES"] });
    assert.deepEqual(orderBy, [{ menungguPetugasSejak: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }]);
    assert.equal(skip, 20);
    assert.equal(take, 20);
  });
});
