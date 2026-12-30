/** Batas HTTP masuk SSO Accounts (#155): proxy dan Auth.js asli, DB uji nyata, server OIDC tiruan. */
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, mock, setSystemTime, spyOn } from "bun:test";
import { generateKeyPair } from "jose";
import { decode } from "next-auth/jwt";
import { AuthenticationError } from "@/core/errors/domain-error";
import type { prisma as PrismaKlien } from "@/infrastructure/database/prisma/client";
import type { StatusPegawai } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { CLIENT_ID, CLIENT_SECRET, startFakeAccounts } from "./helpers/fake-accounts";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";
import { ORIGIN, Peramban, tujuan, type Aplikasi } from "./helpers/peramban";
import { renderPage, searchParamsOf } from "./helpers/render-page";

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
  const akunDarurat: string[] = [];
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
    const { GET: mulai } = await import("@/app/auth/sso/start/route");
    const { GET: keluar } = await import("@/app/auth/sso/logout/route");
    app = { proxy, GET, POST, rute: { "/auth/sso/start": mulai, "/auth/sso/logout": keluar } };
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
    accounts.keadaan.macet = false;
    accounts.keadaan.rusak = null;
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    delete process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN;
  });

  afterAll(async () => {
    // DB uji dipakai bersama berkas lain; tinggalkan tanpa baris dari berkas ini.
    const pegawai = (await prisma.pegawai.findMany({ where: { unitKerjaId: unitId }, select: { id: true } })).map((p) => p.id);
    const akun = (await prisma.user.findMany({ where: { pegawaiId: { in: pegawai } }, select: { id: true } })).map((u) => u.id);
    const semuaAkun = [...akun, ...akunDihapus, ...akunDarurat];
    await prisma.auditLog.deleteMany({
      where: { OR: [{ entityId: { in: [...semuaAkun, ...pegawai] } }, { actorId: { in: semuaAkun } }] },
    });
    await prisma.user.deleteMany({ where: { id: { in: [...akun, ...akunDarurat] } } });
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

  /** Ikuti pengalihan `/login` → `/auth/sso/start` sampai alamat authorize di Accounts. */
  async function keAccounts(p: Peramban, path: string): Promise<URL> {
    const lokasi = tujuan(await p.minta(path));
    return new URL(lokasi.startsWith("/auth/sso/start") ? tujuan(await p.minta(lokasi)) : lokasi);
  }
  const senyap = (next?: string) => `/auth/sso/start?mode=silent${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  const keLogin = (next: string, galat?: string) =>
    `/login?${new URLSearchParams({ ...(galat && { sso_error: galat }), next })}`;

  it.each(["/saya", "/dashboard", "/layanan/antrean?status=BARU"])(
    "pemilik sesi Accounts yang membuka %s langsung tiba di sana", async (halaman) => {
      const { pegawaiId } = await buatPegawai();
      const login = tujuan(await peramban.minta(halaman));
      expect(login).toBe(`/login?callbackUrl=${encodeURIComponent(halaman)}`);
      const url = await keAccounts(peramban, login);
      expect(url.searchParams.get("prompt")).toBe("none");

      expect(tujuan(await peramban.minta(accounts.approve(url, klaim(pegawaiId)).href))).toBe(halaman);
      expect(await peramban.minta(halaman)).toBeNull();
    }
  );

  it("belum masuk di Accounts: berhenti bersih di /login dan tidak memeriksa lagi selama 60 detik", async () => {
    const mulai = new Date();
    setSystemTime(mulai);
    expect(tujuan(await peramban.minta("/login"))).toBe(senyap());
    const url = accounts.tolak(await keAccounts(peramban, "/login"), "login_required");

    expect(tujuan(await peramban.minta(url.href))).toBe("/login");
    expect(await peramban.minta("/login")).toBeNull();
    setSystemTime(new Date(mulai.getTime() + 61_000));
    expect(tujuan(await peramban.minta("/login"))).toBe(senyap());
  });

  it.each([
    ["login_required", undefined],
    ["interaction_required", undefined],
    ["access_denied", "sso_denied"],
  ] as const)("%s membawa next kembali ke halaman masuk", async (galat, kode) => {
    const url = accounts.tolak(await keAccounts(peramban, senyap("/saya")), galat);
    const lokasi = tujuan(await peramban.minta(url.href));

    expect(lokasi).toBe(keLogin("/saya", kode));
    expect(await peramban.minta(lokasi)).toBeNull();
    expect(await peramban.sesi()).toBeNull();
  });

  it("tautan /login di dalam aplikasi dijawab 204, supaya router mengulanginya sebagai navigasi dokumen", async () => {
    const headers = { "sec-fetch-dest": "empty", rsc: "1" };
    const mulai = tujuan(await peramban.minta("/login", { headers }));
    expect(mulai).toBe(senyap());
    expect((await peramban.minta(mulai, { headers }))!.status).toBe(204);
    expect(peramban.cookie()).not.toContain("sso_probe");
  });

  it("hanya navigasi dokumen mode silent yang memakai prompt=none", async () => {
    const redirect = await keAccounts(peramban, "/auth/sso/start");
    expect(redirect.searchParams.has("prompt")).toBe(false);
    expect((await peramban.minta("/auth/sso/start", { headers: { "sec-fetch-dest": "empty" } }))!.status).toBe(204);
  });

  it.each(["https://jahat.example/x", "//jahat.example", "/\\jahat.example", "/.//jahat.example", "/login", "/auth/sso/logout"])(
    "tujuan %s ditolak", async (next) => {
      const { pegawaiId } = await buatPegawai();
      const url = accounts.approve(await keAccounts(peramban, senyap(next)), klaim(pegawaiId));
      expect(tujuan(await peramban.minta(url.href))).toBe("/");
    }
  );

  it("pegawai tidak layak ditolak dengan next terbawa", async () => {
    const { pegawaiId } = await buatPegawai("PENSIUN");
    const url = accounts.approve(await keAccounts(peramban, senyap("/saya")), klaim(pegawaiId));
    expect(tujuan(await peramban.minta(url.href))).toBe(keLogin("/saya", "no_access"));
  });

  it("mengulang satu kali setelah cookie state dan PKCE kedaluwarsa", async () => {
    const { pegawaiId } = await buatPegawai();
    const mulai = new Date();
    setSystemTime(mulai);
    const url = accounts.approve(await keAccounts(peramban, "/auth/sso/start?next=%2Fsaya"), klaim(pegawaiId));
    setSystemTime(new Date(mulai.getTime() + 29 * 60_000));
    const ulang = new URL(tujuan(await peramban.minta(url.href)));

    expect(ulang.origin).toBe(accounts.origin);
    expect(tujuan(await peramban.minta(accounts.approve(ulang, klaim(pegawaiId)).href))).toBe("/saya");
    expect((await peramban.sesi()).user.pegawaiId).toBe(pegawaiId);
  });

  it("berhenti di halaman masuk pada kegagalan kedua, termasuk tanda tangan ID token salah", async () => {
    const { pegawaiId } = await buatPegawai();
    const { privateKey } = await generateKeyPair("RS256");
    const palsu = async (url: URL) =>
      tujuan(await peramban.minta(accounts.approve(url, klaim(pegawaiId), privateKey).href));
    const ulang = new URL(await palsu(await keAccounts(peramban, senyap("/saya"))));
    expect(ulang.searchParams.get("prompt")).toBe("none");

    expect(await palsu(ulang)).toBe(keLogin("/saya", "sso_denied"));
    expect(await peramban.sesi()).toBeNull();
  });

  it("dua tab yang masuk bersamaan sama-sama masuk", async () => {
    const { pegawaiId } = await buatPegawai();
    const buka = () => keAccounts(peramban, senyap("/saya"));
    const pertama = accounts.approve(await buka(), klaim(pegawaiId));
    const kedua = accounts.approve(await buka(), klaim(pegawaiId));
    const hasil = tujuan(await peramban.minta(pertama.href));
    const ulang = accounts.approve(new URL(hasil), klaim(pegawaiId));
    expect(tujuan(await peramban.minta(ulang.href))).toBe("/saya");
    // State tab kedua sudah tertimpa, tetapi peramban sudah punya sesi.
    expect(tujuan(await peramban.minta(kedua.href))).toBe("/saya");
  });

  it.each([
    ["discovery", true, "/auth/sso/start?next=%2Fsaya"],
    ["penukaran kode", "/token", null],
    ["JWKS", "/jwks", null],
  ] as const)("Accounts macet saat %s: kembali ke halaman masuk dalam 5 detik", async (_nama, macet, mulai) => {
    const { pegawaiId } = await buatPegawai();
    // Simpanan kunci JWKS di aplikasi habis setelah 10 menit; tes lain mencatatnya dengan jam yang dimajukan.
    setSystemTime(new Date(Date.now() + 48 * JAM));
    const url = mulai ? null : accounts.approve(await keAccounts(peramban, senyap("/saya")), klaim(pegawaiId));
    accounts.keadaan.macet = macet;
    const awal = performance.now();

    expect(tujuan(await peramban.minta(url?.href ?? mulai!))).toBe(keLogin("/saya", "sso_unavailable"));
    expect(performance.now() - awal).toBeLessThan(5000);
  }, 10_000);

  const SESUDAH = "/login?logged_out=1";

  it("keluar mengakhiri sesi Menara dan Accounts tanpa langsung masuk lagi", async () => {
    const { pegawaiId } = await buatPegawai();
    await masukSso(peramban, klaim(pegawaiId));
    const url = new URL(tujuan(await peramban.minta("/auth/sso/logout")));

    expect(url.origin + url.pathname).toBe(`${accounts.origin}/api/auth/oauth2/end-session`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      id_token_hint: accounts.idTokens.at(-1)!,
      post_logout_redirect_uri: ORIGIN + SESUDAH,
    });
    expect(await peramban.sesi()).toBeNull();
    expect(await peramban.minta(SESUDAH)).toBeNull();
  });

  it("keluar tanpa sesi SSO yang masih berlaku hanya mengakhiri sesi lokal", async () => {
    const { pegawaiId } = await buatPegawai();
    const mulai = new Date();
    setSystemTime(mulai);
    await masukSso(peramban, klaim(pegawaiId));
    setSystemTime(new Date(mulai.getTime() + 12 * JAM));
    expect(tujuan(await peramban.minta("/auth/sso/logout"))).toBe(SESUDAH);
    expect(tujuan(await peramban.minta("/auth/sso/logout"))).toBe(SESUDAH);
  });

  it("keluar tidak bisa dipicu situs lain atau prefetch", async () => {
    const { pegawaiId } = await buatPegawai();
    await masukSso(peramban, klaim(pegawaiId));
    const asing: Record<string, string>[] = [
      { "sec-fetch-site": "cross-site" },
      { "sec-fetch-site": "", referer: "https://situs-lain.example/" },
    ];
    for (const headers of asing) {
      expect(tujuan(await peramban.minta("/auth/sso/logout", { headers }))).toBe("/");
    }
    const prefetch = await peramban.minta("/auth/sso/logout", { headers: { "sec-fetch-dest": "empty" } });
    expect(prefetch!.status).toBe(204);
    expect((await peramban.sesi()).user.pegawaiId).toBe(pegawaiId);

    const headers = { "sec-fetch-site": "", referer: `${ORIGIN}/dashboard` };
    expect(tujuan(await peramban.minta("/auth/sso/logout", { headers }))).toContain("/end-session?");
  });

  it("/login dengan sesi yang masih layak mengalihkan ke tujuan atau beranda peran", async () => {
    const { pegawaiId } = await buatPegawai();
    await masukSso(peramban, klaim(pegawaiId));

    expect(tujuan(await peramban.minta("/login"))).toBe("/saya");
    expect(tujuan(await peramban.minta("/login?next=%2Flayanan"))).toBe("/layanan");
  });

  it.each([
    "callbackUrl=%2Fdashboard", "logged_out=1", "local=1", "sso_error=no_access",
  ])("/login?%s menghapus cookie sesi yang sudah gugur, jadi tidak hidup lagi saat akun diaktifkan kembali", async (query) => {
    const { pegawaiId, userId } = await buatPegawai();
    await masukSso(peramban, klaim(pegawaiId));
    await prisma.user.update({ where: { id: userId }, data: { isActive: false } });

    expect(await peramban.minta(`/login?${query}`)).toBeNull();
    expect(peramban.cookie()).not.toContain("session-token");

    await prisma.user.update({ where: { id: userId }, data: { isActive: true } });
    expect(await peramban.sesi()).toBeNull();
    expect((await peramban.minta("/api/v1/notifikasi"))!.status).toBe(401);
  });

  it("klien tidak bisa memperpanjang batas 12 jam lewat POST /api/auth/session", async () => {
    const { pegawaiId } = await buatPegawai();
    const mulai = new Date();
    setSystemTime(mulai);
    await masukSso(peramban, klaim(pegawaiId));
    const jauh = mulai.getTime() + 99 * JAM;
    const { csrfToken } = await (await peramban.minta("/api/auth/csrf"))!.json();
    const res = await peramban.minta("/api/auth/session", {
      method: "POST", body: JSON.stringify({ csrfToken, data: { ssoExpiresAt: jauh, user: { ssoExpiresAt: jauh } } }),
    });
    expect((await res!.json()).user.pegawaiId).toBe(pegawaiId);

    setSystemTime(new Date(mulai.getTime() + 12 * JAM));
    expect(await peramban.sesi()).toBeNull();
  });

  // ─── Mode tab baru & /auth/sso/complete (#157) ────────────────────────────
  const RID = "rid-tab-valid-001";
  const TAUTAN_TAB = "/layanan/antrean?status=BARU";
  const mulaiTab = (rid?: string, next?: string) => {
    const q = new URLSearchParams({ mode: "tab" });
    if (rid !== undefined) q.set("rid", rid);
    if (next !== undefined) q.set("next", next);
    return `/auth/sso/start?${q}`;
  };
  const keComplete = (rid: string, hasil: { next?: string; error?: string } = {}) =>
    `/auth/sso/complete?${new URLSearchParams({ rid, ...hasil })}`;

  it("mode tab berhasil mengarahkan ke /auth/sso/complete dengan rid dan next tanpa prompt=none", async () => {
    const { pegawaiId } = await buatPegawai();
    const authUrl = await keAccounts(peramban, mulaiTab(RID, TAUTAN_TAB));
    expect(authUrl.origin).toBe(accounts.origin);
    expect(authUrl.searchParams.has("prompt")).toBe(false);
    expect(peramban.cookie()).not.toContain("sso_probe=");

    expect(tujuan(await peramban.minta(accounts.approve(authUrl, klaim(pegawaiId)).href))).toBe(
      keComplete(RID, { next: TAUTAN_TAB }),
    );
    expect((await peramban.sesi()).user.pegawaiId).toBe(pegawaiId);
    expect(peramban.cookie()).not.toMatch(/sso_(ctx|probe)/);
  });

  it("mode tab tanpa next tetap mengarahkan ke /auth/sso/complete dengan rid saja", async () => {
    const { pegawaiId } = await buatPegawai();
    const authUrl = await keAccounts(peramban, mulaiTab(RID));
    expect(tujuan(await peramban.minta(accounts.approve(authUrl, klaim(pegawaiId)).href))).toBe(keComplete(RID));
  });

  it.each([undefined, "", "pendek", "buruk<script>", "abc&error=x"])(
    "mode tab menolak rid tidak sah (%s) dan jatuh ke mode redirect",
    async (ridTidakSah) => {
      const { pegawaiId } = await buatPegawai();
      const authUrl = await keAccounts(peramban, mulaiTab(ridTidakSah, TAUTAN_TAB));
      expect(tujuan(await peramban.minta(accounts.approve(authUrl, klaim(pegawaiId)).href))).toBe(TAUTAN_TAB);
    },
  );

  it("kegagalan access_denied, login_required, no_access, dan sso_unavailable di mode tab menuju /auth/sso/complete", async () => {
    for (const galat of ["access_denied", "login_required"]) {
      const p = new Peramban(app);
      const authUrl = await keAccounts(p, mulaiTab(RID, TAUTAN_TAB));
      expect(tujuan(await p.minta(accounts.tolak(authUrl, galat).href))).toBe(
        keComplete(RID, { next: TAUTAN_TAB, error: "sso_denied" }),
      );
    }

    const pNoAccess = new Peramban(app);
    const authNoAccess = await keAccounts(pNoAccess, mulaiTab(RID, TAUTAN_TAB));
    expect(tujuan(await pNoAccess.minta(accounts.approve(authNoAccess, klaim("tidak-ada")).href))).toBe(
      keComplete(RID, { next: TAUTAN_TAB, error: "no_access" }),
    );
    expect(await pNoAccess.sesi()).toBeNull();

    accounts.keadaan.rusak = "/.well-known/openid-configuration";
    expect(tujuan(await peramban.minta(mulaiTab(RID, TAUTAN_TAB)))).toBe(
      keComplete(RID, { next: TAUTAN_TAB, error: "sso_unavailable" }),
    );
    accounts.keadaan.rusak = null;

    const { pegawaiId } = await buatPegawai();
    const authTokenRusak = await keAccounts(peramban, mulaiTab(RID, TAUTAN_TAB));
    accounts.keadaan.rusak = "/token";
    expect(tujuan(await peramban.minta(accounts.approve(authTokenRusak, klaim(pegawaiId)).href))).toBe(
      keComplete(RID, { next: TAUTAN_TAB, error: "sso_unavailable" }),
    );
  });

  it("pemeriksaan senyap di tab lain tidak menggagalkan login di mode tab dan cookie konteks dibatasi 4", async () => {
    const { pegawaiId } = await buatPegawai();
    const tabBaru = await keAccounts(peramban, mulaiTab("rid-tab-a", "/saya"));
    const tabSenyap = await keAccounts(peramban, senyap("/dashboard"));
    expect(tujuan(await peramban.minta(accounts.tolak(tabSenyap, "login_required").href))).toBe("/login?next=%2Fdashboard");

    const ulang = new URL(tujuan(await peramban.minta(accounts.approve(tabBaru, klaim(pegawaiId)).href)));
    expect(ulang.origin).toBe(accounts.origin);
    expect(ulang.searchParams.has("prompt")).toBe(false);
    expect(tujuan(await peramban.minta(accounts.approve(ulang, klaim(pegawaiId)).href))).toBe(
      keComplete("rid-tab-a", { next: "/saya" }),
    );

    let terakhir!: URL;
    for (let i = 0; i < 6; i++) terakhir = await keAccounts(peramban, mulaiTab("rid-tab-a", `/saya?i=${i}`));
    expect(peramban.cookie().match(/sso_ctx_/g)).toHaveLength(4);
    expect(tujuan(await peramban.minta(accounts.approve(terakhir, klaim(pegawaiId)).href))).toBe(
      keComplete("rid-tab-a", { next: "/saya?i=5" }),
    );
  });

  it("mode tab mengulang satu kali dengan rid yang sama saat state kedaluwarsa, dan tetap ke complete bila sesi sudah ada", async () => {
    const { pegawaiId } = await buatPegawai();
    const mulai = new Date();
    setSystemTime(mulai);
    const authUrl = await keAccounts(peramban, mulaiTab(RID, TAUTAN_TAB));
    setSystemTime(new Date(mulai.getTime() + 29 * 60_000));
    const ulang = new URL(tujuan(await peramban.minta(accounts.approve(authUrl, klaim(pegawaiId)).href)));
    expect(ulang.origin).toBe(accounts.origin);
    expect(ulang.searchParams.has("prompt")).toBe(false);
    expect(tujuan(await peramban.minta(accounts.approve(ulang, klaim(pegawaiId)).href))).toBe(
      keComplete(RID, { next: TAUTAN_TAB }),
    );

    // Tab lain dengan state kedaluwarsa tetapi peramban sudah punya sesi layak tetap diarahkan ke complete.
    const tabLain = await keAccounts(peramban, mulaiTab("rid-tab-sesi-ada", TAUTAN_TAB));
    setSystemTime(new Date(mulai.getTime() + 58 * 60_000));
    expect(tujuan(await peramban.minta(accounts.approve(tabLain, klaim(pegawaiId)).href))).toBe(
      keComplete("rid-tab-sesi-ada", { next: TAUTAN_TAB }),
    );
  });

  it("tamu yang membuka /login?local=1 tidak memicu pemeriksaan senyap", async () => {
    expect(await peramban.minta("/login?local=1")).toBeNull();
    expect(peramban.cookie()).not.toContain("sso_probe");
  });

  it("halaman /auth/sso/complete memeriksa sesi layak di DB sebelum melapor berhasil", async () => {
    const { default: SsoCompletePage } = await import("@/app/auth/sso/complete/page");
    const { pegawaiId, userId } = await buatPegawai();

    // Tanpa sesi: tidak boleh merender keberhasilan, alihkan ke tujuan / login.
    await expect(
      peramban.jalankan(() => renderPage(SsoCompletePage, { searchParams: searchParamsOf({ rid: RID, next: "/saya" }) })),
    ).rejects.toMatchObject({ digest: expect.stringContaining(";/saya;") });

    await expect(
      peramban.jalankan(() => renderPage(SsoCompletePage, { searchParams: searchParamsOf({ rid: RID }) })),
    ).rejects.toMatchObject({ digest: expect.stringContaining(";/login;") });

    // Dengan sesi layak: merender halaman penyelesaian.
    await masukSso(peramban, klaim(pegawaiId));
    const html = await peramban.jalankan(() =>
      renderPage(SsoCompletePage, { searchParams: searchParamsOf({ rid: RID, next: "/saya" }) }),
    );
    expect(html).toContain("Menyelesaikan proses masuk");

    // Jika akun dinonaktifkan di DB walau JWT masih ada: tolak, jangan lapor berhasil.
    await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    await expect(
      peramban.jalankan(() => renderPage(SsoCompletePage, { searchParams: searchParamsOf({ rid: RID, next: "/saya" }) })),
    ).rejects.toMatchObject({ digest: expect.stringContaining(";/saya;") });

    // Jika error dilaporkan (tanpa perlu sesi): tetap merender halaman penyelesaian agar melapor galat ke tab pembuka.
    const htmlGalat = await peramban.jalankan(() =>
      renderPage(SsoCompletePage, { searchParams: searchParamsOf({ rid: RID, next: "/saya", error: "no_access" }) }),
    );
    expect(htmlGalat).toContain("Menyelesaikan proses masuk");
  });

  // ─── Akses admin darurat & audit masuk lokal (#157) ───────────────────────
  async function buatAkunSandi(tertaut: boolean) {
    const { BunPasswordHasher } = await import("@/infrastructure/auth/BunPasswordHasher");
    const sandi = `Sandi-${randomUUID()}`;
    const hash = await new BunPasswordHasher(4).hash(sandi);
    if (tertaut) {
      const { userId, pegawaiId } = await buatPegawai();
      const { email } = await prisma.user.update({ where: { id: userId }, data: { password: hash } });
      return { userId, pegawaiId, email, sandi };
    }
    const email = `darurat-${runId}-${++urutan}@uji.invalid`;
    const created = await prisma.user.create({
      data: {
        email,
        name: "Admin Darurat Uji",
        password: hash,
        isActive: true,
        activeRole: "SUPER_ADMIN",
        legacyRole: "SUPER_ADMIN",
        roles: { create: [{ role: "SUPER_ADMIN" }] },
      },
      select: { id: true },
    });
    akunDarurat.push(created.id);
    return { userId: created.id, pegawaiId: null, email, sandi };
  }

  async function kirimSandi(email: string, password: string, p = new Peramban(app)) {
    const res = await p.kirim("/api/auth/callback/credentials", { email, password, callbackUrl: "/" });
    return { status: res.status, tujuan: tujuan(res), masuk: Boolean((await p.sesi())?.user) };
  }

  const auditDarurat = (userIds: string[]) =>
    prisma.auditLog.findMany({
      where: { entityId: { in: userIds }, catatan: "emergency_local_login" },
      orderBy: { occurredAt: "asc" },
    });

  it.each([undefined, "", "true"] as const)(
    "kebijakan ACCOUNTS_ALLOW_PASSWORD_LOGIN=%j menerima akun tertaut dan darurat serta mencatat audit",
    async (nilai) => {
      if (nilai !== undefined) process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN = nilai;
      const tertaut = await buatAkunSandi(true);
      const darurat = await buatAkunSandi(false);

      expect((await kirimSandi(tertaut.email, tertaut.sandi)).masuk).toBe(true);
      expect((await kirimSandi(darurat.email, darurat.sandi)).masuk).toBe(true);

      const log = await auditDarurat([tertaut.userId, darurat.userId]);
      expect(log.map((r) => r.entityId)).toEqual([tertaut.userId, darurat.userId]);
      expect(log.map((r) => r.actorId)).toEqual([tertaut.userId, darurat.userId]);
      expect(JSON.stringify(log)).not.toContain(tertaut.sandi);
      expect(JSON.stringify(log)).not.toContain(darurat.sandi);
      expect(JSON.stringify(log)).not.toContain(tertaut.email);
      expect(JSON.stringify(log)).not.toContain(darurat.email);
    },
  );

  it("mode emergency_only menolak akun pegawai tertaut persis seperti sandi salah, tetapi menerima admin darurat dan mengauditnya", async () => {
    const { BunPasswordHasher } = await import("@/infrastructure/auth/BunPasswordHasher");
    process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN = "emergency_only";
    const tertaut = await buatAkunSandi(true);
    const darurat = await buatAkunSandi(false);

    const salah = await kirimSandi(tertaut.email, "kata-sandi-salah");
    const cekHash = spyOn(BunPasswordHasher.prototype, "verify");
    const ditolak = await kirimSandi(tertaut.email, tertaut.sandi);
    expect(ditolak).toEqual(salah);
    expect(salah.masuk).toBe(false);
    expect(cekHash).toHaveBeenCalledTimes(1);
    cekHash.mockRestore();

    expect(await kirimSandi(darurat.email, darurat.sandi)).toMatchObject({ tujuan: "/", masuk: true });
    const log = await auditDarurat([tertaut.userId, darurat.userId]);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ entityId: darurat.userId, actorId: darurat.userId, catatan: "emergency_local_login" });
  });

  it("nilai ACCOUNTS_ALLOW_PASSWORD_LOGIN tak dikenal menolak semua masuk sandi saat SSO aktif", async () => {
    const galat = spyOn(console, "error").mockImplementation(() => {});
    process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN = "emergency-only";
    const tertaut = await buatAkunSandi(true);
    const darurat = await buatAkunSandi(false);

    expect((await kirimSandi(tertaut.email, tertaut.sandi)).masuk).toBe(false);
    expect((await kirimSandi(darurat.email, darurat.sandi)).masuk).toBe(false);
    expect(await auditDarurat([tertaut.userId, darurat.userId])).toEqual([]);
    galat.mockRestore();
  });

  it.each(["emergency_only", "ngawur"])(
    "saat SSO mati, kebijakan %s diabaikan dan masuk lokal tidak menulis audit darurat",
    async (nilai) => {
      process.env.ACCOUNTS_SSO_ENABLED = "false";
      process.env.ACCOUNTS_ALLOW_PASSWORD_LOGIN = nilai;
      const tertaut = await buatAkunSandi(true);

      expect((await kirimSandi(tertaut.email, tertaut.sandi)).masuk).toBe(true);
      expect(await auditDarurat([tertaut.userId])).toEqual([]);
    },
  );

  it("masuk lewat SSO dan masuk sandi yang gagal tidak menulis audit darurat", async () => {
    const tertaut = await buatAkunSandi(true);
    const darurat = await buatAkunSandi(false);
    await masukSso(peramban, klaim(tertaut.pegawaiId));
    await kirimSandi(darurat.email, "kata-sandi-salah");
    await kirimSandi("tidak-ada@uji.invalid", "kata-sandi-salah");

    expect(await auditDarurat([tertaut.userId, darurat.userId])).toEqual([]);
  });
});
