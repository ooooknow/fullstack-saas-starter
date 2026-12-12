import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  transpilePackages: ["@starter/contract", "@starter/api-client", "@starter/ui", "@starter/i18n"],
};

export default nextConfig;
