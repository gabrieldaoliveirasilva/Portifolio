import type { Metadata } from "next";
import type { ReactNode } from "react";
import PresenterNotesToggle from "@/components/presenter-notes-toggle";
import { PRESENTER_NOTES_BOOT_SCRIPT } from "@/lib/presenter-notes";
import "./globals.css";

export const metadata: Metadata = {
  title: "PORTAL DE INDICADORES",
  description: "Dashboard operacional de inteligência logística em tempo real"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: o script do <head> pode marcar o <html> antes da hidratação.
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRESENTER_NOTES_BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        <PresenterNotesToggle />
      </body>
    </html>
  );
}
