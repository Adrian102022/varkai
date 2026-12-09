import type { NextConfig } from "next";

// Único dominio público autorizado para el túnel de desarrollo (por ejemplo, "vark-demo.ngrok-free.app").
// Sin comodines: otros subdominios de ngrok no pueden cargar recursos de desarrollo ni invocar Server Actions.
const tunnelHost = process.env.VARK_DEV_TUNNEL_HOST?.trim().toLowerCase() ?? "";
const validTunnel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:ngrok-free\.app|ngrok-free\.dev|ngrok\.app|ngrok\.dev|ngrok\.io)$/.test(tunnelHost);
if (tunnelHost && !validTunnel) {
  throw new Error("VARK_DEV_TUNNEL_HOST debe ser un único dominio de ngrok, sin esquema, ruta ni comodines.");
}
const tunnelOrigins = validTunnel ? [tunnelHost] : [];

const voicePhrases = ["./public/audio/vark-voice/phrases/*.mp3"];

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/app{,/**}": voicePhrases,
    "/api/voice/tts": voicePhrases,
  },
  async headers() {
    return [{ source: "/auth/confirm/:path*", headers: [
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/vark-sw.js", headers: [
      { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
    ] }];
  },
  logging: {
    incomingRequests: {
      ignore: [/^\/auth\/confirm(?:\?|$)/],
    },
    serverFunctions: false,
  },
  allowedDevOrigins: tunnelOrigins,
  experimental: {
    serverActions: {
      allowedOrigins: tunnelOrigins,
    },
  },
};

export default nextConfig;
