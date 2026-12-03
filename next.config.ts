import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  // ponytail: static prototype served as the homepage until it is ported to React
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }] };
  },
  async redirects() {
    return [
      { source: "/products", destination: "/bg/products", permanent: false },
      { source: "/products/:slug", destination: "/bg/products/:slug", permanent: false }
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }
    ] }];
  }
};
export default config;
