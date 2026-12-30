/** Batas HTTP masuk SSO Accounts (#155): proxy dan Auth.js asli, DB uji nyata, server OIDC tiruan. */
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, mock, setSystemTime } from "bun:test";
import { generateKeyPair } from "jose";
import { decode } from "next-auth/jwt";
import { AuthenticationError } from "@/core/errors/domain-error";
import type { prisma as PrismaKlien } from "@/infrastructure/database/prisma/client";
import type { StatusPegawai } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { CLIENT_ID, CLIENT_SECRET, startFakeAccounts } from "./helpers/fake-accounts";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";
import { ORIGIN, Peramban, tujuan, type Aplikasi } from "./helpers/peramban";

mock.module("next/font/local", () => ({ default: () => ({ variable: "font-uji" }) }));

const databaseUrl = safeTestDatabaseUrl();
const runId = randomBytes(6).toString("hex");
const JAM = 60 * 60 * 1000;
const EMAIL_GOOGLE = `akun-google-${runId}@example.com`;

describeRunIf(databaseUrl)("masuk SSO Accounts (DB uji)", () => {
  let accounts: Awaited<ReturnType<typeof startFakeAccounts>>;
  let prisma: typeof PrismaKlien;
  let app: Aplikasi;
  let Home: typeof import("@/app/page").default;
  let peramban: Peramban;
  let buatPegawai: (status?: StatusPegawai) => Promise<{ pegawaiId: string; userId: string }>;
  const unitId = randomUUID();
  const akunDihapus: string[] = [];
  let urutan = 0;

  beforeAll(async () => {
    accounts = await startFakeAccounts();
    Object.assign(process.env, {
      DATABASE_URL: databaseUrl,
      NEXTAUTH_SECRET: "rahasia-uji-".padEnd(44, "x"),
      NEXTAUTH_URL: ORIGIN,
      ACCOUNTS_SSO_ENABLED: "true",
      ACCOUNTS_URL: accounts.origin,
      ACCOUNTS_CLIENT_ID: CLIENT_ID,
      ACCOUNTS_CLIENT_SECRET: CLIENT_SECRET,
    });
    ({ prisma } = await import("@/infrastructure/database/prisma/client"));
    const { GET, POST } = await import("@/app/api/auth/[...nextauth]/route");
    const { proxy } = await import("../proxy");
    app = { proxy, GET, POST };
    // Diimpor di sini: kompilasi pertama halaman bisa melewati batas waktu satu tes.
    ({ default: Home } = await import("@/app/page"));

    const { PrismaPegawaiRepository } = await import("@/infrastructure/database/repositories/PrismaPegawaiRepository");
    const { BunPasswordHasher } = await import("@/infrastructure/auth/BunPasswordHasher");
    const { CreatePegawai } = await import("@/core/use-cases/pegawai/CreatePegawai");
    const { unwrap } = await import("@/interface-adapters/http/unwrap");
    const tambah = new CreatePegawai(new PrismaPegawaiRepository(prisma, new BunPasswordHasher(4)));
    await prisma.unitKerja.create({ data: { id: unitId, code: `sso-${runId}`, name: `Unit SSO ${runId}` } });
    // Akun PEGAWAI-nya dibuat otomatis oleh penyediaan akun (#153), bukan oleh tes.
    buatPegawai = async (status = "AKTIF") => {
      const nip = `${runId}${String(++urutan).padStart(6, "0")}`;
      const { id } = unwrap(await tambah.execute({
        unitKerjaId: unitId, nip, namaLengkap: "Pegawai SSO Uji", email: `${nip}@uji.invalid`,
        jabatan: "Pelaksana", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
      }));
      if (status !== "AKTIF") await prisma.pegawai.update({ where: { id }, data: { status } });
      const user = await prisma.user.findFirst({ where: { pegawaiId: id } });
      return { pegawaiId: id, userId: user?.id ?? "" };
    };
  }, 60_000);

  beforeEach(() => {
    peramban = new Peramban(app);
  });

  afterEach(() => {
    setSystemTime();
  });

  afterAll(async () => {
    // DB uji dipakai bersama berkas lain; tinggalkan tanpa baris dari berkas ini.
    const pegawai = (await prisma.pegawai.findMany({ where: { unitKerjaId: unitId }, select: { id: true } })).map((p) => p.id);
    const akun = (await prisma.user.findMany({ where: { pegawaiId: { in: pegawai } }, select: { id: true } })).map((u) => u.id);
    await prisma.auditLog.deleteMany({
      where: { OR: [{ entityId: { in: [...akun, ...akunDihapus, ...pegawai] } }, { actorId: { in: akun } }] },
    });
    await prisma.user.deleteMany({ where: { id: { in: akun } } });
    await prisma.pegawaiChangeLog.deleteMany({ where: { pegawaiId: { in: pegawai } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
    await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    await accounts?.stop();
    await prisma?.$disconnect();
  }, 60_000);

  const klaim = (menaraId: unknown, lain: Record<string, unknown> = {}) => ({
    sub: "sub-uji", email: EMAIL_GOOGLE, name: "Nama Google", menara_id: menaraId, ...lain,
  });
  async function mulaiSso(p: Peramban): Promise<URL> {
    return new URL((await p.kirim("/api/auth/signin/accounts", { callbackUrl: "/" })).headers.get("location")!);
  }
  async function masukSso(p: Peramban, isi: Record<string, unknown>): Promise<Response> {
    return (await p.minta(accounts.approve(await mulaiSso(p), isi).href))!;
  }

  it("meminta authorization code dengan PKCE S256, state, dan nonce", async () => {
    const url = await mulaiSso(peramban);

    expect(url.origin).toBe(accounts.origin);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: `${ORIGIN}/api/auth/callback/accounts`,
      scope: "openid profile email",
      code_challenge_method: "S256",
      code_challenge: expect.any(String),
      state: expect.any(String),
      nonce: expect.any(String),
    });
  });

  it.each(["AKTIF", "CUTI"] as const)("pegawai %s masuk lewat menara_id walaupun email Google berbeda", async (status) => {
    const { pegawaiId, userId } = await buatPegawai(status);

    expect(tujuan(await masukSso(peramban, klaim(pegawaiId)))).toBe("/");
    expect((await peramban.sesi()).user).toMatchObject({
      id: userId, pegawaiId, role: "PEGAWAI", roles: ["PEGAWAI"], name: "Pegawai SSO Uji",
    });
  });

  async function expectDitolak(res: Response, lokasi?: string) {
    if (lokasi) expect(tujuan(res)).toBe(lokasi);
    expect(peramban.cookie()).not.toContain("session-token");
    expect(await peramban.sesi()).toBeNull();
  }
  const DITOLAK = "/login?sso_error=no_access";

  it("menara_id tidak terdaftar ditolak walaupun email milik akun yang ada, tanpa membuat User", async () => {
    const { userId } = await buatPegawai();
    const { email } = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const jumlah = await prisma.user.count();

    await expectDitolak(await masukSso(peramban, klaim("menara-lain", { email, sub: userId })), DITOLAK);
    expect(await prisma.user.count()).toBe(jumlah);
  });

  it("pegawai tanpa akun tidak dibuatkan akun saat masuk", async () => {
    const { pegawaiId, userId } = await buatPegawai();
    await prisma.user.delete({ where: { id: userId } });
    akunDihapus.push(userId);

    await expectDitolak(await masukSso(peramban, klaim(pegawaiId)), DITOLAK);
    expect(await prisma.user.count({ where: { pegawaiId } })).toBe(0);
  });

  it.each([
    ["akun nonaktif", "user", { isActive: false }],
    ["akun terhapus", "user", { deletedAt: new Date() }],
    ["pegawai pensiun", "pegawai", { status: "PENSIUN" }],
    ["pegawai pindah", "pegawai", { status: "PINDAH" }],
    ["pegawai non-aktif", "pegawai", { status: "NON_AKTIF" }],
    ["pegawai terhapus", "pegawai", { deletedAt: new Date() }],
  ] as const)("%s ditolak", async (_nama, tabel, data) => {
    const { pegawaiId, userId } = await buatPegawai();
    if (tabel === "user") await prisma.user.update({ where: { id: userId }, data });
    else await prisma.pegawai.update({ where: { id: pegawaiId }, data });

    await expectDitolak(await masukSso(peramban, klaim(pegawaiId)), DITOLAK);
  });

  it.each([["tidak ada", undefined], ["kosong", ""], ["bukan string", 1]] as const)(
    "klaim menara_id %s ditolak", async (_nama, menaraId) => {
      await expectDitolak(await masukSso(peramban, klaim(menaraId)), DITOLAK);
    }
  );

  it("state callback yang salah tidak menukar kode dan tidak menerbitkan sesi", async () => {
    const { pegawaiId } = await buatPegawai();
    const url = accounts.approve(await mulaiSso(peramban), klaim(pegawaiId));
    url.searchParams.set("state", "salah");
    const terbit = accounts.idTokens.length;

    await expectDitolak((await peramban.minta(url.href))!);
    expect(accounts.idTokens).toHaveLength(terbit);
  });

  it.each([
    ["nonce", { nonce: "salah" }],
    ["issuer", { iss: "https://penerbit-lain.example" }],
    ["audience", { aud: "aplikasi-lain" }],
    ["masa berlaku", { exp: 1 }],
  ] as const)("%s ID token salah ditolak", async (_nama, lain) => {
    const { pegawaiId } = await buatPegawai();
    const terbit = accounts.idTokens.length;

    await expectDitolak(await masukSso(peramban, klaim(pegawaiId, lain)));
    // Ditolak karena isi tokennya, bukan karena penukaran kode gagal.
    expect(accounts.idTokens).toHaveLength(terbit + 1);
  });

  it("ID token bertanda tangan kunci lain ditolak", async () => {
    const { pegawaiId } = await buatPegawai();
    const { privateKey } = await generateKeyPair("RS256");
    const url = accounts.approve(await mulaiSso(peramban), klaim(pegawaiId), privateKey);
    const terbit = accounts.idTokens.length;

    await expectDitolak((await peramban.minta(url.href))!);
    expect(accounts.idTokens).toHaveLength(terbit + 1);
  });

  it("sesi SSO berakhir tepat 12 jam sejak masuk walaupun terus dipakai", async () => {
    const { pegawaiId } = await buatPegawai();
    const mulai = new Date();
    setSystemTime(mulai);
    await masukSso(peramban, klaim(pegawaiId));
    const { requireSession, requirePageSession } = await import("@/shared/lib/authz");

    for (const jam of [1, 4, 8, 11.9]) {
      setSystemTime(new Date(mulai.getTime() + jam * JAM));
      expect((await peramban.sesi()).user.pegawaiId).toBe(pegawaiId);
      expect((await peramban.jalankan(requireSession)).user.pegawaiId).toBe(pegawaiId);
      expect(await peramban.minta("/dashboard")).toBeNull();
    }

    setSystemTime(new Date(mulai.getTime() + 12 * JAM));
    expect(tujuan(await peramban.minta("/dashboard"))).toBe("/login?callbackUrl=%2Fdashboard");
    expect((await peramban.minta("/api/v1/notifikasi"))!.status).toBe(401);
    await expect(peramban.jalankan(requireSession)).rejects.toThrow(AuthenticationError);
    await expect(peramban.jalankan(requirePageSession)).rejects.toMatchObject({ digest: expect.stringContaining("/login") });
    expect(await peramban.sesi()).toBeNull();
    expect(peramban.cookie()).not.toContain("session-token");
  });

  it("ID token hanya ada di cookie terenkripsi, tidak di sesi klien", async () => {
    const { pegawaiId } = await buatPegawai();
    await masukSso(peramban, klaim(pegawaiId));
    const idToken = accounts.idTokens.at(-1)!;

    // Auth.js memecah cookie besar menjadi `<nama>.0`, `<nama>.1`, dan seterusnya.
    const nilai = [...peramban.cookie().matchAll(/authjs\.session-token(?:\.\d+)?=([^;]*)/g)].map((m) => m[1]).join("");
    const token = await decode({ token: nilai, secret: process.env.NEXTAUTH_SECRET!, salt: "authjs.session-token" });
    expect(token).toMatchObject({ authMethod: "sso", idToken });

    const sesi = JSON.stringify(await peramban.sesi());
    expect(sesi).not.toContain(idToken);
    expect(sesi).not.toContain("idToken");
  });

  it("masuk kata sandi tidak diberi batas 12 jam", async () => {
    const { userId, pegawaiId } = await buatPegawai();
    const { BunPasswordHasher } = await import("@/infrastructure/auth/BunPasswordHasher");
    const sandi = randomUUID();
    const { email } = await prisma.user.update({
      where: { id: userId }, data: { password: await new BunPasswordHasher(4).hash(sandi) },
    });
    const mulai = new Date();
    setSystemTime(mulai);
    await peramban.kirim("/api/auth/callback/credentials", { email, password: sandi, callbackUrl: "/" });

    setSystemTime(new Date(mulai.getTime() + 13 * JAM));
    expect((await peramban.sesi()).user.pegawaiId).toBe(pegawaiId);
  });

  it.each([
    ["PEGAWAI", [], "/saya"],
    ["ADMIN", ["ADMIN"], "/dashboard"],
    ["KEPALA", ["KEPALA"], "/dashboard"],
    ["SUPER_ADMIN", ["SUPER_ADMIN"], "/dashboard"],
  ] as const)("peran aktif %s mendarat di beranda perannya", async (aktif, tambahan, beranda) => {
    const { pegawaiId, userId } = await buatPegawai();
    await prisma.user.update({
      where: { id: userId },
      data: { activeRole: aktif, roles: { create: tambahan.map((role) => ({ role })) } },
    });

    expect(tujuan(await masukSso(peramban, klaim(pegawaiId)))).toBe("/");
    expect((await peramban.sesi()).user).toMatchObject({ role: aktif, roles: [...tambahan, "PEGAWAI"] });
    await expect(peramban.jalankan(Home)).rejects.toMatchObject({ digest: expect.stringContaining(`;${beranda};`) });
  });

  it("pengguna multi-peran tetap bisa berpindah peran aktif tanpa memperpanjang batas 12 jam", async () => {
    const { pegawaiId, userId } = await buatPegawai();
    await prisma.user.update({
      where: { id: userId }, data: { activeRole: "ADMIN", roles: { create: [{ role: "ADMIN" }] } },
    });
    const mulai = new Date();
    setSystemTime(mulai);
    await masukSso(peramban, klaim(pegawaiId));
    const { switchRoleAction } = await import("@/app/actions/auth");

    setSystemTime(new Date(mulai.getTime() + 11 * JAM));
    for (const [peran, beranda] of [["PEGAWAI", "/saya"], ["ADMIN", "/dashboard"]] as const) {
      const form = new FormData();
      form.set("role", peran);
      await expect(peramban.jalankan(() => switchRoleAction(form))).rejects.toMatchObject({
        digest: expect.stringContaining(`;${beranda};`),
      });
      expect((await peramban.sesi()).user.role).toBe(peran);
    }

    setSystemTime(new Date(mulai.getTime() + 12 * JAM));
    expect(await peramban.sesi()).toBeNull();
  });
});
