import type { NextConfig } from "next";

const EMBED_FRAME_ANCESTORS = [
  "'self'",
  "https://jexxx.us",
  "https://www.jexxx.us",
  "https://blxckbook.jexxx.us",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
].join(" ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${EMBED_FRAME_ANCESTORS};`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
