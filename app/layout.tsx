import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ResilienceInstall } from "@/components/resilience/install";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { themeBootScript } from "@/lib/theme/theme";
import "./globals.css";
import "./motion.css";

export const metadata: Metadata = {
  title: "VARK AI",
  description: "Clientes, adeudos y abonos para pequeños comercios en México.",
  appleWebApp: { capable: true, title: "VARK AI" },
  icons: { apple: "/vark-192.png" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <ThemeProvider>
          {children}
          <ResilienceInstall />
        </ThemeProvider>
      </body>
    </html>
  );
}
