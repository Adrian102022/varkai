import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app", "/api/", "/auth/", "/configurar-negocio", "/actualizar-contrasena", "/recuperar-contrasena"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
