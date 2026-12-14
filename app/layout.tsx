import type { Metadata, Viewport } from "next";
import { openGraphBase, siteDescription, siteUrl } from "@/lib/site";
import type { ReactNode } from "react";
import { ResilienceInstall } from "@/components/resilience/install";
import "./globals.css";
import "./motion.css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "VARK AI: cobranza y cobros CoDi para pequeños comercios",
  description: siteDescription,
  applicationName: "VARK AI",
  openGraph: { ...openGraphBase, url: "/", title: "VARK AI: cobranza y cobros CoDi", description: siteDescription },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "VARK AI" },
  icons: { apple: "/vark-192.png" },
};

export const viewport: Viewport = { themeColor: "#10272c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        {children}
        <ResilienceInstall />
      </body>
    </html>
  );
}
