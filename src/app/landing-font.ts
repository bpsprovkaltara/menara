import localFont from "next/font/local";

/**
 * Huruf judul halaman depan dan halaman login.
 * Berkas lokal: versi Google kehilangan garis tengah huruf "e" pada judul besar di layar 1x.
 */
export const fraunces = localFont({
  src: "./fonts/fraunces-latin-opsz-normal.woff2",
  weight: "100 900",
  variable: "--font-fraunces-opsz",
  display: "swap",
});
