import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "VARK AI",
    short_name: "VARK AI",
    description: "Clientes, adeudos y cobros de tu negocio.",
    lang: "es-MX",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#f5f7f3",
    theme_color: "#102f2b",
    icons: [
      { src: "/vark-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/vark-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/vark-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
