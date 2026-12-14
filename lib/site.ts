// Dominio público para URLs absolutas (canonical, sitemap, Open Graph). Configúralo en producción.
export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");

export const openGraphBase = {
  type: "website" as const,
  locale: "es_MX",
  siteName: "VARK AI",
  images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "VARK AI, la cobranza de tu negocio al día" }],
};

export const siteDescription = "Registra adeudos, consulta saldos y prepara cobros CoDi desde una sola libreta. VARK AI está hecho para pequeños comercios en México.";
