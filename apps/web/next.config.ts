import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@qr/billing-core", "@qr/db", "@qr/qr"],
};

export default nextConfig;
