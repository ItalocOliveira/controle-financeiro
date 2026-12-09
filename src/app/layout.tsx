import type { Metadata, Viewport } from "next";
import { RegistrarSW } from "@/components/registrar-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Controle Financeiro", template: "%s · Controle Financeiro" },
  description: "Controle de gastos e recebimentos pessoais e da empresa.",
  applicationName: "Controle Financeiro",
  icons: { icon: "/logo.png", apple: "/icons/icon-maskable-512.png" },
  appleWebApp: { capable: true, title: "Controle Financeiro", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0f1115", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
