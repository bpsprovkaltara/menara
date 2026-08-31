import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    optimizePackageImports: ["motion"],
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
