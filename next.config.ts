import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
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
