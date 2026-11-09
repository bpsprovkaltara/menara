/**
 * Perjalanan pengelolaan pegawai: kepala merekomendasikan pegawai di unitnya
 * lewat POST /api/v1/rekomendasi, dan barisnya tersimpan. Guard HTTP sungguhan
 * (bukan mock) menolak tanpa sesi, peran PEGAWAI, serta baca/tulis id unit lain.
 * `auth` saja yang diganti, supaya sesi tidak lewat cookie NextAuth.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import type { Session } from "next-auth";
import { PrismaPg } from "@prisma/adapter-pg";
import { AppRole, PrismaClient } from "@/generated/prisma/client";
import { AKUN_UJI, akunWorker } from "../prisma/akun-uji";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";

vi.mock("@/infrastructure/auth", () => ({ auth: vi.fn() }));

const databaseUrl = safeTestDatabaseUrl();
const runId = randomBytes(8).toString("hex");
const dasarKepala = AKUN_UJI.find((akun) => akun.email === "kepala@test.local")!;
const dasarPegawai = AKUN_UJI.find((akun) => akun.email === "pegawai@test.local")!;
const akunKepala = akunWorker(dasarKepala, { runId, worker: "kepala" });
const akunPegawai = akunWorker(dasarPegawai, { runId, worker: "pegawai" });

const unitA = randomUUID();
const unitB = randomUUID();
const pegawaiKepala = randomUUID();
const pegawaiTarget = randomUUID();
const pegawaiLain = randomUUID();
const idRahasia = randomUUID();
const PERIODE = "2026-11";
const CATATAN_TERSIMPAN = "layak-mutasi-sintetis";
const CATATAN_RAHASIA = "rahasia-unit-lain";
const NAMA_RAHASIA = "Rahasia Unit Lain";

/** Peran di objek sesi sengaja PEGAWAI. Guard membaca ulang peran dari database. */
function sesiPeranDiabaikan(id: string, email: string, name: string, pegawaiId: string | null): Session {
  return {
    expires: "2099-01-01T00:00:00.000Z",
    user: { id, email, name, role: AppRole.PEGAWAI, roles: [AppRole.PEGAWAI], pegawaiId },
  };
}

function permintaan(method: string, url: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
}

function tubuhRekomendasi(pegawaiId: string, catatan: string) {
  return { pegawaiId, periode: PERIODE, modul: "MUTASI", catatan };
}

