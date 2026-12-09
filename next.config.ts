import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      // The homepage lives at /bg and /en; old links (/?lang=en&quote=…) keep their query.
      { source: "/", has: [{ type: "query", key: "lang", value: "en" }], destination: "/en", permanent: false },
      { source: "/", destination: "/bg", permanent: false },
      { source: "/index.html", destination: "/bg", permanent: true },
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
