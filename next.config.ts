import type { NextConfig } from "next";

// Static export so the site can be hosted on any free static host (e.g. GitHub Pages).
// NEXT_PUBLIC_BASE_PATH is set only when the site is served from a sub-path such as /portfolio.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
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
