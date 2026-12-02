import type { NextConfig } from "next";

const EMBED_FRAME_ANCESTORS = [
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
  "https://cli.jexxx.us",
  "https://links.jexxx.us",
  "https://bible.jexxx.us",
  "https://onlylink.vip",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
].join(" ");

const nextConfig: NextConfig = {
  async rewrites() {
    const ttsUpstream = (
      process.env.TTS_UPSTREAM ||
      process.env.NEXT_PUBLIC_API_URL ||
      "https://api.jexxx.us"
    ).replace(/\/$/, "");
    return [
      { source: "/api/v1/tts", destination: `${ttsUpstream}/api/v1/tts` },
      { source: "/api/v1/tts/:path*", destination: `${ttsUpstream}/api/v1/tts/:path*` },
    ];
  },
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
