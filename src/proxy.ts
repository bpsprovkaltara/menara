import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { isAccountsSsoEnabled, SSO_PROBE_COOKIE } from "@/infrastructure/auth/accounts-sso";
import { refreshSessionUser } from "@/shared/lib/authz";
import { roleHomePath } from "@/shared/lib/roles";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";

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

/**
 * Pengalihan halaman saat SSO aktif; saat SSO mati tidak melakukan apa pun. Bukan otorisasi: setiap
 * halaman dan route memeriksa sesinya sendiri. Harus sejajar dengan `src/app`, kalau tidak Next.js
 * mengabaikan berkas ini tanpa peringatan.
 */
export async function proxy(req: NextRequest) {
  if (!isAccountsSsoEnabled() || req.method !== "GET") return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  if (pathname === "/login") return gerbangMasuk(req);
  if (await auth()) return NextResponse.next();

  // Tujuan yang diminta terbawa ke /login supaya tetap dibuka setelah masuk.
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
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
