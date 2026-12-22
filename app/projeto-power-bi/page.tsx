import PowerBiProjectView from "@/components/power-bi-project-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO POWER BI | Last Mile: Entregas e OTIF",
  description:
    "Painel Power BI de Last Mile com modelo em estrela, 55 medidas DAX, metas ponderadas por volume, OTIF e desvios. Relatório publicado e interativo, com dados 100% sintéticos."
};

export default function ProjetoPowerBiPage() {
  return <PowerBiProjectView />;
}
