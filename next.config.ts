import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bonto runs `node .next/standalone/server.js` and injects PORT.
  output: "standalone",
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
