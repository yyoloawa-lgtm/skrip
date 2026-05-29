import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Prevents sending the Referer header to external sites (e.g. Mendeley).
          // This ensures "Import ke Mendeley" works the same way in production
          // (Vercel) as it does on localhost, where no Referer was sent.
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