describe.runIf(databaseUrl)("perjalanan rekomendasi pegawai", () => {
  let prisma: PrismaClient;
  let mockedAuth: Mock<() => Promise<Session | null>>;
  let kirim: (req: NextRequest) => Promise<Response>;
  let daftar: (req: NextRequest) => Promise<Response>;
  let hapus: (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
  const databaseUrlAwal = process.env.DATABASE_URL;

  function lepasKlienBersama() {
    delete (globalThis as { prisma?: PrismaClient }).prisma;
  }

  async function jumlahCatatan(catatan: string) {
    return prisma.rekomendasiKepala.count({ where: { catatan, deletedAt: null } });
  }

  beforeAll(async () => {
    // Handler memakai singleton. Cache globalThis dilepas dulu agar koneksinya
    // ke DB uji, bukan klien yang ditinggalkan berkas lain.
    process.env.DATABASE_URL = databaseUrl!;
    lepasKlienBersama();
    vi.resetModules();
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    const authMod = await import("@/infrastructure/auth");
    const daftarRoute = await import("../src/app/api/v1/rekomendasi/route");
    const hapusRoute = await import("../src/app/api/v1/rekomendasi/[id]/route");
    mockedAuth = authMod.auth as unknown as Mock<() => Promise<Session | null>>;
    kirim = daftarRoute.POST;
    daftar = daftarRoute.GET;
    hapus = hapusRoute.DELETE;

    const tanda = runId.slice(0, 8);
    await prisma.unitKerja.createMany({
      data: [
        { id: unitA, code: `t06a-${tanda}`, name: `Unit A ${tanda}` },
        { id: unitB, code: `t06b-${tanda}`, name: `Unit B ${tanda}` },
      ],
    });
    await prisma.pegawai.createMany({
      data: [
        {
          id: pegawaiKepala,
          unitKerjaId: unitA,
          nip: `t06-kepala-${tanda}`,
          namaLengkap: `Kepala ${tanda}`,
          email: `kepala.${tanda}@uji.invalid`,
          jabatan: "Kepala",
          jenisJabatan: "PELAKSANA",
          golongan: "III/a",
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
        {
          id: pegawaiTarget,
          unitKerjaId: unitA,
          nip: `t06-target-${tanda}`,
          namaLengkap: `Target ${tanda}`,
          email: `target.${tanda}@uji.invalid`,
          jabatan: "Statistisi",
          jenisJabatan: "PELAKSANA",
          golongan: "III/a",
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
        {
          id: pegawaiLain,
          unitKerjaId: unitB,
          nip: `t06-lain-${tanda}`,
          namaLengkap: NAMA_RAHASIA,
          email: `lain.${tanda}@uji.invalid`,
          jabatan: "Statistisi",
          jenisJabatan: "PELAKSANA",
          golongan: "III/a",
          tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
        },
      ],
    });
    await prisma.unitKerja.update({ where: { id: unitA }, data: { kepalaId: pegawaiKepala } });
    await prisma.user.createMany({
      data: [
        {
          id: akunKepala.id,
          email: akunKepala.email,
          name: akunKepala.nama,
          password: "bukan-sandi-login",
          isActive: true,
          activeRole: AppRole.KEPALA,
          pegawaiId: pegawaiKepala,
        },
        {
          id: akunPegawai.id,
          email: akunPegawai.email,
          name: akunPegawai.nama,
          password: "bukan-sandi-login",
          isActive: true,
          activeRole: AppRole.PEGAWAI,
        },
      ],
    });
    await prisma.rekomendasiKepala.create({
      data: {
        id: idRahasia,
        pegawaiId: pegawaiLain,
        periode: PERIODE,
        modul: "MUTASI",
        pengusulId: pegawaiKepala,
        catatan: CATATAN_RAHASIA,
      },
    });
  });

  afterAll(async () => {
    try {
      if (typeof prisma === "undefined") return;
      const pegawaiIds = [pegawaiKepala, pegawaiTarget, pegawaiLain];
      const baris = await prisma.rekomendasiKepala.findMany({
        where: { pegawaiId: { in: pegawaiIds } },
        select: { id: true },
      });
      const ids = baris.map((barisRekomendasi) => barisRekomendasi.id);
      if (ids.length > 0) {
        await prisma.auditLog.deleteMany({
          where: { entity: "rekomendasi_kepala", entityId: { in: ids } },
        });
        await prisma.rekomendasiKepala.deleteMany({ where: { id: { in: ids } } });
      }
      await prisma.user.deleteMany({ where: { id: { in: [akunKepala.id, akunPegawai.id] } } });
      await prisma.unitKerja.updateMany({
        where: { id: { in: [unitA, unitB] } },
        data: { kepalaId: null },
      });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [unitA, unitB] } } });
      await prisma.$disconnect();
      const bersama = (globalThis as { prisma?: PrismaClient }).prisma;
      if (bersama && bersama !== prisma) await bersama.$disconnect();
    } finally {
      lepasKlienBersama();
      vi.resetModules();
      if (databaseUrlAwal === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = databaseUrlAwal;
    }
  });

  it("menyimpan rekomendasi mutasi pegawai di unit kepala", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunKepala.id, akunKepala.email, akunKepala.nama, pegawaiKepala));
    const res = await kirim(
      permintaan("POST", "http://localhost/api/v1/rekomendasi", tubuhRekomendasi(pegawaiTarget, CATATAN_TERSIMPAN)),
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({
      success: true,
      data: { catatan: CATATAN_TERSIMPAN, pegawaiId: pegawaiTarget },
    });
    expect(await jumlahCatatan(CATATAN_TERSIMPAN)).toBe(1);

    const baca = await daftar(
      permintaan(
        "GET",
        `http://localhost/api/v1/rekomendasi?pegawaiId=${pegawaiTarget}&periode=${PERIODE}&modul=MUTASI`,
      ),
    );
    const daftarBody = await baca.json();
    expect(baca.status).toBe(200);
    expect(daftarBody).toMatchObject({ success: true });
    expect(daftarBody.data).toEqual([
      expect.objectContaining({
        pegawaiId: pegawaiTarget,
        pemberi: [expect.objectContaining({ catatan: CATATAN_TERSIMPAN })],
      }),
    ]);
  });

  it("menolak POST tanpa sesi dan tidak menulis", async () => {
    mockedAuth.mockResolvedValue(null);
    const res = await kirim(
      permintaan("POST", "http://localhost/api/v1/rekomendasi", tubuhRekomendasi(pegawaiTarget, "tulisan-tanpa-sesi")),
    );
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: expect.any(String), code: "AUTHENTICATION_ERROR" });
    expect(await jumlahCatatan("tulisan-tanpa-sesi")).toBe(0);
  });

  it("menolak POST peran PEGAWAI dan tidak menulis", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunPegawai.id, akunPegawai.email, akunPegawai.nama, null));
    const res = await kirim(
      permintaan("POST", "http://localhost/api/v1/rekomendasi", tubuhRekomendasi(pegawaiTarget, "tulisan-peran-pegawai")),
    );
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body).toEqual({ error: expect.any(String), code: "AUTHORIZATION_ERROR" });
    expect(await jumlahCatatan("tulisan-peran-pegawai")).toBe(0);
  });

  it("menolak POST yang pegawaiId-nya bukan UUID", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunKepala.id, akunKepala.email, akunKepala.nama, pegawaiKepala));
    const res = await kirim(
      permintaan("POST", "http://localhost/api/v1/rekomendasi", {
        ...tubuhRekomendasi(pegawaiTarget, "tulisan-tidak-valid"),
        pegawaiId: "bukan-uuid",
      }),
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toMatchObject({ error: expect.any(String), code: "VALIDATION_ERROR" });
    expect(await jumlahCatatan("tulisan-tidak-valid")).toBe(0);
  });

  it("tidak mengembalikan data pegawai unit lain", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunKepala.id, akunKepala.email, akunKepala.nama, pegawaiKepala));
    const res = await daftar(
      permintaan(
        "GET",
        `http://localhost/api/v1/rekomendasi?pegawaiId=${pegawaiLain}&periode=${PERIODE}&modul=MUTASI`,
      ),
    );
    const teks = await res.text();

    expect(res.status).toBe(200);
    expect(JSON.parse(teks)).toEqual({ success: true, data: [] });
    expect(teks).not.toContain(CATATAN_RAHASIA);
    expect(teks).not.toContain(NAMA_RAHASIA);
  });

  it("menolak tulis id pegawai unit lain tanpa mengubah barisnya", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunKepala.id, akunKepala.email, akunKepala.nama, pegawaiKepala));
    const res = await kirim(
      permintaan("POST", "http://localhost/api/v1/rekomendasi", tubuhRekomendasi(pegawaiLain, "tulisan-unit-lain")),
    );
    const body = await res.json();
    const tersimpan = await prisma.rekomendasiKepala.findUniqueOrThrow({ where: { id: idRahasia } });

    expect(res.status).toBe(403);
    expect(body).toEqual({ error: expect.any(String), code: "AUTHORIZATION_ERROR" });
    expect(body.error).not.toContain(CATATAN_RAHASIA);
    expect(await jumlahCatatan("tulisan-unit-lain")).toBe(0);
    expect(tersimpan.catatan).toBe(CATATAN_RAHASIA);
    expect(tersimpan.deletedAt).toBeNull();
  });

  it("menolak hapus rekomendasi unit lain dan barisnya tetap", async () => {
    mockedAuth.mockResolvedValue(sesiPeranDiabaikan(akunKepala.id, akunKepala.email, akunKepala.nama, pegawaiKepala));
    const res = await hapus(permintaan("DELETE", `http://localhost/api/v1/rekomendasi/${idRahasia}`), {
      params: Promise.resolve({ id: idRahasia }),
    });

    expect(res.status).toBe(403);
    const body = await res.json();
    const tersimpan = await prisma.rekomendasiKepala.findUniqueOrThrow({ where: { id: idRahasia } });
    expect(body).toEqual({ error: expect.any(String), code: "AUTHORIZATION_ERROR" });
    expect(JSON.stringify(body)).not.toContain(CATATAN_RAHASIA);
    expect(tersimpan.catatan).toBe(CATATAN_RAHASIA);
  });
});
