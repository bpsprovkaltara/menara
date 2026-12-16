import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  // AGENTS.md dirawat manual (indeks docs Next lengkap); jangan ditimpa `next dev`.
  agentRules: false,
  // Templat DOCX dibaca saat runtime; tanpa ini build standalone tidak menyalinnya dan unduhan 500.
  outputFileTracingIncludes: {
    "/api/v1/layanan/tiket/[id]/surat-tugas/docx": ["./src/infrastructure/naskah/templates/surat-tugas.docx"],
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    optimizePackageImports: ["motion"],
    // Workbook 20 MB ditambah envelope multipart; batas file tetap divalidasi route.
    proxyClientMaxBodySize: "21mb",
  },
  async redirects() {
    return [
      {
        source: "/pegawai/kesehatan-data",
        destination: "/pegawai/status-data",
        permanent: true,
      },
      { source: "/pak", destination: "/kenaikan-pangkat", permanent: true },
      { source: "/petugas-layanan", destination: "/layanan/petugas", permanent: true },
      {
        source: "/pak/:path*",
        destination: "/kenaikan-pangkat/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
