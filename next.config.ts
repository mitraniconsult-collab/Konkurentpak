import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import type { NextConfig } from "next";
const html=readFileSync("public/index.html","utf8");
const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>`'sha256-${createHash("sha256").update(match[1]).digest("base64")}'`).join(" ");
const homepageCsp=`default-src 'self'; script-src 'self' ${hashes}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`;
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
    return [{source:"/",headers:[{key:"Content-Security-Policy",value:homepageCsp}]},{source:"/index.html",headers:[{key:"Content-Security-Policy",value:homepageCsp}]},{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }
    ] }];
  }
};
export default config;
