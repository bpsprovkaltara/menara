import type { Metadata } from "next";
import localFont from "next/font/local";
import { AppProviders } from "@/presentation/providers/providers";
import "./globals.css";

// DS v4.0.1+ no longer bundles Google Fonts; self-host the required families.
// IBM Plex Sans/Mono drive body + numeric UI; Fraunces is opt-in for editorial
// headlines via the .font-display utility (see globals.css). Header halaman
// operasional (PageHeader) tidak memakai Fraunces — lihat DESIGN.md.
//
// Berkasnya disimpan di repo, bukan `next/font/google`. Google kadang memberi CSS
// yang berbeda untuk permintaan yang sama, sedangkan build server dan klien
// memintanya sendiri-sendiri: nama kelas di <html> lalu tidak ada di CSS dan
// seluruh teks jatuh ke serif bawaan browser. Berkas: subset latin Google Fonts.
//
// `font-family` ditulis eksplisit karena `@theme inline` di bps-tokens.css memanggil
// nama ini langsung (mis. utilitas `font-mono`); nama bawaan localFont adalah nama variabel.
const ibmPlexSans = localFont({
  src: "./fonts/ibm-plex-sans-latin-wght-normal.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-ibm-plex-sans",
  declarations: [{ prop: "font-family", value: "IBM Plex Sans" }],
  display: "swap",
});

const ibmPlexMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-ibm-plex-mono",
  declarations: [{ prop: "font-family", value: "IBM Plex Mono" }],
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/fraunces-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-fraunces",
  declarations: [{ prop: "font-family", value: "Fraunces" }],
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  title: "Menara HR",
  description: "Sistem manajemen kepegawaian BPS Kalimantan Utara",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
