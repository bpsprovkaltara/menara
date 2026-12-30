/**
 * Tujuan sesudah masuk (`next`) sebagai path di dalam aplikasi, atau `null` bila bukan.
 * Diurai seperti peramban supaya `/\host`, tab, dan `/.//host` tidak lolos sebagai alamat luar;
 * halaman masuk dan rute SSO ditolak karena memicu pengalihan berulang.
 */
export function sanitizeInternalPath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/")) return null;
  const base = "http://internal.invalid";
  if (!URL.canParse(next, base)) return null;
  const url = new URL(next, base);
  if (url.origin !== base || /^\/(\/|(login|auth\/sso)(\/|$))/.test(url.pathname)) return null;
  return url.pathname + url.search + url.hash;
}
