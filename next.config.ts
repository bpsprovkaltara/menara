import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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
