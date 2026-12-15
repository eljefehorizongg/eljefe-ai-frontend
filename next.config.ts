import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/candidate/undefined", destination: "/dashboard", permanent: false },
      { source: "/candidate/null", destination: "/dashboard", permanent: false },
    ]
  },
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
