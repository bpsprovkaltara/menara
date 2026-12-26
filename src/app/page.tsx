import type { Metadata } from "next";
import localFont from "next/font/local";
import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { LandingPage } from "@/presentation/components/landing/landing-page";

// Berkas lokal: versi Google kehilangan garis tengah huruf "e" pada judul besar di layar 1x.
const fraunces = localFont({
  src: "./fonts/fraunces-latin-opsz-normal.woff2",
  weight: "100 900",
  variable: "--font-fraunces-opsz",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Menara, BPS Provinsi Kalimantan Utara",
  description: "Menara, Manajemen Terencana Kaltara: sistem kepegawaian BPS Provinsi Kalimantan Utara.",
};

/** Halaman depan bagi tamu; pengguna yang sudah masuk langsung ke dashboard. */
export default async function Home() {
  const session = await auth();
  if (session) redirect("/dashboard");
  return (
    <div className={`landing ${fraunces.variable}`}>
      <LandingPage />
    </div>
  );
}
