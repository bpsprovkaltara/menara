import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaPembacaTiketQuery } from "@/infrastructure/database/repositories/PrismaPembacaTiketQuery";

type Role = "ADMIN" | "SUPER_ADMIN" | "PEGAWAI" | "KEPALA";
type Jenis = "PROVINSI" | "KABUPATEN" | "KOTA" | null;

interface PenggunaUji {
  activeRole?: Role;
  roles?: Role[];
  pegawaiId?: string | null;
  status?: string;
  jabatanId?: string | null;
  jenisSatker?: Jenis;
  satkerDihapus?: boolean;
  jabatanKepalaSatkerId?: string | null;
  jabatanKabagUmumId?: string | null;
  pegawaiDihapus?: boolean;
}

function baris(id: string, p: PenggunaUji = {}) {
  const pegawaiId = p.pegawaiId === undefined ? `peg-${id}` : p.pegawaiId;
  return {
    id,
    activeRole: p.activeRole ?? "PEGAWAI",
    roles: (p.roles ?? [p.activeRole ?? "PEGAWAI"]).map((role) => ({ role })),
    pegawai: pegawaiId
      ? {
          id: pegawaiId,
          unitKerjaId: `satker-${id}`,
          jabatanId: p.jabatanId ?? null,
          deletedAt: p.pegawaiDihapus ? new Date() : null,
          status: p.status ?? "AKTIF",
          unitKerja: {
            jenisSatker: p.jenisSatker === undefined ? "KABUPATEN" : p.jenisSatker,
            deletedAt: p.satkerDihapus ? new Date() : null,
            jabatanKepalaId: p.jabatanKepalaSatkerId ?? null,
            jabatanKabagUmumId: p.jabatanKabagUmumId ?? null,
          },
        }
      : null,
  };
}

function bangun(opsi: {
  user?: ReturnType<typeof baris> | null;
  users?: Array<ReturnType<typeof baris>>;
  kepalaIds?: string[];
}) {
  const userFindFirst = vi.fn(async () => opsi.user ?? null);
  const userFindMany = vi.fn(async () => opsi.users ?? []);
  const unitKerjaFindMany = vi.fn(async () =>
    (opsi.kepalaIds ?? []).map((kepalaId) => ({ kepalaId })),
  );
  const prisma = {
    user: { findFirst: userFindFirst, findMany: userFindMany },
    unitKerja: { findMany: unitKerjaFindMany },
  } as unknown as PrismaClient;
  return {
    query: new PrismaPembacaTiketQuery(prisma),
    userFindFirst,
    userFindMany,
    unitKerjaFindMany,
  };
}

