import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  // AGENTS.md dirawat manual (indeks docs Next lengkap); jangan ditimpa `next dev`.
  agentRules: false,
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    optimizePackageImports: ["motion"],
    // proxy.ts membuffer badan /api/v1 (bawaan 10 MB); lampiran tiket butuh 3 × 5 MB.
    proxyClientMaxBodySize: "16mb",
  },
  async redirects() {
    return [
      {
        source: "/pegawai/kesehatan-data",
        destination: "/pegawai/status-data",
        permanent: true,
      },
      { source: "/pak", destination: "/kenaikan-pangkat", permanent: true },
      {
        source: "/pak/:path*",
        destination: "/kenaikan-pangkat/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
