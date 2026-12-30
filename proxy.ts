import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { isAccountsSsoEnabled, SSO_PROBE_COOKIE } from "@/infrastructure/auth/accounts-sso";
import { refreshSessionUser } from "@/shared/lib/authz";
import { roleHomePath } from "@/shared/lib/roles";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";

// Halaman di `(dashboard)` selain /dashboard. Digerbang hanya saat SSO aktif, supaya tujuan terbawa ke /login.
const HALAMAN_SSO = /^\/(saya|layanan|mutasi|perencanaan|kenaikan-pangkat|kepala|pegawai|unit-kerja|sistem)(\/|$)/;

// Tanda di alamat /login bahwa pemeriksaan sesi Accounts tidak boleh berjalan otomatis.
const TANPA_PEMERIKSAAN_SENYAP = ["logged_out", "local", "sso_error", "error"];
const SESSION_COOKIE = /^(__Secure-)?authjs\.session-token(\.\d+)?$/;

/** /login saat SSO aktif: pemilik sesi layak diteruskan, sesi gugur dibuang, tamu diperiksa senyap sekali. */
async function gerbangMasuk(req: NextRequest) {
  const query = req.nextUrl.searchParams;
  const next = sanitizeInternalPath(query.get("next") ?? query.get("callbackUrl"));
  const session = await auth();

  if (session) {
    const layak = await refreshSessionUser(session);
    if (layak) return NextResponse.redirect(new URL(next ?? roleHomePath(layak.user.role), req.url));
    // Cookie dihapus supaya sesinya tidak hidup lagi saat akun diaktifkan kembali.
    const res = NextResponse.next();
    for (const { name } of req.cookies.getAll().filter((c) => SESSION_COOKIE.test(c.name))) {
      res.cookies.set(name, "", { maxAge: 0, path: "/", secure: name.startsWith("__Secure-") });
    }
    return res;
  }

  if (req.cookies.has(SSO_PROBE_COOKIE) || TANPA_PEMERIKSAAN_SENYAP.some((p) => query.has(p))) {
    return NextResponse.next();
  }
  const mulai = new URL("/auth/sso/start?mode=silent", req.url);
  if (next) mulai.searchParams.set("next", next);
  return NextResponse.redirect(mulai);
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const sso = isAccountsSsoEnabled();

  if (pathname === "/login") {
    return sso && req.method === "GET" ? gerbangMasuk(req) : NextResponse.next();
  }

  // Internal API routes: validate X-Internal-Api-Key
  if (pathname.startsWith("/api/internal")) {
    const apiKey = req.headers.get("X-Internal-Api-Key");

    if (!process.env.INTERNAL_API_KEY) {
      return NextResponse.json(
        { error: "Internal API key not configured" },
        { status: 500 }
      );
    }

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return NextResponse.json(
        { error: "Unauthorized: invalid or missing API key" },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  // V1 API routes and dashboard: require NextAuth session
  if (
    pathname.startsWith("/api/v1") ||
    pathname.startsWith("/dashboard") ||
    (sso && req.method === "GET" && HALAMAN_SSO.test(pathname))
  ) {
    const session = await auth();

    if (!session) {
      if (pathname.startsWith("/api/v1")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", sso ? pathname + search : pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/api/v1/:path*",
    "/api/internal/:path*",
    "/login",
    "/saya/:path*",
    "/layanan/:path*",
    "/mutasi/:path*",
    "/perencanaan/:path*",
    "/kenaikan-pangkat/:path*",
    "/kepala/:path*",
    "/pegawai/:path*",
    "/unit-kerja/:path*",
    "/sistem/:path*",
  ],
};