describe("PrismaPembacaTiketQuery.muatPembaca", () => {
  it("select tidak memuat password, nip, atau email dan tidak memakai include", async () => {
    const w = bangun({ user: baris("u1") });
    await w.query.muatPembaca("u1");
    for (const panggilan of [w.userFindFirst, w.unitKerjaFindMany]) {
      for (const [arg] of panggilan.mock.calls as unknown as unknown[][]) {
        const teks = JSON.stringify(arg);
        assert.doesNotMatch(teks, /password|"nip"|email|"include"/);
      }
    }
  });

  it("user tidak ada, nonaktif, atau terhapus: semua null/false", async () => {
    const w = bangun({ user: null });
    const hasil = await w.query.muatPembaca("tidak-ada");
    assert.deepEqual(hasil, {
      pegawaiId: null,
      satkerId: null,
      adminProvinsi: false,
      superAdmin: false,
      kepalaSatker: false,
      kepalaBagianUmum: false,
    });
    // Filter user aktif dan belum terhapus ada di where.
    const where = JSON.stringify((w.userFindFirst.mock.calls as unknown as unknown[][])[0][0]);
    assert.match(where, /"isActive":true/);
    assert.match(where, /"deletedAt":null/);
  });

  it("pegawai terhapus atau akun tanpa pegawai: pegawaiId null", async () => {
    for (const user of [
      baris("u", { pegawaiDihapus: true }),
      baris("u", { pegawaiId: null }),
    ]) {
      const hasil = await bangun({ user }).query.muatPembaca("u");
      assert.equal(hasil.pegawaiId, null);
      assert.equal(hasil.adminProvinsi, false);
    }
  });

  it("pegawai CUTI tetap punya pegawaiId (status tidak difilter)", async () => {
    const hasil = await bangun({ user: baris("u", { status: "CUTI" }) }).query.muatPembaca("u");
    assert.equal(hasil.pegawaiId, "peg-u");
  });

  it("superAdmin dari UserRole walau activeRole ADMIN", async () => {
    const hasil = await bangun({
      user: baris("u", { activeRole: "ADMIN", roles: ["ADMIN", "SUPER_ADMIN"], jenisSatker: "PROVINSI" }),
    }).query.muatPembaca("u");
    assert.equal(hasil.superAdmin, true);
    assert.equal(hasil.adminProvinsi, true);
  });

  it("adminProvinsi: ADMIN di satker KABUPATEN false, di PROVINSI true, PEGAWAI di PROVINSI false", async () => {
    const q = (p: PenggunaUji) => bangun({ user: baris("u", p) }).query.muatPembaca("u");
    assert.equal((await q({ activeRole: "ADMIN", jenisSatker: "KABUPATEN" })).adminProvinsi, false);
    assert.equal((await q({ activeRole: "ADMIN", jenisSatker: "PROVINSI" })).adminProvinsi, true);
    assert.equal((await q({ activeRole: "PEGAWAI", roles: ["ADMIN", "PEGAWAI"], jenisSatker: "PROVINSI" })).adminProvinsi, false);
    assert.equal((await q({ activeRole: "ADMIN", jenisSatker: "PROVINSI", satkerDihapus: true })).adminProvinsi, false);
  });

  it("kepalaSatker lewat kepalaId saja, atau lewat jabatanKepalaId saja", async () => {
    const lewatKepalaId = await bangun({ user: baris("u"), kepalaIds: ["peg-u"] }).query.muatPembaca("u");
    assert.equal(lewatKepalaId.kepalaSatker, true);
    const lewatJabatan = await bangun({
      user: baris("u", { jabatanId: "jab-kepala", jabatanKepalaSatkerId: "jab-kepala" }),
    }).query.muatPembaca("u");
    assert.equal(lewatJabatan.kepalaSatker, true);
    const bukan = await bangun({
      user: baris("u", { jabatanId: "jab-staf", jabatanKepalaSatkerId: "jab-kepala" }),
    }).query.muatPembaca("u");
    assert.equal(bukan.kepalaSatker, false);
  });

  it("kepalaBagianUmum: jabatan sama dengan pilihan satker PROVINSI; bukan di kabupaten", async () => {
    const q = (p: PenggunaUji) => bangun({ user: baris("u", p) }).query.muatPembaca("u");
    assert.equal((await q({ jabatanId: "jab-kabag", jenisSatker: "PROVINSI", jabatanKabagUmumId: "jab-kabag" })).kepalaBagianUmum, true);
    assert.equal((await q({ jabatanId: "jab-kabag", jenisSatker: "KABUPATEN", jabatanKabagUmumId: "jab-kabag" })).kepalaBagianUmum, false);
    assert.equal((await q({ jabatanId: "jab-lain", jenisSatker: "PROVINSI", jabatanKabagUmumId: "jab-kabag" })).kepalaBagianUmum, false);
  });

  it("kepalaBagianUmum: belum dipilih berarti tidak ada yang dikenali dan tidak galat", async () => {
    const hasil = await bangun({
      user: baris("u", { jabatanId: "jab-kabag", jenisSatker: "PROVINSI", jabatanKabagUmumId: null }),
    }).query.muatPembaca("u");
    assert.equal(hasil.kepalaBagianUmum, false);
  });

  it("tidak membaca tabel tim untuk penanda ini", async () => {
    const w = bangun({ user: baris("u", { jabatanId: "j", jenisSatker: "PROVINSI", jabatanKabagUmumId: "j" }) });
    // prisma tiruan tidak punya tabel tim: pembacaan tim akan melempar.
    assert.equal((await w.query.muatPembaca("u")).kepalaBagianUmum, true);
  });
});

describe("PrismaPembacaTiketQuery.muatKandidatPenjawab", () => {
  it("memaksa adminProvinsi true bagi pemilik UserRole ADMIN provinsi walau activeRole PEGAWAI", async () => {
    const w = bangun({
      users: [
        baris("adm", { activeRole: "PEGAWAI", roles: ["ADMIN", "PEGAWAI"], jenisSatker: "PROVINSI" }),
      ],
    });
    const hasil = await w.query.muatKandidatPenjawab([]);
    assert.equal(hasil.length, 1);
    assert.equal(hasil[0].adminProvinsi, true);
    assert.equal(hasil[0].pegawaiId, "peg-adm");
  });

  it("petugas tanpa peran ADMIN tidak mendapat adminProvinsi", async () => {
    const w = bangun({ users: [baris("ptg", { jenisSatker: "KABUPATEN" })] });
    const hasil = await w.query.muatKandidatPenjawab(["peg-ptg"]);
    assert.deepEqual(hasil.map((h) => [h.pegawaiId, h.adminProvinsi]), [["peg-ptg", false]]);
  });

  it("flag tertutup tetap diturunkan: ADMIN yang juga Kepala tidak dibuka", async () => {
    const w = bangun({
      users: [baris("adm", { roles: ["ADMIN"], jenisSatker: "PROVINSI" })],
      kepalaIds: ["peg-adm"],
    });
    const [kandidat] = await w.query.muatKandidatPenjawab([]);
    assert.equal(kandidat.adminProvinsi, true);
    assert.equal(kandidat.kepalaSatker, true);
  });

  it("menggabungkan petugas dan ADMIN tanpa duplikat, dan melewati akun tanpa pegawai", async () => {
    const adm = baris("adm", { roles: ["ADMIN"], jenisSatker: "PROVINSI" });
    const w = bangun({
      users: [adm, adm, baris("kosong", { pegawaiId: null })],
    });
    const hasil = await w.query.muatKandidatPenjawab(["peg-adm"]);
    assert.deepEqual(hasil.map((h) => h.pegawaiId), ["peg-adm"]);
  });

  it("select tidak memuat password, nip, atau email", async () => {
    const w = bangun({ users: [] });
    await w.query.muatKandidatPenjawab(["p1"]);
    for (const [arg] of w.userFindMany.mock.calls as unknown as unknown[][]) {
      assert.doesNotMatch(JSON.stringify(arg), /password|"nip"|email|"include"/);
    }
  });
});
