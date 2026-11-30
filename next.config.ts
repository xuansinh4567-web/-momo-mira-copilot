import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gói server tối giản (.next/standalone) để chạy trong Docker; Vercel vẫn build bình thường
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
