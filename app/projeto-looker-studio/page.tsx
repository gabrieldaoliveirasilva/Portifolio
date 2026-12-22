import LookerStudioProjectView from "@/components/looker-studio-project-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO LOOKER STUDIO | Logística: Performance de Entregas",
  description:
    "Dashboard Looker Studio de logística sobre Google Sheets: 2 páginas, 7 KPIs conferidos contra gabarito, taxa de atraso em campo calculado e paleta acessível. Relatório publicado e interativo, com dados 100% sintéticos."
};

export default function ProjetoLookerStudioPage() {
  return <LookerStudioProjectView />;
}
