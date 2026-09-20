import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2"],
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  transpilePackages: ["@qr/billing-core", "@qr/db", "@qr/qr", "@qr/qr-core"],
  experimental: {
    proxyClientMaxBodySize: "15mb",
  },
  webpack(config, { isServer }) {
    if (isServer) {
      config.externals.push({
        "@node-rs/argon2": "commonjs @node-rs/argon2",
      });
    }
    return config;
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-XSS-Protection", value: "0" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
