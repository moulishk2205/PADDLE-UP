import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async headers() { return [{ source: "/data/:f*", headers: [{ key: "cache-control", value: "public, max-age=300, stale-while-revalidate=86400" }] }, { source: "/(.*)", headers: [{ key: "x-content-type-options", value: "nosniff" }, { key: "referrer-policy", value: "strict-origin-when-cross-origin" }, { key: "x-frame-options", value: "SAMEORIGIN" }] }]; },
};
export default config;
