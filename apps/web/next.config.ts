import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@starter/contract", "@starter/api-client", "@starter/ui", "@starter/i18n"],
};

export default nextConfig;
