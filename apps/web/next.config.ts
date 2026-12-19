import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  transpilePackages: ["@app/contract", "@app/api-client", "@app/ui", "@app/i18n"],
};

export default nextConfig;
