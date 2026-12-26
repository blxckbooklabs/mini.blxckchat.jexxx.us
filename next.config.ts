import type { NextConfig } from "next";

const PROD_EMBED_FRAME_ANCESTORS = [
  "'self'",
  "https://jexxx.us",
  "https://www.jexxx.us",
  "https://blxckbook.jexxx.us",
  "https://dxsh.blxckbook.jexxx.us",
  "https://nxt.jexxx.us",
  "https://dxsh.nxt.jexxx.us",
  "https://music.jexxx.us",
  "https://docs.jexxx.us",
  "https://law.jexxx.us",
  "https://veil.jexxx.us",
  "https://tv.jexxx.us",
  "https://shop.jexxx.us",
  "https://play.jexxx.us",
  "https://console.jexxx.us",
  "https://links.jexxx.us",
  "https://bible.jexxx.us",
  "https://onlylink.vip",
];

const DEV_EMBED_FRAME_ANCESTORS = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
];

const EMBED_FRAME_ANCESTORS = [
  ...PROD_EMBED_FRAME_ANCESTORS,
  ...(process.env.NODE_ENV !== "production" ? DEV_EMBED_FRAME_ANCESTORS : []),
].join(" ");

const BASE_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/embed",
        headers: [
          ...BASE_SECURITY_HEADERS,
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${EMBED_FRAME_ANCESTORS};`,
          },
        ],
      },
      {
        source: "/((?!embed(?:/|$)).*)",
        headers: [
          ...BASE_SECURITY_HEADERS,
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
