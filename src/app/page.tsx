import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { roleHomePath } from "@/shared/lib/roles";
import { LandingPage } from "@/presentation/components/landing/landing-page";
import { fraunces } from "./landing-font";

export const metadata: Metadata = {
  title: "Menara, BPS Provinsi Kalimantan Utara",
  description: "Menara, Manajemen Terencana Kaltara: sistem kepegawaian BPS Provinsi Kalimantan Utara.",
};

/** Halaman depan bagi tamu; pengguna yang sudah masuk langsung ke beranda perannya. */
export default async function Home() {
  const session = await auth();
  if (session) redirect(roleHomePath(session.user.role));
  return (
    <div className={`landing ${fraunces.variable}`}>
      <LandingPage />
    </div>
  );
}
