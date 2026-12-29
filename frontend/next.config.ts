import type { NextConfig } from "next";

// Define the flag for every build. Without an explicit value, Next leaves the
// env lookup in the bundle and still emits the dynamically imported mock chunk.
const useMocks = process.env.NEXT_PUBLIC_USE_MOCKS === "1";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_USE_MOCKS: useMocks ? "1" : "0",
  },
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
