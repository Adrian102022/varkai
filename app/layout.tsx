import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./motion.css";

export const metadata: Metadata = {
  title: "VARK AI",
  description: "Clientes, adeudos y abonos para pequeños comercios en México.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
