import type { Metadata } from "next";
import AppsScriptHub, { type AppsScriptHubItem } from "@/components/apps-script-hub";

export const metadata: Metadata = {
  title: "Ferramentas De Qualidade e Processos | ORACULO MG4"
};

const items = [
  {
    description: "Registro estruturado e acompanhamento de anomalias.",
    id: "registro-anomalia",
    title: "Registro de anomalia",
  },
  {
    description: "Acesso a ferramenta ASP de qualidade e processos.",
    id: "asp",
    title: "ASP",
  },
  {
    description: "Acompanhamento e controle operacional de estoque.",
    id: "controle-estoque",
    title: "Controle de estoque",
  },
  {
    description: "Gestao de acessos e equipamentos operacionais.",
    id: "controle-acessos-equipamentos",
    title: "Controle de acessos e equipamentos",
  }
] as const satisfies readonly AppsScriptHubItem[];

export default function FerramentasQualidadeProcessosPage() {
  return (
    <AppsScriptHub
      eyebrow="Qualidade e processos"
      items={items}
      title="Ferramentas De Qualidade e Processos"
    />
  );
}
