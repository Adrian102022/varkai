import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import { openGraphBase, siteDescription, siteUrl } from "@/lib/site";
import "./globals.css";
import "./motion.css";

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "VARK AI: cobranza y cobros CoDi para pequeños comercios",
  description: siteDescription,
  applicationName: "VARK AI",
  openGraph: {
    ...openGraphBase,
    url: "/",
    title: "VARK AI: cobranza y cobros CoDi para pequeños comercios",
    description: siteDescription,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#10272c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX" className={plex.variable + " " + serif.variable}>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
