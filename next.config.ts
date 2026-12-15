import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["pg", "@google/genai"],
  experimental: { cpus: 2 },
  poweredByHeader: false,
};
export default config;
