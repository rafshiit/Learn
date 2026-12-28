import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Halaman login sudah tidak ada; bookmark lama diarahkan ke beranda.
  redirects: async () => [{ source: '/login', destination: '/', permanent: false }],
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
