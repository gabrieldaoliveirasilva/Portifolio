import type { Metadata } from "next";
import AppsScriptHub, { type AppsScriptHubItem } from "@/components/apps-script-hub";

export const metadata: Metadata = {
  title: "Planejamento | ORÁCULO MG4"
};

const items = [
  {
    description: "Acompanhamento e controle de ativos operacionais e desvios.",
    id: "controle-ativos-desvios",
    title: "Controle de Ativos e Desvios",
    url: ""
  },
  {
    description: "Ferramenta IOP para alinhamento e planejamento de produção.",
    id: "iop",
    title: "IOP",
    url: ""
  }
] as const satisfies readonly AppsScriptHubItem[];

export default function PlanejamentoPage() {
  return (
    <AppsScriptHub
      eyebrow="Planejamento e Alinhamento"
      items={items}
      title="Planejamento"
    />
  );
}
