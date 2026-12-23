import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Demo mode loads WASM files from disk, so it must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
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
